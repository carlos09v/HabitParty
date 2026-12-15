package com.habitparty.adapters.out.persistence.mappers;

import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.RewardQueueItemJpaEntity;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;

@Component
public class RewardQueueItemMapper {

  public RewardQueueItemJpaEntity toEntity(RewardQueueItem domain) {
    return RewardQueueItemJpaEntity.builder()
        .id(domain.getId())
        .userId(domain.getUserId())
        .rewardId(domain.getRewardId())
        .title(domain.getTitle())
        .url(domain.getUrl().orElse(null))
        .completed(domain.isCompleted())
        .trackTime(domain.isTrackTime())
        .completedAt(domain.getCompletedAt().orElse(null))
        .orderIndex(domain.getOrderIndex())
        .createdAt(domain.getCreatedAt())
        .build();
  }

  public void updateEntityFromDomain(RewardQueueItemJpaEntity entity, RewardQueueItem domain) {
    entity.setRewardId(domain.getRewardId());
    entity.setTitle(domain.getTitle());
    entity.setUrl(domain.getUrl().orElse(null));
    entity.setCompleted(domain.isCompleted());
    entity.setTrackTime(domain.isTrackTime());
    entity.setCompletedAt(domain.getCompletedAt().orElse(null));
    entity.setOrderIndex(domain.getOrderIndex());
  }

  public RewardQueueItem toDomain(RewardQueueItemJpaEntity entity) {
    return new RewardQueueItem(
        entity.getId(),
        entity.getUserId(),
        entity.getRewardId(),
        entity.getTitle(),
        entity.getUrl(),
        entity.isCompleted(),
        entity.isTrackTime(),
        entity.getCompletedAt(),
        entity.getOrderIndex(),
        entity.getCreatedAt());
  }
}
