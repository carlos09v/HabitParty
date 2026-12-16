package com.habitparty.adapters.out.persistence;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.RewardQueueItemJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.RewardQueueItemMapper;
import com.habitparty.adapters.out.persistence.repository.RewardQueueItemJpaRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;

@Component
public class RewardQueueItemAdapter implements RewardQueueItemRepository {
  private final RewardQueueItemJpaRepository repository;
  private final RewardQueueItemMapper mapper;

  public RewardQueueItemAdapter(
      RewardQueueItemJpaRepository repository,
      RewardQueueItemMapper mapper) {
    this.repository = repository;
    this.mapper = mapper;
  }

  @Override
  public RewardQueueItem save(RewardQueueItem item) {
    RewardQueueItemJpaEntity entity = repository.findById(item.getId())
        .map(existing -> {
          mapper.updateEntityFromDomain(existing, item);
          return existing;
        })
        .orElseGet(() -> mapper.toEntity(item));
    return mapper.toDomain(repository.save(entity));
  }

  @Override
  public List<RewardQueueItem> saveAll(List<RewardQueueItem> items) {
    if (items == null || items.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = items.stream()
        .map(RewardQueueItem::getId)
        .filter(Objects::nonNull)
        .toList();
    Map<UUID, RewardQueueItemJpaEntity> existingById = repository.findAllById(ids).stream()
        .collect(Collectors.toMap(RewardQueueItemJpaEntity::getId, Function.identity(), (a, b) -> a));

    List<RewardQueueItemJpaEntity> entities = new ArrayList<>(items.size());
    for (RewardQueueItem item : items) {
      RewardQueueItemJpaEntity entity = existingById.get(item.getId());
      if (entity != null) {
        mapper.updateEntityFromDomain(entity, item);
      } else {
        entity = mapper.toEntity(item);
      }
      entities.add(entity);
    }
    return repository.saveAll(entities).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public Optional<RewardQueueItem> findById(UUID id) {
    if (id == null) {
      return Optional.empty();
    }
    return repository.findById(id).map(mapper::toDomain);
  }

  @Override
  public List<RewardQueueItem> findByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return List.of();
    }
    return repository.findByUserIdAndRewardIdInOrderByOrderIndexAscCreatedAtAsc(userId, rewardIds)
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public List<RewardQueueItem> findAllByUserId(UUID userId) {
    if (userId == null) {
      return List.of();
    }
    return repository.findByUserIdOrderByOrderIndexAscCreatedAtAsc(userId)
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public int countPendingByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return 0;
    }
    return repository.countByUserIdAndRewardIdInAndCompletedFalse(userId, rewardIds);
  }

  @Override
  public int getMaxOrderIndexForRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return -1;
    }
    return repository.findMaxOrderIndexByUserIdAndRewardIdIn(userId, rewardIds);
  }

  @Override
  public void reassignRewardIds(UUID userId, Collection<UUID> fromRewardIds, UUID targetRewardId) {
    if (userId == null || fromRewardIds == null || fromRewardIds.isEmpty() || targetRewardId == null) {
      return;
    }
    repository.reassignRewardIds(userId, fromRewardIds, targetRewardId);
  }

  @Override
  public void deleteById(UUID id) {
    if (id != null) {
      repository.deleteById(id);
    }
  }

  @Override
  public void deleteAllByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    deleteAllAndCountByUserIdAndRewardIds(userId, rewardIds);
  }

  @Override
  public int deleteAllAndCountByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return 0;
    }
    return repository.deleteAllByUserIdAndRewardIdIn(userId, rewardIds);
  }

  @Override
  public int deleteCompletedByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return 0;
    }
    return repository.deleteCompletedByUserIdAndRewardIdIn(userId, rewardIds);
  }

  @Override
  public int deleteCompletedByUserIdAndRewardIdsExcluding(
      UUID userId, Collection<UUID> rewardIds, Collection<UUID> excludedIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return 0;
    }
    if (excludedIds == null || excludedIds.isEmpty()) {
      return repository.deleteCompletedByUserIdAndRewardIdIn(userId, rewardIds);
    }
    return repository.deleteCompletedByUserIdAndRewardIdInExcludingIds(userId, rewardIds, excludedIds);
  }

  @Override
  public void disableTrackTimeByUserIdAndRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return;
    }
    repository.disableTrackTimeByUserIdAndRewardIdIn(userId, rewardIds);
  }

  @Override
  public void deleteAllByUserId(UUID userId) {
    if (userId != null) {
      repository.deleteAllByUserId(userId);
    }
  }
}
