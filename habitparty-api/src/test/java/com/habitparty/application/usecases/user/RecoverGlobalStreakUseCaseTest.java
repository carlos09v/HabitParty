package com.habitparty.application.usecases.user;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.task.DailyResetUseCase;
import com.habitparty.application.usecases.user.EffectiveStreakResolver.UserWithEffectiveStreak;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;

class RecoverGlobalStreakUseCaseTest {

  private User createUser(UUID id, int currentStreak, LocalDate lastStreakDate, String coins) {
    User user = new User(
        id, UserRole.USER, false, "Carlos", "carlos", "carlos@habitparty.com",
        "hash", new BigDecimal(coins), new BigDecimal("500.00"), LocalDate.of(1995, 5, 20),
        null, UserGender.MALE, 1000, currentStreak, Math.max(currentStreak, 14), LocalDateTime.now());
    user.setTimezone("America/Sao_Paulo");
    user.setLastStreakDate(lastStreakDate);
    return user;
  }

  @Test
  @DisplayName("Executa lazy reset, trava usuário FOR UPDATE, debita moedas, registra STREAK_RECOVERED e avalia conquistas")
  void recoversStreakPersistsTransactionAndEvaluatesAchievements() {
    UUID userId = UUID.randomUUID();
    Clock clock = Clock.fixed(Instant.parse("2026-11-16T14:00:00Z"), ZoneId.of("UTC"));
    LocalDate nov16 = LocalDate.of(2026, 11, 16);
    LocalDate nov15 = LocalDate.of(2026, 11, 15);
    LocalDate nov14 = LocalDate.of(2026, 11, 14);

    User user = createUser(userId, 20, nov14, "60.00");
    user.expireStreakForDate(nov16);
    user.incrementStreakForDate(nov16); // Já pontuou hoje -> recupera para 21 (desbloqueia STREAK_21!)

    UserRepository userPort = mock(UserRepository.class);
    TransactionHistoryRepository txPort = mock(TransactionHistoryRepository.class);
    DailyResetUseCase dailyResetUseCase = mock(DailyResetUseCase.class);
    EvaluateUserAchievementsUseCase evalAchievements = mock(EvaluateUserAchievementsUseCase.class);
    EffectiveStreakResolver resolver = new EffectiveStreakResolver(txPort, null, clock);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userPort.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    RecoverGlobalStreakUseCase useCase = new RecoverGlobalStreakUseCase(
        userPort, txPort, resolver, dailyResetUseCase, evalAchievements, clock);

    UserWithEffectiveStreak result = useCase.execute(userId);

    verify(dailyResetUseCase).resetUserIfDue(userId);
    verify(userPort).findByIdForUpdate(userId);
    verify(userPort).save(user);
    verify(evalAchievements).execute(user);

    assertEquals(21, result.effectiveStreak());
    assertEquals(21, result.user().getCurrentStreak());
    assertEquals(21, result.user().getHighestStreak());
    assertEquals(new BigDecimal("35.00"), result.user().getCurrentCoins());
    assertFalse(result.streakRecoveryOffer().available());
    assertEquals(LocalDate.of(2026, 11, 30), result.streakRecoveryOffer().nextEligibleRecoveryDate());
    assertEquals(nov15, result.streakRecoveryOffer().lastRecoveredMissedDate());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(txPort).save(txCaptor.capture());
    TransactionHistory savedTx = txCaptor.getValue();
    assertEquals(TransactionType.STREAK_RECOVERED, savedTx.getTransactionType());
    assertEquals(new BigDecimal("-25.00"), savedTx.getGoldAmount().orElseThrow());
    assertEquals(new BigDecimal("25.00"), savedTx.getPriceSnapshot().orElseThrow());
    assertEquals(0, savedTx.getXpAmount());
    assertTrue(savedTx.getNameSnapshot().contains("20"));
    assertTrue(savedTx.getDescriptionSnapshot().orElse("").contains("15/11/2026"));

    // Segunda chamada imediata (double-click) falha por cooldown sem cobrar novamente
    assertThrows(DomainValidationException.class, () -> useCase.execute(userId));
    assertEquals(new BigDecimal("35.00"), user.getCurrentCoins());
  }
}
