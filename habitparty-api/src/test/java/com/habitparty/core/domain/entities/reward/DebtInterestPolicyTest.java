package com.habitparty.core.domain.entities.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.entities.reward.DebtInterestPolicy.DebtInterestSnapshot;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

class DebtInterestPolicyTest {

  private Reward buildDebt(
      BigDecimal principal,
      DebtReferenceProfile profile,
      LocalDate startedOn,
      boolean hardcore) {
    return new Reward(
        UUID.randomUUID(),
        UUID.randomUUID(),
        "Dívida Teste",
        principal,
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "receipt",
        null,
        RewardCategory.DEBT,
        profile == DebtReferenceProfile.SINGLE_USE ? null : 30,
        RewardPackageLevel.NONE,
        null,
        profile,
        startedOn,
        DebtInterestPolicy.resolveDailyRate(profile),
        DebtInterestPolicy.DEFAULT_CAP_RATE,
        DebtInterestPolicy.DEFAULT_GRACE_DAYS,
        hardcore);
  }

  @Test
  @DisplayName("Recompensa regular não deve gerar snapshot de juros")
  void shouldReturnEmptyForRegularReward() {
    Reward regular = new Reward(
        UUID.randomUUID(),
        UUID.randomUUID(),
        "Café",
        new BigDecimal("4.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "coffee",
        null,
        RewardCategory.WELLNESS,
        null,
        RewardPackageLevel.BASIC);

    assertEquals(Optional.empty(), DebtInterestPolicy.calculate(regular, LocalDate.of(2026, 11, 29)));
  }

  @Test
  @DisplayName("Dívida ENTERTAINMENT deve ter 1 dia completo de carência (D0 e D1 livres), +5%/dia em D2+ e teto de +50%")
  void shouldApplyGracePeriodDailyFivePercentAndCapForEntertainmentDebt() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    Reward debt = buildDebt(new BigDecimal("12.00"), DebtReferenceProfile.ENTERTAINMENT, d0, false);

    // D0 (dia da criação): em carência, próximo aumento em 2 dias (D2)
    DebtInterestSnapshot day0 = DebtInterestPolicy.calculate(debt, d0).orElseThrow();
    assertTrue(day0.inGracePeriod());
    assertFalse(day0.capped());
    assertEquals(new BigDecimal("12.00"), day0.principalPrice());
    assertEquals(new BigDecimal("0.00"), day0.accruedInterest());
    assertEquals(new BigDecimal("12.00"), day0.effectivePrice());
    assertEquals(new BigDecimal("0.60"), day0.dailyIncrement());
    assertEquals(new BigDecimal("0.60"), day0.nextIncrementAmount());
    assertEquals(d0.plusDays(2), day0.nextIncrementDate());
    assertEquals(2, day0.daysUntilNextIncrement());
    assertEquals(0, day0.cyclesApplied());

    // D1 (dia seguinte): último dia de carência, amanhã +0.60
    DebtInterestSnapshot day1 = DebtInterestPolicy.calculate(debt, d0.plusDays(1)).orElseThrow();
    assertTrue(day1.inGracePeriod());
    assertEquals(new BigDecimal("0.00"), day1.accruedInterest());
    assertEquals(new BigDecimal("12.00"), day1.effectivePrice());
    assertEquals(d0.plusDays(2), day1.nextIncrementDate());
    assertEquals(1, day1.daysUntilNextIncrement());

    // D2: 1º ciclo de juros (+0.60)
    DebtInterestSnapshot day2 = DebtInterestPolicy.calculate(debt, d0.plusDays(2)).orElseThrow();
    assertFalse(day2.inGracePeriod());
    assertFalse(day2.capped());
    assertEquals(new BigDecimal("0.60"), day2.accruedInterest());
    assertEquals(new BigDecimal("12.60"), day2.effectivePrice());
    assertEquals(1, day2.cyclesApplied());
    assertEquals(d0.plusDays(3), day2.nextIncrementDate());
    assertEquals(1, day2.daysUntilNextIncrement());

    // D11 (10º ciclo): atinge o teto exato de +50% (+6.00 -> 18.00)
    DebtInterestSnapshot day11 = DebtInterestPolicy.calculate(debt, d0.plusDays(11)).orElseThrow();
    assertTrue(day11.capped());
    assertEquals(new BigDecimal("6.00"), day11.accruedInterest());
    assertEquals(new BigDecimal("18.00"), day11.effectivePrice());
    assertEquals(new BigDecimal("0.00"), day11.nextIncrementAmount());
    assertNull(day11.nextIncrementDate());
    assertNull(day11.daysUntilNextIncrement());
    assertEquals(10, day11.cyclesApplied());

    // D40 (ausência longa): permanece estacionada no teto de +50%
    DebtInterestSnapshot day40 = DebtInterestPolicy.calculate(debt, d0.plusDays(40)).orElseThrow();
    assertTrue(day40.capped());
    assertEquals(new BigDecimal("6.00"), day40.accruedInterest());
    assertEquals(new BigDecimal("18.00"), day40.effectivePrice());
    assertEquals(10, day40.cyclesApplied());
  }

