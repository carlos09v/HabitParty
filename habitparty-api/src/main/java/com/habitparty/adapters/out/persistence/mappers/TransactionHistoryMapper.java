package com.habitparty.adapters.out.persistence.mappers;

import java.util.ArrayList;
import java.util.List;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.TransactionHistoryJpaEntity;
import com.habitparty.core.domain.entities.TransactionHistory;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface TransactionHistoryMapper {

  @Mapping(
      target = "tagsSnapshot",
      expression = "java(domain.getTagsSnapshot().map(java.util.ArrayList::new).orElse(null))")
  TransactionHistoryJpaEntity toEntity(TransactionHistory domain);

  default TransactionHistory toDomain(TransactionHistoryJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    List<String> domainTags = entity.getTagsSnapshot() != null ? entity.getTagsSnapshot() : new ArrayList<>();
    return new TransactionHistory(
        entity.getId(),
        entity.getUserId(),
        entity.getReferenceId(),
        entity.getGoldAmount(),
        entity.getXpAmount() != null ? entity.getXpAmount() : 0,
        entity.getPriceSnapshot(),
        entity.getTransactionType(),
        entity.getNameSnapshot(),
        entity.getIconSnapshot(),
        entity.getPackageLevelSnapshot(),
        entity.getDifficultySnapshot(),
        domainTags,
        entity.getColumnNameSnapshot(),
        entity.getDescriptionSnapshot(),
        entity.getChecklistCompletedSnapshot(),
        entity.getEffortUnitsSnapshot(),
        entity.getRewardTypeSnapshot(),
        entity.getRewardCategorySnapshot(),
        entity.getDurationMinutesSnapshot(),
        entity.getDebtPrincipalSnapshot(),
        entity.getDebtInterestSnapshot(),
        entity.getDebtRemainingSnapshot(),
        entity.getCreatedAt(),
        entity.getReversalSnapshot(),
        entity.getReversedAt(),
        entity.isHiddenFromHistory(),
        entity.isHardcoreBonusApplied(),
        entity.getHardcoreBonusXp(),
        entity.getHardcoreBonusCoins());
  }
}
