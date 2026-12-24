package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.CollectionMappingStrategy;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.InventoryItemJpaEntity;
import com.habitparty.core.domain.entities.InventoryItem;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    collectionMappingStrategy = CollectionMappingStrategy.TARGET_IMMUTABLE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface InventoryItemMapper {

  @Mapping(source = "lootItemsSnapshot", target = "lootItemsSnapshot", qualifiedByName = "copyLootItemsNullable")
  InventoryItemJpaEntity toEntity(InventoryItem domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(target = "rewardId", ignore = true)
  @Mapping(target = "acquiredAt", ignore = true)
  @Mapping(source = "lootItemsSnapshot", target = "lootItemsSnapshot", qualifiedByName = "copyLootItemsNullable")
  void updateEntityFromDomain(@MappingTarget InventoryItemJpaEntity entity, InventoryItem domain);

  default InventoryItem toDomain(InventoryItemJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    InventoryItem item = new InventoryItem(
        entity.getId(),
        entity.getUserId(),
        entity.getRewardId(),
        entity.getNameSnapshot(),
        entity.getPriceSnapshot(),
        entity.getRewardTypeSnapshot(),
        entity.getStatus(),
        entity.getOrderIndex(),
        entity.getIconSnapshot(),
        entity.getPackageLevelSnapshot(),
        entity.getRemainingSeconds(),
        entity.getAcquiredAt(),
        entity.getLootItemsSnapshot(),
        entity.getSelectedQueueItemId(),
        entity.getSelectedQueueTitle(),
        entity.getSelectedQueueUrl(),
        entity.getResolvedAt(),
        entity.getOriginalDurationSeconds());
    item.restoreOpenedFromMysteryBox(entity.isOpenedFromMysteryBox());
    return item;
  }
}
