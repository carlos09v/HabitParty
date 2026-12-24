package com.habitparty.application.usecases.admin;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.AdminAuditLogRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.achievement.GetUserRetrospectiveUseCase;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.focus.FocusRewardRecalculationPlanner;
import com.habitparty.core.domain.entities.focus.FocusRewardRecalculationPlanner.RecordAdjustment;
import com.habitparty.core.domain.entities.focus.FocusRewardRecalculationPlanner.UserRecalculationPlan;
import com.habitparty.core.domain.enums.UserLevel;

/**
 * Recalcula sob demanda sessões produtivas de foco existentes com a calculadora atual,
 * aplicando apenas acréscimos positivos em focus_records, transaction_history e user_stats,
 * além de alinhar transaction_history.created_at de registros FOCUS_COMPLETED com end_time.
 */
@Service
public class RecalculateFocusRewardsUseCase {

  private static final int USER_BATCH_SIZE = 200;

  public record RecalculationResult(
      boolean dryRun,
      long recordsTimestampSynced,
      long recordsRewardUpgraded,
      long usersAffected,
      int totalXpAdded,
      BigDecimal totalCoinsAdded) {}

  private final UserRepository userRepository;
  private final FocusRecordRepository focusRecordRepository;
  private final TransactionHistoryRepository transactionHistoryRepository;
  private final AtomicBoolean running = new AtomicBoolean(false);
  private EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private AdminAuditLogRepository adminAuditLogRepository;
  private GetUserRetrospectiveUseCase getUserRetrospectiveUseCase;
  private TransactionOperations transactionOperations;
  private Clock clock = Clock.systemDefaultZone();

  @Autowired
  public RecalculateFocusRewardsUseCase(
      UserRepository userRepository,
      FocusRecordRepository focusRecordRepository,
      TransactionHistoryRepository transactionHistoryRepository) {
    this.userRepository = userRepository;
    this.focusRecordRepository = focusRecordRepository;
    this.transactionHistoryRepository = transactionHistoryRepository;
  }

  @Autowired(required = false)
  public void setEvaluateUserAchievementsUseCase(
      EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    if (clock != null) {
      this.clock = clock;
    }
  }

  @Autowired(required = false)
  public void setAdminAuditLogRepository(@Nullable AdminAuditLogRepository adminAuditLogRepository) {
    this.adminAuditLogRepository = adminAuditLogRepository;
  }

  @Autowired(required = false)
  public void setGetUserRetrospectiveUseCase(@Nullable GetUserRetrospectiveUseCase getUserRetrospectiveUseCase) {
    this.getUserRetrospectiveUseCase = getUserRetrospectiveUseCase;
  }

  public RecalculationResult execute(boolean dryRun) {
    return execute(dryRun, null);
  }

  public RecalculationResult execute(boolean dryRun, @Nullable UUID actorAdminId) {
    if (!dryRun && !running.compareAndSet(false, true)) {
      throw new com.habitparty.core.exceptions.DomainValidationException(
          "Já existe um recálculo de recompensas de foco em andamento. Aguarde a conclusão.");
    }
    try {
      RecalculationResult result = doExecute(dryRun);
      if (!dryRun && adminAuditLogRepository != null && actorAdminId != null) {
        String summary = String.format(
            "timestampsSynced=%d,recordsUpgraded=%d,usersAffected=%d,xpAdded=%d,coinsAdded=%s",
            result.recordsTimestampSynced(),
            result.recordsRewardUpgraded(),
            result.usersAffected(),
            result.totalXpAdded(),
            result.totalCoinsAdded().toPlainString());
        adminAuditLogRepository.record(
            actorAdminId,
            null,
            "FOCUS_REWARDS_RECALCULATED",
            null,
            summary.length() > 255 ? summary.substring(0, 255) : summary,
            Instant.now(clock));
      }
      return result;
    } finally {
      if (!dryRun) {
        running.set(false);
      }
    }
  }

  private <T> T runInShortTransaction(Supplier<T> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }

