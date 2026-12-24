package com.habitparty.application.usecases.task;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.events.TaskCompletedEvent;
import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReferenceTimestamp;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Task.TaskReward;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

/**
 * Permite concluir retroativamente uma tarefa Diária referente apenas ao dia anterior (D-1)
 * quando ela estava agendada para ontem e não foi marcada antes da virada da meia-noite.
 * Preserva o rigor do Modo Hardcore (bloqueando retroativo para Diárias Hardcore) e
 * mantém o estado pendente/concluído de hoje intacto.
 */
@Service
public class CompleteDailyYesterdayUseCase {
  private final TaskRepository taskPort;
  private final TransactionHistoryRepository transactionPort;
  private final UserRepository userPort;
  private final EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private final BoardColumnRepository boardColumnPort;
  private final Clock clock;
  private final ApplicationEventPublisher eventPublisher;
  private DailyResetUseCase dailyResetUseCase;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private TransactionOperations transactionOperations;

  @Autowired
  public CompleteDailyYesterdayUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort,
      EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase,
      BoardColumnRepository boardColumnPort,
      Clock clock,
      ApplicationEventPublisher eventPublisher) {
    this.taskPort = taskPort;
    this.transactionPort = transactionPort;
    this.userPort = userPort;
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
    this.boardColumnPort = boardColumnPort;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
    this.eventPublisher = eventPublisher;
  }

  public CompleteDailyYesterdayUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort,
      Clock clock) {
    this(taskPort, transactionPort, userPort, null, null, clock, null);
  }

  @Autowired(required = false)
  public void setDailyResetUseCase(DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  @Autowired(required = false)
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  private <T> T executeInTransaction(Supplier<T> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }

  public record YesterdayCompletionResult(
      Task task,
      int earnedXp,
      BigDecimal earnedCoins,
      ZoneId userZone,
      LocalDate userToday) {
    public YesterdayCompletionResult(Task task, int earnedXp, BigDecimal earnedCoins) {
      this(task, earnedXp, earnedCoins, ZoneId.systemDefault(), LocalDate.now());
    }
  }

  public YesterdayCompletionResult execute(UUID taskId, UUID userIdLogado) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }
    return executeInTransaction(() -> executeUnderTransaction(taskId, userIdLogado));
  }

  private YesterdayCompletionResult executeUnderTransaction(UUID taskId, UUID userIdLogado) {
    // Lock pessimista no usuário antes de ler tarefa e transações evita crédito/histórico duplicado sob cliques concorrentes
    User user = userPort.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    Task task = taskPort.findById(taskId)
        .orElseThrow(() -> new ResourceNotFoundException("Tarefa não encontrada."));
    task.validateOwnership(userIdLogado);

    if (workspaceWriteGuard != null) {
      workspaceWriteGuard.assertColumnWritable(
          task.getBoardColumnId(),
          userIdLogado,
          "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para atualizar tarefas nele!");
    }

    if (!(task instanceof Daily daily)) {
      throw new DomainValidationException("A conclusão de ontem está disponível apenas para tarefas Diárias.");
    }

    if (daily.isHardcoreModeEnabled()) {
      throw new DomainValidationException(
          "Tarefas Diárias no Modo Hardcore não permitem conclusão retroativa do dia anterior.");
    }

    ZoneId storageZone = clock.getZone();
    ZoneId userZone = user.resolveZoneId(storageZone);
    LocalDate today = LocalDate.now(clock.withZone(userZone));
    LocalDate yesterday = today.minusDays(1);

    if (!daily.isScheduledOn(yesterday)) {
      throw new DomainValidationException("Esta tarefa Diária não estava agendada para ontem.");
    }

    if (wasCompletedOnDate(daily, userIdLogado, yesterday, userZone, storageZone)) {
      throw new DomainValidationException("Esta tarefa Diária já foi concluída ontem.");
    }

    // Calcula recompensa usando o streak anterior à quebra (caso aplicável) e credita XP/moedas
    TaskReward reward = daily.calculateYesterdayReward(yesterday, today);
    int effortUnits = 1;
    UserLevel levelBefore = user.getCurrentLevel();
    user.addXp(reward.xp());
    user.addCoins(reward.coins());
    if (user.getStats() != null) {
      user.getStats().recordTaskCompleted(
          daily.getDifficulty() == TaskDifficulty.HARD,
          false,
          effortUnits);
    }
    UserLevel levelAfter = user.getCurrentLevel();
    UserLevel reachedLevel = levelAfter.ordinal() > levelBefore.ordinal() ? levelAfter : null;

    userPort.save(user);

    // Grava no Histórico com timestamp de ontem às 23:59 no fuso do usuário
    LocalDateTime yesterdayCreatedAtInStorage = yesterday.atTime(23, 59, 0)
        .atZone(userZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();
    String columnName = TaskGamificationHelper.resolveColumnName(boardColumnPort, daily);

    TransactionHistory transaction = TransactionHistory.builder()
        .userId(userIdLogado)
        .referenceId(daily.getId())
        .goldAmount(reward.coins())
        .xpAmount(reward.xp())
        .transactionType(TransactionType.DAILY_COMPLETED)
        .nameSnapshot(daily.getName())
        .difficultySnapshot(daily.getDifficulty())
        .tagsSnapshot(daily.getTags())
        .columnNameSnapshot(columnName)
        .descriptionSnapshot(TransactionHistory.truncateDescription(daily.getDescription().orElse(null)))
        .effortUnitsSnapshot(effortUnits)
        .createdAt(yesterdayCreatedAtInStorage)
        .build();
    transactionPort.save(transaction);

    daily.registerYesterdayCompletion(yesterday, today);
    Task savedTask = taskPort.save(daily);

    if (eventPublisher != null) {
      eventPublisher.publishEvent(new TaskCompletedEvent(user.getId(), reachedLevel));
    } else if (evaluateUserAchievementsUseCase != null) {
      evaluateUserAchievementsUseCase.execute(user);
      if (reachedLevel != null) {
        evaluateUserAchievementsUseCase.notifyLevelMilestoneIfReached(user.getId(), reachedLevel);
      }
    }

    return new YesterdayCompletionResult(savedTask, reward.xp(), reward.coins(), userZone, today);
  }

  private boolean wasCompletedOnDate(
      Daily daily,
      UUID userId,
      LocalDate targetDate,
      ZoneId userZone,
      ZoneId storageZone) {
    if (daily.getLastCompletedAt() != null && daily.getLastCompletedAt().toLocalDate().equals(targetDate)) {
      return true;
    }
    if (transactionPort == null || daily.getId() == null) {
      return false;
    }
    LocalDateTime sinceStorage = targetDate.minusDays(1)
        .atStartOfDay(userZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();
    List<ReferenceTimestamp> rows = transactionPort
        .findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
            userId,
            TransactionType.DAILY_COMPLETED,
            List.of(daily.getId()),
            sinceStorage);
    if (rows == null || rows.isEmpty()) {
      return false;
    }
    for (ReferenceTimestamp row : rows) {
      if (row.createdAt() == null) {
        continue;
      }
      LocalDate txDate = row.createdAt()
          .atZone(storageZone)
          .withZoneSameInstant(userZone)
          .toLocalDate();
      if (txDate.equals(targetDate)) {
        return true;
      }
    }
    return false;
  }
}
