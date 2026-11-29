package com.habitparty.core.domain.entities.reward;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.exceptions.DomainValidationException;

/**
 * Política pura de cálculo determinístico de juros diários simples em dívidas:
 * <ul>
 *   <li>Carência padrão de 1 dia completo após a criação (juros iniciam em D+2 no fuso local do usuário).</li>
 *   <li>Taxa padrão de +5%/dia para {@code ENTERTAINMENT} e {@code SINGLE_USE}, e taxa reduzida de +2,5%/dia para {@code CONSTRUCTIVE}.</li>
 *   <li>Teto máximo de +50% sobre o valor principal para evitar espiral impagável em ausências longas.</li>
 * </ul>
 */
public final class DebtInterestPolicy {

  public static final BigDecimal DEFAULT_DAILY_RATE = new BigDecimal("0.0500");
  public static final BigDecimal CONSTRUCTIVE_DAILY_RATE = new BigDecimal("0.0250");
  public static final BigDecimal DEFAULT_CAP_RATE = new BigDecimal("0.5000");
  public static final int DEFAULT_GRACE_DAYS = 1;
  public static final BigDecimal MIN_DAILY_INCREMENT = new BigDecimal("0.05");

  private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

  private DebtInterestPolicy() {}

  public record DebtInterestSnapshot(
      BigDecimal principalPrice,
      BigDecimal accruedInterest,
      BigDecimal effectivePrice,
      BigDecimal dailyRate,
      BigDecimal capRate,
      BigDecimal dailyIncrement,
      BigDecimal nextIncrementAmount,
      LocalDate nextIncrementDate,
      Integer daysUntilNextIncrement,
      int cyclesApplied,
      int graceDays,
      boolean inGracePeriod,
      boolean capped,
      BigDecimal maxInterestAmount,
      LocalDate startedOn,
      BigDecimal originalPrincipal,
      BigDecimal accruedInterestCarry,
      BigDecimal interestPaidTotal,
      BigDecimal principalPaidTotal,
      BigDecimal totalPaidSoFar) {}

  public record PartialPaymentAllocation(
      BigDecimal effectivePayment,
      BigDecimal interestPaid,
      BigDecimal principalPaid,
      BigDecimal remainingPrincipal,
      BigDecimal remainingInterestCarry,
      BigDecimal newInterestPaidTotal,
      boolean fullyPaid) {}

  public static PartialPaymentAllocation simulatePartialPayment(
      DebtInterestSnapshot currentSnapshot,
      BigDecimal requestedAmount) {
    if (currentSnapshot == null) {
      throw new DomainValidationException("Snapshot de juros da dívida é obrigatório.");
    }
    if (requestedAmount == null || requestedAmount.compareTo(BigDecimal.ZERO) <= 0) {
      throw new DomainValidationException("O valor do pagamento deve ser maior que zero.");
    }
    BigDecimal normalizedAmount = requestedAmount.setScale(2, RoundingMode.HALF_UP);
    if (normalizedAmount.compareTo(BigDecimal.ZERO) <= 0) {
      throw new DomainValidationException("O valor mínimo de pagamento é 0,01.");
    }

    BigDecimal effectivePayment = normalizedAmount.min(currentSnapshot.effectivePrice())
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal interestPaid = effectivePayment.min(currentSnapshot.accruedInterest())
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal principalPaid = effectivePayment.subtract(interestPaid)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal remainingInterestCarry = currentSnapshot.accruedInterest()
        .subtract(interestPaid)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal remainingPrincipal = currentSnapshot.principalPrice()
        .subtract(principalPaid)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal newInterestPaidTotal = currentSnapshot.interestPaidTotal()
        .add(interestPaid)
        .setScale(2, RoundingMode.HALF_UP);
    boolean fullyPaid = remainingPrincipal.compareTo(BigDecimal.ZERO) == 0
        && remainingInterestCarry.compareTo(BigDecimal.ZERO) == 0;

    return new PartialPaymentAllocation(
        effectivePayment,
        interestPaid,
        principalPaid,
        remainingPrincipal,
        remainingInterestCarry,
        newInterestPaidTotal,
        fullyPaid);
  }

  public static BigDecimal resolveDailyRate(DebtReferenceProfile profile) {
    return profile == DebtReferenceProfile.CONSTRUCTIVE
        ? CONSTRUCTIVE_DAILY_RATE
        : DEFAULT_DAILY_RATE;
  }

  public static BigDecimal normalizeDailyRate(BigDecimal dailyRate, DebtReferenceProfile profile) {
    BigDecimal resolved = dailyRate != null ? dailyRate : resolveDailyRate(profile);
    if (resolved.compareTo(BigDecimal.ZERO) < 0 || resolved.compareTo(BigDecimal.ONE) > 0) {
      throw new DomainValidationException("A taxa diária de juros da dívida deve ficar entre 0% e 100%.");
    }
    return resolved.setScale(4, RoundingMode.HALF_UP);
  }

