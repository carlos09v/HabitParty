package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.EmailSenderPort;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.EmailDispatchLog;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.EmailReminderQuotas;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.EmailDispatchStatus;
import com.habitparty.core.domain.enums.EmailType;

@Service
public class SendTaskRemindersUseCase {
  private static final Logger log = LoggerFactory.getLogger(SendTaskRemindersUseCase.class);
  public static final int MAX_REMINDERS_PER_RUN = 100;
  private static final int MAX_PAGES_PER_RUN = 20;

  private final TaskRepository taskPort;
  private final UserRepository userPort;
  private final EmailSenderPort emailPort;
  private final EmailDispatchLogRepository emailLogPort;
  private final Clock clock;

  @Autowired
  public SendTaskRemindersUseCase(
      TaskRepository taskPort,
      UserRepository userPort,
      EmailSenderPort emailPort,
      EmailDispatchLogRepository emailLogPort,
      Clock clock) {
    this.taskPort = taskPort;
    this.userPort = userPort;
    this.emailPort = emailPort;
    this.emailLogPort = emailLogPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public SendTaskRemindersUseCase(
      TaskRepository taskPort,
      UserRepository userPort,
      EmailSenderPort emailPort,
      EmailDispatchLogRepository emailLogPort) {
    this(taskPort, userPort, emailPort, emailLogPort, Clock.systemUTC());
  }

  public int execute() {
    Clock effectiveClock = clock != null ? clock : Clock.systemUTC();
    Instant nowInstant = Instant.now(effectiveClock);
    // Consulta ampla no SQL cobrindo todos os fusos horários mundiais (UTC-12 a UTC+14);
    // cada lembrete é validado em seguida no fuso horário exato do seu proprietário.
    LocalDateTime maxWorldNow = LocalDateTime.ofInstant(nowInstant, ZoneOffset.ofHours(14));
    LocalDate minWorldToday = LocalDate.ofInstant(nowInstant, ZoneOffset.ofHours(-12));

    Map<UUID, User> usersById = new HashMap<>();
    Map<UUID, Long> monthlySentCache = new HashMap<>();
    Set<UUID> visitedTaskIds = new HashSet<>();
    ZoneId storageZone = effectiveClock.getZone();
    LocalDateTime logNow = LocalDateTime.now(effectiveClock);

    int sentCount = 0;
    int page = 0;
    int pagesScanned = 0;

    while (sentCount < MAX_REMINDERS_PER_RUN && pagesScanned < MAX_PAGES_PER_RUN) {
      // Usa a sobrecarga de 3 args na página 0 para manter compatibilidade com mocks/testes existentes.
      List<Task> pendingReminders = (page == 0)
          ? taskPort.findPendingEmailReminders(maxWorldNow, minWorldToday, MAX_REMINDERS_PER_RUN)
          : taskPort.findPendingEmailReminders(maxWorldNow, minWorldToday, page, MAX_REMINDERS_PER_RUN);
      if (pendingReminders == null || pendingReminders.isEmpty()) {
        break;
      }
      pagesScanned++;

      Set<UUID> missingUserIds = pendingReminders.stream()
          .map(Task::getUserId)
          .filter(id -> id != null && !usersById.containsKey(id))
          .collect(Collectors.toSet());
      if (!missingUserIds.isEmpty()) {
        userPort.findAllByIds(missingUserIds).forEach(u -> usersById.put(u.getId(), u));
      }

      int unseenCount = 0;
      int removedFromQuery = 0;

      for (Task task : pendingReminders) {
        if (sentCount >= MAX_REMINDERS_PER_RUN) {
          break;
        }
        if (task == null || (task.getId() != null && !visitedTaskIds.add(task.getId()))) {
          continue;
        }
        unseenCount++;

        if (task instanceof Todo todo && todo.isSendEmailReminder() && !todo.isEmailReminderSent()) {
          if (todo.getReminderAttempts() >= Todo.MAX_REMINDER_ATTEMPTS) {
            continue;
          }
          try {
            User user = usersById.get(todo.getUserId());
            if (user == null) {
              user = userPort.findById(todo.getUserId()).orElse(null);
              if (user != null) {
                usersById.put(user.getId(), user);
              }
            }
            if (user != null) {
              ZoneId userZone = user.resolveZoneId(storageZone);
              LocalDate userToday = user.resolveLocalDate(effectiveClock);
              LocalDateTime userNow = user.resolveLocalDateTime(effectiveClock);

              LocalDateTime reminderAt = todo.getReminderAt().orElse(null);
              LocalDate dueDate = todo.getDueDate().orElse(null);
              if (reminderAt == null || reminderAt.isAfter(userNow)
                  || (dueDate != null && dueDate.isBefore(userToday))) {
                continue;
              }

              boolean isPremium = user.isPremium();
              int maxMonthly = EmailReminderQuotas.getMaxMonthlyDispatches(isPremium);

              UUID uid = user.getId();
              LocalDateTime startOfMonth = userToday.withDayOfMonth(1)
                  .atStartOfDay(userZone)
                  .withZoneSameInstant(storageZone)
                  .toLocalDateTime();
              long sentThisMonth = monthlySentCache.computeIfAbsent(uid,
                  id -> emailLogPort.countByUserIdAndEmailTypeAndStatusAndSentAtAfter(
                      id, EmailType.TASK_REMINDER, EmailDispatchStatus.SENT, startOfMonth));
              if (sentThisMonth >= maxMonthly) {
                String planName = isPremium ? "Premium (Uso Justo)" : "Free";
                log.warn("Usuário {} atingiu a cota mensal de {} e-mails de lembrete (plano {}). Lembrete pulado.",
                    user.getId(), maxMonthly, planName);
                todo.markEmailReminderSent();
                taskPort.save(todo);
                removedFromQuery++;
                emailLogPort.save(new EmailDispatchLog(
                    UUID.randomUUID(),
                    user.getId(),
                    todo.getId(),
                    EmailType.TASK_REMINDER,
                    user.getEmail(),
                    "Lembrete de Tarefa: " + todo.getName(),
                    EmailDispatchStatus.FAILED,
                    "Cota mensal de " + maxMonthly + " lembretes excedida para o plano " + planName,
                    logNow));
                continue;
              }

              String userName = user.getFullName() != null && !user.getFullName().isBlank()
                  ? user.getFullName()
                  : user.getUsername();

              boolean success = emailPort.sendTaskReminderEmail(
                  user.getEmail(),
                  userName,
                  todo.getName(),
                  dueDate,
                  todo.isHardcoreModeEnabled());

              if (success) {
                todo.markEmailReminderSent();
                taskPort.save(todo);
                sentCount++;
                removedFromQuery++;
                monthlySentCache.put(uid, sentThisMonth + 1);

                emailLogPort.save(new EmailDispatchLog(
                    UUID.randomUUID(),
                    user.getId(),
                    todo.getId(),
                    EmailType.TASK_REMINDER,
                    user.getEmail(),
                    "Lembrete de Tarefa: " + todo.getName(),
                    EmailDispatchStatus.SENT,
                    null,
                    logNow));
              } else {
                int attempts = todo.incrementReminderAttempts();
                taskPort.save(todo);
                if (attempts >= Todo.MAX_REMINDER_ATTEMPTS) {
                  removedFromQuery++;
                  log.warn("Lembrete da tarefa {} atingiu o limite de {} tentativas com falha e foi encerrado.",
                      todo.getId(), Todo.MAX_REMINDER_ATTEMPTS);
                }
                emailLogPort.save(new EmailDispatchLog(
                    UUID.randomUUID(),
                    user.getId(),
                    todo.getId(),
                    EmailType.TASK_REMINDER,
                    user.getEmail(),
                    "Lembrete de Tarefa: " + todo.getName(),
                    EmailDispatchStatus.FAILED,
                    "Falha no provedor Resend (tentativa " + attempts + "/" + Todo.MAX_REMINDER_ATTEMPTS + ")",
                    logNow));
              }
            }
          } catch (Exception e) {
            log.error("Erro ao processar lembrete por e-mail para a tarefa ID {}: {}", todo.getId(), e.getMessage(), e);
            try {
              int attempts = todo.incrementReminderAttempts();
              if (attempts >= Todo.MAX_REMINDER_ATTEMPTS) {
                removedFromQuery++;
              }
              taskPort.save(todo);
            } catch (Exception ignored) {
            }
            try {
              emailLogPort.save(new EmailDispatchLog(
                  UUID.randomUUID(),
                  todo.getUserId(),
                  todo.getId(),
                  EmailType.TASK_REMINDER,
                  "desconhecido",
                  "Lembrete de Tarefa: " + todo.getName(),
                  EmailDispatchStatus.FAILED,
                  e.getMessage(),
                  logNow));
            } catch (Exception ignored) {
            }
          }
        }
      }

      if (pendingReminders.size() < MAX_REMINDERS_PER_RUN) {
        break;
      }
      if (removedFromQuery == 0 || unseenCount == 0) {
        page++;
      }
    }

    return sentCount;
  }
}
