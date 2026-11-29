package com.habitparty.core.domain.entities;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOffer;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOutcome;
import com.habitparty.core.exceptions.DomainValidationException;

class UserStatsStreakRecoveryTest {

  private UserStats statsWithStreak(int streak, LocalDate lastStreakDate, String coins) {
    UserStats stats = new UserStats(
        UUID.randomUUID(),
        new BigDecimal(coins),
        new BigDecimal(coins),
        200,
        streak,
        Math.max(streak, 14),
        LocalDateTime.now());
    stats.setLastStreakDate(lastStreakDate);
    return stats;
  }

  @Test
  @DisplayName("Tabela progressiva de preços em BigDecimal por faixa de ofensiva")
  void calculatesProgressiveCostByTier() {
    assertEquals(BigDecimal.ZERO, GlobalStreakRecoveryPolicy.calculateCost(0));
    assertEquals(BigDecimal.ZERO, GlobalStreakRecoveryPolicy.calculateCost(13));
    assertEquals(new BigDecimal("25.00"), GlobalStreakRecoveryPolicy.calculateCost(14));
    assertEquals(new BigDecimal("25.00"), GlobalStreakRecoveryPolicy.calculateCost(29));
    assertEquals(new BigDecimal("40.00"), GlobalStreakRecoveryPolicy.calculateCost(30));
    assertEquals(new BigDecimal("40.00"), GlobalStreakRecoveryPolicy.calculateCost(59));
    assertEquals(new BigDecimal("60.00"), GlobalStreakRecoveryPolicy.calculateCost(60));
    assertEquals(new BigDecimal("60.00"), GlobalStreakRecoveryPolicy.calculateCost(119));
    assertEquals(new BigDecimal("80.00"), GlobalStreakRecoveryPolicy.calculateCost(120));
    assertEquals(new BigDecimal("80.00"), GlobalStreakRecoveryPolicy.calculateCost(365));
  }

  @Test
  @DisplayName("Streak < 14 não gera oferta de recuperação ao perder 1 dia")
  void streakBelow14DoesNotGenerateOffer() {
    LocalDate today = LocalDate.of(2026, 11, 16);
    UserStats stats = statsWithStreak(13, LocalDate.of(2026, 11, 14), "100.00");

    stats.expireStreakForDate(today);

    assertEquals(0, stats.getCurrentStreak());
    assertEquals(0, stats.getRecoverableStreak());
    assertFalse(stats.resolveStreakRecoveryOffer(today).available());
  }

  @Test
  @DisplayName("Perder 2+ dias seguidos não gera oferta mesmo com streak >= 14")
  void missingTwoOrMoreDaysDoesNotGenerateOffer() {
    LocalDate today = LocalDate.of(2026, 11, 17);
    UserStats stats = statsWithStreak(35, LocalDate.of(2026, 11, 14), "100.00");

    stats.expireStreakForDate(today);

    assertEquals(0, stats.getCurrentStreak());
    assertEquals(0, stats.getRecoverableStreak());
    assertFalse(stats.resolveStreakRecoveryOffer(today).available());
  }

  @Test
  @DisplayName("Perder 1 dia com streak >= 14 gera oferta e recuperar antes de pontuar hoje restaura para N com lastStreakDate = ontem")
  void expireAndRecoverBeforeTodayActivityRestoresToYesterday() {
    LocalDate today = LocalDate.of(2026, 11, 16);
    LocalDate yesterday = LocalDate.of(2026, 11, 15);
    UserStats stats = statsWithStreak(14, LocalDate.of(2026, 11, 14), "40.00");

    stats.expireStreakForDate(today);

    assertEquals(0, stats.getCurrentStreak());
    StreakRecoveryOffer offer = stats.resolveStreakRecoveryOffer(today);
    assertTrue(offer.available());
    assertEquals(14, offer.recoverableStreak());
    assertEquals(14, offer.restoredStreakPreview());
    assertEquals(new BigDecimal("25.00"), offer.cost());
    assertEquals(yesterday, offer.missedDate());
    assertEquals(today, offer.expiresOn());

    StreakRecoveryOutcome outcome = stats.recoverStreak(today);

    assertEquals(14, outcome.recoveredFrom());
    assertEquals(14, outcome.newCurrentStreak());
    assertEquals(new BigDecimal("25.00"), outcome.costPaid());
    assertEquals(yesterday, outcome.missedDate());
    assertFalse(outcome.includedTodayActivity());

    assertEquals(14, stats.getCurrentStreak());
    assertEquals(yesterday, stats.getLastStreakDate());
    assertEquals(new BigDecimal("15.00"), stats.getCurrentCoins());
    assertEquals(today, stats.getLastStreakRecoveryDate());
    assertEquals(yesterday, stats.getLastRecoveredMissedDate());
    assertEquals(0, stats.getRecoverableStreak());

    // Concluir atividade hoje avança normalmente de 14 para 15
    assertTrue(stats.incrementStreakForDate(today));
    assertEquals(15, stats.getCurrentStreak());
    assertEquals(15, stats.getHighestStreak());
    assertEquals(today, stats.getLastStreakDate());
  }

