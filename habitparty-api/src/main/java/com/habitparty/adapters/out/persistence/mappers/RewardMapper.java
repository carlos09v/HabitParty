package com.habitparty.adapters.out.persistence.mappers;

import java.util.ArrayList;
import java.util.List;

import org.mapstruct.CollectionMappingStrategy;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.RewardJpaEntity;
import com.habitparty.core.domain.entities.reward.Reward;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    collectionMappingStrategy = CollectionMappingStrategy.TARGET_IMMUTABLE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface RewardMapper {

  @Mapping(source = "order_index", target = "orderIndex")
  @Mapping(source = "tags", target = "tags", qualifiedByName = "copyStringListOrEmpty")
  @Mapping(source = "lootItems", target = "lootItems", qualifiedByName = "copyLootItemsNullable")
  RewardJpaEntity toEntity(Reward domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(target = "createdAt", ignore = true)
  @Mapping(source = "order_index", target = "orderIndex")
  @Mapping(source = "tags", target = "tags", qualifiedByName = "copyStringListOrEmpty")
  @Mapping(source = "lootItems", target = "lootItems", qualifiedByName = "copyLootItemsNullable")
  void updateEntityFromDomain(@MappingTarget RewardJpaEntity entity, Reward domain);

  default Reward toDomain(RewardJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    List<String> domainTags = entity.getTags() != null ? entity.getTags() : new ArrayList<>();
    return new Reward(
        entity.getId(),
        entity.getUserId(),
        entity.getName(),
        entity.getPrice(),
        domainTags,
        entity.getType(),
        entity.getOrderIndex(),
        entity.getIcon(),
        entity.getDescription(),
        entity.getCategory(),
        entity.getBaseDurationMinutes(),
        entity.getPackageLevel(),
        entity.getLootItems(),
        entity.getDebtReferenceProfile(),
        entity.getDebtInterestStartedOn(),
        entity.getDebtInterestDailyRate(),
        entity.getDebtInterestCapRate(),
        entity.getDebtGraceDays(),
        entity.isHardcoreModeEnabled(),
        entity.getDebtOriginalPrincipal(),
        entity.getDebtAccruedInterestCarry(),
        entity.getDebtInterestPaidTotal(),
        entity.getCreatedAt(),
        entity.isGoal());
  }
}