  @Test
  @DisplayName("Dívida CONSTRUCTIVE deve usar taxa diária reduzida de 2,5%/dia com teto de +50%")
  void shouldApplyReducedDailyRateForConstructiveDebt() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    Reward debt = buildDebt(new BigDecimal("8.00"), DebtReferenceProfile.CONSTRUCTIVE, d0, false);

    DebtInterestSnapshot day2 = DebtInterestPolicy.calculate(debt, d0.plusDays(2)).orElseThrow();
    assertEquals(new BigDecimal("0.0250"), day2.dailyRate());
    assertEquals(new BigDecimal("0.5000"), day2.capRate());
    assertEquals(new BigDecimal("0.20"), day2.dailyIncrement());
    assertEquals(new BigDecimal("0.20"), day2.accruedInterest());
    assertEquals(new BigDecimal("8.20"), day2.effectivePrice());
    assertEquals(new BigDecimal("4.00"), day2.maxInterestAmount());

    // 20 ciclos (D21) atinge o teto de +4.00 -> 12.00
    DebtInterestSnapshot day21 = DebtInterestPolicy.calculate(debt, d0.plusDays(21)).orElseThrow();
    assertTrue(day21.capped());
    assertEquals(new BigDecimal("4.00"), day21.accruedInterest());
    assertEquals(new BigDecimal("12.00"), day21.effectivePrice());
    assertEquals(20, day21.cyclesApplied());
  }

  @Test
  @DisplayName("Dívida pequena deve respeitar incremento mínimo de 0.05 limitado ao teto e ajustar último passo até o teto")
  void shouldClampMinIncrementAndLastStepToCap() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    Reward tinyDebt = buildDebt(new BigDecimal("1.00"), DebtReferenceProfile.CONSTRUCTIVE, d0, false);

    // 1.00 * 2.5% = 0.03 -> sobe para o piso 0.05; teto = 0.50 (10 ciclos)
    DebtInterestSnapshot day2 = DebtInterestPolicy.calculate(tinyDebt, d0.plusDays(2)).orElseThrow();
    assertEquals(new BigDecimal("0.05"), day2.dailyIncrement());
    assertEquals(new BigDecimal("0.05"), day2.accruedInterest());
    assertEquals(new BigDecimal("0.50"), day2.maxInterestAmount());

    // Caso de resto parcial antes do teto: principal 7.00 com 5%/dia = 0.35/dia, teto = 3.50 (10 ciclos exatos)
    // Principal 3.00 com CONSTRUCTIVE (2.5% = 0.08/dia), teto = 1.50 -> 18 * 0.08 = 1.44; próximo aumento deve ser 0.06!
    Reward partialCapDebt = buildDebt(new BigDecimal("3.00"), DebtReferenceProfile.CONSTRUCTIVE, d0, false);
    DebtInterestSnapshot cycle18 = DebtInterestPolicy.calculate(partialCapDebt, d0.plusDays(19)).orElseThrow();
    assertEquals(new BigDecimal("0.08"), cycle18.dailyIncrement());
    assertEquals(new BigDecimal("1.44"), cycle18.accruedInterest());
    assertEquals(new BigDecimal("0.06"), cycle18.nextIncrementAmount());
    assertFalse(cycle18.capped());

    DebtInterestSnapshot cycle19 = DebtInterestPolicy.calculate(partialCapDebt, d0.plusDays(20)).orElseThrow();
    assertTrue(cycle19.capped());
    assertEquals(new BigDecimal("1.50"), cycle19.accruedInterest());
    assertEquals(new BigDecimal("0.00"), cycle19.nextIncrementAmount());
  }

  @Test
  @DisplayName("Abatimento parcial durante a carência deve preservar a janela restante e reduzir o juros diário futuro")
  void shouldPreserveGraceWindowAndLowerFutureDailyInterestOnPartialPaymentDuringGrace() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    Reward debt = buildDebt(new BigDecimal("100.00"), DebtReferenceProfile.ENTERTAINMENT, d0, false);

    DebtInterestSnapshot before = DebtInterestPolicy.calculate(debt, d0).orElseThrow();
    assertTrue(before.inGracePeriod());
    assertEquals(new BigDecimal("5.00"), before.dailyIncrement());

    var allocation = DebtInterestPolicy.simulatePartialPayment(before, new BigDecimal("40.00"));
    assertEquals(new BigDecimal("0.00"), allocation.interestPaid());
    assertEquals(new BigDecimal("40.00"), allocation.principalPaid());
    assertEquals(new BigDecimal("60.00"), allocation.remainingPrincipal());
    assertFalse(allocation.fullyPaid());

    debt.applyPartialDebtPayment(allocation, before, d0);

    // Ainda em carência em D0 e D1, sem estender o prazo original
    DebtInterestSnapshot afterD0 = DebtInterestPolicy.calculate(debt, d0).orElseThrow();
    assertTrue(afterD0.inGracePeriod());
    assertEquals(new BigDecimal("60.00"), afterD0.principalPrice());
    assertEquals(new BigDecimal("100.00"), afterD0.originalPrincipal());
    assertEquals(new BigDecimal("40.00"), afterD0.principalPaidTotal());
    assertEquals(new BigDecimal("40.00"), afterD0.totalPaidSoFar());
    assertEquals(new BigDecimal("3.00"), afterD0.dailyIncrement());
    assertEquals(d0.plusDays(2), afterD0.nextIncrementDate());

    // Em D2 inicia com o juros reduzido de +3.00/dia (em vez de +5.00/dia)
    DebtInterestSnapshot afterD2 = DebtInterestPolicy.calculate(debt, d0.plusDays(2)).orElseThrow();
    assertFalse(afterD2.inGracePeriod());
    assertEquals(new BigDecimal("3.00"), afterD2.accruedInterest());
    assertEquals(new BigDecimal("63.00"), afterD2.effectivePrice());
  }

  @Test
  @DisplayName("Abatimento parcial após carência quita juros primeiro, reduz principal e não reabre carência (anti-brecha)")
  void shouldAllocateInterestFirstAndPreventGraceResetLoopholeAfterGracePeriod() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    LocalDate d2 = d0.plusDays(2);
    Reward debt = buildDebt(new BigDecimal("100.00"), DebtReferenceProfile.ENTERTAINMENT, d0, false);

    // Em D2: 1 ciclo de juros -> 100 + 5 = 105
    DebtInterestSnapshot d2Before = DebtInterestPolicy.calculate(debt, d2).orElseThrow();
    assertFalse(d2Before.inGracePeriod());
    assertEquals(new BigDecimal("5.00"), d2Before.accruedInterest());

    // Paga 25.00 -> 5.00 cobre juros + 20.00 abate principal -> resta 80.00
    var allocation = DebtInterestPolicy.simulatePartialPayment(d2Before, new BigDecimal("25.00"));
    assertEquals(new BigDecimal("5.00"), allocation.interestPaid());
    assertEquals(new BigDecimal("20.00"), allocation.principalPaid());
    assertEquals(new BigDecimal("80.00"), allocation.remainingPrincipal());
    assertEquals(new BigDecimal("0.00"), allocation.remainingInterestCarry());
    assertFalse(allocation.fullyPaid());

    debt.applyPartialDebtPayment(allocation, d2Before, d2);

    // No próprio D2 logo após o abatimento: não volta para carência, próximo aumento amanhã (D3) de +4.00
    DebtInterestSnapshot d2After = DebtInterestPolicy.calculate(debt, d2).orElseThrow();
    assertFalse(d2After.inGracePeriod());
    assertEquals(new BigDecimal("80.00"), d2After.principalPrice());
    assertEquals(new BigDecimal("0.00"), d2After.accruedInterest());
    assertEquals(new BigDecimal("80.00"), d2After.effectivePrice());
    assertEquals(new BigDecimal("4.00"), d2After.dailyIncrement());
    assertEquals(d2.plusDays(1), d2After.nextIncrementDate());
    assertEquals(1, d2After.daysUntilNextIncrement());
    assertEquals(new BigDecimal("25.00"), d2After.totalPaidSoFar());

    // Em D3 (dia seguinte): já aplica 1 novo ciclo de +4.00 -> 84.00 (sem dia grátis extra!)
    DebtInterestSnapshot d3 = DebtInterestPolicy.calculate(debt, d2.plusDays(1)).orElseThrow();
    assertEquals(new BigDecimal("4.00"), d3.accruedInterest());
    assertEquals(new BigDecimal("84.00"), d3.effectivePrice());
  }

  @Test
  @DisplayName("Abatimento parcial sobre dívida que já atingiu o teto de +50% não deve recarregar o teto vitalício")
  void shouldNotRechargeInterestCapAfterPartialPaymentOnCappedDebt() {
    LocalDate d0 = LocalDate.of(2026, 11, 10);
    LocalDate d15 = d0.plusDays(15);
    Reward debt = buildDebt(new BigDecimal("60.00"), DebtReferenceProfile.ENTERTAINMENT, d0, false);

    // D15: teto atingido (+30.00 -> 90.00)
    DebtInterestSnapshot cappedBefore = DebtInterestPolicy.calculate(debt, d15).orElseThrow();
    assertTrue(cappedBefore.capped());
    assertEquals(new BigDecimal("30.00"), cappedBefore.accruedInterest());
    assertEquals(new BigDecimal("90.00"), cappedBefore.effectivePrice());

    // Paga apenas 10.00 (cobre parte dos juros; carry restante = 20.00, principal continua 60.00)
    var interestOnly = DebtInterestPolicy.simulatePartialPayment(cappedBefore, new BigDecimal("10.00"));
    assertEquals(new BigDecimal("10.00"), interestOnly.interestPaid());
    assertEquals(new BigDecimal("0.00"), interestOnly.principalPaid());
    assertEquals(new BigDecimal("20.00"), interestOnly.remainingInterestCarry());
    debt.applyPartialDebtPayment(interestOnly, cappedBefore, d15);

    // Em D20 (5 dias depois): teto vitalício já foi 100% consumido (10 pagos + 20 pendentes = 30), não volta a crescer!
    DebtInterestSnapshot d20 = DebtInterestPolicy.calculate(debt, d15.plusDays(5)).orElseThrow();
    assertTrue(d20.capped());
    assertEquals(new BigDecimal("20.00"), d20.accruedInterest());
    assertEquals(new BigDecimal("80.00"), d20.effectivePrice());
    assertEquals(new BigDecimal("0.00"), d20.nextIncrementAmount());
    assertEquals(new BigDecimal("10.00"), d20.interestPaidTotal());
    assertEquals(new BigDecimal("10.00"), d20.totalPaidSoFar());
  }
}