  public static BigDecimal normalizeCapRate(BigDecimal capRate) {
    BigDecimal resolved = capRate != null ? capRate : DEFAULT_CAP_RATE;
    if (resolved.compareTo(BigDecimal.ZERO) < 0 || resolved.compareTo(new BigDecimal("5")) > 0) {
      throw new DomainValidationException("O teto de juros da dívida deve ficar entre 0% e 500%.");
    }
    return resolved.setScale(4, RoundingMode.HALF_UP);
  }

  public static int normalizeGraceDays(Integer graceDays) {
    int resolved = graceDays != null ? graceDays : DEFAULT_GRACE_DAYS;
    if (resolved < 0) {
      throw new DomainValidationException("Os dias de carência da dívida não podem ser negativos.");
    }
    return resolved;
  }

  public static Optional<DebtInterestSnapshot> calculate(Reward reward, LocalDate userToday) {
    if (reward == null || !reward.isDebt()) {
      return Optional.empty();
    }
    LocalDate effectiveToday = userToday != null ? userToday : LocalDate.now();
    BigDecimal principal = reward.getPrice() != null
        ? reward.getPrice().setScale(2, RoundingMode.HALF_UP)
        : ZERO_MONEY;
    BigDecimal originalPrincipal = reward.getDebtOriginalPrincipal()
        .map(val -> val.setScale(2, RoundingMode.HALF_UP))
        .orElse(principal);
    BigDecimal accruedInterestCarry = reward.getDebtAccruedInterestCarry()
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal interestPaidTotal = reward.getDebtInterestPaidTotal()
        .setScale(2, RoundingMode.HALF_UP);
    DebtReferenceProfile profile = reward.getDebtReferenceProfile().orElse(null);

    LocalDate startedOn = reward.getDebtInterestStartedOn().orElse(effectiveToday);
    BigDecimal dailyRate = reward.getDebtInterestDailyRate()
        .orElseGet(() -> resolveDailyRate(profile))
        .setScale(4, RoundingMode.HALF_UP);
    BigDecimal capRate = reward.getDebtInterestCapRate()
        .orElse(DEFAULT_CAP_RATE)
        .setScale(4, RoundingMode.HALF_UP);
    int graceDays = reward.getDebtGraceDays().orElse(DEFAULT_GRACE_DAYS);

    return Optional.of(calculate(
        principal,
        originalPrincipal,
        accruedInterestCarry,
        interestPaidTotal,
        startedOn,
        dailyRate,
        capRate,
        graceDays,
        effectiveToday));
  }

  public static DebtInterestSnapshot calculate(
      BigDecimal principalPrice,
      LocalDate startedOn,
      BigDecimal dailyRate,
      BigDecimal capRate,
      int graceDays,
      LocalDate userToday) {
    return calculate(
        principalPrice,
        principalPrice,
        ZERO_MONEY,
        ZERO_MONEY,
        startedOn,
        dailyRate,
        capRate,
        graceDays,
        userToday);
  }

