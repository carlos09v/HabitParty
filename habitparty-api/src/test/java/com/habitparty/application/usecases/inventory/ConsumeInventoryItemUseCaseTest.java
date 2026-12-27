package com.habitparty.application.usecases.inventory;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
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
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.focus.FocusRecordSupport;
import com.habitparty.application.usecases.reward.RewardQueueUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.UnauthorizedException;

class ConsumeInventoryItemUseCaseTest {

  private InventoryItemRepository inventoryItemPort;
  private TransactionHistoryRepository transactionHistoryPort;
  private FocusRecordRepository focusRecordPort;
  private UserRepository userPort;
  private EvaluateUserAchievementsUseCase evaluateAchievementsUseCase;
  private ConsumeInventoryItemUseCase useCase;

  private UUID userId;
  private UUID itemId;
  private Clock fixedClock;

  @BeforeEach
  void setUp() {
    inventoryItemPort = mock(InventoryItemRepository.class);
    transactionHistoryPort = mock(TransactionHistoryRepository.class);
    focusRecordPort = mock(FocusRecordRepository.class);
    userPort = mock(UserRepository.class);
    evaluateAchievementsUseCase = mock(EvaluateUserAchievementsUseCase.class);
    fixedClock = Clock.fixed(Instant.parse("2026-10-16T15:00:00Z"), ZoneOffset.UTC);

    useCase = new ConsumeInventoryItemUseCase(inventoryItemPort, transactionHistoryPort);
    useCase.setFocusRecordPort(focusRecordPort);
    useCase.setUserPort(userPort);
    useCase.setEvaluateUserAchievementsUseCase(evaluateAchievementsUseCase);
    useCase.setClock(fixedClock);

    userId = UUID.randomUUID();
    itemId = UUID.randomUUID();
  }

  private User createUser() {
    User user = new User(
        userId,
        UserRole.USER,
        false,
        "Player",
        "player",
        "player@test.com",
        "hash",
        BigDecimal.TEN,
        BigDecimal.TEN,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        100,
        0,
        0,
        LocalDateTime.now());
    user.setTimezone("UTC");
    return user;
  }

