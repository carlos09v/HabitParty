package com.habitparty.application.usecases.transaction;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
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
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ActiveDebtPayment;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;

class ReverseTransactionUseCaseTest {

  private TransactionHistoryRepository txPort;
  private UserRepository userPort;
  private RewardRepository rewardPort;
  private InventoryItemRepository inventoryItemPort;
  private FocusRecordRepository focusRecordPort;
  private ReverseTransactionUseCase reverseUseCase;
  private UpdateTransactionNoteUseCase noteUseCase;

  private UUID userId;
  private Clock fixedClock;

  @BeforeEach
  void setUp() {
    txPort = mock(TransactionHistoryRepository.class);
    userPort = mock(UserRepository.class);
    rewardPort = mock(RewardRepository.class);
    inventoryItemPort = mock(InventoryItemRepository.class);
    focusRecordPort = mock(FocusRecordRepository.class);
    fixedClock = Clock.fixed(Instant.parse("2026-10-20T14:00:00Z"), ZoneOffset.UTC);

    reverseUseCase = new ReverseTransactionUseCase(
        txPort, userPort, rewardPort, inventoryItemPort, focusRecordPort, fixedClock);
    noteUseCase = new UpdateTransactionNoteUseCase(txPort, focusRecordPort);

    userId = UUID.randomUUID();
  }

  private User createUser(BigDecimal coins, boolean premium) {
    User user = new User(
        userId,
        UserRole.USER,
        premium,
        "Player",
        "player",
        "player@test.com",
        "hash",
        coins,
        new BigDecimal("100.00"),
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        100,
        0,
        3,
        LocalDateTime.of(2026, 1, 1, 10, 0));
    user.setTimezone("UTC");
    return user;
  }

  @Test
  @DisplayName("Estornar DEBT_PAID total restaura dívida deletada com juros/hardcore/createdAt preservados e reembolsa sem inflar totalGoldEarned")
  void shouldReverseFullDebtPayoffRestoringDebtMetadataAndRefundingCoinsWithoutInflatingEarned() {
    User user = createUser(new BigDecimal("5.00"), false);
    BigDecimal earnedBefore = user.getStats().getTotalGoldEarned();

    UUID debtId = UUID.randomUUID();
    LocalDate createdDate = LocalDate.of(2026, 10, 1);
    LocalDateTime debtCreatedAt = LocalDateTime.of(2026, 10, 1, 9, 30);
    Reward originalDebt = new Reward(
        debtId, userId, "Assinatura Extra", new BigDecimal("50.00"), List.of("financas"),
        RewardType.SINGLE_USE, 2, "credit_card", "Dívida hardcore", RewardCategory.DEBT,
        null, null, null, DebtReferenceProfile.CONSTRUCTIVE,
        createdDate, new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1,
        true, new BigDecimal("50.00"), new BigDecimal("3.00"), new BigDecimal("1.00"),
        debtCreatedAt);

    String snapshotJson = TransactionReversalPayload.toJson(
        TransactionReversalPayload.forDebtPayment(originalDebt, true));
    UUID txId = UUID.randomUUID();
    TransactionHistory debtPaidTx = new TransactionHistory(
        txId, userId, debtId, new BigDecimal("-53.00"), 0, new BigDecimal("53.00"),
        TransactionType.DEBT_PAID, "Assinatura Extra", "credit_card", null, null, List.of("financas"),
        null, "Dívida hardcore", null, null, RewardType.SINGLE_USE, "CONSTRUCTIVE", null,
        new BigDecimal("50.00"), new BigDecimal("3.00"), BigDecimal.ZERO,
        LocalDateTime.of(2026, 10, 19, 18, 0), snapshotJson, null);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(txPort.findByIdAndUserId(txId, userId)).thenReturn(Optional.of(debtPaidTx));
    when(txPort.findLatestNonReversedDebtPaymentStatusByReferenceIds(userId, List.of(debtId)))
        .thenReturn(Map.of(debtId, new ActiveDebtPayment(txId, false)));
    when(rewardPort.findById(debtId)).thenReturn(Optional.empty());
    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of());
    when(txPort.markReversed(txId, userId, LocalDateTime.of(2026, 10, 20, 14, 0))).thenReturn(1);

