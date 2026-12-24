package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.RewardQueueItemJpaEntity;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface RewardQueueItemMapper {

  RewardQueueItemJpaEntity toEntity(RewardQueueItem domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(target = "createdAt", ignore = true)
  void updateEntityFromDomain(@MappingTarget RewardQueueItemJpaEntity entity, RewardQueueItem domain);

  default RewardQueueItem toDomain(RewardQueueItemJpaEntity entity) {
    if (entity == null) {
      return null;
    }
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
