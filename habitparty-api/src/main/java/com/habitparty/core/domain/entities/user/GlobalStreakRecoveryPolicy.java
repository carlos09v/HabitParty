package com.habitparty.core.domain.entities.user;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Política de domínio pura para proteção e recuperação da Ofensiva Global com moedas.
 *
 * <p>Regras oficiais:
 * <ul>
 *   <li>Disponível ao atingir ao menos {@value #MIN_RECOVERABLE_STREAK} dias consecutivos.</li>
 *   <li>Cobre exatamente {@value #RECOVERY_WINDOW_DAYS} dia perdido (ontem), com janela até o fim do dia seguinte.</li>
 *   <li>Preço progressivo por patamar de ofensiva (sempre em {@link BigDecimal}).</li>
 *   <li>Cooldown anti-abuso de {@value #RECOVERY_COOLDOWN_DAYS} dias entre recuperações pagas.</li>
 * </ul>
 */
public final class GlobalStreakRecoveryPolicy {

  public static final int MIN_RECOVERABLE_STREAK = 14;
  public static final int RECOVERY_WINDOW_DAYS = 1;
  public static final int RECOVERY_COOLDOWN_DAYS = 14;

  public static final int TIER_2_MIN_STREAK = 30;
  public static final int TIER_3_MIN_STREAK = 60;
  public static final int TIER_4_MIN_STREAK = 120;

  public static final BigDecimal TIER_1_COST = new BigDecimal("25.00");
  public static final BigDecimal TIER_2_COST = new BigDecimal("40.00");
  public static final BigDecimal TIER_3_COST = new BigDecimal("60.00");
  public static final BigDecimal TIER_4_COST = new BigDecimal("80.00");

  private GlobalStreakRecoveryPolicy() {}

  public static boolean isEligibleStreak(int streak) {
    return streak >= MIN_RECOVERABLE_STREAK;
  }

  public static BigDecimal calculateCost(int recoverableStreak) {
    if (!isEligibleStreak(recoverableStreak)) {
      return BigDecimal.ZERO;
    }
    if (recoverableStreak >= TIER_4_MIN_STREAK) {
      return TIER_4_COST;
    }
    if (recoverableStreak >= TIER_3_MIN_STREAK) {
      return TIER_3_COST;
    }
    if (recoverableStreak >= TIER_2_MIN_STREAK) {
      return TIER_2_COST;
    }
    return TIER_1_COST;
  }

  public static LocalDate calculateNextEligibleRecoveryDate(LocalDate lastRecoveryDate) {
    if (lastRecoveryDate == null) {
      return null;
    }
    return lastRecoveryDate.plusDays(RECOVERY_COOLDOWN_DAYS);
  }

  public static boolean isInCooldown(LocalDate lastRecoveryDate, LocalDate today) {
    if (lastRecoveryDate == null || today == null) {
      return false;
    }
    return today.isBefore(calculateNextEligibleRecoveryDate(lastRecoveryDate));
  }

  public record StreakRecoveryOffer(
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

    public static StreakRecoveryOffer unavailable(
        LocalDate nextEligibleRecoveryDate,
        LocalDate lastRecoveredMissedDate) {
      return new StreakRecoveryOffer(
          false,
          0,
          0,
          BigDecimal.ZERO,
          null,
          null,
          MIN_RECOVERABLE_STREAK,
          RECOVERY_COOLDOWN_DAYS,
          nextEligibleRecoveryDate,
          lastRecoveredMissedDate);
    }
  }

  public record StreakRecoveryOutcome(
      int recoveredFrom,
      int newCurrentStreak,
      BigDecimal costPaid,
      LocalDate missedDate,
      boolean includedTodayActivity) {}
}
