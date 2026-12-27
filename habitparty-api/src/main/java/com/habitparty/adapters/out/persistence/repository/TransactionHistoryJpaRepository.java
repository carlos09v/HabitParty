package com.habitparty.adapters.out.persistence.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.habitparty.adapters.out.persistence.entities.TransactionHistoryJpaEntity;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

public interface TransactionHistoryJpaRepository
    extends JpaRepository<TransactionHistoryJpaEntity, UUID>, JpaSpecificationExecutor<TransactionHistoryJpaEntity> {

  long countByUserIdAndTransactionTypeInAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
      UUID userId,
      List<TransactionType> types,
      LocalDateTime startInclusive,
      LocalDateTime endExclusive);

  boolean existsByUserIdAndTransactionTypeInAndCreatedAtGreaterThanEqual(
      UUID userId,
      List<TransactionType> types,
      LocalDateTime since);

  @Query("""
      SELECT t.userId, MAX(t.createdAt) FROM TransactionHistoryJpaEntity t
      WHERE t.userId IN :userIds
        AND t.transactionType IN :types
        AND t.createdAt >= :since
      GROUP BY t.userId
      """)
  List<Object[]> findLastCompletedTaskAtByUserIds(
      @Param("userIds") Collection<UUID> userIds,
      @Param("types") Collection<TransactionType> types,
      @Param("since") LocalDateTime since);

  @Query("""
      SELECT MAX(t.createdAt) FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType IN :types
      """)
  LocalDateTime findLatestCreatedAtByUserIdAndTypes(
      @Param("userId") UUID userId,
      @Param("types") Collection<TransactionType> types);

  List<TransactionHistoryJpaEntity> findTop2ByUserIdAndReferenceIdAndTransactionTypeOrderByCreatedAtDesc(
      UUID userId, UUID referenceId, TransactionType transactionType);

  List<TransactionHistoryJpaEntity> findAllByUserIdAndReferenceIdAndTransactionType(
      UUID userId, UUID referenceId, TransactionType transactionType);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE TransactionHistoryJpaEntity t SET t.hiddenFromHistory = true, t.hiddenAt = :hiddenAt WHERE t.id = :id AND t.userId = :userId AND t.hiddenFromHistory = false")
  int hideByIdAndUserId(@Param("id") UUID id, @Param("userId") UUID userId, @Param("hiddenAt") LocalDateTime hiddenAt);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE TransactionHistoryJpaEntity t SET t.hiddenFromHistory = true, t.hiddenAt = :hiddenAt WHERE t.id IN :ids AND t.userId = :userId AND t.hiddenFromHistory = false")
  int hideAllByIdInAndUserId(@Param("ids") List<UUID> ids, @Param("userId") UUID userId, @Param("hiddenAt") LocalDateTime hiddenAt);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE TransactionHistoryJpaEntity t SET t.hiddenFromHistory = false, t.hiddenAt = null, t.nameSnapshot = t.nameSnapshot WHERE t.id IN :ids AND t.userId = :userId AND t.hiddenFromHistory = true")
  int restoreAllByIdInAndUserId(@Param("ids") List<UUID> ids, @Param("userId") UUID userId);

  @Query("""
      SELECT t.id
      FROM TransactionHistoryJpaEntity t
      WHERE t.hiddenFromHistory = true
        AND t.hiddenAt IS NOT NULL
        AND t.hiddenAt < :hiddenBefore
        AND (
          t.transactionType IN :purgeableTypes
          OR (
            t.transactionType = com.habitparty.core.domain.enums.TransactionType.DEBT_PAID
            AND (
              t.reversedAt IS NOT NULL
              OR t.referenceId IS NULL
              OR NOT EXISTS (SELECT 1 FROM RewardJpaEntity r WHERE r.id = t.referenceId)
            )
          )
        )
      ORDER BY t.hiddenAt ASC, t.id ASC
      """)
  List<UUID> findPurgeableHiddenIds(
      @Param("purgeableTypes") Collection<TransactionType> purgeableTypes,
      @Param("hiddenBefore") LocalDateTime hiddenBefore,
      Pageable pageable);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM TransactionHistoryJpaEntity t WHERE t.id IN :ids AND t.hiddenFromHistory = true AND t.hiddenAt IS NOT NULL")
  int deleteAllByIds(@Param("ids") Collection<UUID> ids);

  @Query("""
      SELECT t.id
      FROM TransactionHistoryJpaEntity t
      WHERE t.hiddenFromHistory = true
        AND t.hiddenAt IS NOT NULL
        AND t.hiddenAt < :hiddenBefore
        AND t.transactionType IN :retentionTypes
      ORDER BY t.hiddenAt ASC, t.id ASC
      """)
  List<UUID> findScrubbableHiddenIds(
      @Param("retentionTypes") Collection<TransactionType> retentionTypes,
      @Param("hiddenBefore") LocalDateTime hiddenBefore,
      Pageable pageable);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity t
      SET t.descriptionSnapshot = null,
          t.tagsSnapshot = null,
          t.searchText = null,
          t.tagsSearch = null,
          t.reversalSnapshot = null,
          t.columnNameSnapshot = null,
          t.iconSnapshot = null,
          t.hiddenAt = null
      WHERE t.id IN :ids
        AND t.hiddenFromHistory = true
        AND t.hiddenAt IS NOT NULL
      """)
  int scrubHiddenRecordsByIds(@Param("ids") Collection<UUID> ids);

  @Query("""
      SELECT t.id
      FROM TransactionHistoryJpaEntity t
      WHERE t.reversalSnapshot IS NOT NULL
        AND t.reversedAt IS NOT NULL
        AND t.createdAt < :createdBefore
      ORDER BY t.createdAt ASC, t.id ASC
      """)
  List<UUID> findReversedIdsWithReversalSnapshot(
      @Param("createdBefore") LocalDateTime createdBefore,
      Pageable pageable);

  @Query("""
      SELECT t.id, t.reversalSnapshot, t.createdAt
      FROM TransactionHistoryJpaEntity t
      WHERE t.reversalSnapshot IS NOT NULL
        AND t.reversedAt IS NULL
        AND t.transactionType = com.habitparty.core.domain.enums.TransactionType.REWARD_BOUGHT
        AND t.createdAt < :createdBefore
        AND (
          :cursorCreatedAt IS NULL
          OR t.createdAt > :cursorCreatedAt
          OR (t.createdAt = :cursorCreatedAt AND t.id > :cursorId)
        )
      ORDER BY t.createdAt ASC, t.id ASC
      """)
  List<Object[]> findActiveRewardBoughtReversalCandidates(
      @Param("createdBefore") LocalDateTime createdBefore,
      @Param("cursorCreatedAt") LocalDateTime cursorCreatedAt,
      @Param("cursorId") UUID cursorId,
      Pageable pageable);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE TransactionHistoryJpaEntity t SET t.reversalSnapshot = null WHERE t.id IN :ids AND t.reversalSnapshot IS NOT NULL")
  int clearReversalSnapshotByIds(@Param("ids") Collection<UUID> ids);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM TransactionHistoryJpaEntity t WHERE t.userId = :userId")
  void deleteAllByUserId(@Param("userId") UUID userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM TransactionHistoryJpaEntity t WHERE t.id IN :ids AND t.userId = :userId")
  int deleteAllByIdInAndUserId(@Param("ids") List<UUID> ids, @Param("userId") UUID userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM TransactionHistoryJpaEntity t WHERE t.referenceId IN :referenceIds AND t.userId = :userId")
  int deleteAllByReferenceIdInAndUserId(@Param("referenceIds") List<UUID> referenceIds, @Param("userId") UUID userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      DELETE FROM TransactionHistoryJpaEntity t
      WHERE t.referenceId = :referenceId
        AND t.userId = :userId
        AND t.transactionType = :transactionType
      """)
  int deleteAllByReferenceIdAndUserIdAndTransactionType(
      @Param("referenceId") UUID referenceId,
      @Param("userId") UUID userId,
      @Param("transactionType") TransactionType transactionType);

  boolean existsByReferenceIdAndUserIdAndHiddenFromHistoryFalse(UUID referenceId, UUID userId);

  boolean existsByReferenceIdInAndUserIdAndHiddenFromHistoryFalse(Collection<UUID> referenceIds, UUID userId);

  @Query("""
      SELECT EXTRACT(YEAR FROM t.createdAt),
             EXTRACT(MONTH FROM t.createdAt),
             EXTRACT(DAY FROM t.createdAt),
             EXTRACT(HOUR FROM t.createdAt),
             CASE
               WHEN EXTRACT(MINUTE FROM t.createdAt) >= 45 THEN 3
               WHEN EXTRACT(MINUTE FROM t.createdAt) >= 30 THEN 2
               WHEN EXTRACT(MINUTE FROM t.createdAt) >= 15 THEN 1
               ELSE 0
             END,
             COALESCE(SUM(CASE
               WHEN t.transactionType IN :completedTypes THEN
                 CASE WHEN t.effortUnitsSnapshot IS NOT NULL AND t.effortUnitsSnapshot >= 0
                      THEN t.effortUnitsSnapshot ELSE 1 END
               ELSE 0 END), 0),
             COALESCE(SUM(CASE
               WHEN t.transactionType IN :completedTypes
                    AND t.difficultySnapshot = com.habitparty.core.domain.enums.task.TaskDifficulty.HARD THEN
                 CASE WHEN t.effortUnitsSnapshot IS NOT NULL AND t.effortUnitsSnapshot >= 0
                      THEN t.effortUnitsSnapshot ELSE 1 END
               ELSE 0 END), 0),
             COALESCE(SUM(CASE WHEN t.xpAmount > 0 THEN t.xpAmount ELSE 0 END), 0),
             COALESCE(SUM(CASE WHEN t.goldAmount IS NOT NULL AND t.goldAmount > 0 THEN t.goldAmount ELSE 0 END), 0)
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType IN :positiveTypes
        AND t.createdAt >= :startInclusive
        AND t.createdAt < :endExclusive
      GROUP BY EXTRACT(YEAR FROM t.createdAt),
               EXTRACT(MONTH FROM t.createdAt),
               EXTRACT(DAY FROM t.createdAt),
               EXTRACT(HOUR FROM t.createdAt),
               CASE
                 WHEN EXTRACT(MINUTE FROM t.createdAt) >= 45 THEN 3
                 WHEN EXTRACT(MINUTE FROM t.createdAt) >= 30 THEN 2
                 WHEN EXTRACT(MINUTE FROM t.createdAt) >= 15 THEN 1
                 ELSE 0
               END
      """)
  List<Object[]> aggregateForRetrospective(
      @Param("userId") UUID userId,
      @Param("completedTypes") Collection<TransactionType> completedTypes,
      @Param("positiveTypes") Collection<TransactionType> positiveTypes,
      @Param("startInclusive") LocalDateTime startInclusive,
      @Param("endExclusive") LocalDateTime endExclusive);

  List<TransactionHistoryJpaEntity> findAllByUserIdAndCreatedAtBetweenOrderByCreatedAtAsc(
      UUID userId, LocalDateTime startInclusive, LocalDateTime endInclusive);

  @Query("SELECT MIN(t.createdAt) FROM TransactionHistoryJpaEntity t WHERE t.userId = :userId")
  LocalDateTime findEarliestCreatedAtByUserId(@Param("userId") UUID userId);

  @Query("""
      SELECT COUNT(t) FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.referenceId = :referenceId
        AND t.transactionType = :transactionType
        AND t.createdAt >= :startInclusive
        AND t.createdAt < :endExclusive
      """)
  long countHabitScoreTransactionsInRange(
      @Param("userId") UUID userId,
      @Param("referenceId") UUID referenceId,
      @Param("transactionType") TransactionType transactionType,
      @Param("startInclusive") LocalDateTime startInclusive,
      @Param("endExclusive") LocalDateTime endExclusive);

  @Query("""
      SELECT t.referenceId, COUNT(t) FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.referenceId IN :referenceIds
        AND t.transactionType = :transactionType
        AND t.createdAt >= :startInclusive
        AND t.createdAt < :endExclusive
      GROUP BY t.referenceId
      """)
  List<Object[]> countTransactionsByReferenceIdsInRange(
      @Param("userId") UUID userId,
      @Param("referenceIds") Collection<UUID> referenceIds,
      @Param("transactionType") TransactionType transactionType,
      @Param("startInclusive") LocalDateTime startInclusive,
      @Param("endExclusive") LocalDateTime endExclusive);

  @Query("""
      SELECT COUNT(t) FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.hardcoreBonusApplied = true
        AND t.createdAt >= :startInclusive
        AND t.createdAt < :endExclusive
      """)
  long countHardcoreBonusesInRange(
      @Param("userId") UUID userId,
      @Param("startInclusive") LocalDateTime startInclusive,
      @Param("endExclusive") LocalDateTime endExclusive);

  @Query("""
      SELECT COUNT(th)
      FROM TransactionHistoryJpaEntity th
      WHERE th.transactionType = com.habitparty.core.domain.enums.TransactionType.FOCUS_COMPLETED
        AND EXISTS (
          SELECT 1
          FROM FocusRecordJpaEntity fr
          WHERE fr.id = th.referenceId
            AND fr.endTime IS NOT NULL
            AND th.createdAt <> fr.endTime
        )
      """)
  long countMismatchedFocusCompletedTimestamps();

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.createdAt = (
        SELECT fr.endTime
        FROM FocusRecordJpaEntity fr
        WHERE fr.id = th.referenceId
      )
      WHERE th.transactionType = com.habitparty.core.domain.enums.TransactionType.FOCUS_COMPLETED
        AND EXISTS (
          SELECT 1
          FROM FocusRecordJpaEntity fr
          WHERE fr.id = th.referenceId
            AND fr.endTime IS NOT NULL
            AND th.createdAt <> fr.endTime
        )
      """)
  int syncFocusCompletedTimestampsWithFocusRecords();

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.xpAmount = :xpAmount,
          th.goldAmount = :goldAmount
      WHERE th.referenceId = :referenceId
        AND th.userId = :userId
        AND th.transactionType = com.habitparty.core.domain.enums.TransactionType.FOCUS_COMPLETED
      """)
  int updateFocusRewardSnapshot(
      @Param("referenceId") UUID referenceId,
      @Param("userId") UUID userId,
      @Param("xpAmount") int xpAmount,
      @Param("goldAmount") BigDecimal goldAmount);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.descriptionSnapshot = :descriptionSnapshot
      WHERE th.referenceId = :referenceId
        AND th.userId = :userId
        AND th.transactionType = com.habitparty.core.domain.enums.TransactionType.FOCUS_COMPLETED
      """)
  int updateFocusDescriptionSnapshot(
      @Param("referenceId") UUID referenceId,
      @Param("userId") UUID userId,
      @Param("descriptionSnapshot") String descriptionSnapshot);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.descriptionSnapshot = :descriptionSnapshot
      WHERE th.referenceId = :referenceId
        AND th.userId = :userId
        AND th.transactionType = com.habitparty.core.domain.enums.TransactionType.ITEM_CONSUMED
      """)
  int updateItemConsumedDescriptionSnapshot(
      @Param("referenceId") UUID referenceId,
      @Param("userId") UUID userId,
      @Param("descriptionSnapshot") String descriptionSnapshot);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.createdAt = :createdAt
      WHERE th.referenceId = :referenceId
        AND th.userId = :userId
        AND th.transactionType = com.habitparty.core.domain.enums.TransactionType.FOCUS_COMPLETED
      """)
  int updateFocusCreatedAt(
      @Param("referenceId") UUID referenceId,
      @Param("userId") UUID userId,
      @Param("createdAt") LocalDateTime createdAt);

  interface TaskCompletionProjection {
    UUID getUserId();

    LocalDateTime getCreatedAt();
  }

  @Query("""
      SELECT t.userId AS userId, t.createdAt AS createdAt
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId IN :userIds
        AND t.transactionType IN :types
        AND t.createdAt >= :since
      """)
  List<TaskCompletionProjection> findTaskCompletionsByUserIdsSince(
      @Param("userIds") Collection<UUID> userIds,
      @Param("types") Collection<TransactionType> types,
      @Param("since") LocalDateTime since);

  interface ReferenceTimestampProjection {
    UUID getReferenceId();

    LocalDateTime getCreatedAt();
  }

  @Query("""
      SELECT t.referenceId AS referenceId, t.createdAt AS createdAt
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType = :type
        AND t.referenceId IN :referenceIds
        AND t.createdAt >= :since
      """)
  List<ReferenceTimestampProjection> findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
      @Param("userId") UUID userId,
      @Param("type") TransactionType type,
      @Param("referenceIds") Collection<UUID> referenceIds,
      @Param("since") LocalDateTime since);

  @Query("""
      SELECT t
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType IN :types
        AND t.referenceId IN :referenceIds
        AND t.createdAt >= :since
      ORDER BY t.createdAt DESC, t.id DESC
      """)
  List<TransactionHistoryJpaEntity> findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
      @Param("userId") UUID userId,
      @Param("types") Collection<TransactionType> types,
      @Param("referenceIds") Collection<UUID> referenceIds,
      @Param("since") LocalDateTime since);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity th
      SET th.xpAmount = :xpAmount,
          th.goldAmount = :goldAmount,
          th.difficultySnapshot = :difficultySnapshot,
          th.effortUnitsSnapshot = :effortUnitsSnapshot
      WHERE th.id = :transactionId
        AND th.userId = :userId
        AND th.transactionType IN (
          com.habitparty.core.domain.enums.TransactionType.DAILY_COMPLETED,
          com.habitparty.core.domain.enums.TransactionType.TODO_COMPLETED
        )
      """)
  int updateTaskCompletionEffortSnapshot(
      @Param("transactionId") UUID transactionId,
      @Param("userId") UUID userId,
      @Param("xpAmount") int xpAmount,
      @Param("goldAmount") BigDecimal goldAmount,
      @Param("difficultySnapshot") TaskDifficulty difficultySnapshot,
      @Param("effortUnitsSnapshot") int effortUnitsSnapshot);

  java.util.Optional<TransactionHistoryJpaEntity> findByIdAndUserIdAndHiddenFromHistoryFalse(UUID id, UUID userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity t
      SET t.reversedAt = :reversedAt
      WHERE t.id = :id
        AND t.userId = :userId
        AND t.reversedAt IS NULL
        AND t.hiddenFromHistory = false
      """)
  int markReversed(
      @Param("id") UUID id,
      @Param("userId") UUID userId,
      @Param("reversedAt") LocalDateTime reversedAt);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE TransactionHistoryJpaEntity t
      SET t.descriptionSnapshot = :descriptionSnapshot
      WHERE t.id = :id
        AND t.userId = :userId
        AND t.reversedAt IS NULL
        AND t.hiddenFromHistory = false
      """)
  int updateDescriptionSnapshotByIdAndUserId(
      @Param("id") UUID id,
      @Param("userId") UUID userId,
      @Param("descriptionSnapshot") String descriptionSnapshot);

  @Query("""
      SELECT t.referenceId, t.id, t.hiddenFromHistory
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType = com.habitparty.core.domain.enums.TransactionType.DEBT_PAID
        AND t.referenceId IN :referenceIds
        AND t.reversedAt IS NULL
        AND NOT EXISTS (
          SELECT 1
          FROM TransactionHistoryJpaEntity t2
          WHERE t2.userId = t.userId
            AND t2.transactionType = t.transactionType
            AND t2.referenceId = t.referenceId
            AND t2.reversedAt IS NULL
            AND (t2.createdAt > t.createdAt OR (t2.createdAt = t.createdAt AND t2.id > t.id))
        )
      ORDER BY t.createdAt DESC, t.id DESC
      """)
  List<Object[]> findActiveDebtPaymentsByUserIdAndReferenceIdsOrderByCreatedAtDesc(
      @Param("userId") UUID userId,
      @Param("referenceIds") Collection<UUID> referenceIds);

  @Query("""
      SELECT DISTINCT t.referenceId
      FROM TransactionHistoryJpaEntity t
      WHERE t.userId = :userId
        AND t.transactionType = :transactionType
        AND t.referenceId IN :referenceIds
      """)
  List<UUID> findDistinctReferenceIdsByUserIdAndTransactionTypeAndReferenceIdIn(
      @Param("userId") UUID userId,
      @Param("transactionType") TransactionType transactionType,
      @Param("referenceIds") Collection<UUID> referenceIds);
}
