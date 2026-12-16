package com.habitparty.adapters.out.persistence.mappers;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.RewardJpaEntity;
import com.habitparty.core.domain.entities.reward.Reward;

@Component
public class RewardMapper {

  public RewardJpaEntity toEntity(Reward domain) {
    return RewardJpaEntity.builder()
        .id(domain.getId())
        .userId(domain.getUserId())
        .name(domain.getName())
        .icon(domain.getIcon().orElse(null))
        .description(domain.getDescription().orElse(null))
        .orderIndex(domain.getOrder_index())
        .price(domain.getPrice())
        .tags(domain.getTags() != null ? new ArrayList<>(domain.getTags()) : new ArrayList<>())
        .type(domain.getType())
        .category(domain.getCategory().orElse(null))
        .packageLevel(domain.getPackageLevel().orElse(null))
        .baseDurationMinutes(domain.getBaseDurationMinutes().orElse(null))
        .debtReferenceProfile(domain.getDebtReferenceProfile().orElse(null))
        .debtInterestStartedOn(domain.getDebtInterestStartedOn().orElse(null))
        .debtInterestDailyRate(domain.getDebtInterestDailyRate().orElse(null))
        .debtInterestCapRate(domain.getDebtInterestCapRate().orElse(null))
        .debtGraceDays(domain.getDebtGraceDays().orElse(null))
        .hardcoreModeEnabled(domain.isHardcoreModeEnabled())
        .goal(domain.isGoal())
        .debtOriginalPrincipal(domain.getDebtOriginalPrincipal().orElse(null))
        .debtAccruedInterestCarry(domain.getDebtAccruedInterestCarry())
        .debtInterestPaidTotal(domain.getDebtInterestPaidTotal())
        .lootItems(domain.getLootItems() != null ? new ArrayList<>(domain.getLootItems()) : null)
        .createdAt(domain.getCreatedAt().orElse(null))
        .build();
  }

  public void updateEntityFromDomain(RewardJpaEntity entity, Reward domain) {
    entity.setName(domain.getName());
    entity.setIcon(domain.getIcon().orElse(null));
    entity.setDescription(domain.getDescription().orElse(null));
    entity.setOrderIndex(domain.getOrder_index());
    entity.setPrice(domain.getPrice());
    entity.setTags(domain.getTags() != null ? new ArrayList<>(domain.getTags()) : new ArrayList<>());
    entity.setType(domain.getType());
    entity.setCategory(domain.getCategory().orElse(null));
    entity.setPackageLevel(domain.getPackageLevel().orElse(null));
    entity.setBaseDurationMinutes(domain.getBaseDurationMinutes().orElse(null));
    entity.setDebtReferenceProfile(domain.getDebtReferenceProfile().orElse(null));
    entity.setDebtInterestStartedOn(domain.getDebtInterestStartedOn().orElse(null));
    entity.setDebtInterestDailyRate(domain.getDebtInterestDailyRate().orElse(null));
    entity.setDebtInterestCapRate(domain.getDebtInterestCapRate().orElse(null));
    entity.setDebtGraceDays(domain.getDebtGraceDays().orElse(null));
    entity.setHardcoreModeEnabled(domain.isHardcoreModeEnabled());
    entity.setGoal(domain.isGoal());
    entity.setDebtOriginalPrincipal(domain.getDebtOriginalPrincipal().orElse(null));
    entity.setDebtAccruedInterestCarry(domain.getDebtAccruedInterestCarry());
    entity.setDebtInterestPaidTotal(domain.getDebtInterestPaidTotal());
    entity.setLootItems(domain.getLootItems() != null ? new ArrayList<>(domain.getLootItems()) : null);
  }

  public Reward toDomain(RewardJpaEntity entity) {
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
