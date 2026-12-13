package com.habitparty.application.usecases.transaction;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardType;

import tools.jackson.databind.json.JsonMapper;

/**
 * Snapshot serializável salvo em {@code transaction_history.reversal_snapshot} no momento
 * da compra de recompensa ({@code REWARD_BOUGHT}) ou abatimento/quitação de dívida
 * ({@code DEBT_PAID}), permitindo estorno exato sem recriar recompensas com valores errados.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TransactionReversalPayload(
    String kind,
    UUID inventoryItemId,
    UUID rewardId,
    String name,
    BigDecimal priceBeforePayment,
    List<String> tags,
    Integer orderIndex,
    String icon,
    String description,
    Integer baseDurationMinutes,
    String debtReferenceProfile,
    LocalDate debtInterestStartedOn,
    BigDecimal debtInterestDailyRate,
    BigDecimal debtInterestCapRate,
    Integer debtGraceDays,
    Boolean hardcoreModeEnabled,
    BigDecimal debtOriginalPrincipal,
    BigDecimal debtAccruedInterestCarry,
    BigDecimal debtInterestPaidTotal,
    LocalDateTime createdAt,
    Boolean rewardDeletedOnPayment
) {
  public static final String KIND_REWARD_BOUGHT = "REWARD_BOUGHT";
  public static final String KIND_DEBT_PAID = "DEBT_PAID";

  private static final Logger log = LoggerFactory.getLogger(TransactionReversalPayload.class);
  private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

  public static TransactionReversalPayload forRewardPurchase(UUID inventoryItemId) {
    return new TransactionReversalPayload(
        KIND_REWARD_BOUGHT,
        inventoryItemId,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null);
  }

  public static TransactionReversalPayload forDebtPayment(Reward rewardBeforePayment, boolean rewardDeletedOnPayment) {
    return new TransactionReversalPayload(
        KIND_DEBT_PAID,
        null,
        rewardBeforePayment.getId(),
        rewardBeforePayment.getName(),
        rewardBeforePayment.getPrice(),
        rewardBeforePayment.getTags() != null ? new ArrayList<>(rewardBeforePayment.getTags()) : List.of(),
        rewardBeforePayment.getOrder_index(),
        rewardBeforePayment.getIcon().orElse(null),
        rewardBeforePayment.getDescription().orElse(null),
        rewardBeforePayment.getBaseDurationMinutes().orElse(null),
        rewardBeforePayment.getDebtReferenceProfile().map(Enum::name).orElse(null),
        rewardBeforePayment.getDebtInterestStartedOn().orElse(null),
        rewardBeforePayment.getDebtInterestDailyRate().orElse(null),
        rewardBeforePayment.getDebtInterestCapRate().orElse(null),
        rewardBeforePayment.getDebtGraceDays().orElse(null),
        rewardBeforePayment.isHardcoreModeEnabled(),
        rewardBeforePayment.getDebtOriginalPrincipal().orElse(null),
        rewardBeforePayment.getDebtAccruedInterestCarry(),
        rewardBeforePayment.getDebtInterestPaidTotal(),
        rewardBeforePayment.getCreatedAt().orElse(null),
        rewardDeletedOnPayment);
  }

  public static String toJson(TransactionReversalPayload payload) {
    if (payload == null) {
      return null;
    }
    try {
      return JSON_MAPPER.writeValueAsString(payload);
    } catch (Exception ex) {
      log.error(
          "Falha ao serializar snapshot de estorno (kind={}, rewardId={}, inventoryItemId={}): {}",
          payload.kind(),
          payload.rewardId(),
          payload.inventoryItemId(),
          ex.getMessage(),
          ex);
      return null;
    }
  }

  public static Optional<TransactionReversalPayload> fromJson(String json) {
    if (json == null || json.isBlank()) {
      return Optional.empty();
    }
    try {
      return Optional.ofNullable(JSON_MAPPER.readValue(json, TransactionReversalPayload.class));
    } catch (Exception ex) {
      log.warn("Falha ao desserializar snapshot de estorno: {}", ex.getMessage(), ex);
      return Optional.empty();
    }
  }

  public Reward toRestoredDebt(UUID userId) {
    DebtReferenceProfile profile = null;
    if (debtReferenceProfile != null && !debtReferenceProfile.isBlank()) {
      try {
        profile = DebtReferenceProfile.valueOf(debtReferenceProfile.trim());
      } catch (IllegalArgumentException ignored) {
        profile = null;
      }
    }
    return new Reward(
        rewardId,
        userId,
        name,
        priceBeforePayment,
        tags != null ? new ArrayList<>(tags) : new ArrayList<>(),
        RewardType.SINGLE_USE,
        orderIndex != null ? orderIndex : 0,
        icon,
        description,
        RewardCategory.DEBT,
        baseDurationMinutes,
        null,
        null,
        profile,
        debtInterestStartedOn,
        debtInterestDailyRate,
        debtInterestCapRate,
        debtGraceDays,
        Boolean.TRUE.equals(hardcoreModeEnabled),
        debtOriginalPrincipal,
        debtAccruedInterestCarry,
        debtInterestPaidTotal,
        createdAt);
  }
}
