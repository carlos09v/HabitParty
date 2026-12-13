package com.habitparty.application.usecases.reward;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardHistoryCategory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;

/**
 * Helper compartilhado de snapshots e registro de transações de quitação/abatimento de dívidas
 * ({@link TransactionType#DEBT_PAID}), evitando duplicação entre {@link RedeemRewardUseCase}
 * e {@link PayDebtPartialUseCase}.
 */
final class DebtTransactionSupport {

  private DebtTransactionSupport() {}

  record DebtMetadataSnapshot(
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot) {}

  static DebtMetadataSnapshot resolveDebtMetadataSnapshot(Reward reward) {
    DebtReferenceProfile debtProfile = reward.getDebtReferenceProfile().orElse(null);
    Integer debtDuration = reward.getBaseDurationMinutes().filter(m -> m > 0).orElse(null);
    if (debtProfile == DebtReferenceProfile.ENTERTAINMENT) {
      return new DebtMetadataSnapshot(
          debtDuration != null ? RewardType.TIME_BASED : RewardType.SINGLE_USE,
          RewardHistoryCategory.ENTERTAINMENT,
          debtDuration);
    }
    if (debtProfile == DebtReferenceProfile.CONSTRUCTIVE) {
      return new DebtMetadataSnapshot(
          debtDuration != null ? RewardType.TIME_BASED : RewardType.SINGLE_USE,
          RewardHistoryCategory.CONSTRUCTIVE,
          debtDuration);
    }
    if (debtProfile == DebtReferenceProfile.SINGLE_USE) {
      return new DebtMetadataSnapshot(RewardType.SINGLE_USE, null, null);
    }
    return new DebtMetadataSnapshot(
        debtDuration != null ? RewardType.TIME_BASED : RewardType.SINGLE_USE,
        null,
        debtDuration);
  }

  static TransactionHistory buildDebtPaidTransaction(
      UUID userId,
      Reward reward,
      BigDecimal amountPaid,
      BigDecimal principalPaid,
      BigDecimal interestPaid,
      BigDecimal remainingBalance,
      LocalDateTime createdAt) {
    return buildDebtPaidTransaction(
        userId,
        reward,
        amountPaid,
        principalPaid,
        interestPaid,
        remainingBalance,
        createdAt,
        null);
  }

  static TransactionHistory buildDebtPaidTransaction(
      UUID userId,
      Reward reward,
      BigDecimal amountPaid,
      BigDecimal principalPaid,
      BigDecimal interestPaid,
      BigDecimal remainingBalance,
      LocalDateTime createdAt,
      String reversalSnapshot) {
    String rewardDescriptionSnapshot = reward.getDescription()
        .map(String::trim)
        .filter(desc -> !desc.isEmpty())
        .orElse(null);
    DebtMetadataSnapshot metadata = resolveDebtMetadataSnapshot(reward);

    return new TransactionHistory(
        null,
        userId,
        reward.getId(),
        amountPaid.negate(),
        0,
        amountPaid,
        TransactionType.DEBT_PAID,
        reward.getName(),
        reward.getIcon().orElse(null),
        null,
        null,
        reward.getTags(),
        null,
        rewardDescriptionSnapshot,
        null,
        null,
        metadata.rewardTypeSnapshot(),
        metadata.rewardCategorySnapshot(),
        metadata.durationMinutesSnapshot(),
        principalPaid,
        interestPaid,
        remainingBalance,
        createdAt,
        reversalSnapshot,
        null);
  }
}
