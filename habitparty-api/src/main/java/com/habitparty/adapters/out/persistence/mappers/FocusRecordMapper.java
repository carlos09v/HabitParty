package com.habitparty.adapters.out.persistence.mappers;

import java.math.BigDecimal;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.FocusRecordJpaEntity;
import com.habitparty.core.domain.entities.focus.FocusRecord;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface FocusRecordMapper {

  @Mapping(source = "xpEarned", target = "xpEarned", qualifiedByName = "unwrapIntOrZero")
  @Mapping(source = "coinsEarned", target = "coinsEarned", qualifiedByName = "unwrapDecimalOrZero")
  FocusRecordJpaEntity toEntity(FocusRecord domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(source = "xpEarned", target = "xpEarned", qualifiedByName = "unwrapIntOrZero")
  @Mapping(source = "coinsEarned", target = "coinsEarned", qualifiedByName = "unwrapDecimalOrZero")
  void updateEntityFromDomain(@MappingTarget FocusRecordJpaEntity entity, FocusRecord domain);

  default FocusRecord toDomain(FocusRecordJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    return new FocusRecord(
        entity.getId(),
        entity.getUserId(),
        entity.getFocusActivityId(),
        entity.getInventoryItemId(),
        entity.getTaskId(),
        entity.getTaskNameSnapshot(),
        entity.getNotes(),
        entity.getStartTime(),
        entity.getEndTime(),
        entity.getRecordType(),
        entity.getCompletedPomos(),
        entity.getPomoTargetMinutes(),
        entity.getXpEarned() != null ? entity.getXpEarned() : 0,
        entity.getCoinsEarned() != null ? entity.getCoinsEarned() : BigDecimal.ZERO,
        entity.isRewardLocked(),
        entity.isTaskLinkLocked())
        .withTrackedQueueItem(entity.getRewardQueueItemId(), entity.getQueueItemTitleSnapshot());
  }
}