  @Test
  @DisplayName("Recuperar DEPOIS de já ter pontuado hoje restaura para N + 1 e mantém lastStreakDate = hoje (e reversão volta para N)")
  void recoverAfterTodayActivityRestoresToNPlusOneAndSupportsReversal() {
    LocalDate today = LocalDate.of(2026, 11, 16);
    LocalDate yesterday = LocalDate.of(2026, 11, 15);
    UserStats stats = statsWithStreak(30, LocalDate.of(2026, 11, 14), "50.00");

    stats.expireStreakForDate(today);
    assertTrue(stats.incrementStreakForDate(today));
    assertEquals(1, stats.getCurrentStreak());

    StreakRecoveryOffer offer = stats.resolveStreakRecoveryOffer(today);
    assertTrue(offer.available());
    assertEquals(30, offer.recoverableStreak());
    assertEquals(31, offer.restoredStreakPreview());
    assertEquals(new BigDecimal("40.00"), offer.cost());

    StreakRecoveryOutcome outcome = stats.recoverStreak(today);

    assertEquals(30, outcome.recoveredFrom());
    assertEquals(31, outcome.newCurrentStreak());
    assertTrue(outcome.includedTodayActivity());
    assertEquals(31, stats.getCurrentStreak());
    assertEquals(31, stats.getHighestStreak());
    assertEquals(today, stats.getLastStreakDate());
    assertEquals(new BigDecimal("10.00"), stats.getCurrentCoins());

    // Se desmarcar a única tarefa de hoje, volta para 30 com lastStreakDate = ontem
    assertTrue(stats.revertTodayStreakIncrement(today));
    assertEquals(30, stats.getCurrentStreak());
    assertEquals(yesterday, stats.getLastStreakDate());
  }

  @Test
  @DisplayName("Janela expira no dia seguinte e clearExpiredStreakRecovery limpa o estado")
  void offerExpiresNextDay() {
    LocalDate nov16 = LocalDate.of(2026, 11, 16);
    LocalDate nov17 = LocalDate.of(2026, 11, 17);
    UserStats stats = statsWithStreak(20, LocalDate.of(2026, 11, 14), "100.00");

    stats.expireStreakForDate(nov16);
    assertTrue(stats.resolveStreakRecoveryOffer(nov16).available());
    assertFalse(stats.resolveStreakRecoveryOffer(nov17).available());

    assertThrows(DomainValidationException.class, () -> stats.recoverStreak(nov17));
    assertTrue(stats.clearExpiredStreakRecovery(nov17));
    assertEquals(0, stats.getRecoverableStreak());
    assertNull(stats.getRecoverableStreakMissedDate());
    assertNull(stats.getRecoverableStreakExpiresOn());
  }

  @Test
  @DisplayName("Saldo insuficiente bloqueia recuperação sem alterar streak ou moedas")
  void insufficientCoinsThrowsWithoutMutatingState() {
    LocalDate today = LocalDate.of(2026, 11, 16);
    UserStats stats = statsWithStreak(14, LocalDate.of(2026, 11, 14), "24.99");
    stats.expireStreakForDate(today);

    DomainValidationException ex = assertThrows(
        DomainValidationException.class,
        () -> stats.recoverStreak(today));

    assertTrue(ex.getMessage().contains("moedas suficientes"));
    assertEquals(0, stats.getCurrentStreak());
    assertEquals(14, stats.getRecoverableStreak());
    assertEquals(new BigDecimal("24.99"), stats.getCurrentCoins());
  }

  @Test
  @DisplayName("Cooldown de 14 dias impede nova recuperação antes do prazo e libera no 14º dia")
  void cooldownBlocksSecondRecoveryFor14Days() {
    LocalDate recoveryDay = LocalDate.of(2026, 11, 16);
    UserStats stats = statsWithStreak(14, LocalDate.of(2026, 11, 14), "200.00");
    stats.expireStreakForDate(recoveryDay);
    stats.recoverStreak(recoveryDay);

    // Simula usuário mantendo streak por 10 dias e falhando no dia 27/11 (ainda dentro do cooldown até 30/11)
    LocalDate nov26 = LocalDate.of(2026, 11, 26);
    LocalDate nov28 = LocalDate.of(2026, 11, 28);
    stats.setCurrentStreak(24);
    stats.setLastStreakDate(nov26);

    StreakRecoveryOffer cooldownOffer = stats.resolveStreakRecoveryOffer(nov28);
    assertFalse(cooldownOffer.available());
    assertEquals(LocalDate.of(2026, 11, 30), cooldownOffer.nextEligibleRecoveryDate());

    stats.expireStreakForDate(nov28);
    assertEquals(0, stats.getRecoverableStreak());
    assertThrows(DomainValidationException.class, () -> stats.recoverStreak(nov28));

    // Em 30/11 (14 dias após 16/11), cooldown encerra e proteção volta a ficar disponível
    LocalDate nov30 = LocalDate.of(2026, 11, 30);
    stats.setCurrentStreak(25);
    stats.setLastStreakDate(LocalDate.of(2026, 11, 28));
    StreakRecoveryOffer unlockedOffer = stats.resolveStreakRecoveryOffer(nov30);
    assertTrue(unlockedOffer.available());
    assertNull(unlockedOffer.nextEligibleRecoveryDate());
  }
}
