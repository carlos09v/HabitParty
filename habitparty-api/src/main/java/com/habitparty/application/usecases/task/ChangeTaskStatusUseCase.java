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

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.user.GlobalStreakSupport;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.application.events.TaskCompletedEvent;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserStats;
import com.habitparty.core.domain.entities.UserStats.TaskReversalCheck;
import com.habitparty.core.domain.entities.UserStats.TaskReversalOutcome;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Task.TaskReward;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.PartialReversalConfirmationRequiredException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ChangeTaskStatusUseCase {
  private final TaskRepository taskPort;
  private final TransactionHistoryRepository transactionPort;
  private final UserRepository userPort;
  private final EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private final BoardColumnRepository boardColumnPort;
  private final Clock clock;
  private final ApplicationEventPublisher eventPublisher;
  private DailyResetUseCase dailyResetUseCase;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private FocusRecordRepository focusRecordPort;
  private TransactionOperations transactionOperations;

  @Autowired
  public ChangeTaskStatusUseCase(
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

  public ChangeTaskStatusUseCase(TaskRepository taskPort, TransactionHistoryRepository transactionPort,
      UserRepository userPort) {
    this(taskPort, transactionPort, userPort, null, null, Clock.systemDefaultZone(), null);
  }

  @Autowired(required = false)
  public void setDailyResetUseCase(DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  @Autowired
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  @Autowired(required = false)
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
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

  public record ExecutionResult(
      Task task,
      boolean rewardGranted,
      Integer earnedXp,
      BigDecimal earnedCoins,
      boolean rewardReverted,
      boolean partialReversal,
      int revertedXp,
      BigDecimal revertedCoins,
      boolean streakReverted,
      Integer penaltyAppliedXp,
      BigDecimal penaltyAppliedCoins,
      Integer todayFocusMinutes,
      EffortUpgradeEvaluation effortSuggestion,
      EffortUpgradeEvaluation autoUpgradedEffort,
      ZoneId userZone,
      LocalDate userToday,
      boolean statusChanged,
      boolean hardcoreBonusApplied,
      Integer hardcoreBonusQuotaUsedToday) {
    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        Integer earnedXp,
        BigDecimal earnedCoins,
        boolean rewardReverted,
        boolean partialReversal,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins,
        Integer todayFocusMinutes,
        EffortUpgradeEvaluation effortSuggestion,
        EffortUpgradeEvaluation autoUpgradedEffort,
        ZoneId userZone,
        LocalDate userToday,
        boolean statusChanged,
        boolean hardcoreBonusApplied) {
      this(task, rewardGranted, earnedXp, earnedCoins, rewardReverted, partialReversal, revertedXp, revertedCoins,
          streakReverted, penaltyAppliedXp, penaltyAppliedCoins, todayFocusMinutes, effortSuggestion, autoUpgradedEffort,
          userZone, userToday, statusChanged, hardcoreBonusApplied, null);
    }
    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        Integer earnedXp,
        BigDecimal earnedCoins,
        boolean rewardReverted,
        boolean partialReversal,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins,
        Integer todayFocusMinutes,
        EffortUpgradeEvaluation effortSuggestion,
        EffortUpgradeEvaluation autoUpgradedEffort,
        ZoneId userZone,
        LocalDate userToday,
        boolean statusChanged) {
      this(task, rewardGranted, earnedXp, earnedCoins, rewardReverted, partialReversal, revertedXp, revertedCoins,
          streakReverted, penaltyAppliedXp, penaltyAppliedCoins, todayFocusMinutes, effortSuggestion, autoUpgradedEffort,
          userZone, userToday, statusChanged, false);
    }
    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        Integer earnedXp,
        BigDecimal earnedCoins,
        boolean rewardReverted,
        boolean partialReversal,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins,
        Integer todayFocusMinutes,
        EffortUpgradeEvaluation effortSuggestion,
        ZoneId userZone,
        LocalDate userToday,
        boolean statusChanged) {
      this(task, rewardGranted, earnedXp, earnedCoins, rewardReverted, partialReversal, revertedXp, revertedCoins,
          streakReverted, penaltyAppliedXp, penaltyAppliedCoins, todayFocusMinutes, effortSuggestion, null, userZone,
          userToday, statusChanged, false);
    }

    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        Integer earnedXp,
        BigDecimal earnedCoins,
        boolean rewardReverted,
        boolean partialReversal,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins,
        Integer todayFocusMinutes,
        EffortUpgradeEvaluation effortSuggestion,
        ZoneId userZone,
        LocalDate userToday) {
      this(task, rewardGranted, earnedXp, earnedCoins, rewardReverted, partialReversal, revertedXp, revertedCoins,
          streakReverted, penaltyAppliedXp, penaltyAppliedCoins, todayFocusMinutes, effortSuggestion, null, userZone,
          userToday, true);
    }

    public ExecutionResult(Task task, boolean rewardGranted) {
      this(task, rewardGranted, null, null, false, false, 0, BigDecimal.ZERO, false, null, null, null, null, null, null, true);
    }

    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        boolean rewardReverted,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted) {
      this(task, rewardGranted, null, null, rewardReverted, false, revertedXp, revertedCoins, streakReverted,
          null, null, null, null, null, null, true);
    }

    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        boolean rewardReverted,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins) {
      this(task, rewardGranted, null, null, rewardReverted, false, revertedXp, revertedCoins, streakReverted,
          penaltyAppliedXp, penaltyAppliedCoins, null, null, null, null, true);
    }

    public ExecutionResult(
        Task task,
        boolean rewardGranted,
        boolean rewardReverted,
        int revertedXp,
        BigDecimal revertedCoins,
        boolean streakReverted,
        Integer penaltyAppliedXp,
        BigDecimal penaltyAppliedCoins,
        Integer todayFocusMinutes,
        EffortUpgradeEvaluation effortSuggestion,
        ZoneId userZone,
        LocalDate userToday) {
      this(task, rewardGranted, null, null, rewardReverted, false, revertedXp, revertedCoins, streakReverted,
          penaltyAppliedXp, penaltyAppliedCoins, todayFocusMinutes, effortSuggestion, userZone, userToday, true);
    }
  }

  private enum FocusUnlockScope {
    NONE,
    ON_REVERSED_DATE,
    ALL_FOR_TASK
  }

  private enum FocusLockScope {
    NONE,
    ON_TODAY,
    ALL_FOR_TASK
  }

  private record IncrementalCompletionOutcome(
      User rewardedUser,
      UserLevel reachedLevel,
      Integer earnedXp,
      BigDecimal earnedCoins,
      Integer todayFocusMinutes,
      EffortUpgradeEvaluation effortSuggestion,
      EffortUpgradeEvaluation autoUpgradedEffort,
      FocusLockScope lockScope,
      List<ChecklistItem> checklistItemsToSave) {
  }

  private record ReversalResult(
      boolean rewardReverted,
      boolean partialReversal,
      int revertedXp,
      BigDecimal revertedCoins,
      boolean streakReverted,
      FocusUnlockScope unlockScope,
      LocalDate reversedTxDate,
      ZoneId userZone,
      LocalDate userToday,
      Integer hardcoreBonusQuotaUsedToday) {
    static ReversalResult none() {
      return new ReversalResult(false, false, 0, BigDecimal.ZERO, false, FocusUnlockScope.NONE, null, null, null, null);
    }

    static ReversalResult none(ZoneId userZone, LocalDate userToday) {
      return new ReversalResult(false, false, 0, BigDecimal.ZERO, false, FocusUnlockScope.NONE, null, userZone, userToday, null);
    }
  }

  public Task execute(UUID taskId, UUID userIdLogado, TaskStatus newStatus) {
    return execute(taskId, userIdLogado, newStatus, false);
  }

  public Task execute(UUID taskId, UUID userIdLogado, TaskStatus newStatus, boolean confirmPartialReversal) {
    return executeWithResult(taskId, userIdLogado, newStatus, confirmPartialReversal).task();
  }

  public ExecutionResult executeWithResult(UUID taskId, UUID userIdLogado, TaskStatus newStatus) {
    return executeWithResult(taskId, userIdLogado, newStatus, false);
  }

  public ExecutionResult executeWithResult(
      UUID taskId,
      UUID userIdLogado,
      TaskStatus newStatus,
      boolean confirmPartialReversal) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }
    return executeInTransaction(
        () -> executeUnderTransaction(taskId, userIdLogado, newStatus, confirmPartialReversal));
  }

  private ExecutionResult executeUnderTransaction(
      UUID taskId,
      UUID userIdLogado,
      TaskStatus newStatus,
      boolean confirmPartialReversal) {
    // Lock pessimista no usuário ANTES de carregar a Task serializa conclusão/desmarcação/reabertura/elevação concorrentes
    java.util.Optional<User> lockedUserOpt = userPort.findByIdForUpdate(userIdLogado);

    Task task = taskPort.findById(taskId)
        .orElseThrow(() -> new ResourceNotFoundException("Tarefa não encontrada."));
    task.validateOwnership(userIdLogado);
    if (workspaceWriteGuard != null) {
      workspaceWriteGuard.assertColumnWritable(
          task.getBoardColumnId(),
          userIdLogado,
          "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para atualizar tarefas nele!");
    }

    if (newStatus != TaskStatus.COMPLETED && newStatus != TaskStatus.PENDING) {
      throw new DomainValidationException(
          "Transição de status não suportada. Utilize PENDING ou COMPLETED.");
    }

    if (task instanceof Habit && newStatus == TaskStatus.COMPLETED) {
      throw new DomainValidationException(
          "Hábitos devem ser registrados pelo endpoint de pontuação (+ / -), não marcados como concluídos por status.");
    }

    // 2. Só gera extrato e recompensa se o status mudou para COMPLETED e a recompensa ainda não foi resgatada
    User rewardedUser = null;
    UserLevel reachedLevel = null;
    Integer earnedXp = null;
    BigDecimal earnedCoins = null;
    ReversalResult reversal = ReversalResult.none();
    Integer penaltyAppliedXp = null;
    BigDecimal penaltyAppliedCoins = null;
    Integer todayFocusMinutes = null;
    EffortUpgradeEvaluation effortSuggestion = null;
    EffortUpgradeEvaluation autoUpgradedEffort = null;
    boolean hardcoreBonusApplied = false;
    TaskReward appliedHardcoreBonusSnapshot = null;
    Integer hardcoreBonusQuotaUsedToday = null;
    FocusLockScope focusLockScope = FocusLockScope.NONE;
    ZoneId resolvedUserZone = null;
    LocalDate resolvedUserToday = null;
    List<ChecklistItem> checklistItemsToSave = List.of();
    boolean statusChanged = task.getStatus() != newStatus;
    if (newStatus == TaskStatus.COMPLETED && statusChanged) {
      User user = lockedUserOpt
          .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
      ZoneId userZone = user.resolveZoneId(clock.getZone());
      LocalDate today = user.resolveLocalDate(clock);
      LocalDateTime now = user.resolveLocalDateTime(clock);
      resolvedUserZone = userZone;
      resolvedUserToday = today;

      if (!task.isRewardAlreadyClaimed(today)) {
        String columnName = TaskGamificationHelper.resolveColumnName(boardColumnPort, task);

        // Se for um Todo Hardcore atrasado e a penalidade ainda não foi aplicada (ex: cron da meia-noite não rodou),
        // aplica a dedução do atraso e registra no histórico antes de creditar a recompensa tardia
        // e antes de concluir automaticamente as etapas do checklist (preservando etapas já concluídas no prazo)
        if (task instanceof Todo todo && todo.isHardcoreOverdueLocked(today)) {
          if (!todo.isPenaltyApplied()) {
            todo.markPenaltyApplied();
            TaskReward penalty = todo.calculatePenalty(today);
            user.applyPenalty(penalty.coins(), penalty.xp());
            penaltyAppliedXp = penalty.xp();
            penaltyAppliedCoins = penalty.coins();

            TransactionHistory negativeTransaction = TaskGamificationHelper.buildPenaltyTransaction(
                userIdLogado, todo, penalty, TransactionType.TASK_FAILED, "Falhou no prazo: ", columnName, clock);
            transactionPort.save(negativeTransaction);
          }
        }

        if (task instanceof Habit habit) {
          habit.refreshStreakForDate(today);
        } else if (task instanceof Daily daily) {
          daily.refreshStreakForDate(today);
        }

        if (task instanceof Daily || task instanceof Todo) {
          checklistItemsToSave = task.markAllChecklistItemsCompleted();
        }

        TransactionType txType = switch (task.getTaskType()) {
          case HABIT -> TransactionType.HABIT_COMPLETED;
          case DAILY -> TransactionType.DAILY_COMPLETED;
          case TODO -> TransactionType.TODO_COMPLETED;
        };

        boolean hadDailyConsistencyBonus = task instanceof Daily daily
            && daily.getEffectiveStreak(today) >= daily.getConsistencyBonusThreshold();

        TaskReward rewardOverride = null;
        TaskDifficulty difficultySnapshotOverride = null;
        int effortUnitsOverride = 1;
        EffortUpgradeEvaluation evaluatedEffort = null;
        TaskReward baseRewardForBonus = null;
        if (task instanceof Daily || task instanceof Todo) {
          int focusedToday = focusRecordPort != null
              ? focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userIdLogado, task.getId(), today, userZone)
              : 0;
          todayFocusMinutes = focusedToday;
          int relevantMinutes = TaskFocusSnapshotResolver.resolveRelevantFocusMinutes(task, focusedToday);
          TaskReward baseReward = task.calculateReward(today);
          baseRewardForBonus = baseReward;
          evaluatedEffort = TaskFocusEffortPolicy.evaluate(
              task,
              relevantMinutes,
              task.getDifficulty(),
              1,
              baseReward.xp(),
              baseReward.coins(),
              hadDailyConsistencyBonus,
              today).orElse(null);

          if (evaluatedEffort != null && user.isAutoUpgradeEffortOnComplete()) {
            rewardOverride = new TaskReward(evaluatedEffort.targetXp(), evaluatedEffort.targetCoins());
            baseRewardForBonus = rewardOverride;
            difficultySnapshotOverride = evaluatedEffort.suggestedDifficulty();
            effortUnitsOverride = evaluatedEffort.suggestedEffortUnits();
            autoUpgradedEffort = evaluatedEffort;
            focusLockScope = task instanceof Daily ? FocusLockScope.ON_TODAY : FocusLockScope.ALL_FOR_TASK;
          } else {
            effortSuggestion = evaluatedEffort;
          }

          if (task.isHardcoreBonusEligible(today) && transactionPort != null) {
            long usedHardcoreToday = Math.max(0L, transactionPort.countHardcoreBonusesOnDate(userIdLogado, today, userZone));
            if (usedHardcoreToday < Task.MAX_DAILY_HARDCORE_BONUSES) {
              TaskReward hardcoreBonus = task.calculateHardcoreBonus();
              if (hardcoreBonus.xp() > 0 || hardcoreBonus.coins().compareTo(BigDecimal.ZERO) > 0) {
                rewardOverride = new TaskReward(
                    baseRewardForBonus.xp() + hardcoreBonus.xp(),
                    baseRewardForBonus.coins().add(hardcoreBonus.coins())
                        .setScale(2, java.math.RoundingMode.HALF_UP));
                hardcoreBonusApplied = true;
                appliedHardcoreBonusSnapshot = hardcoreBonus;
                hardcoreBonusQuotaUsedToday = (int) usedHardcoreToday + 1;
              } else {
                hardcoreBonusQuotaUsedToday = (int) usedHardcoreToday;
              }
            } else {
              hardcoreBonusQuotaUsedToday = (int) usedHardcoreToday;
            }
          }
        }

        UserLevel levelBefore = user.getCurrentLevel();
        TaskGamificationHelper.AwardResult awardResult = TaskGamificationHelper.awardTaskCompletion(
            user,
            task,
            txType,
            userPort,
            transactionPort,
            focusRecordPort,
            columnName,
            today,
            clock,
            rewardOverride,
            difficultySnapshotOverride,
            effortUnitsOverride,
            hardcoreBonusApplied,
            appliedHardcoreBonusSnapshot);
        UserLevel levelAfter = user.getCurrentLevel();
        if (levelAfter.ordinal() > levelBefore.ordinal()) {
          reachedLevel = levelAfter;
        }
        task.registerCompletion(now);
        if (task instanceof Todo todo) {
          if (autoUpgradedEffort != null
              && (todo.getDifficulty() == null
                  || autoUpgradedEffort.suggestedDifficulty().ordinal() > todo.getDifficulty().ordinal())) {
            todo.upgradeDifficulty(autoUpgradedEffort.suggestedDifficulty());
          }
          TaskDifficulty claimedDifficulty = autoUpgradedEffort != null
              ? autoUpgradedEffort.suggestedDifficulty()
              : task.getDifficulty();
          todo.recordClaimedReward(
              awardResult.reward().xp(),
              awardResult.reward().coins(),
              awardResult.effortUnits(),
              claimedDifficulty);
          todo.markLastCompletionGrantedReward(true);
        }
        earnedXp = awardResult.reward().xp();
        earnedCoins = awardResult.reward().coins();
        rewardedUser = user;
      } else if (task instanceof Todo todo && todo.hasIncrementalClaimBaseline()) {
        IncrementalCompletionOutcome incremental = processIncrementalTodoCompletion(
            todo, user, userIdLogado, userZone, today, now);
        checklistItemsToSave = incremental.checklistItemsToSave();
        rewardedUser = incremental.rewardedUser();
        reachedLevel = incremental.reachedLevel();
        earnedXp = incremental.earnedXp();
        earnedCoins = incremental.earnedCoins();
        todayFocusMinutes = incremental.todayFocusMinutes();
        effortSuggestion = incremental.effortSuggestion();
        autoUpgradedEffort = incremental.autoUpgradedEffort();
        focusLockScope = incremental.lockScope();
      } else if (task instanceof Daily || task instanceof Todo) {
        checklistItemsToSave = task.markAllChecklistItemsCompleted();
        if (focusRecordPort != null) {
          todayFocusMinutes = focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(
              userIdLogado, task.getId(), today, userZone);
        }
      }
    } else if (newStatus == TaskStatus.PENDING
        && task.getStatus() == TaskStatus.COMPLETED
        && (task instanceof Daily || task instanceof Todo)) {
      User user = lockedUserOpt
          .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
      reversal = revertTaskCompletionIfClaimed(task, user, userIdLogado, confirmPartialReversal);
      resolvedUserZone = reversal.userZone();
      resolvedUserToday = reversal.userToday();
      hardcoreBonusQuotaUsedToday = reversal.hardcoreBonusQuotaUsedToday();
      checklistItemsToSave = task.revertAutoCompletedChecklistItems();
    }

    // 3. Atualiza o status no Domínio
    task.changeStatus(newStatus);

    // 4. Salva e devolve a tarefa atualizada
    Task savedTask = taskPort.save(task);
    if (!checklistItemsToSave.isEmpty()) {
      taskPort.saveChecklistItems(checklistItemsToSave);
    }

    // Libera ou aplica a trava de reatribuição das sessões de foco após salvar a Task (evita clearAutomatically antes do save)
    if (reversal.unlockScope() != FocusUnlockScope.NONE && focusRecordPort != null) {
      if (reversal.unlockScope() == FocusUnlockScope.ON_REVERSED_DATE && reversal.reversedTxDate() != null) {
        focusRecordPort.updateTaskLinkLockedForTaskOnDate(
            userIdLogado, task.getId(), reversal.reversedTxDate(), reversal.userZone(), false);
      } else if (reversal.unlockScope() == FocusUnlockScope.ALL_FOR_TASK) {
        focusRecordPort.updateTaskLinkLockedForTask(userIdLogado, task.getId(), false);
      }
    }
    if (focusLockScope != FocusLockScope.NONE && focusRecordPort != null) {
      if (focusLockScope == FocusLockScope.ON_TODAY && resolvedUserZone != null && resolvedUserToday != null) {
        focusRecordPort.updateTaskLinkLockedForTaskOnDate(
            userIdLogado, task.getId(), resolvedUserToday, resolvedUserZone, true);
      } else if (focusLockScope == FocusLockScope.ALL_FOR_TASK) {
        focusRecordPort.updateTaskLinkLockedForTask(userIdLogado, task.getId(), true);
      }
    }

    if (rewardedUser != null) {
      if (eventPublisher != null) {
        eventPublisher.publishEvent(new TaskCompletedEvent(rewardedUser.getId(), reachedLevel));
      } else if (evaluateUserAchievementsUseCase != null) {
        evaluateUserAchievementsUseCase.execute(rewardedUser);
        if (reachedLevel != null) {
          evaluateUserAchievementsUseCase.notifyLevelMilestoneIfReached(rewardedUser.getId(), reachedLevel);
        }
      }
    }

    return new ExecutionResult(
        savedTask,
        rewardedUser != null,
        earnedXp,
        earnedCoins,
        reversal.rewardReverted(),
        reversal.partialReversal(),
        reversal.revertedXp(),
        reversal.revertedCoins(),
        reversal.streakReverted(),
        penaltyAppliedXp,
        penaltyAppliedCoins,
        todayFocusMinutes,
        effortSuggestion,
        autoUpgradedEffort,
        resolvedUserZone,
        resolvedUserToday,
        statusChanged,
        hardcoreBonusApplied,
        hardcoreBonusQuotaUsedToday);
  }

  private IncrementalCompletionOutcome processIncrementalTodoCompletion(
      Todo todo,
      User user,
      UUID userIdLogado,
      ZoneId userZone,
      LocalDate today,
      LocalDateTime now) {
    List<ChecklistItem> checklistItemsToSave = todo.markAllChecklistItemsCompleted();
    // Todo.calculateReward(today) já respeita todo.hasMetOriginalDeadline() para não penalizar entregas no prazo
    TaskReward targetReward = todo.calculateReward(today);
    int targetUnits = 1;
    int prevXp = Math.max(0, todo.getClaimedXp());
    BigDecimal prevCoins = todo.getClaimedCoins();
    int prevUnits = Math.max(1, todo.getClaimedEffortUnits());
    TaskDifficulty prevDifficulty = todo.getClaimedDifficulty().orElse(todo.getDifficulty());

    int baseDeltaXp = Math.max(0, targetReward.xp() - prevXp);
    BigDecimal baseDeltaCoins = targetReward.coins()
        .subtract(prevCoins)
        .max(BigDecimal.ZERO)
        .setScale(2, java.math.RoundingMode.HALF_UP);
    int nextUnits = Math.max(prevUnits, targetUnits);
    int deltaXp = baseDeltaXp;
    BigDecimal deltaCoins = baseDeltaCoins;
    TaskDifficulty finalDifficulty = (baseDeltaXp > 0 || baseDeltaCoins.compareTo(BigDecimal.ZERO) > 0)
        ? todo.getDifficulty()
        : prevDifficulty;

    int focusedToday = focusRecordPort != null
        ? focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userIdLogado, todo.getId(), today, userZone)
        : 0;
    int relevantMinutes = TaskFocusSnapshotResolver.resolveRelevantFocusMinutes(todo, focusedToday);
    int effectiveXp = Math.max(prevXp, targetReward.xp());
    BigDecimal effectiveCoins = prevCoins.max(targetReward.coins());
    EffortUpgradeEvaluation evaluatedEffort = TaskFocusEffortPolicy.evaluate(
        todo,
        relevantMinutes,
        finalDifficulty,
        nextUnits,
        effectiveXp,
        effectiveCoins,
        false,
        today).orElse(null);

    EffortUpgradeEvaluation effortSuggestion = null;
    EffortUpgradeEvaluation autoUpgradedEffort = null;
    FocusLockScope lockScope = FocusLockScope.NONE;
    if (evaluatedEffort != null && user.isAutoUpgradeEffortOnComplete()) {
      int combinedTargetXp = Math.max(effectiveXp, evaluatedEffort.targetXp());
      BigDecimal combinedTargetCoins = effectiveCoins.max(evaluatedEffort.targetCoins());
      nextUnits = Math.max(nextUnits, evaluatedEffort.suggestedEffortUnits());
      finalDifficulty = evaluatedEffort.suggestedDifficulty();
      deltaXp = Math.max(0, combinedTargetXp - prevXp);
      deltaCoins = combinedTargetCoins
          .subtract(prevCoins)
          .max(BigDecimal.ZERO)
          .setScale(2, java.math.RoundingMode.HALF_UP);
      if (todo.getDifficulty() == null
          || finalDifficulty.ordinal() > todo.getDifficulty().ordinal()) {
        todo.upgradeDifficulty(finalDifficulty);
      }
      autoUpgradedEffort = evaluatedEffort;
      lockScope = FocusLockScope.ALL_FOR_TASK;
    } else {
      effortSuggestion = evaluatedEffort;
    }

    int deltaUnits = Math.max(0, nextUnits - prevUnits);

    User rewardedUser = null;
    UserLevel reachedLevel = null;
    Integer earnedXp = null;
    BigDecimal earnedCoins = null;

    if (deltaXp > 0 || deltaCoins.compareTo(BigDecimal.ZERO) > 0) {
      UserLevel levelBefore = user.getCurrentLevel();
      if (deltaXp > 0) {
        user.addXp(deltaXp);
      }
      if (deltaCoins.compareTo(BigDecimal.ZERO) > 0) {
        user.addCoins(deltaCoins);
      }

      boolean wasHard = prevDifficulty == TaskDifficulty.HARD;
      boolean isNowHard = finalDifficulty == TaskDifficulty.HARD;
      if (user.getStats() != null) {
        user.getStats().recordTaskEffortUpgrade(
            wasHard,
            isNowHard,
            todo.isHardcoreModeEnabled(),
            prevUnits,
            nextUnits);
      }

      TaskGamificationHelper.incrementTodayStreakIfEligible(
          user, userZone, today, transactionPort, focusRecordPort);

      UserLevel levelAfter = user.getCurrentLevel();
      if (levelAfter.ordinal() > levelBefore.ordinal()) {
        reachedLevel = levelAfter;
      }
      userPort.save(user);

      String columnName = TaskGamificationHelper.resolveColumnName(boardColumnPort, todo);
      // Sempre registra nova transação na data de hoje (effortUnitsSnapshot = 0 quando apenas elevação de dificuldade)
      // mantendo histórico diário, ofensiva, estorno do delta e janela de upgrade 100% íntegros.
      TransactionHistory deltaTx = TaskGamificationHelper.buildTodoDeltaTransaction(
          userIdLogado,
          todo,
          deltaXp,
          deltaCoins,
          finalDifficulty,
          deltaUnits,
          columnName,
          clock);
      transactionPort.save(deltaTx);

      todo.recordClaimedReward(
          prevXp + deltaXp,
          prevCoins.add(deltaCoins),
          nextUnits,
          finalDifficulty);
      todo.registerCompletion(now);
      todo.markLastCompletionGrantedReward(true);
      earnedXp = deltaXp;
      earnedCoins = deltaCoins;
      rewardedUser = user;
    } else {
      // Atualiza completedAt para permitir eventual elevação por foco hoje, mas marca que este ciclo não gerou delta
      // (evitando que desmarcar em seguida estorne uma transação de ciclo anterior)
      todo.registerCompletion(now);
      todo.markLastCompletionGrantedReward(false);
    }

    return new IncrementalCompletionOutcome(
        rewardedUser,
        reachedLevel,
        earnedXp,
        earnedCoins,
        focusedToday,
        effortSuggestion,
        autoUpgradedEffort,
        lockScope,
        checklistItemsToSave);
  }

  private ReversalResult revertTaskCompletionIfClaimed(
      Task task,
      User user,
      UUID userIdLogado,
      boolean confirmPartialReversal) {
    ZoneId userZone = user.resolveZoneId(clock.getZone());
    LocalDate today = LocalDate.now(clock.withZone(userZone));

    if (!task.isRewardAlreadyClaimed(today)) {
      return ReversalResult.none(userZone, today);
    }

    // Se o Afazer foi reaberto e reconcluído sem pagar novo delta (ou já sofreu estorno parcial),
    // desmarcar novamente não deve estornar transações de ciclos anteriores.
    if (task instanceof Todo todo && todo.hasIncrementalClaimBaseline() && !todo.isLastCompletionGrantedReward()) {
      return ReversalResult.none(userZone, today);
    }

    TransactionType txType = task instanceof Daily
        ? TransactionType.DAILY_COMPLETED
        : TransactionType.TODO_COMPLETED;
    List<TransactionHistory> latestTxs = transactionPort.findTop2ByUserIdAndReferenceIdAndType(
        userIdLogado, task.getId(), txType);
    if (latestTxs == null || latestTxs.isEmpty()) {
      return ReversalResult.none(userZone, today);
    }

    TransactionHistory latestTx = latestTxs.get(0);
    ZoneId storageZone = clock.getZone();
    LocalDateTime txUserDateTime = latestTx.getCreatedAt() != null
        ? latestTx.getCreatedAt().atZone(storageZone).withZoneSameInstant(userZone).toLocalDateTime()
        : null;
    LocalDate txUserDate = txUserDateTime != null ? txUserDateTime.toLocalDate() : null;

    if (task instanceof Daily daily) {
      LocalDate completedDate = daily.getLastCompletedAt() != null
          ? daily.getLastCompletedAt().toLocalDate()
          : today;
      if (txUserDate == null || txUserDate.isBefore(completedDate)) {
        return ReversalResult.none(userZone, today);
      }
    }

    int xpToRevert = Math.max(0, latestTx.getXpAmount());
    BigDecimal coinsToRevert = latestTx.getGoldAmount()
        .map(amount -> amount.max(BigDecimal.ZERO))
        .orElse(BigDecimal.ZERO);

    UserStats stats = user.getStats();
    if (stats != null && !confirmPartialReversal) {
      TaskReversalCheck reversalCheck = stats.evaluateTaskReversal(xpToRevert, coinsToRevert);
      if (!reversalCheck.canFullyRevert()) {
        throw new PartialReversalConfirmationRequiredException(reversalCheck);
      }
    }

    // Usa o snapshot imutável de dificuldade da conclusão para evitar dessincronização se a tarefa foi editada depois
    TaskDifficulty latestTxDifficulty = latestTx.getDifficultySnapshot().orElse(task.getDifficulty());
    boolean isHard = latestTxDifficulty == TaskDifficulty.HARD;
    boolean isHardcore = task.isHardcoreModeEnabled();
    boolean isIncrementalTodoReversal = task instanceof Todo && latestTxs.size() > 1;

    TaskReversalOutcome outcome;
    int incrementalUnitsToRevert = Math.max(0, latestTx.getEffortUnitsSnapshot().orElse(1));
    if (isIncrementalTodoReversal && task instanceof Todo todo) {
      TransactionHistory priorTx = latestTxs.get(1);
      TaskDifficulty priorDifficulty = priorTx.getDifficultySnapshot()
          .orElse(todo.getClaimedDifficulty().orElse(todo.getDifficulty()));
      boolean wasPriorHard = priorDifficulty == TaskDifficulty.HARD;
      int hardUnitsToRevert = isHard
          ? (wasPriorHard ? incrementalUnitsToRevert : Math.max(1, todo.getClaimedEffortUnits()))
          : 0;
      int hardcoreUnitsToRevert = isHardcore ? incrementalUnitsToRevert : 0;
      outcome = stats != null
          ? stats.revertIncrementalTaskCompletion(
              xpToRevert,
              coinsToRevert,
              incrementalUnitsToRevert,
              hardUnitsToRevert,
              hardcoreUnitsToRevert)
          : new TaskReversalOutcome(0, BigDecimal.ZERO, false);
    } else {
      boolean hasCompletedChecklist = latestTx.getChecklistCompletedSnapshot()
          .orElseGet(() -> TaskGamificationHelper.isChecklistFullyCompleted(task));
      int effortUnits = Math.max(1, latestTx.getEffortUnitsSnapshot().orElse(1));
      boolean wasOnTimeTodo = false;
      if (task instanceof Todo todo && todo.getDueDate().isPresent() && !todo.isPenaltyApplied()) {
        LocalDate completionDate = todo.getCompletedAt() != null
            ? todo.getCompletedAt().toLocalDate()
            : (txUserDate != null ? txUserDate : today);
        wasOnTimeTodo = !todo.isOverdue(completionDate);
      }
      outcome = stats != null
          ? stats.revertTaskCompletion(
              xpToRevert,
              coinsToRevert,
              isHard,
              isHardcore,
              hasCompletedChecklist,
              wasOnTimeTodo,
              effortUnits)
          : new TaskReversalOutcome(0, BigDecimal.ZERO, false);
    }

    if (latestTx.getId() != null) {
      transactionPort.deleteById(latestTx.getId());
    }

    Integer quotaUsedAfterReversal = latestTx.isHardcoreBonusApplied()
        ? (int) Math.max(0L, transactionPort.countHardcoreBonusesOnDate(userIdLogado, today, userZone))
        : null;

    boolean streakReverted = false;
    if (stats != null
        && txUserDate != null
        && txUserDate.equals(today)
        && today.equals(stats.getLastStreakDate())) {
      int remainingCompletedTasksToday = transactionPort.countCompletedTasksToday(userIdLogado, userZone);
      boolean hasQualifiedFocusToday = GlobalStreakSupport.hasQualifiedFocusOnDate(
          userIdLogado, today, userZone, focusRecordPort);
      if (remainingCompletedTasksToday <= 0 && !hasQualifiedFocusToday) {
        streakReverted = stats.revertTodayStreakIncrement(today);
      }
    }

    userPort.save(user);

    FocusUnlockScope unlockScope = FocusUnlockScope.NONE;
    if (task instanceof Todo todo) {
      if (outcome.fullyReverted()) {
        if (isIncrementalTodoReversal) {
          TransactionHistory priorTx = latestTxs.get(1);
          LocalDateTime priorCompletedAt = priorTx.getCreatedAt() != null
              ? priorTx.getCreatedAt().atZone(storageZone).withZoneSameInstant(userZone).toLocalDateTime()
              : null;
          TaskDifficulty priorDifficulty = priorTx.getDifficultySnapshot()
              .orElse(todo.getClaimedDifficulty().orElse(todo.getDifficulty()));
          todo.revertIncrementalClaim(
              xpToRevert,
              coinsToRevert,
              incrementalUnitsToRevert,
              priorDifficulty,
              priorCompletedAt);
          unlockScope = FocusUnlockScope.ON_REVERSED_DATE;
        } else {
          todo.clearCompletion();
          unlockScope = FocusUnlockScope.ALL_FOR_TASK;
        }
      } else {
        todo.markLastCompletionGrantedReward(false);
      }
    } else if (task instanceof Daily daily) {
      LocalDateTime previousCompletedAt = null;
      if (latestTxs.size() > 1 && latestTxs.get(1).getCreatedAt() != null) {
        previousCompletedAt = latestTxs.get(1).getCreatedAt()
            .atZone(storageZone)
            .withZoneSameInstant(userZone)
            .toLocalDateTime();
      }
      daily.revertCompletion(previousCompletedAt, outcome.fullyReverted());
      if (outcome.fullyReverted()) {
        unlockScope = FocusUnlockScope.ON_REVERSED_DATE;
      }
    }

    return new ReversalResult(
        true,
        !outcome.fullyReverted(),
        outcome.xpReverted(),
        outcome.coinsReverted(),
        streakReverted,
        unlockScope,
        txUserDate,
        userZone,
        today,
        quotaUsedAfterReversal);
  }
}