  private RecalculationResult doExecute(boolean dryRun) {
    long timestampsSynced = dryRun
        ? transactionHistoryRepository.countMismatchedFocusCompletedTimestamps()
        : runInShortTransaction(transactionHistoryRepository::syncFocusCompletedTimestamps);

    long recordsUpgraded = 0L;
    long usersAffected = 0L;
    int totalXpAdded = 0;
    BigDecimal totalCoinsAdded = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    // Nunca faz fallback para userRepository.findAll() (evita carregar toda a tabela users na heap)
    List<UUID> productiveUserIds = focusRecordRepository.findDistinctProductiveUserIds();
    if (productiveUserIds == null || productiveUserIds.isEmpty()) {
      if (!dryRun && timestampsSynced > 0 && getUserRetrospectiveUseCase != null) {
        getUserRetrospectiveUseCase.invalidateAllCaches();
      }
      return new RecalculationResult(
          dryRun, timestampsSynced, 0L, 0L, 0, totalCoinsAdded);
    }

    ZoneId storageZone = clock.getZone();

    record BatchTotals(
        long recordsUpgraded,
        long usersAffected,
        int xpAdded,
        BigDecimal coinsAdded,
        List<UUID> affectedUserIds) {}

    List<UUID> allAffectedUserIds = new ArrayList<>();

    for (int start = 0; start < productiveUserIds.size(); start += USER_BATCH_SIZE) {
      List<UUID> idSlice = productiveUserIds.subList(
          start, Math.min(start + USER_BATCH_SIZE, productiveUserIds.size()));
      BatchTotals totals = runInShortTransaction(() -> {
        long batchRecordsUpgraded = 0L;
        long batchUsersAffected = 0L;
        int batchXpAdded = 0;
        BigDecimal batchCoinsAdded = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        // Lock pessimista por micro-lote (dryRun=false) evita duplicação concorrente sem transação monolítica
        List<User> users = dryRun
            ? userRepository.findAllByIds(idSlice)
            : userRepository.findAllByIdsForUpdate(idSlice);
        if (users == null || users.isEmpty()) {
          return new BatchTotals(0L, 0L, 0, batchCoinsAdded, List.of());
        }

        Map<UUID, List<FocusRecord>> recordsByUserId = loadRecordsByUserId(idSlice);
        List<User> dirtyUsers = new ArrayList<>();
        List<User> usersForAchievementEval = new ArrayList<>();
        Map<UUID, UserLevel> reachedLevelByUserId = new HashMap<>();

        for (User user : users) {
          if (user == null || user.getId() == null) {
            continue;
          }
          List<FocusRecord> records = recordsByUserId != null
              ? recordsByUserId.getOrDefault(user.getId(), List.of())
              : focusRecordRepository.findAllByUserId(user.getId());
          if (records == null || records.isEmpty()) {
            continue;
          }

          ZoneId userZone = user.resolveZoneId(storageZone);
          UserRecalculationPlan plan = FocusRewardRecalculationPlanner.planForUser(
              records, userZone, storageZone);
          if (!plan.hasChanges()) {
            continue;
          }

          batchUsersAffected++;
          batchRecordsUpgraded += plan.adjustments().size();
          batchXpAdded += plan.totalXpDelta();
          batchCoinsAdded = batchCoinsAdded.add(plan.totalCoinsDelta()).setScale(2, RoundingMode.HALF_UP);

          if (dryRun) {
            continue;
          }

          for (RecordAdjustment adj : plan.adjustments()) {
            focusRecordRepository.updateFocusRewards(adj.recordId(), adj.newXp(), adj.newCoins());
            transactionHistoryRepository.updateFocusRewardSnapshot(
                adj.recordId(), user.getId(), adj.newXp(), adj.newCoins());
          }

          UserLevel levelBefore = user.getCurrentLevel();
          if (plan.totalXpDelta() > 0) {
            user.addXp(plan.totalXpDelta());
          }
          if (plan.totalCoinsDelta().compareTo(BigDecimal.ZERO) > 0) {
            user.addCoins(plan.totalCoinsDelta());
          }
          UserLevel levelAfter = user.getCurrentLevel();
          dirtyUsers.add(user);
          usersForAchievementEval.add(user);
          if (levelAfter.ordinal() > levelBefore.ordinal()) {
            reachedLevelByUserId.put(user.getId(), levelAfter);
          }
        }

        if (!dryRun && !dirtyUsers.isEmpty()) {
          if (dirtyUsers.size() == 1) {
            userRepository.save(dirtyUsers.get(0));
          } else {
            userRepository.saveAll(dirtyUsers);
          }
          if (evaluateUserAchievementsUseCase != null) {
            for (User updatedUser : usersForAchievementEval) {
              evaluateUserAchievementsUseCase.execute(updatedUser);
              UserLevel reached = reachedLevelByUserId.get(updatedUser.getId());
              if (reached != null) {
                evaluateUserAchievementsUseCase.notifyLevelMilestoneIfReached(updatedUser.getId(), reached);
              }
            }
          }
        }

        List<UUID> batchAffectedIds = dirtyUsers.stream().map(User::getId).toList();
        return new BatchTotals(
            batchRecordsUpgraded, batchUsersAffected, batchXpAdded, batchCoinsAdded, batchAffectedIds);
      });

      if (totals != null) {
        recordsUpgraded += totals.recordsUpgraded();
        usersAffected += totals.usersAffected();
        totalXpAdded += totals.xpAdded();
        totalCoinsAdded = totalCoinsAdded.add(totals.coinsAdded()).setScale(2, RoundingMode.HALF_UP);
        if (!dryRun && !totals.affectedUserIds().isEmpty()) {
          allAffectedUserIds.addAll(totals.affectedUserIds());
        }
      }
    }

    if (!dryRun && getUserRetrospectiveUseCase != null) {
      if (timestampsSynced > 0) {
        getUserRetrospectiveUseCase.invalidateAllCaches();
      } else {
        for (UUID affectedId : allAffectedUserIds) {
          getUserRetrospectiveUseCase.invalidateUserCache(affectedId);
        }
      }
    }

    return new RecalculationResult(
        dryRun,
        timestampsSynced,
        recordsUpgraded,
        usersAffected,
        totalXpAdded,
        totalCoinsAdded);
  }

  private Map<UUID, List<FocusRecord>> loadRecordsByUserId(List<UUID> userIds) {
    return focusRecordRepository.findAllProductiveByUserIds(userIds)
        .map(allRecords -> {
          Map<UUID, List<FocusRecord>> grouped = new HashMap<>(userIds.size());
          for (FocusRecord rec : allRecords) {
            if (rec != null && rec.getUserId() != null) {
              grouped.computeIfAbsent(rec.getUserId(), k -> new ArrayList<>()).add(rec);
            }
          }
          return grouped;
        })
        .orElse(null);
  }
}
