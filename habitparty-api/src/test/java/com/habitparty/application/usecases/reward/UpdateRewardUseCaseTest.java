package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;

@ExtendWith(MockitoExtension.class)
class UpdateRewardUseCaseTest {

  @Mock
  private RewardRepository rewardRepository;

  @Mock
  private UserRepository userRepository;

  @InjectMocks
  private UpdateRewardUseCase useCase;

  private UUID userId;
  private User freeUser;

  @BeforeEach
  void setUp() {
    userId = UUID.randomUUID();
    freeUser = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "hashed",
        BigDecimal.TEN,
        BigDecimal.TEN,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  private Reward buildReward(
      String name, RewardType type, RewardCategory category, RewardPackageLevel pkg, Integer minutes) {
    return new Reward(
        UUID.randomUUID(),
        userId,
        name,
        new BigDecimal("10"),
        List.of(),
        type,
        0,
        "gamepad",
        null,
        category,
        minutes,
        pkg);
  }

  @Test
  @DisplayName("Deve bloquear renomeação de variante quando isso dividir o grupo e ultrapassar o limite de 12 cards")
  void shouldBlockVariantSplitThatExceedsFreeCardLimit() {
    List<Reward> userRewards = new ArrayList<>();
    for (int i = 0; i < RewardGrouping.FREE_MAX_REWARD_CARDS - 1; i++) {
      userRewards.add(buildReward(
          "Card " + i, RewardType.SINGLE_USE, RewardCategory.NONE, RewardPackageLevel.NONE, null));
    }
    Reward v1 = buildReward(
        "Videogame (30m)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.BASIC, 30);
    Reward v2 = buildReward(
        "Videogame (1h)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.PREMIUM, 60);
    userRewards.add(v1);
    userRewards.add(v2);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(userRewards);

    UpdateRewardCommand splitCmd = new UpdateRewardCommand(
        "Netflix (1h)",
        "tv",
        null,
        new BigDecimal("15"),
        RewardCategory.ENTERTAINMENT,
        List.of(),
        RewardType.TIME_BASED,
        RewardPackageLevel.PREMIUM,
        60);

    assertThrows(LimitExceededException.class, () -> useCase.execute(v2.getId(), splitCmd, userId));
    verify(rewardRepository, never()).save(any());
  }

  @Test
  @DisplayName("Usuário Free legado com mais de 12 cards pode continuar editando um card sem criar novos grupos")
  void shouldAllowGrandfatheredUserToEditExistingCardWithoutIncreasingGroupCount() {
    List<Reward> userRewards = new ArrayList<>();
    for (int i = 0; i < 15; i++) {
      userRewards.add(buildReward(
          "Card " + i, RewardType.SINGLE_USE, RewardCategory.NONE, RewardPackageLevel.NONE, null));
    }
    Reward target = userRewards.get(0);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(userRewards);
    when(rewardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    UpdateRewardCommand editCmd = new UpdateRewardCommand(
        "Card Renomeado",
        "gift",
        "Nova desc",
        new BigDecimal("12"),
        RewardCategory.NONE,
        List.of(),
        RewardType.SINGLE_USE,
        RewardPackageLevel.NONE,
        null);

    Reward updated = useCase.execute(target.getId(), editCmd, userId);
    assertEquals("Card Renomeado", updated.getName());
    verify(rewardRepository).save(target);
  }

  @Test
  @DisplayName("Deve bloquear alteração do pacote para um nível já existente no mesmo card")
  void shouldRejectUpdatingPackageToDuplicateTierInSameGroup() {
    Reward v1 = buildReward(
        "Videogame (30m)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.BASIC, 30);
    Reward v2 = buildReward(
        "Videogame (1h)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.PREMIUM, 60);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(v1, v2));

    UpdateRewardCommand duplicateTierCmd = new UpdateRewardCommand(
        "Videogame (1h)",
        "gamepad",
        null,
        new BigDecimal("15"),
        RewardCategory.ENTERTAINMENT,
        List.of(),
        RewardType.TIME_BASED,
        RewardPackageLevel.BASIC,
        60);

    assertThrows(DomainValidationException.class, () -> useCase.execute(v2.getId(), duplicateTierCmd, userId));
    verify(rewardRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve validar cota de dívidas ao converter regular em dívida e bloquear conversão de dívida ativa para categoria comum")
  void shouldValidateDebtQuotaAndBlockConvertingDebtBackToRegular() {
    java.util.List<Reward> fullDebtsPlusOneRegular = new java.util.ArrayList<>();
    for (int i = 0; i < RewardGrouping.MAX_ACTIVE_DEBTS; i++) {
      fullDebtsPlusOneRegular.add(buildReward(
          "Dívida " + i, RewardType.SINGLE_USE, RewardCategory.DEBT, RewardPackageLevel.NONE, null));
    }
    Reward regularTarget = buildReward(
        "Regular", RewardType.SINGLE_USE, RewardCategory.NONE, RewardPackageLevel.NONE, null);
    fullDebtsPlusOneRegular.add(regularTarget);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(fullDebtsPlusOneRegular);

    UpdateRewardCommand toDebtCmd = new UpdateRewardCommand(
        "Regular", "gift", null, new BigDecimal("10"), RewardCategory.DEBT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, null);
    assertThrows(LimitExceededException.class, () -> useCase.execute(regularTarget.getId(), toDebtCmd, userId));

    Reward debtTarget = buildReward(
        "Dívida Extra", RewardType.SINGLE_USE, RewardCategory.DEBT, RewardPackageLevel.NONE, null);
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(debtTarget));

    UpdateRewardCommand toRegularCmd = new UpdateRewardCommand(
        "Dívida Extra", "gift", null, new BigDecimal("10"), RewardCategory.NONE,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, null);
    assertThrows(DomainValidationException.class, () -> useCase.execute(debtTarget.getId(), toRegularCmd, userId));
    verify(rewardRepository, never()).save(any());
  }

  @Test
  @DisplayName("Edição de dívida fora da carência deve cristalizar juros já vencidos sem apagá-los retroativamente ao trocar perfil/preço")
  void shouldCrystallizeAccruedInterestWhenChangingProfileOrPriceAfterGracePeriod() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-11-29T12:00:00Z"),
        java.time.ZoneOffset.UTC);
    UpdateRewardUseCase timedUseCase = new UpdateRewardUseCase(rewardRepository, userRepository, fixedClock);

    // D0 = 2026-11-20, hoje = 2026-11-29 -> 8 ciclos * 5% de 12.00 = 4.80 de juros já vencidos
    LocalDate originalStart = LocalDate.of(2026, 11, 20);
    Reward existingDebt = new Reward(
        UUID.randomUUID(),
        userId,
        "Série extra",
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
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT,
        originalStart,
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        false);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(existingDebt));
    when(rewardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    UpdateRewardCommand editCmd = new UpdateRewardCommand(
        "Leitura extra",
        "book",
        "Ajustado para construtivo",
        new BigDecimal("8.00"),
        RewardCategory.DEBT,
        List.of(),
        RewardType.SINGLE_USE,
        RewardPackageLevel.NONE,
        30,
        null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.CONSTRUCTIVE,
        true);

    Reward updated = timedUseCase.execute(existingDebt.getId(), editCmd, userId);

    // Juros de 4.80 foram cristalizados em carry e relógio reiniciado hoje com graceDays = 0 (nova taxa vale só para frente)
    assertEquals(new BigDecimal("4.80"), updated.getDebtAccruedInterestCarry());
    assertEquals(Optional.of(LocalDate.of(2026, 11, 29)), updated.getDebtInterestStartedOn());
    assertEquals(Optional.of(0), updated.getDebtGraceDays());
    assertEquals(Optional.of(new BigDecimal("0.0250")), updated.getDebtInterestDailyRate());
    org.junit.jupiter.api.Assertions.assertTrue(updated.isHardcoreModeEnabled());
  }

  @Test
  @DisplayName("Edição apenas de metadados (nome/descrição) deve preservar debtInterestStartedOn e carência intactos")
  void shouldPreserveDebtStartDateWhenEditingMetadataOnly() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-11-29T12:00:00Z"),
        java.time.ZoneOffset.UTC);
    UpdateRewardUseCase timedUseCase = new UpdateRewardUseCase(rewardRepository, userRepository, fixedClock);

    LocalDate originalStart = LocalDate.of(2026, 11, 20);
    Reward existingDebt = new Reward(
        UUID.randomUUID(),
        userId,
        "Série extra",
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
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT,
        originalStart,
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        false);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(existingDebt));
    when(rewardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    UpdateRewardCommand editCmd = new UpdateRewardCommand(
        "Série renomeada",
        "tv",
        "Nova observação",
        new BigDecimal("12.00"),
        RewardCategory.DEBT,
        List.of(),
        RewardType.SINGLE_USE,
        RewardPackageLevel.NONE,
        30,
        null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT,
        false);

    Reward updated = timedUseCase.execute(existingDebt.getId(), editCmd, userId);

    assertEquals(Optional.of(originalStart), updated.getDebtInterestStartedOn());
    assertEquals(Optional.of(1), updated.getDebtGraceDays());
    assertEquals(new BigDecimal("0.00"), updated.getDebtAccruedInterestCarry());
  }

  @Test
  @DisplayName("Compromisso rígido Hardcore deve bloquear desativação, redução de valor e redução da taxa de juros")
  void shouldEnforceStrictHardcoreCommitmentOnEdit() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-11-29T12:00:00Z"),
        java.time.ZoneOffset.UTC);
    UpdateRewardUseCase timedUseCase = new UpdateRewardUseCase(rewardRepository, userRepository, fixedClock);

    Reward hardcoreDebt = new Reward(
        UUID.randomUUID(),
        userId,
        "Dívida Hardcore",
        new BigDecimal("20.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.DEBT,
        60,
        RewardPackageLevel.NONE,
        null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT,
        LocalDate.of(2026, 11, 25),
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        true);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(hardcoreDebt));

    // 1. Tentar desativar Modo Hardcore -> bloqueado
    UpdateRewardCommand disableHardcore = new UpdateRewardCommand(
        "Dívida Hardcore", "tv", null, new BigDecimal("20.00"), RewardCategory.DEBT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, 60, null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT, false);
    assertThrows(DomainValidationException.class,
        () -> timedUseCase.execute(hardcoreDebt.getId(), disableHardcore, userId));

    // 2. Tentar reduzir o valor principal -> bloqueado
    UpdateRewardCommand lowerPrice = new UpdateRewardCommand(
        "Dívida Hardcore", "tv", null, new BigDecimal("5.00"), RewardCategory.DEBT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, 60, null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT, true);
    assertThrows(DomainValidationException.class,
        () -> timedUseCase.execute(hardcoreDebt.getId(), lowerPrice, userId));

    // 3. Tentar reduzir taxa de 5% para 2,5% (CONSTRUCTIVE) -> bloqueado
    UpdateRewardCommand lowerRate = new UpdateRewardCommand(
        "Dívida Hardcore", "tv", null, new BigDecimal("20.00"), RewardCategory.DEBT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, 60, null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.CONSTRUCTIVE, true);
    assertThrows(DomainValidationException.class,
        () -> timedUseCase.execute(hardcoreDebt.getId(), lowerRate, userId));

    verify(rewardRepository, never()).save(any());

    // 4. Editar título e aumentar o valor continua permitido
    when(rewardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    UpdateRewardCommand validUpdate = new UpdateRewardCommand(
        "Dívida Hardcore Ajustada", "tv", "Aumentei por outro episódio", new BigDecimal("25.00"), RewardCategory.DEBT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, 60, null,
        com.habitparty.core.domain.enums.DebtReferenceProfile.ENTERTAINMENT, true);
    Reward updated = timedUseCase.execute(hardcoreDebt.getId(), validUpdate, userId);
    assertEquals("Dívida Hardcore Ajustada", updated.getName());
    assertEquals(new BigDecimal("25.00"), updated.getPrice());
    org.junit.jupiter.api.Assertions.assertTrue(updated.isHardcoreModeEnabled());
  }

  @Test
  @DisplayName("Deve limpar fila ao converter card solo para Mystery Box e reatribuir fila ao irmão sobrevivente ao separar grupo")
  void shouldCleanOrReassignQueueItemsWhenRewardTypeOrGroupChanges() {
    com.habitparty.application.ports.RewardQueueItemRepository queuePort =
        org.mockito.Mockito.mock(com.habitparty.application.ports.RewardQueueItemRepository.class);
    com.habitparty.application.ports.InventoryItemRepository inventoryItemPort =
        org.mockito.Mockito.mock(com.habitparty.application.ports.InventoryItemRepository.class);
    UpdateRewardUseCase queueAwareUseCase = new UpdateRewardUseCase(
        rewardRepository, userRepository, java.time.Clock.systemUTC());
    queueAwareUseCase.setQueuePort(queuePort);
    queueAwareUseCase.setInventoryItemPort(inventoryItemPort);

    Reward solo = buildReward(
        "Jogar Game", RewardType.SINGLE_USE, RewardCategory.ENTERTAINMENT, RewardPackageLevel.NONE, null);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(solo));
    when(rewardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(queuePort.deleteAllAndCountByUserIdAndRewardIds(userId, List.of(solo.getId()))).thenReturn(2);

    UpdateRewardCommand toBoxCmd = new UpdateRewardCommand(
        "Baú Surpresa", "gift", null, new BigDecimal("15"), RewardCategory.LUCK,
        List.of(), RewardType.MISTERY_BOX, RewardPackageLevel.BASIC, null,
        List.of(
            new com.habitparty.core.domain.entities.reward.MysteryBoxLootItem("Café", "coffee", null),
            new com.habitparty.core.domain.entities.reward.MysteryBoxLootItem("Vídeo", "clapperboard", 25),
            new com.habitparty.core.domain.entities.reward.MysteryBoxLootItem("Jogo", "gamepad", 45)));
    queueAwareUseCase.execute(solo.getId(), toBoxCmd, userId);
    verify(queuePort).deleteAllAndCountByUserIdAndRewardIds(userId, List.of(solo.getId()));
    verify(inventoryItemPort).clearQueueItemForActiveItemsByRewardIds(userId, List.of(solo.getId()));

    Reward v1 = buildReward(
        "Videogame (30m)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.BASIC, 30);
    Reward v2 = buildReward(
        "Videogame (1h)", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.PREMIUM, 60);
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(v1, v2));

    UpdateRewardCommand splitCmd = new UpdateRewardCommand(
        "Série (30m)", "tv", null, new BigDecimal("10"), RewardCategory.ENTERTAINMENT,
        List.of(), RewardType.TIME_BASED, RewardPackageLevel.BASIC, 30);
    queueAwareUseCase.execute(v1.getId(), splitCmd, userId);
    verify(queuePort).reassignRewardIds(userId, List.of(v1.getId()), v2.getId());

    Reward soloTimeBased = buildReward(
        "Videogame Solo", RewardType.TIME_BASED, RewardCategory.ENTERTAINMENT, RewardPackageLevel.BASIC, 30);
    when(rewardRepository.findAllByUserId(userId)).thenReturn(List.of(soloTimeBased));
    UpdateRewardCommand toSingleUseCmd = new UpdateRewardCommand(
        "Videogame Solo", "gamepad", null, new BigDecimal("10"), RewardCategory.ENTERTAINMENT,
        List.of(), RewardType.SINGLE_USE, RewardPackageLevel.NONE, null);
    queueAwareUseCase.execute(soloTimeBased.getId(), toSingleUseCmd, userId);
    verify(queuePort).disableTrackTimeByUserIdAndRewardIds(userId, List.of(soloTimeBased.getId()));
  }
}
