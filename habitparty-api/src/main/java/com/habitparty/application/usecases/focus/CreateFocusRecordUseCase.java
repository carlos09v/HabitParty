package com.habitparty.application.usecases.focus;

import java.math.BigDecimal;
import java.time.Clock;

import com.habitparty.application.usecases.task.DailyResetUseCase;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.user.GlobalStreakSupport;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserStats;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.focus.FocusReward;
import com.habitparty.core.domain.entities.focus.FocusRewardCalculator;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class CreateFocusRecordUseCase {
  private final FocusRecordRepository port;
  private final InventoryItemRepository inventoryItemPort;
  private final FocusActivityRepository focusActivityPort;
  private final TransactionHistoryRepository transactionHistoryPort;
  private final UserRepository userPort;
  private TaskRepository taskPort;
  private BoardColumnRepository boardColumnPort;
  private RewardQueueItemRepository queuePort;
  private EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private Clock clock = Clock.systemUTC();
  private DailyResetUseCase dailyResetUseCase;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private TransactionOperations transactionOperations;

  public CreateFocusRecordUseCase(
      FocusRecordRepository port,
      InventoryItemRepository inventoryItemPort,
      FocusActivityRepository focusActivityPort,
      TransactionHistoryRepository transactionHistoryPort,
      UserRepository userPort) {
    this.port = port;
    this.inventoryItemPort = inventoryItemPort;
    this.focusActivityPort = focusActivityPort;
    this.transactionHistoryPort = transactionHistoryPort;
    this.userPort = userPort;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    if (clock != null) {
      this.clock = clock;
    }
  }

  @Autowired(required = false)
  public void setDailyResetUseCase(DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  @Autowired(required = false)
  public void setTaskPort(TaskRepository taskPort) {
    this.taskPort = taskPort;
  }

  @Autowired(required = false)
  public void setBoardColumnPort(BoardColumnRepository boardColumnPort) {
    this.boardColumnPort = boardColumnPort;
  }

  @Autowired(required = false)
  public void setQueuePort(RewardQueueItemRepository queuePort) {
    this.queuePort = queuePort;
  }

  @Autowired(required = false)
  public void setEvaluateUserAchievementsUseCase(EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
  }

  @Autowired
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

  public FocusRecord execute(UUID userIdLogado, CreateFocusRecordCommand command) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }
    return executeInTransaction(() -> executeUnderTransaction(userIdLogado, command));
  }

  private FocusRecord executeUnderTransaction(UUID userIdLogado, CreateFocusRecordCommand command) {

    // 1. Instancia o registro preliminar para validações de domínio (datas, ownership, exclusividade)
    FocusRecord record = new FocusRecord(
        null,
        userIdLogado,
        command.focusActivityId(),
        command.inventoryItemId(),
        command.taskId(),
        null,
        command.notes(),
        command.startTime(),
        command.endTime(),
        command.recordType(),
        command.completedPomos(),
        command.pomoTargetMinutes(),
        0,
        BigDecimal.ZERO);

    // 2. Adquire lock exclusivo no usuário antes de carregar Task/InventoryItem/resumos diários,
    // preservando ordem canônica User -> Task / InventoryItem e evitando corridas em XP, moedas,
    // soft cap diário e métricas acumuladas de foco na tarefa.
    User loadedUser = userPort != null
        ? userPort.findByIdForUpdate(userIdLogado).orElse(null)
        : null;

    Task loadedTask = null;
    String taskNameSnapshot = null;
    if (command.taskId() != null && taskPort != null) {
      loadedTask = FocusRecordSupport.loadAndValidateLinkedTask(
          userIdLogado,
          command.taskId(),
          taskPort,
          workspaceWriteGuard,
          "Repositório de tarefas não disponível para vincular tarefa.");
      taskNameSnapshot = loadedTask.getName();
    }

    FocusActivity loadedActivity = null;

    // Se for uma atividade personalizada, valida posse e se a atividade está ativa no plano (máx. 4 ativas no Free)
    if (command.focusActivityId() != null) {
      loadedActivity = focusActivityPort.findById(command.focusActivityId())
          .orElseThrow(() -> new ResourceNotFoundException("Atividade de foco não encontrada."));
      loadedActivity.validateOwnership(userIdLogado);

      if (loadedUser == null) {
        throw new ResourceNotFoundException("Usuário não encontrado.");
      }

      FocusRecordSupport.validateFreePlanActivityAccess(
          userIdLogado, command.focusActivityId(), loadedUser, focusActivityPort);
    }

    // 3. Se for o uso de uma recompensa (mochila), aplica a lógica de inventário (NUNCA gera XP ou Gold)
    if (record.getInventoryItemId().isPresent()) {
      UUID itemId = record.getInventoryItemId().get();

      InventoryItem item = inventoryItemPort.findByIdForUpdate(itemId)
          .orElseThrow(() -> new ResourceNotFoundException("Item de inventário não encontrado."));
      item.validateOwnership(userIdLogado);

      ZoneId itemUserZone = FocusRecordSupport.resolveUserZone(loadedUser);
      FocusRecordSupport.ResolvedFocusTimeWindow resolvedItemWindow = FocusRecordSupport.resolveTimeWindow(
          record.getStartTime(),
          record.getEndTime(),
          itemUserZone,
          clock,
          command.anchorToServerTime());
      LocalDateTime serverStartTime = resolvedItemWindow.serverStartTime();
      LocalDateTime serverEndTime = resolvedItemWindow.serverEndTime();

      long secondsSpent = resolvedItemWindow.durationSeconds();
      int secondsBefore = item.getRemainingSeconds().orElse(0);
      if (secondsSpent > 0) {
        item.deductSeconds((int) secondsSpent);
      }
      int secondsAfter = item.getRemainingSeconds().orElse(0);

      boolean isTimeBasedCoupon = item.getRemainingSeconds().isPresent();
      boolean autoConsumed = command.autoConsumeOnDepletion()
          && isTimeBasedCoupon
          && secondsAfter <= 1
          && item.getStatus() == InventoryItemStatus.IN_FOCUS;
      if (autoConsumed) {
        item.consume();
        item.setResolvedAt(serverEndTime);
        secondsAfter = 0;
      }

      boolean needsOriginalDurationBackfill = autoConsumed && item.getOriginalDurationSeconds().isEmpty();
      if (!needsOriginalDurationBackfill) {
        inventoryItemPort.save(item);
      }
      com.habitparty.core.domain.entities.reward.RewardQueueItem ownedQueueItem =
          FocusRecordSupport.loadOwnedQueueItem(item, userIdLogado, queuePort).orElse(null);
      FocusRecord serverInventoryRecord = FocusRecordSupport.attachTrackableQueueSnapshot(
          new FocusRecord(
              record.getId(),
              record.getUserId(),
              null,
              itemId,
              command.taskId(),
              taskNameSnapshot,
              record.getNotes().orElse(null),
              serverStartTime,
              serverEndTime,
              record.getRecordType().orElse(null),
              record.getCompletedPomos().orElse(null),
              0,
              BigDecimal.ZERO),
          ownedQueueItem,
          userIdLogado);
      FocusRecord savedInventoryRecord = port.save(serverInventoryRecord);

      if (autoConsumed && (transactionHistoryPort != null || needsOriginalDurationBackfill)) {
        java.util.List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
            item.getId(), savedInventoryRecord, port);
        if (needsOriginalDurationBackfill) {
          FocusRecordSupport.ensureOriginalDurationSeconds(
              item, itemRecords, (int) Math.max(0L, secondsBefore));
          inventoryItemPort.save(item);
        }
        if (transactionHistoryPort != null) {
          String consolidatedNotes = FocusRecordSupport.consolidateInventoryNotes(itemRecords);
          Integer consumedDurationMinutes = FocusRecordSupport.resolveConsumedDurationMinutes(
              item, itemRecords, (int) Math.max(0L, secondsSpent));
          TransactionHistory consumedTransaction = FocusRecordSupport.buildItemConsumedTransaction(
              userIdLogado,
              item,
              consolidatedNotes,
              consumedDurationMinutes,
              serverEndTime);
          transactionHistoryPort.save(consumedTransaction);
        }
      }

      // Cupom de tempo esgotado nesta sessão (saldo cruzou para <= 1s): conta para a conquista "Alquimista do Tempo"
      FocusRecordSupport.evaluateCouponDepletionAchievement(
          userIdLogado,
          item,
          secondsBefore,
          secondsAfter,
          loadedUser,
          userPort,
          evaluateUserAchievementsUseCase);

      FocusRecord enrichedInventoryRecord = savedInventoryRecord.withInventoryItemMetadata(
          item.getNameSnapshot(),
          item.getIconSnapshot().orElse(null),
          item.getStatus());

      if (!autoConsumed) {
        return enrichedInventoryRecord;
      }
      return FocusRecordSupport.attachPendingQueueMetadataIfAutoConsumed(
          enrichedInventoryRecord.withInventoryItemConsumed(true),
          true,
          item,
          ownedQueueItem,
          queuePort != null);
    }

    // 4. Atividade produtiva ou foco livre: calcula recompensas matemáticas calibradas
    ZoneId userZone = FocusRecordSupport.resolveUserZone(loadedUser);
    FocusRecordSupport.ResolvedFocusTimeWindow resolvedWindow = FocusRecordSupport.resolveTimeWindow(
        record.getStartTime(),
        record.getEndTime(),
        userZone,
        clock,
        command.anchorToServerTime());
    LocalDateTime userStartTime = resolvedWindow.userStartTime();
    LocalDateTime userEndTime = resolvedWindow.userEndTime();
    LocalDateTime serverStartTime = resolvedWindow.serverStartTime();
    LocalDateTime serverEndTime = resolvedWindow.serverEndTime();
    if (!command.anchorToServerTime()) {
      FocusRecordSupport.validateManualRetroactiveLimits(userStartTime, userEndTime, userZone, clock);
    }
    FocusRecordSupport.validateNoProductiveOverlap(userIdLogado, serverStartTime, serverEndTime, null, port);
    LocalDate targetDate = userEndTime.toLocalDate();
    int priorMinutesOnTargetDate = port.sumFocusMinutesOnDate(userIdLogado, targetDate, userZone);
    FocusRecord rewardInputRecord = new FocusRecord(
        record.getId(),
        record.getUserId(),
        command.focusActivityId(),
        null,
        command.taskId(),
        taskNameSnapshot,
        record.getNotes().orElse(null),
        serverStartTime,
        serverEndTime,
        record.getRecordType().orElse(null),
        record.getCompletedPomos().orElse(null),
        record.getPomoTargetMinutes().orElse(null),
        0,
        BigDecimal.ZERO);
    FocusReward reward = FocusRewardCalculator.calculate(rewardInputRecord, priorMinutesOnTargetDate);

    LocalDate userToday = LocalDate.now(clock.withZone(userZone));
    boolean isTodayFocus = targetDate.equals(userToday);
    int priorProductiveMinutesToday = isTodayFocus
        ? port.sumProductiveFocusMinutesOnDate(userIdLogado, userToday, userZone)
        : 0;

    // Cria o registro definitivo com os ganhos de XP e moedas persistidos em referência canônica do servidor
    FocusRecord recordWithRewards = new FocusRecord(
        record.getId(),
        record.getUserId(),
        command.focusActivityId(),
        null,
        command.taskId(),
        taskNameSnapshot,
        record.getNotes().orElse(null),
        serverStartTime,
        serverEndTime,
        record.getRecordType().orElse(null),
        record.getCompletedPomos().orElse(null),
        record.getPomoTargetMinutes().orElse(null),
        reward.xp(),
        reward.coins());

    FocusRecord savedRecord = port.save(recordWithRewards);

    // 3.1. Se houver Tarefa vinculada, acumula os minutos e ciclos de foco na Task
    if (loadedTask != null && taskPort != null) {
      int durationMins = Math.max(0, savedRecord.getDurationMinutes());
      int pomos = savedRecord.getCompletedPomos().orElse(0);
      if (durationMins > 0 || pomos > 0) {
        loadedTask.addFocusSession(durationMins, pomos);
        taskPort.save(loadedTask);
      }
    }

    // 4. Credita XP, moedas, estatísticas de foco e ofensiva global (reutilizando loadedUser se já carregado).
    // Sessões >= MIN_FOCUS_MINUTES_FOR_STATS mantêm estatísticas e conquistas mesmo após o soft cap diário de XP/moedas.
    long focusDurationMinutes = Math.max(0L, resolvedWindow.durationSeconds() / 60L);
    boolean hasCurrencyRewards = reward.xp() > 0 || reward.coins().compareTo(BigDecimal.ZERO) > 0;
    boolean qualifiesForFocusStats = focusDurationMinutes >= UserStats.MIN_FOCUS_MINUTES_FOR_STATS;
    boolean alreadyEarnedStreakToday = loadedUser != null && userToday.equals(loadedUser.getLastStreakDate());
    boolean justReachedStreakFocusTarget = isTodayFocus
        && !alreadyEarnedStreakToday
        && focusDurationMinutes > 0
        && priorProductiveMinutesToday < FocusRewardCalculator.MIN_DAILY_STREAK_FOCUS_MINUTES
        && priorProductiveMinutesToday + (int) focusDurationMinutes
            >= FocusRewardCalculator.MIN_DAILY_STREAK_FOCUS_MINUTES
        && (transactionHistoryPort == null
            || transactionHistoryPort.countCompletedTasksToday(userIdLogado, userZone) == 0);

    if (hasCurrencyRewards || qualifiesForFocusStats || justReachedStreakFocusTarget) {
      User user = loadedUser;
      if (user == null) {
        throw new ResourceNotFoundException("Usuário não encontrado.");
      }
      UserLevel levelBefore = user.getCurrentLevel();
      if (reward.xp() > 0) {
        user.addXp(reward.xp());
      }
      if (reward.coins().compareTo(BigDecimal.ZERO) > 0) {
        user.addCoins(reward.coins());
      }
      UserLevel levelAfter = user.getCurrentLevel();
      UserLevel reachedLevel = levelAfter.ordinal() > levelBefore.ordinal() ? levelAfter : null;
      int completedPomos = savedRecord.getCompletedPomos().orElse(0);
      int creditedPomos = completedPomos;
      Integer pomoTarget = savedRecord.getPomoTargetMinutes().orElse(null);
      if (pomoTarget != null && pomoTarget > 0 && completedPomos > 0
          && (long) completedPomos * pomoTarget > focusDurationMinutes + 1) {
        creditedPomos = (int) Math.min(completedPomos, (focusDurationMinutes + 1) / pomoTarget);
      }
      if (user.getStats() != null && qualifiesForFocusStats) {
        user.getStats().recordFocusCompleted((int) focusDurationMinutes, creditedPomos);
        user.getStats().recordFocusTimeOfDay(
            userStartTime, userEndTime, (int) focusDurationMinutes);
        if (savedRecord.getFocusActivityId().isPresent()) {
          FocusActivity targetActivity = loadedActivity != null
              ? loadedActivity
              : focusActivityPort.findById(savedRecord.getFocusActivityId().get()).orElse(null);
          int activityTargetMinutes = targetActivity != null
              ? targetActivity.getPomoDurationMinutes().orElse(25)
              : 25;
          if (creditedPomos >= 1 || focusDurationMinutes >= activityTargetMinutes) {
            user.getStats().recordActivityGoalMet();
          }
        }
      }
      if (justReachedStreakFocusTarget) {
        GlobalStreakSupport.incrementTodayStreakIfYesterdayVerified(
            user, userZone, userToday, transactionHistoryPort, port);
      }
      userPort.save(user);
      if (evaluateUserAchievementsUseCase != null) {
        evaluateUserAchievementsUseCase.execute(user);
        if (reachedLevel != null) {
          evaluateUserAchievementsUseCase.notifyLevelMilestoneIfReached(user.getId(), reachedLevel);
        }
      }
    }

    // 5. Registra a transação no extrato financeiro apenas quando houver impacto econômico (XP ou moedas > 0),
    // evitando poluir o Histórico com sessões curtas (< 10 min) ou pós-teto diário (8h) que já vivem em focus_records.
    if (hasCurrencyRewards && transactionHistoryPort != null) {
      FocusActivity transactionActivity = loadedActivity;
      if (transactionActivity == null && savedRecord.getFocusActivityId().isPresent()) {
        transactionActivity = focusActivityPort.findById(savedRecord.getFocusActivityId().get())
            .orElseThrow(() -> new ResourceNotFoundException("Atividade de foco não encontrada."));
        transactionActivity.validateOwnership(userIdLogado);
      }

      FocusRecordTransactionSupport.FocusTransactionSnapshot snapshot =
          FocusRecordTransactionSupport.buildSnapshot(savedRecord, transactionActivity, loadedTask, boardColumnPort);

      TransactionHistory transaction = TransactionHistory.builder()
          .userId(userIdLogado)
          .referenceId(savedRecord.getId())
          .goldAmount(reward.coins())
          .xpAmount(reward.xp())
          .transactionType(TransactionType.FOCUS_COMPLETED)
          .nameSnapshot(snapshot.nameSnapshot())
          .iconSnapshot(snapshot.iconSnapshot())
          .difficultySnapshot(snapshot.difficultySnapshot())
          .tagsSnapshot(snapshot.tagsSnapshot())
          .columnNameSnapshot(snapshot.columnNameSnapshot())
          .descriptionSnapshot(snapshot.descriptionSnapshot())
          .durationMinutesSnapshot(snapshot.durationMinutesSnapshot())
          .createdAt(savedRecord.getEndTime())
          .build();

      transactionHistoryPort.save(transaction);
    }

    return savedRecord;
  }
}