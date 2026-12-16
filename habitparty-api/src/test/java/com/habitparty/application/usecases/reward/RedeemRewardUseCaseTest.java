package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.InventoryItemRepository;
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
import com.habitparty.core.exceptions.LimitExceededException;

@ExtendWith(MockitoExtension.class)
class RedeemRewardUseCaseTest {

  @Mock
  private RewardRepository rewardRepository;

  @Mock
  private UserRepository userRepository;

  @Mock
  private InventoryItemRepository inventoryItemRepository;

  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  @InjectMocks
  private RedeemRewardUseCase useCase;

  private UUID userId;
  private UUID rewardId;
  private User user;

  @BeforeEach
  void setUp() {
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
        new BigDecimal("100.00"),
        new BigDecimal("100.00"),
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  @Test
  @DisplayName("Recompensa na categoria DEBT deve descontar moedas imediatamente sem enviar para a mochila mesmo se lotada")
  void shouldImmediatelySettleDebtRewardWithoutAddingToInventory() {
    Reward debtReward = new Reward(
        rewardId,
        userId,
        "Vídeo urgente no YouTube",
        new BigDecimal("25.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        "Precisei assistir durante a entrega urgente",
        RewardCategory.DEBT,
        null,
        RewardPackageLevel.NONE);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debtReward));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    useCase.execute(rewardId, userId);

    assertEquals(new BigDecimal("75.00"), user.getCurrentCoins());
    assertEquals(0, user.getStats().getTotalRewardsRedeemed());
    verify(userRepository).findByIdForUpdate(userId);
    verify(userRepository).save(user);
    verify(inventoryItemRepository, never()).countByUserId(any());
    verify(inventoryItemRepository, never()).getMaxOrderIndex(any());
    verify(inventoryItemRepository, never()).save(any());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    verify(rewardRepository).deleteById(rewardId);
    assertEquals(TransactionType.DEBT_PAID, txCaptor.getValue().getTransactionType());
    assertEquals(Optional.empty(), txCaptor.getValue().getPackageLevelSnapshot());
    assertEquals(Optional.of(new BigDecimal("-25.00")), txCaptor.getValue().getGoldAmount());
    assertEquals(Optional.of(rewardId), txCaptor.getValue().getReferenceId());
    assertEquals(Optional.of("Precisei assistir durante a entrega urgente"),
        txCaptor.getValue().getDescriptionSnapshot());
  }

