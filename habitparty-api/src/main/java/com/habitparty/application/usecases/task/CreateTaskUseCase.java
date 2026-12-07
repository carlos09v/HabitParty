package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class CreateTaskUseCase {
  private final TaskRepository taskPort;
  private final BoardColumnRepository boardColumnPort;
  private final UserRepository userPort;
  private final EmailDispatchLogRepository emailLogPort;
  private final WorkspaceRepository workspacePort;
  private final Clock clock;
  private WorkspaceWriteGuard workspaceWriteGuard;

  @Autowired
  public CreateTaskUseCase(
      TaskRepository taskPort,
      BoardColumnRepository boardColumnPort,
      UserRepository userPort,
      EmailDispatchLogRepository emailLogPort,
      WorkspaceRepository workspacePort,
      Clock clock) {
    this.taskPort = taskPort;
    this.boardColumnPort = boardColumnPort;
    this.userPort = userPort;
    this.emailLogPort = emailLogPort;
    this.workspacePort = workspacePort;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  public CreateTaskUseCase(
      TaskRepository taskPort,
      BoardColumnRepository boardColumnPort,
      UserRepository userPort,
      EmailDispatchLogRepository emailLogPort,
      WorkspaceRepository workspacePort) {
    this(taskPort, boardColumnPort, userPort, emailLogPort, workspacePort, Clock.systemDefaultZone());
  }

  @Autowired
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  public Task execute(UUID userIdLogado, UUID boardColumnId, CreateTaskCommand command) {
    BoardColumn column = boardColumnPort.findById(boardColumnId)
        .orElseThrow(() -> new ResourceNotFoundException("Coluna não encontrada."));
    column.validateOwnership(userIdLogado);

    User user = userPort.findById(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    WorkspaceWriteGuard guard = workspaceWriteGuard != null
        ? workspaceWriteGuard
        : new WorkspaceWriteGuard(workspacePort, userPort, boardColumnPort);
    guard.assertWorkspaceWritable(
        user,
        column.getWorkspaceId(),
        "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para criar tarefas nele!");

    Integer resolvedOrderIndex = null;
    if (command.afterTaskId() != null) {
      resolvedOrderIndex = taskPort
          .findOrderIndexByIdAndBoardColumnIdAndUserId(command.afterTaskId(), boardColumnId, userIdLogado)
          .map(refOrder -> {
            taskPort.shiftOrderIndexUpAfter(boardColumnId, refOrder);
            return refOrder + 1;
          })
          .orElse(null);
    }
    int newOrderIndex = resolvedOrderIndex != null
        ? resolvedOrderIndex
        : taskPort.findMaxOrderIndexByBoardColumnId(boardColumnId) + 1;

    UUID newTaskId = UUID.randomUUID();
    ZoneId userZone = user.resolveZoneId(clock.getZone());
    LocalDate userToday = user.resolveLocalDate(clock);
    LocalDateTime now = user.resolveLocalDateTime(clock);
    List<ChecklistItem> emptyChecklist = List.of();

    Task newTask;

    switch (command.taskType()) {
      case HABIT -> {
        newTask = new Habit(
            newTaskId, boardColumnId, userIdLogado, command.name(), command.description(),
            newOrderIndex, command.priority(), command.tags(), TaskDifficulty.EASY, TaskStatus.PENDING,
            command.taskType(), command.isHardcoreModeEnabled(), command.dueDate(), now, emptyChecklist,
            0, command.habitType(), command.resetCounter(), command.importanceType(), null
        );
      }
      case DAILY -> {
        int safeRepeat = (command.repeatEvery() != null) ? command.repeatEvery() : 1;

        Daily createdDaily = new Daily(
            newTaskId, boardColumnId, userIdLogado, command.name(), command.description(),
            newOrderIndex, command.priority(), command.tags(), command.difficulty(), TaskStatus.PENDING,
            command.taskType(), command.isHardcoreModeEnabled(), command.dueDate(), now, emptyChecklist,
            0, command.startDate(), command.repeatType(), safeRepeat, command.daysOfWeek(), command.monthlyOption(), null
        );
        if (command.dueDate() == null) {
          createdDaily.recalculateInitialDueDate(userToday);
        }
        newTask = createdDaily;
      }
      case TODO -> {
        boolean isEventSchedule = TodoSchedulePolicy.isEventSchedule(
            command.isAllDay(), command.startTime(), command.dueEndTime());
        TodoSchedulePolicy.assertEventScheduleAllowed(user, isEventSchedule);

        LocalDate effectiveDueDate = TodoSchedulePolicy.resolveEffectiveDueDate(
            command.dueDate(), command.dueTime(), isEventSchedule, userToday);

        if (command.isHardcoreModeEnabled() && effectiveDueDate != null && effectiveDueDate.isBefore(userToday)) {
          throw new DomainValidationException("A data de vencimento de um afazer no modo Hardcore não pode ser no passado.");
        }

        LocalDateTime calculatedReminderAt = Todo.calculateReminderTime(
            effectiveDueDate,
            command.reminderType(),
            command.customReminderAt());

        boolean sendEmail = Boolean.TRUE.equals(command.sendEmailReminder());
        if (sendEmail) {
          TodoSchedulePolicy.validateEmailReminderQuotas(
              user, userIdLogado, userToday, userZone, taskPort, emailLogPort);
        }

        Todo newTodo = new Todo(
            newTaskId, boardColumnId, userIdLogado, command.name(), command.description(),
            newOrderIndex, command.priority(), command.tags(), command.difficulty(), TaskStatus.PENDING,
            command.taskType(), command.isHardcoreModeEnabled(), effectiveDueDate, now, emptyChecklist,
            command.reminderType(), calculatedReminderAt, null, false, sendEmail, false, command.dueTime());
        TodoSchedulePolicy.applyEventSchedule(
            newTodo, command.startTime(), command.dueEndTime(), command.isAllDay(), userToday, false);
        newTask = newTodo;
      }
      default -> throw new DomainValidationException("Tipo de tarefa inválido: " + command.taskType());
    }

    List<ChecklistItem> initialChecklist = buildInitialChecklist(
        newTask, userIdLogado, command.checklistItems());

    Task savedTask = taskPort.save(newTask);
    if (!initialChecklist.isEmpty()) {
      List<ChecklistItem> savedChecklist = taskPort.saveChecklistItems(initialChecklist);
      savedTask.setChecklist(savedChecklist);
    }
    return savedTask;
  }

  private static final int MAX_INLINE_CHECKLIST_ITEMS = 50;

  private List<ChecklistItem> buildInitialChecklist(
      Task task,
      UUID userId,
      List<CreateTaskCommand.ChecklistItemInput> items) {
    if (items == null || items.isEmpty()) {
      return List.of();
    }
    if (task.getTaskType() == TaskType.HABIT) {
      throw new DomainValidationException("Hábitos não suportam checklist.");
    }
    if (items.size() > MAX_INLINE_CHECKLIST_ITEMS) {
      throw new DomainValidationException(
          "Uma tarefa pode ter no máximo " + MAX_INLINE_CHECKLIST_ITEMS + " itens no checklist.");
    }

    List<ChecklistItem> result = new ArrayList<>(items.size());
    int rewardedCount = 0;
    for (int i = 0; i < items.size(); i++) {
      CreateTaskCommand.ChecklistItemInput input = items.get(i);
      if (input == null) {
        throw new DomainValidationException("O nome do item não pode ser vazio.");
      }
      String sanitizedName = ChecklistItem.validateAndSanitizeName(input.name());
      boolean isRewarded = Boolean.TRUE.equals(input.isRewarded());
      if (isRewarded) {
        if (!task.supportsRewardedChecklistSteps()) {
          throw new DomainValidationException(
              "Etapas recompensadas estão disponíveis apenas para tarefas diárias e to-dos na dificuldade difícil.");
        }
        rewardedCount++;
        if (rewardedCount > ChecklistItem.MAX_REWARDED_ITEMS_PER_TASK) {
          throw new DomainValidationException(
              "Uma tarefa pode ter no máximo " + ChecklistItem.MAX_REWARDED_ITEMS_PER_TASK + " etapas recompensadas.");
        }
      }
      result.add(new ChecklistItem(
          UUID.randomUUID(),
          task.getId(),
          userId,
          sanitizedName,
          false,
          isRewarded,
          i,
          false));
    }
    return result;
  }
}
