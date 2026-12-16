package com.habitparty.adapters.out.persistence.repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.habitparty.adapters.out.persistence.entities.RewardQueueItemJpaEntity;

public interface RewardQueueItemJpaRepository extends JpaRepository<RewardQueueItemJpaEntity, UUID> {

  List<RewardQueueItemJpaEntity> findByUserIdAndRewardIdInOrderByOrderIndexAscCreatedAtAsc(
      UUID userId, Collection<UUID> rewardIds);

  List<RewardQueueItemJpaEntity> findByUserIdOrderByOrderIndexAscCreatedAtAsc(UUID userId);

  int countByUserIdAndRewardIdInAndCompletedFalse(UUID userId, Collection<UUID> rewardIds);

  @Query("""
      SELECT COALESCE(MAX(q.orderIndex), -1)
      FROM RewardQueueItemJpaEntity q
      WHERE q.userId = :userId
        AND q.rewardId IN :rewardIds
      """)
  int findMaxOrderIndexByUserIdAndRewardIdIn(
      @Param("userId") UUID userId,
      @Param("rewardIds") Collection<UUID> rewardIds);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE RewardQueueItemJpaEntity q
      SET q.rewardId = :targetRewardId
      WHERE q.userId = :userId
        AND q.rewardId IN :fromRewardIds
      """)
  int reassignRewardIds(
      @Param("userId") UUID userId,
      @Param("fromRewardIds") Collection<UUID> fromRewardIds,
      @Param("targetRewardId") UUID targetRewardId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      DELETE FROM RewardQueueItemJpaEntity q
      WHERE q.userId = :userId
        AND q.rewardId IN :rewardIds
      """)
  int deleteAllByUserIdAndRewardIdIn(
      @Param("userId") UUID userId,
      @Param("rewardIds") Collection<UUID> rewardIds);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      DELETE FROM RewardQueueItemJpaEntity q
      WHERE q.userId = :userId
        AND q.rewardId IN :rewardIds
        AND q.completed = true
      """)
  int deleteCompletedByUserIdAndRewardIdIn(
      @Param("userId") UUID userId,
      @Param("rewardIds") Collection<UUID> rewardIds);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      DELETE FROM RewardQueueItemJpaEntity q
      WHERE q.userId = :userId
        AND q.rewardId IN :rewardIds
        AND q.completed = true
        AND q.id NOT IN :excludedIds
      """)
  int deleteCompletedByUserIdAndRewardIdInExcludingIds(
      @Param("userId") UUID userId,
      @Param("rewardIds") Collection<UUID> rewardIds,
      @Param("excludedIds") Collection<UUID> excludedIds);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
      UPDATE RewardQueueItemJpaEntity q
      SET q.trackTime = false
      WHERE q.userId = :userId
        AND q.rewardId IN :rewardIds
        AND q.trackTime = true
      """)
  int disableTrackTimeByUserIdAndRewardIdIn(
      @Param("userId") UUID userId,
      @Param("rewardIds") Collection<UUID> rewardIds);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM RewardQueueItemJpaEntity q WHERE q.userId = :userId")
  void deleteAllByUserId(@Param("userId") UUID userId);
}