  @Test
  @DisplayName("Recompensas TIME_BASED ou MISTERY_BOX na categoria DEBT devem ser rejeitadas para não burlar mochila ou caixa")
  void shouldRejectNonSingleUseRewardsInDebtCategory() {
    Reward debtCoupon = new Reward(
        rewardId,
        userId,
        "Excesso no videogame",
        new BigDecimal("30.00"),
        List.of(),
        RewardType.TIME_BASED,
        0,
        "gamepad",
        null,
        RewardCategory.DEBT,
        60,
        null);

    Reward debtBox = new Reward(
        rewardId,
        userId,
        "Caixa Dívida",
        new BigDecimal("30.00"),
        List.of(),
        RewardType.MISTERY_BOX,
        0,
        "gift",
        null,
        RewardCategory.DEBT,
        null,
        RewardPackageLevel.BASIC);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debtCoupon));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    assertThrows(DomainValidationException.class, () -> useCase.execute(rewardId, userId));

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debtBox));
    assertThrows(DomainValidationException.class, () -> useCase.execute(rewardId, userId));

    verify(userRepository, never()).save(any());
    verify(inventoryItemRepository, never()).save(any());
    verify(transactionHistoryRepository, never()).save(any());
  }

  @Test
  @DisplayName("Recompensa comum SingleUse deve continuar respeitando limite e indo para a mochila")
  void shouldSendRegularSingleUseRewardToInventoryAndCheckCapacity() {
    Reward regularReward = new Reward(
        rewardId,
        userId,
        "Chocolate",
        new BigDecimal("15.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "pizza",
        "   ",
        RewardCategory.ENTERTAINMENT,
        null,
        null);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(regularReward));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemRepository.countByUserId(userId)).thenReturn(2);
    when(inventoryItemRepository.getMaxOrderIndex(userId)).thenReturn(2);

    useCase.execute(rewardId, userId);

    assertEquals(new BigDecimal("85.00"), user.getCurrentCoins());
    verify(userRepository).findByIdForUpdate(userId);
    verify(inventoryItemRepository).save(any());
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    assertEquals(TransactionType.REWARD_BOUGHT, txCaptor.getValue().getTransactionType());
    assertEquals(Optional.empty(), txCaptor.getValue().getDescriptionSnapshot());
  }

  @Test
  @DisplayName("Recompensa comum deve falhar quando a mochila estiver lotada")
  void shouldThrowLimitExceededWhenRegularRewardAndBackpackFull() {
    Reward regularReward = new Reward(
        rewardId,
        userId,
        "Cinema",
        new BigDecimal("15.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "clapperboard",
        null,
        RewardCategory.ENTERTAINMENT,
        null,
        null);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(regularReward));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemRepository.countByUserId(userId)).thenReturn(20);

    assertThrows(LimitExceededException.class, () -> useCase.execute(rewardId, userId));
    verify(inventoryItemRepository, never()).save(any());
  }

  @Test
  @DisplayName("Resgate de Cupom de Tempo deve gravar rewardType, rewardCategory e durationMinutes no histórico")
  void shouldPersistTimeCouponMetadataSnapshotsOnRewardBought() {
    Reward timeCoupon = new Reward(
        rewardId,
        userId,
        "YouTube / Twitch (30m)",
        new BigDecimal("10.00"),
        List.of(),
        RewardType.TIME_BASED,
        0,
        "tv",
        null,
        RewardCategory.ENTERTAINMENT,
        30,
        RewardPackageLevel.BASIC);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(timeCoupon));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemRepository.countByUserId(userId)).thenReturn(0);
    when(inventoryItemRepository.getMaxOrderIndex(userId)).thenReturn(0);

    useCase.execute(rewardId, userId);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    TransactionHistory saved = txCaptor.getValue();
    assertEquals(TransactionType.REWARD_BOUGHT, saved.getTransactionType());
    assertEquals(Optional.of(RewardType.TIME_BASED), saved.getRewardTypeSnapshot());
    assertEquals(Optional.of("ENTERTAINMENT"), saved.getRewardCategorySnapshot());
    assertEquals(Optional.of(30), saved.getDurationMinutesSnapshot());
  }

  @Test
  @DisplayName("Quitação de Dívida com perfil CONSTRUCTIVE e duração deve gravar metadados de tempo e categoria no histórico")
  void shouldPersistDebtReferenceProfileAndDurationOnDebtPaid() {
    Reward constructiveDebt = new Reward(
        rewardId,
        userId,
        "Guitar",
        new BigDecimal("12.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "music",
        "Toquei 45 min sem comprar antes",
        RewardCategory.DEBT,
        45,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.CONSTRUCTIVE);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(constructiveDebt));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    useCase.execute(rewardId, userId);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    TransactionHistory saved = txCaptor.getValue();
    assertEquals(TransactionType.DEBT_PAID, saved.getTransactionType());
    assertEquals(Optional.of(RewardType.TIME_BASED), saved.getRewardTypeSnapshot());
    assertEquals(Optional.of("CONSTRUCTIVE"), saved.getRewardCategorySnapshot());
    assertEquals(Optional.of(45), saved.getDurationMinutesSnapshot());
  }

  @Test
  @DisplayName("Quitação de Dívida sem duração informada deve gravar SINGLE_USE preservando a categoria de referência")
  void shouldPersistSingleUseRewardTypeWhenDebtHasNoDuration() {
    Reward entertainmentDebtNoDuration = new Reward(
        rewardId,
        userId,
        "Série Sem Duração",
        new BigDecimal("12.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.DEBT,
        null,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.ENTERTAINMENT);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(entertainmentDebtNoDuration));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    useCase.execute(rewardId, userId);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    TransactionHistory saved = txCaptor.getValue();
    assertEquals(TransactionType.DEBT_PAID, saved.getTransactionType());
    assertEquals(Optional.of(RewardType.SINGLE_USE), saved.getRewardTypeSnapshot());
    assertEquals(Optional.of("ENTERTAINMENT"), saved.getRewardCategorySnapshot());
    assertEquals(Optional.empty(), saved.getDurationMinutesSnapshot());
  }

  @Test
  @DisplayName("Quitação de dívida com juros acumulados deve cobrar o valor efetivo e registrar base e juros no histórico")
  void shouldChargeEffectivePriceAndPersistPrincipalAndInterestSnapshotsOnDebtPaid() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-11-15T15:00:00Z"),
        java.time.ZoneOffset.UTC);
    RedeemRewardUseCase timedUseCase = new RedeemRewardUseCase(
        rewardRepository, userRepository, inventoryItemRepository, transactionHistoryRepository, fixedClock);

    // Criada dia 10, paga dia 15 -> carência D0/D1, juros em D2, D3, D4, D5 (4 ciclos * 0.60 = 2.40 -> 14.40)
    Reward overdueDebt = new Reward(
        rewardId,
        userId,
        "Excesso YouTube",
        new BigDecimal("12.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.DEBT,
        30,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.ENTERTAINMENT,
        LocalDate.of(2026, 11, 10),
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        true);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(overdueDebt));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    timedUseCase.execute(rewardId, userId);

    assertEquals(new BigDecimal("85.60"), user.getCurrentCoins());
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryRepository).save(txCaptor.capture());
    TransactionHistory saved = txCaptor.getValue();
    assertEquals(TransactionType.DEBT_PAID, saved.getTransactionType());
    assertEquals(Optional.of(new BigDecimal("-14.40")), saved.getGoldAmount());
    assertEquals(Optional.of(new BigDecimal("14.40")), saved.getPriceSnapshot());
    assertEquals(Optional.of(new BigDecimal("12.00")), saved.getDebtPrincipalSnapshot());
    assertEquals(Optional.of(new BigDecimal("2.40")), saved.getDebtInterestSnapshot());
    verify(rewardRepository).deleteById(rewardId);
  }

  @Test
  @DisplayName("Compra de recompensa regular deve ser bloqueada quando o usuário possuir dívida ativa em Modo Hardcore")
  void shouldBlockRegularRewardRedemptionWhenHardcoreDebtIsActive() {
    Reward regularReward = new Reward(
        rewardId,
        userId,
        "Café Especial",
        new BigDecimal("4.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "coffee",
        null,
        RewardCategory.WELLNESS,
        null,
        RewardPackageLevel.BASIC);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(regularReward));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.existsHardcoreDebtByUserId(userId)).thenReturn(true);

    assertThrows(DomainValidationException.class, () -> useCase.execute(rewardId, userId));
    verify(userRepository, never()).save(any());
    verify(inventoryItemRepository, never()).save(any());
    verify(transactionHistoryRepository, never()).save(any());
  }

  @Test
  @DisplayName("Ao resgatar a recompensa marcada como meta, deve desmarcá-la automaticamente")
  void shouldUnmarkGoalWhenRedeemingGoalReward() {
    Reward goalReward = new Reward(
        rewardId,
        userId,
        "1 Ep. de Anime",
        new BigDecimal("6.50"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.ENTERTAINMENT,
        null,
        RewardPackageLevel.BASIC,
        null,
        null,
        null,
        null,
        null,
        null,
        false,
        null,
        null,
        null,
        null,
        true);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(goalReward));
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.existsHardcoreDebtByUserId(userId)).thenReturn(false);
    when(inventoryItemRepository.countByUserId(userId)).thenReturn(0);
    when(inventoryItemRepository.getMaxOrderIndex(userId)).thenReturn(-1);
    when(inventoryItemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    useCase.execute(rewardId, userId);

    assertFalse(goalReward.isGoal());
    verify(rewardRepository).save(goalReward);
    assertEquals(new BigDecimal("93.50"), user.getCurrentCoins());
  }
}
