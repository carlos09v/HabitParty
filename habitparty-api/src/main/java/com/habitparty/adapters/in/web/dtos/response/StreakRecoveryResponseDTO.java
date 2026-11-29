package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOffer;

public record StreakRecoveryResponseDTO(
    boolean available,
    int recoverableStreak,
    int restoredStreakPreview,
    BigDecimal cost,
    LocalDate missedDate,
    LocalDate expiresOn,
    int minStreakRequired,
    int cooldownDays,
    LocalDate nextEligibleRecoveryDate,
    LocalDate lastRecoveredMissedDate) {

  public static StreakRecoveryResponseDTO fromDomain(StreakRecoveryOffer offer) {
    if (offer == null) {
      return new StreakRecoveryResponseDTO(
          false,
          0,
          0,
          BigDecimal.ZERO,
          null,
          null,
          GlobalStreakRecoveryPolicy.MIN_RECOVERABLE_STREAK,
          GlobalStreakRecoveryPolicy.RECOVERY_COOLDOWN_DAYS,
          null,
          null);
    }
    return new StreakRecoveryResponseDTO(
        offer.available(),
        offer.recoverableStreak(),
        offer.restoredStreakPreview(),
        offer.cost(),
        offer.missedDate(),
        offer.expiresOn(),
        offer.minStreakRequired(),
        offer.cooldownDays(),
        offer.nextEligibleRecoveryDate(),
        offer.lastRecoveredMissedDate());
  }
}
