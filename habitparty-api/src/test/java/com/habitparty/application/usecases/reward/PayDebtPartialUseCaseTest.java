package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class PayDebtPartialUseCaseTest {

  @Mock
  private RewardRepository rewardRepository;

  @Mock
  private UserRepository userRepository;

  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  private Clock fixedClock;
  private PayDebtPartialUseCase useCase;
  private UUID userId;
  private UUID rewardId;
  private User user;

  @BeforeEach
  void setUp() {
    fixedClock = Clock.fixed(Instant.parse("2026-11-15T15:00:00Z"), ZoneOffset.UTC);
    useCase = new PayDebtPartialUseCase(rewardRepository, userRepository, transactionHistoryRepository, fixedClock);
    userId = UUID.randomUUID();
    rewardId = UUID.randomUUID();
    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "hashed_pwd",
        new BigDecimal("50.00"),
        new BigDecimal("50.00"),
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  private Reward buildOverdueDebt(BigDecimal principal, LocalDate startedOn) {
    return new Reward(
        rewardId,
        userId,
        "Excesso YouTube",
        principal,
        List.of("lazer"),
        RewardType.SINGLE_USE,
        0,
        "tv",
        "Assisti sem comprar antes",
        RewardCategory.DEBT,
        60,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.ENTERTAINMENT,
        startedOn,
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        true);
  }

  @Test
  @DisplayName("Abatimento parcial deve pagar juros primeiro, reduzir o principal, manter o card e registrar saldo restante no histórico")
  void shouldPayInterestFirstReducePrincipalAndRecordRemainingBalance() {
    // Criada dia 10, paga dia 15 -> 4 ciclos * 5% de 60 = 12.00 de juros -> total 72.00
    Reward debt = buildOverdueDebt(new BigDecimal("60.00"), LocalDate.of(2026, 11, 10));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));
    when(rewardRepository.save(any(Reward.class))).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(rewardId, new BigDecimal("32.00"), userId);

    assertFalse(result.fullyPaid());
    assertEquals(new BigDecimal("32.00"), result.amountPaid());
    assertEquals(new BigDecimal("12.00"), result.interestPaid());
    assertEquals(new BigDecimal("20.00"), result.principalPaid());
    assertEquals(new BigDecimal("40.00"), result.remainingBalance());
    assertEquals(new BigDecimal("18.00"), result.updatedUserCoins());
    assertNotNull(result.updatedReward());
    assertEquals(new BigDecimal("40.00"), result.updatedReward().getPrice());
    assertEquals(Optional.of(new BigDecimal("60.00")), result.updatedReward().getDebtOriginalPrincipal());
    assertEquals(new BigDecimal("0.00"), result.updatedReward().getDebtAccruedInterestCarry());
    assertEquals(new BigDecimal("12.00"), result.updatedReward().getDebtInterestPaidTotal());

    verify(rewardRepository).save(debt);
    verify(rewardRepository, never()).deleteById(any());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    TransactionHistory savedTx = txCaptor.getValue();
    assertEquals(TransactionType.DEBT_PAID, savedTx.getTransactionType());
    assertEquals(Optional.of(new BigDecimal("-32.00")), savedTx.getGoldAmount());
    assertEquals(Optional.of(new BigDecimal("32.00")), savedTx.getPriceSnapshot());
    assertEquals(Optional.of(new BigDecimal("20.00")), savedTx.getDebtPrincipalSnapshot());
    assertEquals(Optional.of(new BigDecimal("12.00")), savedTx.getDebtInterestSnapshot());
    assertEquals(Optional.of(new BigDecimal("40.00")), savedTx.getDebtRemainingSnapshot());
    assertEquals(Optional.of("ENTERTAINMENT"), savedTx.getRewardCategorySnapshot());
    assertEquals(Optional.of(60), savedTx.getDurationMinutesSnapshot());
  }

  @Test
  @DisplayName("Abatimento que cobre apenas parte dos juros deve gravar base 0.00 e juros pagos com carry restante")
  void shouldHandleInterestOnlyPartialPaymentCleanly() {
    // 60.00 base + 12.00 juros = 72.00; paga 5.00 (só juros)
    Reward debt = buildOverdueDebt(new BigDecimal("60.00"), LocalDate.of(2026, 11, 10));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));
    when(rewardRepository.save(any(Reward.class))).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(rewardId, new BigDecimal("5.00"), userId);

    assertFalse(result.fullyPaid());
    assertEquals(new BigDecimal("5.00"), result.interestPaid());
    assertEquals(new BigDecimal("0.00"), result.principalPaid());
    assertEquals(new BigDecimal("67.00"), result.remainingBalance());
    assertEquals(new BigDecimal("60.00"), result.updatedReward().getPrice());
    assertEquals(new BigDecimal("7.00"), result.updatedReward().getDebtAccruedInterestCarry());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    assertEquals(Optional.of(new BigDecimal("0.00")), txCaptor.getValue().getDebtPrincipalSnapshot());
    assertEquals(Optional.of(new BigDecimal("5.00")), txCaptor.getValue().getDebtInterestSnapshot());
    assertEquals(Optional.of(new BigDecimal("67.00")), txCaptor.getValue().getDebtRemainingSnapshot());
  }

  @Test
  @DisplayName("Valor maior ou igual ao total efetivo deve limitar ao total da dívida e quitar/excluir o card")
  void shouldCapPaymentAtEffectivePriceAndDeleteDebtWhenFullyPaid() {
    // 20.00 base + 4.00 juros (4 ciclos * 1.00) = 24.00; usuário envia 40.00 -> cobra apenas 24.00 e quita
    Reward debt = buildOverdueDebt(new BigDecimal("20.00"), LocalDate.of(2026, 11, 10));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));

    var result = useCase.execute(rewardId, new BigDecimal("40.00"), userId);

    assertTrue(result.fullyPaid());
    assertEquals(new BigDecimal("24.00"), result.amountPaid());
    assertEquals(new BigDecimal("20.00"), result.principalPaid());
    assertEquals(new BigDecimal("4.00"), result.interestPaid());
    assertEquals(new BigDecimal("0.00"), result.remainingBalance());
    assertEquals(new BigDecimal("26.00"), result.updatedUserCoins());
    assertNull(result.updatedReward());

    verify(rewardRepository).deleteById(rewardId);
    verify(rewardRepository, never()).save(any());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    assertEquals(Optional.of(new BigDecimal("0.00")), txCaptor.getValue().getDebtRemainingSnapshot());
  }

  @Test
  @DisplayName("Deve rejeitar saldo insuficiente, recompensa não-dívida ou valor inválido")
  void shouldRejectInsufficientFundsNonDebtAndInvalidAmount() {
    Reward debt = buildOverdueDebt(new BigDecimal("60.00"), LocalDate.of(2026, 11, 10));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));

    // Usuário tem 50.00, tenta pagar 60.00 -> DomainValidationException
    assertThrows(DomainValidationException.class,
        () -> useCase.execute(rewardId, new BigDecimal("60.00"), userId));

    // Valor <= 0 -> DomainValidationException
    assertThrows(DomainValidationException.class,
        () -> useCase.execute(rewardId, BigDecimal.ZERO, userId));

    // Recompensa comum -> DomainValidationException
    Reward regular = new Reward(
        rewardId, userId, "Café", new BigDecimal("5.00"), List.of(), RewardType.SINGLE_USE,
        0, "coffee", null, RewardCategory.WELLNESS, null, RewardPackageLevel.BASIC);
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(regular));
    assertThrows(DomainValidationException.class,
        () -> useCase.execute(rewardId, new BigDecimal("2.00"), userId));

    verify(rewardRepository, never()).save(any());
    verify(rewardRepository, never()).deleteById(any());
    verify(transactionHistoryRepository, never()).save(any());
  }

  @Test
  @DisplayName("payFull=true deve quitar dívida integralmente e bloquear se expectedMaxAmount estiver defasado após virada do dia")
  void shouldSupportFullSettlementAndGuardAgainstStaleExpectedMaxAmount() {
    // 20.00 base + 4.00 juros = 24.00 efetivo
    Reward debt = buildOverdueDebt(new BigDecimal("20.00"), LocalDate.of(2026, 11, 10));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));

    // Cliente viu preço antigo (23.00) antes da meia-noite -> bloqueia cobrança silenciosa maior
    assertThrows(DomainValidationException.class,
        () -> useCase.execute(rewardId, null, true, new BigDecimal("23.00"), userId));
    verify(userRepository, never()).save(any());
    verify(rewardRepository, never()).deleteById(any());

    // Com expectedMaxAmount alinhado (24.00) -> quita normalmente e retorna saldo exato atualizado
    var result = useCase.execute(rewardId, null, true, new BigDecimal("24.00"), userId);
    assertTrue(result.fullyPaid());
    assertEquals(new BigDecimal("24.00"), result.amountPaid());
    assertEquals(new BigDecimal("20.00"), result.principalPaid());
    assertEquals(new BigDecimal("4.00"), result.interestPaid());
    assertEquals(new BigDecimal("0.00"), result.remainingBalance());
    assertEquals(new BigDecimal("26.00"), result.updatedUserCoins());
    assertNull(result.updatedReward());
    verify(rewardRepository).deleteById(rewardId);
  }
}