    var result = reverseUseCase.execute(txId, userId);

    assertEquals(new BigDecimal("58.00"), result.currentCoins());
    assertEquals(new BigDecimal("58.00"), user.getCurrentCoins());
    assertEquals(earnedBefore, user.getStats().getTotalGoldEarned());
    assertEquals(debtId, result.restoredRewardId());

    ArgumentCaptor<Reward> savedDebtCaptor = ArgumentCaptor.forClass(Reward.class);
    verify(rewardPort).save(savedDebtCaptor.capture());
    Reward restored = savedDebtCaptor.getValue();
    assertEquals(debtId, restored.getId());
    assertEquals(new BigDecimal("50.00"), restored.getPrice());
    assertEquals(createdDate, restored.getDebtInterestStartedOn().orElseThrow());
    assertEquals(1, restored.getDebtGraceDays().orElseThrow());
    assertTrue(restored.isHardcoreModeEnabled());
    assertEquals(new BigDecimal("3.00"), restored.getDebtAccruedInterestCarry());
    assertEquals(new BigDecimal("1.00"), restored.getDebtInterestPaidTotal());
    assertEquals(debtCreatedAt, restored.getCreatedAt().orElseThrow());
  }

  @Test
  @DisplayName("Bloqueia estorno de pagamento parcial antigo se existir pagamento mais recente não estornado")
  void shouldRejectOutOfOrderDebtPaymentReversal() {
    User user = createUser(new BigDecimal("20.00"), false);
    UUID debtId = UUID.randomUUID();
    Reward debtSnapshot = new Reward(
        debtId, userId, "Dívida", new BigDecimal("40.00"), List.of(),
        RewardType.SINGLE_USE, 0, null, null, RewardCategory.DEBT,
        null, null, null, DebtReferenceProfile.SINGLE_USE,
        LocalDate.of(2026, 10, 10), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1,
        false, new BigDecimal("40.00"), BigDecimal.ZERO, BigDecimal.ZERO, LocalDateTime.now());
    UUID olderTxId = UUID.randomUUID();
    UUID newerTxId = UUID.randomUUID();

    TransactionHistory olderTx = new TransactionHistory(
        olderTxId, userId, debtId, new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.DEBT_PAID, "Dívida", null, null, null, List.of(),
        null, null, null, null, RewardType.SINGLE_USE, null, null,
        new BigDecimal("10.00"), BigDecimal.ZERO, new BigDecimal("30.00"),
        LocalDateTime.of(2026, 10, 11, 10, 0),
        TransactionReversalPayload.toJson(TransactionReversalPayload.forDebtPayment(debtSnapshot, false)),
        null);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(txPort.findByIdAndUserId(olderTxId, userId)).thenReturn(Optional.of(olderTx));
    when(txPort.findLatestNonReversedDebtPaymentStatusByReferenceIds(userId, List.of(debtId)))
        .thenReturn(Map.of(debtId, new ActiveDebtPayment(newerTxId, false)));

    DomainValidationException visibleErr = assertThrows(
        DomainValidationException.class, () -> reverseUseCase.execute(olderTxId, userId));
    assertTrue(visibleErr.getMessage().contains("Estorne primeiro o pagamento mais recente"));

    when(txPort.findLatestNonReversedDebtPaymentStatusByReferenceIds(userId, List.of(debtId)))
        .thenReturn(Map.of(debtId, new ActiveDebtPayment(newerTxId, true)));

    DomainValidationException hiddenErr = assertThrows(
        DomainValidationException.class, () -> reverseUseCase.execute(olderTxId, userId));
    assertTrue(hiddenErr.getMessage().contains("oculto no extrato"));
    verify(rewardPort, never()).save(any());
  }

  @Test
  @DisplayName("Estornar REWARD_BOUGHT com item AVAILABLE sem sessões remove item, reembolsa moedas e reverte rewardsRedeemed")
  void shouldReverseUntouchedRewardPurchase() {
    User user = createUser(new BigDecimal("10.00"), false);
    user.getStats().recordRewardRedeemed();
    user.getStats().recordRewardRedeemed();
    user.getStats().recordRewardRedeemed();
    UUID rewardId = UUID.randomUUID();
    UUID itemId = UUID.randomUUID();
    InventoryItem item = new InventoryItem(
        itemId, userId, rewardId, "Jogar Videogame", new BigDecimal("25.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, "gamepad",
        RewardPackageLevel.BASIC, 1800, LocalDateTime.of(2026, 10, 19, 12, 0));

    String snapshotJson = TransactionReversalPayload.toJson(
        TransactionReversalPayload.forRewardPurchase(itemId));
    UUID txId = UUID.randomUUID();
    TransactionHistory boughtTx = new TransactionHistory(
        txId, userId, rewardId, new BigDecimal("-25.00"), 0, new BigDecimal("25.00"),
        TransactionType.REWARD_BOUGHT, "Jogar Videogame", "gamepad", RewardPackageLevel.BASIC,
        null, List.of(), null, null, null, null, RewardType.TIME_BASED, "ENTERTAINMENT", 30,
        null, null, null, LocalDateTime.of(2026, 10, 19, 12, 0), snapshotJson, null);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(txPort.findByIdAndUserId(txId, userId)).thenReturn(Optional.of(boughtTx));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(item));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of());
    when(txPort.markReversed(txId, userId, LocalDateTime.of(2026, 10, 20, 14, 0))).thenReturn(1);

    var result = reverseUseCase.execute(txId, userId);

    verify(inventoryItemPort).deleteById(itemId);
    assertEquals(new BigDecimal("35.00"), result.currentCoins());
    assertEquals(2, user.getStats().getTotalRewardsRedeemed());
    assertEquals(itemId, result.affectedInventoryItemId());
  }

  @Test
  @DisplayName("Bloqueia estorno de REWARD_BOUGHT se cupom já possui FocusRecord vinculado")
  void shouldRejectRewardPurchaseReversalWhenFocusRecordExists() {
    User user = createUser(new BigDecimal("10.00"), false);
    UUID rewardId = UUID.randomUUID();
    UUID itemId = UUID.randomUUID();
    InventoryItem item = new InventoryItem(
        itemId, userId, rewardId, "Jogar", new BigDecimal("25.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, null,
        RewardPackageLevel.BASIC, 900, LocalDateTime.now());
    UUID txId = UUID.randomUUID();
    TransactionHistory boughtTx = new TransactionHistory(
        txId, userId, rewardId, new BigDecimal("-25.00"), 0, new BigDecimal("25.00"),
        TransactionType.REWARD_BOUGHT, "Jogar", null, null, null, List.of(),
        null, null, null, null, RewardType.TIME_BASED, null, 30,
        null, null, null, LocalDateTime.now(),
        TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(itemId)), null);

    FocusRecord session = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, "15 min usados",
        LocalDateTime.now().minusMinutes(15), LocalDateTime.now(), FocusRecordType.STOPWATCH, 0);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(txPort.findByIdAndUserId(txId, userId)).thenReturn(Optional.of(boughtTx));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(item));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of(session));

    assertThrows(DomainValidationException.class, () -> reverseUseCase.execute(txId, userId));
    verify(inventoryItemPort, never()).deleteById(any());
  }

  @Test
  @DisplayName("Estornar ITEM_DISCARDED restaura item para AVAILABLE se houver espaço na mochila; falha se lotada")
  void shouldReverseItemDiscardedAndEnforceBackpackCapacity() {
    User freeUser = createUser(BigDecimal.TEN, false);
    UUID itemId = UUID.randomUUID();
    UUID txId = UUID.randomUUID();
    InventoryItem discarded = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Sobremesa", new BigDecimal("15.00"),
        RewardType.SINGLE_USE, InventoryItemStatus.DISCARDED, 0, null, null, null, LocalDateTime.now());
    TransactionHistory discardedTx = new TransactionHistory(
        txId, userId, itemId, BigDecimal.ZERO, 0, new BigDecimal("15.00"),
        TransactionType.ITEM_DISCARDED, "Sobremesa", null, null, null, List.of(),
        LocalDateTime.now());

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(txPort.findByIdAndUserId(txId, userId)).thenReturn(Optional.of(discardedTx));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(discarded));
    when(inventoryItemPort.countByUserId(userId)).thenReturn(20);

    assertThrows(LimitExceededException.class, () -> reverseUseCase.execute(txId, userId));

    when(inventoryItemPort.countByUserId(userId)).thenReturn(19);
    when(txPort.markReversed(txId, userId, LocalDateTime.of(2026, 10, 20, 14, 0))).thenReturn(1);

    reverseUseCase.execute(txId, userId);
    assertEquals(InventoryItemStatus.AVAILABLE, discarded.getStatus());
    verify(inventoryItemPort).save(discarded);
  }

  @Test
  @DisplayName("Estornar ITEM_CONSUMED aceita apenas SINGLE_USE e rejeita TIME_BASED")
  void shouldReverseSingleUseConsumedAndRejectTimeBasedConsumed() {
    User user = createUser(BigDecimal.TEN, false);
    UUID singleId = UUID.randomUUID();
    UUID singleTxId = UUID.randomUUID();
    InventoryItem singleItem = new InventoryItem(
        singleId, userId, UUID.randomUUID(), "Pizza", new BigDecimal("40.00"),
        RewardType.SINGLE_USE, InventoryItemStatus.CONSUMED, 0, null, null, null, LocalDateTime.now());
    TransactionHistory singleTx = new TransactionHistory(
        singleTxId, userId, singleId, BigDecimal.ZERO, 0, new BigDecimal("40.00"),
        TransactionType.ITEM_CONSUMED, "Pizza", null, null, null, null, null, null, null, null,
        RewardType.SINGLE_USE, null, null, LocalDateTime.now());

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(txPort.findByIdAndUserId(singleTxId, userId)).thenReturn(Optional.of(singleTx));
    when(inventoryItemPort.findByIdForUpdate(singleId)).thenReturn(Optional.of(singleItem));
    when(inventoryItemPort.countByUserId(userId)).thenReturn(5);
    when(txPort.markReversed(singleTxId, userId, LocalDateTime.of(2026, 10, 20, 14, 0))).thenReturn(1);

    reverseUseCase.execute(singleTxId, userId);
    assertEquals(InventoryItemStatus.AVAILABLE, singleItem.getStatus());

    UUID timeId = UUID.randomUUID();
    UUID timeTxId = UUID.randomUUID();
    InventoryItem timeItem = new InventoryItem(
        timeId, userId, UUID.randomUUID(), "Filme", new BigDecimal("20.00"),
        RewardType.TIME_BASED, InventoryItemStatus.CONSUMED, 0, null, RewardPackageLevel.BASIC,
        0, LocalDateTime.now());
    TransactionHistory timeTx = new TransactionHistory(
        timeTxId, userId, timeId, BigDecimal.ZERO, 0, new BigDecimal("20.00"),
        TransactionType.ITEM_CONSUMED, "Filme", null, null, null, null, null, null, null, null,
        RewardType.TIME_BASED, null, 60, LocalDateTime.now());

    when(txPort.findByIdAndUserId(timeTxId, userId)).thenReturn(Optional.of(timeTx));
    when(inventoryItemPort.findByIdForUpdate(timeId)).thenReturn(Optional.of(timeItem));
    assertThrows(DomainValidationException.class, () -> reverseUseCase.execute(timeTxId, userId));
  }

  @Test
  @DisplayName("evaluateReversibility avalia lote sem falsos positivos para caixa aberta ou compra com foco")
  void shouldEvaluateBatchReversibilityAccurately() {
    UUID debtId = UUID.randomUUID();
    UUID latestDebtTxId = UUID.randomUUID();
    UUID oldDebtTxId = UUID.randomUUID();
    UUID boughtCleanItemId = UUID.randomUUID();
    UUID boughtCleanTxId = UUID.randomUUID();
    UUID boughtOpenedBoxId = UUID.randomUUID();
    UUID boughtOpenedBoxTxId = UUID.randomUUID();

    Reward debt = new Reward(
        debtId, userId, "Dívida", new BigDecimal("20.00"), List.of(), RewardType.SINGLE_USE, 0,
        null, null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.SINGLE_USE,
        LocalDate.now(), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false,
        new BigDecimal("20.00"), BigDecimal.ZERO, BigDecimal.ZERO, LocalDateTime.now());
    String debtSnap = TransactionReversalPayload.toJson(
        TransactionReversalPayload.forDebtPayment(debt, false));

    TransactionHistory oldDebtTx = new TransactionHistory(
        oldDebtTxId, userId, debtId, new BigDecimal("-5.00"), 0, new BigDecimal("5.00"),
        TransactionType.DEBT_PAID, "Dívida", null, null, null, List.of(),
        null, null, null, null, RewardType.SINGLE_USE, null, null,
        new BigDecimal("5.00"), BigDecimal.ZERO, new BigDecimal("20.00"),
        LocalDateTime.now().minusDays(1), debtSnap, null);
    TransactionHistory latestDebtTx = new TransactionHistory(
        latestDebtTxId, userId, debtId, new BigDecimal("-5.00"), 0, new BigDecimal("5.00"),
        TransactionType.DEBT_PAID, "Dívida", null, null, null, List.of(),
        null, null, null, null, RewardType.SINGLE_USE, null, null,
        new BigDecimal("5.00"), BigDecimal.ZERO, new BigDecimal("15.00"),
        LocalDateTime.now(), debtSnap, null);

    TransactionHistory boughtCleanTx = new TransactionHistory(
        boughtCleanTxId, userId, UUID.randomUUID(), new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.REWARD_BOUGHT, "Cupom", null, null, null, List.of(),
        null, null, null, null, RewardType.SINGLE_USE, null, null, null, null, null,
        LocalDateTime.now(),
        TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(boughtCleanItemId)),
        null);
    TransactionHistory boughtOpenedBoxTx = new TransactionHistory(
        boughtOpenedBoxTxId, userId, UUID.randomUUID(), new BigDecimal("-30.00"), 0, new BigDecimal("30.00"),
        TransactionType.REWARD_BOUGHT, "Caixa", null, null, null, List.of(),
        null, null, null, null, RewardType.MISTERY_BOX, null, null, null, null, null,
        LocalDateTime.now(),
        TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(boughtOpenedBoxId)),
        null);

    InventoryItem cleanItem = new InventoryItem(
        boughtCleanItemId, userId, UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 0, null, null, null, LocalDateTime.now());
    InventoryItem openedBox = new InventoryItem(
        boughtOpenedBoxId, userId, UUID.randomUUID(), "Caixa", new BigDecimal("30.00"),
        RewardType.MISTERY_BOX, InventoryItemStatus.CONSUMED, 1, null, null, null, LocalDateTime.now());

    Reward debtAfterPayment = new Reward(
        debtId, userId, "Dívida", new BigDecimal("15.00"), List.of(), RewardType.SINGLE_USE, 0,
        null, null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.SINGLE_USE,
        LocalDate.now(), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false,
        new BigDecimal("20.00"), BigDecimal.ZERO, BigDecimal.ZERO, LocalDateTime.now());

    when(txPort.findLatestNonReversedDebtPaymentIdByReferenceIds(userId, Set.of(debtId)))
        .thenReturn(Map.of(debtId, latestDebtTxId));
    when(rewardPort.findAllByIds(Set.of(debtId))).thenReturn(Optional.of(List.of(debtAfterPayment)));
    when(inventoryItemPort.findAllByIds(Set.of(boughtCleanItemId, boughtOpenedBoxId)))
        .thenReturn(List.of(cleanItem, openedBox));
    when(focusRecordPort.findInventoryItemIdsWithFocusRecords(Set.of(boughtCleanItemId, boughtOpenedBoxId)))
        .thenReturn(Set.of());

    Map<UUID, Boolean> map = TransactionReversibilityEvaluator.evaluateReversibility(
        userId,
        List.of(oldDebtTx, latestDebtTx, boughtCleanTx, boughtOpenedBoxTx),
        txPort, rewardPort, inventoryItemPort, focusRecordPort);

    assertFalse(map.get(oldDebtTxId));
    assertTrue(map.get(latestDebtTxId));
    assertTrue(map.get(boughtCleanTxId));
    assertFalse(map.get(boughtOpenedBoxTxId));
  }

  @Test
  @DisplayName("UpdateTransactionNoteUseCase atualiza descrição, sincroniza FocusRecord em FOCUS_COMPLETED e bloqueia >500 chars ou estornada")
  void shouldUpdateNoteSyncFocusRecordAndRejectReversedOrOversized() {
    UUID focusId = UUID.randomUUID();
    UUID txId = UUID.randomUUID();
    TransactionHistory focusTx = new TransactionHistory(
        txId, userId, focusId, new BigDecimal("5.00"), 20, null,
        TransactionType.FOCUS_COMPLETED, "Estudo", null, null, null, List.of(),
        null, "Nota antiga", null, null, null, null, 25,
        LocalDateTime.now());
    FocusRecord record = new FocusRecord(
        focusId, userId, UUID.randomUUID(), null, "Nota antiga",
        LocalDateTime.now().minusMinutes(25), LocalDateTime.now(), FocusRecordType.STOPWATCH, 0);

    when(txPort.findByIdAndUserId(txId, userId)).thenReturn(Optional.of(focusTx));
    when(txPort.updateDescriptionSnapshotByIdAndUserId(txId, userId, "WatchDogs 2 - Missão 3")).thenReturn(1);
    when(focusRecordPort.findById(focusId)).thenReturn(Optional.of(record));

    String saved = noteUseCase.execute(txId, "  WatchDogs 2 - Missão 3  ", userId);
    assertEquals("WatchDogs 2 - Missão 3", saved);
    assertEquals("WatchDogs 2 - Missão 3", record.getNotes().orElse(null));
    verify(focusRecordPort).save(record);

    String longNote = "x".repeat(501);
    assertThrows(DomainValidationException.class, () -> noteUseCase.execute(txId, longNote, userId));

    TransactionHistory reversedTx = new TransactionHistory(
        UUID.randomUUID(), userId, UUID.randomUUID(), new BigDecimal("-10.00"), 0, BigDecimal.TEN,
        TransactionType.REWARD_BOUGHT, "Jogo", null, null, null, List.of(),
        null, null, null, null, RewardType.SINGLE_USE, null, null,
        null, null, null, LocalDateTime.now(), null, LocalDateTime.now());
    when(txPort.findByIdAndUserId(reversedTx.getId(), userId)).thenReturn(Optional.of(reversedTx));
    assertThrows(DomainValidationException.class, () -> noteUseCase.execute(reversedTx.getId(), "ok", userId));

    TransactionHistory artifactTx = TransactionHistory.builder()
        .id(UUID.randomUUID())
        .userId(userId)
        .referenceId(UUID.randomUUID())
        .goldAmount(BigDecimal.ZERO)
        .xpAmount(0)
        .transactionType(TransactionType.MYSTERY_BOX_OPENED)
        .nameSnapshot("Caixa Aberta: Relíquia")
        .descriptionSnapshot("ARTIFACT_DROP:QUARTZ_HOURGLASS")
        .createdAt(LocalDateTime.now())
        .build();
    when(txPort.findByIdAndUserId(artifactTx.getId(), userId)).thenReturn(Optional.of(artifactTx));
    assertEquals(false, artifactTx.isNoteEditable());
    assertThrows(DomainValidationException.class, () -> noteUseCase.execute(artifactTx.getId(), "nota manual", userId));
  }

  @Test
  @DisplayName("UpdateTransactionNoteUseCase sincroniza ITEM_CONSUMED (TIME_BASED) quando há sessão única e não sobrescreve múltiplas sessões")
  void shouldSyncSingleFocusRecordForTimeBasedItemConsumedAndSkipWhenMultiple() {
    UUID singleItemId = UUID.randomUUID();
    UUID singleTxId = UUID.randomUUID();
    TransactionHistory singleCouponTx = new TransactionHistory(
        singleTxId, userId, singleItemId, BigDecimal.ZERO, 0, BigDecimal.TEN,
        TransactionType.ITEM_CONSUMED, "YouTube (30m)", null, null, null, List.of(),
        null, "Nota antiga", null, null, RewardType.TIME_BASED, null, 30,
        LocalDateTime.now());
    FocusRecord singleRecord = new FocusRecord(
        UUID.randomUUID(), userId, null, singleItemId, "Nota antiga",
        LocalDateTime.now().minusMinutes(30), LocalDateTime.now(), FocusRecordType.STOPWATCH, 0);

    when(txPort.findByIdAndUserId(singleTxId, userId)).thenReturn(Optional.of(singleCouponTx));
    when(txPort.updateDescriptionSnapshotByIdAndUserId(singleTxId, userId, "Episódio 2")).thenReturn(1);
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(singleItemId)).thenReturn(List.of(singleRecord));

    String updated = noteUseCase.execute(singleTxId, "Episódio 2", userId);
    assertEquals("Episódio 2", updated);
    assertEquals("Episódio 2", singleRecord.getNotes().orElse(null));
    verify(focusRecordPort).save(singleRecord);

    UUID multiItemId = UUID.randomUUID();
    UUID multiTxId = UUID.randomUUID();
    TransactionHistory multiCouponTx = new TransactionHistory(
        multiTxId, userId, multiItemId, BigDecimal.ZERO, 0, BigDecimal.TEN,
        TransactionType.ITEM_CONSUMED, "Game (60m)", null, null, null, List.of(),
        null, "Sessão A\nSessão B", null, null, RewardType.TIME_BASED, null, 60,
        LocalDateTime.now());
    FocusRecord r1 = new FocusRecord(
        UUID.randomUUID(), userId, null, multiItemId, "Sessão A",
        LocalDateTime.now().minusMinutes(60), LocalDateTime.now().minusMinutes(30), FocusRecordType.STOPWATCH, 0);
    FocusRecord r2 = new FocusRecord(
        UUID.randomUUID(), userId, null, multiItemId, "Sessão B",
        LocalDateTime.now().minusMinutes(30), LocalDateTime.now(), FocusRecordType.STOPWATCH, 0);

    when(txPort.findByIdAndUserId(multiTxId, userId)).thenReturn(Optional.of(multiCouponTx));
    when(txPort.updateDescriptionSnapshotByIdAndUserId(multiTxId, userId, "Resumo editado")).thenReturn(1);
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(multiItemId)).thenReturn(List.of(r1, r2));

    assertEquals("Resumo editado", noteUseCase.execute(multiTxId, "Resumo editado", userId));
    assertEquals("Sessão A", r1.getNotes().orElse(null));
    assertEquals("Sessão B", r2.getNotes().orElse(null));
  }
}
