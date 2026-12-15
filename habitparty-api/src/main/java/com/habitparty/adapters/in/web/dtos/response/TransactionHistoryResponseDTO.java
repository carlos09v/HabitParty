package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@JsonInclude(JsonInclude.Include.NON_NULL) // <-- Esconde do JSON tudo que for 'null'
public record TransactionHistoryResponseDTO(
    UUID id,
    UUID referenceId,
    TransactionType transactionType,
    String name,
    String description,
    
    // Os campos que eram Optional no Domínio viram nulos (null) automaticamente no JSON se não existirem
    BigDecimal goldAmount,
    int xpAmount,
    BigDecimal priceSnapshot,
    String icon,
    TaskDifficulty difficulty, // Usando String ou o seu Enum de Dificuldade
    RewardPackageLevel packageLevel,
    RewardType rewardType,
    String rewardCategory,
    Integer durationMinutes,
    BigDecimal debtPrincipalSnapshot,
    BigDecimal debtInterestSnapshot,
    BigDecimal debtRemainingSnapshot,
    Integer effortUnits,
    Boolean checklistCompleted,
    List<String> tags,
    String columnName,
    OffsetDateTime createdAt,
    OffsetDateTime reversedAt,
    Boolean reversible,
    Boolean noteEditable
) {

  public static TransactionHistoryResponseDTO fromDomain(TransactionHistory tx) {
    return fromDomain(tx, ZoneId.systemDefault());
  }

  public static TransactionHistoryResponseDTO fromDomain(TransactionHistory tx, ZoneId userZone) {
    return fromDomain(tx, userZone, false, tx.isNoteEditable());
  }

  public static TransactionHistoryResponseDTO fromDomain(
      TransactionHistory tx,
      ZoneId userZone,
      boolean reversible,
      boolean noteEditable) {
    OffsetDateTime zonedCreatedAt = UtcDateTimeMapper.toUserOffsetDateTime(tx.getCreatedAt(), userZone);
    OffsetDateTime zonedReversedAt = tx.getReversedAt()
        .map(at -> UtcDateTimeMapper.toUserOffsetDateTime(at, userZone))
        .orElse(null);
    return new TransactionHistoryResponseDTO(
        tx.getId(),
        tx.getReferenceId().orElse(null),
        tx.getTransactionType(),
        tx.getNameSnapshot(),
        tx.getDescriptionSnapshot().orElse(null),
        tx.getGoldAmount().orElse(null),
        tx.getXpAmount(),
        tx.getPriceSnapshot().orElse(null),
        tx.getIconSnapshot().orElse(null),
        tx.getDifficultySnapshot().orElse(null),
        tx.getPackageLevelSnapshot().orElse(null),
        tx.getRewardTypeSnapshot().orElse(null),
        tx.getRewardCategorySnapshot().orElse(null),
        tx.getDurationMinutesSnapshot().orElse(null),
        tx.getDebtPrincipalSnapshot().orElse(null),
        tx.getDebtInterestSnapshot().orElse(null),
        tx.getDebtRemainingSnapshot().orElse(null),
        tx.getEffortUnitsSnapshot().orElse(null),
        tx.getChecklistCompletedSnapshot().orElse(null),
        tx.getTagsSnapshot().orElse(null),
        tx.getColumnNameSnapshot().orElse(null),
        zonedCreatedAt,
        zonedReversedAt,
        reversible,
        noteEditable
    );
  }
}