  @Test
  @DisplayName("Usar agora em cupom TIME_BASED AVAILABLE cria FocusRecord, consome item, gera transação rica e avalia conquista")
  void shouldConsumeAvailableTimeCouponImmediatelyWithFocusRecordAndHistory() {
    InventoryItem coupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("12.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.AVAILABLE,
        0,
        "gamepad",
        RewardPackageLevel.BASIC,
        1800,
        LocalDateTime.of(2026, 10, 15, 10, 0));
    User user = createUser();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));
    when(focusRecordPort.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of());

    FocusRecord result = useCase.executeUseNow(itemId, userId);

    assertEquals(InventoryItemStatus.CONSUMED, coupon.getStatus());
    assertEquals(Optional.of(0), coupon.getRemainingSeconds());
    assertTrue(result.isInventoryItemConsumed());
    assertEquals(Optional.of(itemId), result.getInventoryItemId());
    assertEquals(30, result.getDurationMinutes());
    assertEquals(LocalDateTime.of(2026, 10, 16, 14, 30), result.getStartTime());
    assertEquals(LocalDateTime.of(2026, 10, 16, 15, 0), result.getEndTime());
    assertEquals(Optional.of("Jogar Videogame"), result.getInventoryItemName());
    assertEquals(Optional.of(InventoryItemStatus.CONSUMED), result.getInventoryItemStatus());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(TransactionType.ITEM_CONSUMED, tx.getTransactionType());
    assertEquals(Optional.of(itemId), tx.getReferenceId());
    assertEquals(Optional.of(RewardType.TIME_BASED), tx.getRewardTypeSnapshot());
    assertEquals(Optional.of(30), tx.getDurationMinutesSnapshot());
    assertEquals(Optional.empty(), tx.getDescriptionSnapshot());
    assertEquals(LocalDateTime.of(2026, 10, 16, 15, 0), tx.getCreatedAt());

    assertEquals(1, user.getStats().getTotalCouponsDepleted());
    verify(userPort).save(user);
    verify(evaluateAchievementsUseCase).execute(user);
  }

  @Test
  @DisplayName("Usar restante agora em cupom IN_FOCUS consolida notas e duração total com sessões anteriores")
  void shouldConsolidatePreviousSessionNotesAndDurationWhenUsingRemainingCouponNow() {
    InventoryItem coupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Série",
        new BigDecimal("8.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "tv",
        null,
        600,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    FocusRecord earlierSession = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        itemId,
        "Episódio 1",
        LocalDateTime.of(2026, 10, 16, 12, 0),
        LocalDateTime.of(2026, 10, 16, 12, 20),
        FocusRecordType.STOPWATCH,
        null);

    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));
    when(focusRecordPort.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId))
        .thenReturn(List.of(earlierSession));

    FocusRecord result = useCase.executeUseNow(itemId, userId);

    assertEquals(10, result.getDurationMinutes());
    assertEquals(InventoryItemStatus.CONSUMED, coupon.getStatus());
    assertEquals(Optional.of(1800), coupon.getOriginalDurationSeconds());
    assertEquals(Optional.of(LocalDateTime.of(2026, 10, 16, 15, 0)), coupon.getResolvedAt());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(Optional.of("Episódio 1"), tx.getDescriptionSnapshot());
    assertEquals(Optional.of(30), tx.getDurationMinutesSnapshot());
    assertEquals(Optional.of(RewardType.TIME_BASED), tx.getRewardTypeSnapshot());
  }

  @Test
  @DisplayName("Usar agora deve rejeitar item SINGLE_USE ou cupom já esgotado")
  void shouldRejectUseNowForNonTimeBasedOrDepletedItem() {
    InventoryItem singleUse = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Sorvete", BigDecimal.TEN,
        RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 0, "ice-cream", null, null, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(singleUse));

    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));
    verify(focusRecordPort, never()).save(any());

    InventoryItem depleted = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "tv", null, 0, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(depleted));

    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));
    verify(focusRecordPort, never()).save(any());
  }

  @Test
  @DisplayName("Consumo padrão de cupom esgotado deve consolidar todas as anotações e duração no histórico")
  void shouldConsolidateNotesAndDurationOnStandardDepletedCouponConsume() {
    InventoryItem depleted = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Leitura Livre", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "book", null, 0, LocalDateTime.now());

    FocusRecord s1 = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, "Capítulo 1",
        LocalDateTime.of(2026, 10, 16, 10, 0), LocalDateTime.of(2026, 10, 16, 10, 15),
        FocusRecordType.STOPWATCH, null);
    FocusRecord s2 = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, "Capítulo 2",
        LocalDateTime.of(2026, 10, 16, 11, 0), LocalDateTime.of(2026, 10, 16, 11, 15),
        FocusRecordType.STOPWATCH, null);

    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(depleted));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of(s1, s2));

    useCase.execute(itemId, userId);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(Optional.of("Capítulo 1\nCapítulo 2"), tx.getDescriptionSnapshot());
    assertEquals(Optional.of(30), tx.getDurationMinutesSnapshot());
    assertEquals(Optional.of(RewardType.TIME_BASED), tx.getRewardTypeSnapshot());
  }

  @Test
  @DisplayName("Usar agora rejeita MISTERY_BOX, CONSUMED, DISCARDED, sentinela 1s e não-proprietário")
  void shouldRejectUseNowForInvalidTypesStatusesSentinelAndNonOwner() {
    InventoryItem mysteryBox = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Caixa", BigDecimal.TEN,
        RewardType.MISTERY_BOX, InventoryItemStatus.AVAILABLE, 0, "gift", null, null, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(mysteryBox));
    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));

    InventoryItem consumed = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.CONSUMED, 0, "tv", null, 0, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(consumed));
    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));

    InventoryItem discarded = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.DISCARDED, 0, "tv", null, 300, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(discarded));
    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));

    InventoryItem oneSecondSentinel = new InventoryItem(
        itemId, userId, UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "tv", null, 1, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(oneSecondSentinel));
    assertThrows(DomainValidationException.class, () -> useCase.executeUseNow(itemId, userId));

    InventoryItem otherUserItem = new InventoryItem(
        itemId, UUID.randomUUID(), UUID.randomUUID(), "Cupom Outro", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, "tv", null, 600, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(otherUserItem));
    assertThrows(UnauthorizedException.class, () -> useCase.executeUseNow(itemId, userId));

    verify(focusRecordPort, never()).save(any());
  }

  @Test
  @DisplayName("Consolidação de anotações trunca em 500 chars sem corromper pares substitutos UTF-16 de emojis")
  void shouldTruncateConsolidatedNotesWithoutSplittingUtf16SurrogatePairs() {
    // 498 'a' + emoji (2 UTF-16 code units -> índice 498 é high surrogate, 499 é low surrogate) + extra
    String longNote = "a".repeat(498) + "🎮🎮";
    FocusRecord record = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, longNote,
        LocalDateTime.of(2026, 10, 16, 10, 0), LocalDateTime.of(2026, 10, 16, 10, 15),
        FocusRecordType.STOPWATCH, null);

    String consolidated = FocusRecordSupport.consolidateInventoryNotes(List.of(record));

    assertTrue(consolidated != null && consolidated.length() <= 500);
    assertTrue(consolidated.endsWith("…"));
    // Não pode terminar com high surrogate órfão antes de "…"
    char charBeforeEllipsis = consolidated.charAt(consolidated.length() - 2);
    assertTrue(!Character.isHighSurrogate(charBeforeEllipsis));
  }

  @Test
  @DisplayName("Consumo de TIME_BASED preserva notas anteriores + nota customizada + título e URL da fila, e syncConsumedItem mantém vínculo")
  void shouldPreservePreviousNotesCustomNoteAndQueueUrlOnConsumeAndFocusSync() {
    UUID queueItemId = UUID.randomUUID();
    InventoryItem coupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Jogar Game",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        RewardPackageLevel.BASIC,
        0,
        LocalDateTime.of(2026, 10, 15, 10, 0),
        null,
        queueItemId,
        "LoL",
        "https://op.gg/summoner");

    FocusRecord earlier = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, "Aquecimento",
        LocalDateTime.of(2026, 10, 16, 10, 0), LocalDateTime.of(2026, 10, 16, 10, 30),
        FocusRecordType.STOPWATCH, null);

    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of(earlier));

    useCase.execute(itemId, userId, null, false, "Joguei LoL com amigos");

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(
        Optional.of("LoL (https://op.gg/summoner)\nAquecimento\nJoguei LoL com amigos"),
        txCaptor.getValue().getDescriptionSnapshot());

    FocusRecordSupport.syncConsumedItemDescriptionSnapshot(
        userId, itemId, coupon, earlier, focusRecordPort, transactionHistoryPort);
    verify(transactionHistoryPort).updateItemConsumedDescriptionSnapshot(
        itemId, userId, "LoL (https://op.gg/summoner)\nAquecimento");
  }

  @Test
  @DisplayName("executeUseNow inclui item da fila no FocusRecord sem duplicar no histórico consolidado")
  void shouldIncludeQueueLabelInFocusRecordWithoutDuplicatingInHistoryOnUseNow() {
    UUID queueItemId = UUID.randomUUID();
    InventoryItem coupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Jogar Game",
        new BigDecimal("12.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.AVAILABLE,
        0,
        "gamepad",
        RewardPackageLevel.BASIC,
        1800,
        LocalDateTime.of(2026, 10, 15, 10, 0),
        null,
        queueItemId,
        "WatchDogs 2",
        "https://epicgames.com/wd2");
    User user = createUser();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));
    when(focusRecordPort.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of());

    FocusRecord result = useCase.executeUseNow(itemId, userId, null, false, "Missão 2");
    assertEquals(Optional.of("WatchDogs 2 (https://epicgames.com/wd2)\nMissão 2"), result.getNotes());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(
        Optional.of("WatchDogs 2 (https://epicgames.com/wd2)\nMissão 2"),
        txCaptor.getValue().getDescriptionSnapshot());
  }

  @Test
  @DisplayName("clearQueueItem=true limpa vínculo prévio da fila ao consumir item e omite snapshot da fila")
  void shouldClearBoundQueueItemWhenClearQueueItemIsTrueOnConsume() {
    UUID queueItemId = UUID.randomUUID();
    InventoryItem singleUseReward = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Jogar Game",
        new BigDecimal("12.00"),
        RewardType.SINGLE_USE,
        InventoryItemStatus.AVAILABLE,
        0,
        "gamepad",
        RewardPackageLevel.NONE,
        null,
        LocalDateTime.of(2026, 10, 15, 10, 0),
        null,
        queueItemId,
        "WatchDogs 2",
        "https://epicgames.com/wd2");
    User user = createUser();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(singleUseReward));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of());

    useCase.execute(itemId, userId, null, true, false, "Modo livre");

    assertEquals(InventoryItemStatus.CONSUMED, singleUseReward.getStatus());
    assertTrue(singleUseReward.getSelectedQueueItemId().isEmpty());
    assertTrue(singleUseReward.getSelectedQueueTitle().isEmpty());
    assertTrue(singleUseReward.getSelectedQueueUrl().isEmpty());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(Optional.of("Modo livre"), txCaptor.getValue().getDescriptionSnapshot());
  }

  @Test
  @DisplayName("executeUseNow retorna completedQueueItemId apenas quando concluiu item ainda pendente")
  void shouldAttachCompletedQueueItemIdOnUseNowOnlyWhenTransitionedFromPending() {
    RewardQueueUseCase queueUseCase = mock(RewardQueueUseCase.class);
    useCase.setRewardQueueUseCase(queueUseCase);

    UUID queueItemId = UUID.randomUUID();
    UUID rewardId = UUID.randomUUID();
    RewardQueueItem pendingQueueItem = new RewardQueueItem(
        queueItemId, userId, rewardId, "Hollow Knight", null, false, null, 0,
        LocalDateTime.of(2026, 10, 15, 9, 0));
    InventoryItem firstCoupon = new InventoryItem(
        itemId,
        userId,
        rewardId,
        "Jogar Game",
        new BigDecimal("12.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.AVAILABLE,
        0,
        "gamepad",
        RewardPackageLevel.BASIC,
        1800,
        LocalDateTime.of(2026, 10, 15, 10, 0),
        null,
        queueItemId,
        "Hollow Knight",
        null);
    UUID secondItemId = UUID.randomUUID();
    InventoryItem secondCoupon = new InventoryItem(
        secondItemId,
        userId,
        rewardId,
        "Jogar Game",
        new BigDecimal("12.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.AVAILABLE,
        1,
        "gamepad",
        RewardPackageLevel.BASIC,
        1800,
        LocalDateTime.of(2026, 10, 15, 10, 5),
        null,
        queueItemId,
        "Hollow Knight",
        null);
    User user = createUser();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(firstCoupon));
    when(inventoryItemPort.findByIdForUpdate(secondItemId)).thenReturn(Optional.of(secondCoupon));
    when(focusRecordPort.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(any())).thenReturn(List.of());
    when(queueUseCase.resolveValidQueueItemForReward(rewardId, queueItemId, userId))
        .thenReturn(pendingQueueItem);
    when(queueUseCase.markItemCompletedIfOwned(queueItemId, userId)).thenReturn(true, false);

    FocusRecord completedNow = useCase.executeUseNow(itemId, userId, queueItemId, false, true, null);
    assertEquals(Optional.of(queueItemId), completedNow.getCompletedQueueItemId());

    FocusRecord alreadyCompleted = useCase.executeUseNow(secondItemId, userId, queueItemId, false, true, null);
    assertFalse(alreadyCompleted.getCompletedQueueItemId().isPresent());
  }

  @Test
  @DisplayName("executeUseNow vincula item trackTime apenas ao registro recém-criado sem retro-vincular sessões antigas")
  void shouldNotRetroAttachTrackableQueueItemOnUseNow() {
    RewardQueueUseCase queueUseCase = mock(RewardQueueUseCase.class);
    useCase.setRewardQueueUseCase(queueUseCase);

    UUID rewardId = UUID.randomUUID();
    UUID queueItemId = UUID.randomUUID();
    RewardQueueItem trackedItem = new RewardQueueItem(
        queueItemId, userId, rewardId, "Hollow Knight", null, false, true, null, 0,
        LocalDateTime.of(2026, 10, 15, 9, 0));
    InventoryItem coupon = new InventoryItem(
        itemId, userId, rewardId, "Jogar Game", new BigDecimal("12.00"),
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "gamepad",
        RewardPackageLevel.BASIC, 600, LocalDateTime.of(2026, 10, 15, 10, 0));
    FocusRecord earlier = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, null,
        LocalDateTime.of(2026, 10, 16, 12, 0), LocalDateTime.of(2026, 10, 16, 12, 20),
        FocusRecordType.STOPWATCH, null);
    User user = createUser();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));
    when(focusRecordPort.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId)).thenReturn(List.of(earlier));
    when(queueUseCase.resolveValidQueueItemForReward(rewardId, queueItemId, userId)).thenReturn(trackedItem);

    FocusRecord created = useCase.executeUseNow(itemId, userId, queueItemId, false, false, null);

    assertEquals(Optional.of(1800), coupon.getOriginalDurationSeconds());
    assertEquals(Optional.of(queueItemId), created.getRewardQueueItemId());
    assertEquals(Optional.of("Hollow Knight"), created.getQueueItemTitleSnapshot());
    verify(inventoryItemPort).save(coupon);
    verify(focusRecordPort, never()).attachTrackableQueueItemToInventoryRecords(any(), any(), any(), any());
  }
}
