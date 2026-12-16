package com.habitparty.application.ports;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.reward.RewardQueueItem;

public interface RewardQueueItemRepository {
  RewardQueueItem save(RewardQueueItem item);

  List<RewardQueueItem> saveAll(List<RewardQueueItem> items);

  Optional<RewardQueueItem> findById(UUID id);

  List<RewardQueueItem> findByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds);

  List<RewardQueueItem> findAllByUserId(UUID userId);

  int countPendingByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds);

  int getMaxOrderIndexForRewardIds(UUID userId, Collection<UUID> rewardIds);

  void reassignRewardIds(UUID userId, Collection<UUID> fromRewardIds, UUID targetRewardId);

  void deleteById(UUID id);

  void deleteAllByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds);

  default int deleteAllAndCountByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    deleteAllByUserIdAndRewardIds(userId, rewardIds);
    return 0;
  }

  default int deleteCompletedByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    return 0;
  }

  default int deleteCompletedByUserIdAndRewardIdsExcluding(
      UUID userId, Collection<UUID> rewardIds, Collection<UUID> excludedIds) {
    return deleteCompletedByUserIdAndRewardIds(userId, rewardIds);
  }

  default void disableTrackTimeByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {}

  void deleteAllByUserId(UUID userId);
}