  public static DebtInterestSnapshot calculate(
      BigDecimal principalPrice,
      BigDecimal originalPrincipal,
      BigDecimal accruedInterestCarry,
      BigDecimal interestPaidTotal,
      LocalDate startedOn,
      BigDecimal dailyRate,
      BigDecimal capRate,
      int graceDays,
      LocalDate userToday) {
    LocalDate safeToday = userToday != null ? userToday : LocalDate.now();
    LocalDate safeStartedOn = startedOn != null ? startedOn : safeToday;
    BigDecimal principal = principalPrice != null
        ? principalPrice.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
        : ZERO_MONEY;
    BigDecimal safeOriginalPrincipal = (originalPrincipal != null && originalPrincipal.compareTo(BigDecimal.ZERO) > 0)
        ? originalPrincipal.max(principal).setScale(2, RoundingMode.HALF_UP)
        : principal;
    BigDecimal safeCarry = (accruedInterestCarry != null && accruedInterestCarry.compareTo(BigDecimal.ZERO) > 0)
        ? accruedInterestCarry.setScale(2, RoundingMode.HALF_UP)
        : ZERO_MONEY;
    BigDecimal safeInterestPaidTotal = (interestPaidTotal != null && interestPaidTotal.compareTo(BigDecimal.ZERO) > 0)
        ? interestPaidTotal.setScale(2, RoundingMode.HALF_UP)
        : ZERO_MONEY;
    BigDecimal safeDailyRate = dailyRate != null ? dailyRate.setScale(4, RoundingMode.HALF_UP) : DEFAULT_DAILY_RATE;
    BigDecimal safeCapRate = capRate != null ? capRate.setScale(4, RoundingMode.HALF_UP) : DEFAULT_CAP_RATE;
    int safeGraceDays = Math.max(0, graceDays);

    // Teto justo: respeita tanto o teto proporcional ao principal atual quanto o teto vitalício
    // sobre o principal original descontando juros já pagos (impede "recarga" infinita do teto).
    BigDecimal capByCurrentPrincipal = principal.multiply(safeCapRate)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal lifetimeMaxInterest = safeOriginalPrincipal.multiply(safeCapRate)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal remainingLifetimeCap = lifetimeMaxInterest.subtract(safeInterestPaidTotal)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal maxInterest = safeCarry.max(capByCurrentPrincipal.min(remainingLifetimeCap))
        .setScale(2, RoundingMode.HALF_UP);

    BigDecimal dailyIncrement = ZERO_MONEY;
    if (safeDailyRate.compareTo(BigDecimal.ZERO) > 0 && capByCurrentPrincipal.compareTo(BigDecimal.ZERO) > 0) {
      BigDecimal rawDaily = principal.multiply(safeDailyRate).setScale(2, RoundingMode.HALF_UP);
      dailyIncrement = rawDaily.max(MIN_DAILY_INCREMENT)
          .min(capByCurrentPrincipal)
          .setScale(2, RoundingMode.HALF_UP);
    }

    long daysElapsed = Math.max(0L, ChronoUnit.DAYS.between(safeStartedOn, safeToday));
    long rawCycles = Math.max(0L, daysElapsed - safeGraceDays);
    boolean inGracePeriod = safeGraceDays > 0 && daysElapsed <= safeGraceDays;

    BigDecimal remainingRoomFromCarry = maxInterest.subtract(safeCarry)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal newCyclesInterest = ZERO_MONEY;
    int cyclesApplied = 0;
    if (rawCycles > 0
        && dailyIncrement.compareTo(BigDecimal.ZERO) > 0
        && remainingRoomFromCarry.compareTo(BigDecimal.ZERO) > 0) {
      BigDecimal maxCyclesToCap = remainingRoomFromCarry.divide(dailyIncrement, 0, RoundingMode.CEILING);
      long effectiveCyclesLong = Math.min(rawCycles, maxCyclesToCap.longValue());
      cyclesApplied = (int) Math.min(effectiveCyclesLong, Integer.MAX_VALUE);
      newCyclesInterest = dailyIncrement.multiply(BigDecimal.valueOf(effectiveCyclesLong))
          .min(remainingRoomFromCarry)
          .setScale(2, RoundingMode.HALF_UP);
    }

    BigDecimal accruedInterest = safeCarry.add(newCyclesInterest).setScale(2, RoundingMode.HALF_UP);
    BigDecimal remainingUntilCap = maxInterest.subtract(accruedInterest)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    boolean capped = remainingUntilCap.compareTo(BigDecimal.ZERO) == 0
        || dailyIncrement.compareTo(BigDecimal.ZERO) == 0;

    BigDecimal nextIncrementAmount = capped
        ? ZERO_MONEY
        : dailyIncrement.min(remainingUntilCap).setScale(2, RoundingMode.HALF_UP);

    LocalDate nextIncrementDate = null;
    Integer daysUntilNextIncrement = null;
    if (!capped && nextIncrementAmount.compareTo(BigDecimal.ZERO) > 0) {
      nextIncrementDate = inGracePeriod
          ? safeStartedOn.plusDays(safeGraceDays + 1L)
          : safeToday.plusDays(1L);
      daysUntilNextIncrement = (int) Math.max(1L, ChronoUnit.DAYS.between(safeToday, nextIncrementDate));
    }

    BigDecimal effectivePrice = principal.add(accruedInterest).setScale(2, RoundingMode.HALF_UP);
    BigDecimal principalPaidTotal = safeOriginalPrincipal.subtract(principal)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);
    BigDecimal totalPaidSoFar = principalPaidTotal.add(safeInterestPaidTotal)
        .setScale(2, RoundingMode.HALF_UP);

    return new DebtInterestSnapshot(
        principal,
        accruedInterest,
        effectivePrice,
        safeDailyRate,
        safeCapRate,
        dailyIncrement,
        nextIncrementAmount,
        nextIncrementDate,
        daysUntilNextIncrement,
        cyclesApplied,
        safeGraceDays,
        inGracePeriod,
        capped,
        maxInterest,
        safeStartedOn,
        safeOriginalPrincipal,
        safeCarry,
        safeInterestPaidTotal,
        principalPaidTotal,
        totalPaidSoFar);
  }
}
