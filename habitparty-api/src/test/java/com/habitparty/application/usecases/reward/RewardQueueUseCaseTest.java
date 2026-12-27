package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.usecases.inventory.ConsumeInventoryItemUseCase;
import com.habitparty.application.usecases.inventory.SelectInventoryQueueItemUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;

class RewardQueueUseCaseTest {

  private RewardQueueItemRepository queuePort;
  private RewardRepository rewardPort;
  private InventoryItemRepository inventoryItemPort;
  private TransactionHistoryRepository transactionHistoryPort;
  private RewardQueueUseCase queueUseCase;
  private SelectInventoryQueueItemUseCase selectQueueUseCase;
  private ConsumeInventoryItemUseCase consumeUseCase;

  private UUID userId;
  private Clock fixedClock;

  @BeforeEach
  void setUp() {
    queuePort = mock(RewardQueueItemRepository.class);
    rewardPort = mock(RewardRepository.class);
    inventoryItemPort = mock(InventoryItemRepository.class);
    transactionHistoryPort = mock(TransactionHistoryRepository.class);
    fixedClock = Clock.fixed(Instant.parse("2026-10-20T16:00:00Z"), ZoneOffset.UTC);

    queueUseCase = new RewardQueueUseCase(queuePort, rewardPort, fixedClock);
    selectQueueUseCase = new SelectInventoryQueueItemUseCase(inventoryItemPort, queueUseCase);
    consumeUseCase = new ConsumeInventoryItemUseCase(inventoryItemPort, transactionHistoryPort);
    consumeUseCase.setRewardQueueUseCase(queueUseCase);
    consumeUseCase.setClock(fixedClock);

    userId = UUID.randomUUID();
  }

  @Test
  @DisplayName("Valida URL http/https apenas, rejeita esquema inseguro e bloqueia fila em Dívida ou Caixa Misteriosa")
  void shouldValidateQueueUrlAndRejectDebtsOrMysteryBoxes() {
    UUID gameBasicId = UUID.randomUUID();
    Reward gameBasic = new Reward(
        gameBasicId, userId, "Jogar Game (Básico)", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", "Regra geral", RewardCategory.ENTERTAINMENT,
        30, com.habitparty.core.domain.enums.RewardPackageLevel.BASIC);

    Reward debt = new Reward(
        UUID.randomUUID(), userId, "Dívida", new BigDecimal("20.00"), List.of(),
        RewardType.SINGLE_USE, 1, null, null, RewardCategory.DEBT, null, null);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(gameBasic, debt));
    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection())).thenReturn(0);
    when(queuePort.getMaxOrderIndexForRewardIds(any(), anyCollection())).thenReturn(-1);
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    RewardQueueItem created = queueUseCase.addItem(
        gameBasicId, "WatchDogs 2", "https://store.epicgames.com/p/watch-dogs-2", userId);
    assertEquals("WatchDogs 2", created.getTitle());
    assertEquals("https://store.epicgames.com/p/watch-dogs-2", created.getUrl().orElse(null));

    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(gameBasicId, "XSS", "javascript:alert(1)", userId));

    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(debt.getId(), "Dívida item", null, userId));
  }

  @Test
  @DisplayName("Bloqueia adição acima de 25 pendentes no Free e 50 no Premium")
  void shouldEnforceMaxQueueItemsPerGroup() {
    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Assistir Vídeos", BigDecimal.TEN, List.of(),
        RewardType.SINGLE_USE, 0, "video", null, RewardCategory.ENTERTAINMENT,
        null, null);

    var userPort = mock(com.habitparty.application.ports.UserRepository.class);
    var freeUser = mock(com.habitparty.core.domain.entities.User.class);
    var premiumUser = mock(com.habitparty.core.domain.entities.User.class);
    when(freeUser.isPremium()).thenReturn(false);
    when(premiumUser.isPremium()).thenReturn(true);
    queueUseCase.setUserPort(userPort);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection()))
        .thenReturn(RewardQueueItem.MAX_PENDING_ITEMS_FREE);

    assertThrows(
        LimitExceededException.class,
        () -> queueUseCase.addItem(rewardId, "Vídeo Extra", "https://youtube.com/watch?v=123", userId));

    // Usuário Premium com 25 pendentes ainda consegue adicionar até 50
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(premiumUser));
    when(queuePort.getMaxOrderIndexForRewardIds(any(), anyCollection())).thenReturn(24);
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    RewardQueueItem addedForPremium = queueUseCase.addItem(
        rewardId, "Vídeo 26", null, userId);
    assertEquals("Vídeo 26", addedForPremium.getTitle());

    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection()))
        .thenReturn(RewardQueueItem.MAX_PENDING_ITEMS_PREMIUM);
    assertThrows(
        LimitExceededException.class,
        () -> queueUseCase.addItem(rewardId, "Vídeo 51", null, userId));
  }

  @Test
  @DisplayName("Cards agrupados compartilham fila entre variantes e permitem vincular/consumir no inventário")
  void shouldShareQueueAcrossGroupedVariantsBindAndConsolidateOnConsume() {
    UUID basicVariantId = UUID.randomUUID();
    UUID premiumVariantId = UUID.randomUUID();
    Reward basicVariant = new Reward(
        basicVariantId, userId, "Jogar Game (Básico)", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        30, com.habitparty.core.domain.enums.RewardPackageLevel.BASIC);
    Reward premiumVariant = new Reward(
        premiumVariantId, userId, "Jogar Game (Premium)", new BigDecimal("20.00"), List.of(),
        RewardType.TIME_BASED, 1, "gamepad", null, RewardCategory.ENTERTAINMENT,
        60, com.habitparty.core.domain.enums.RewardPackageLevel.PREMIUM);

    UUID queueItemId = UUID.randomUUID();
    RewardQueueItem queueItem = new RewardQueueItem(
        queueItemId, userId, basicVariantId, "WatchDogs 2", "https://epicgames.com",
        false, null, 0, LocalDateTime.now());

    InventoryItem premiumCoupon = new InventoryItem(
        UUID.randomUUID(), userId, premiumVariantId, "Jogar Game (Premium)", new BigDecimal("20.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, "gamepad",
        com.habitparty.core.domain.enums.RewardPackageLevel.PREMIUM, 3600, LocalDateTime.now());

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(basicVariant, premiumVariant));
    when(queuePort.findById(queueItemId)).thenReturn(Optional.of(queueItem));
    when(inventoryItemPort.findByIdForUpdate(premiumCoupon.getId())).thenReturn(Optional.of(premiumCoupon));
    when(inventoryItemPort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    InventoryItem bound = selectQueueUseCase.execute(premiumCoupon.getId(), queueItemId, userId);
    assertEquals(queueItemId, bound.getSelectedQueueItemId().orElseThrow());
    assertEquals("WatchDogs 2", bound.getSelectedQueueTitle().orElseThrow());
    assertEquals("https://epicgames.com", bound.getSelectedQueueUrl().orElseThrow());

    InventoryItem singleUseItem = new InventoryItem(
        UUID.randomUUID(), userId, basicVariantId, "Jogar Game", BigDecimal.TEN,
        RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 0, "gamepad",
        null, null, LocalDateTime.now());
    when(inventoryItemPort.findByIdForUpdate(singleUseItem.getId())).thenReturn(Optional.of(singleUseItem));

    consumeUseCase.execute(singleUseItem.getId(), userId, queueItemId, true, "Campanha principal");

    assertTrue(queueItem.isCompleted());
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory savedTx = txCaptor.getValue();
    assertTrue(savedTx.getDescriptionSnapshot().orElseThrow().contains("WatchDogs 2 (https://epicgames.com)"));
    assertTrue(savedTx.getDescriptionSnapshot().orElseThrow().contains("Campanha principal"));

    selectQueueUseCase.execute(premiumCoupon.getId(), null, userId);
    assertNull(premiumCoupon.getSelectedQueueItemId().orElse(null));
    assertFalse(premiumCoupon.getSelectedQueueTitle().isPresent());
  }

  @Test
  @DisplayName("updateItem preserva URL existente quando PATCH envia apenas título e limpa URL apenas quando string vazia")
  void shouldPreserveExistingUrlOnPartialTitleUpdateAndClearWhenEmptyString() {
    UUID itemId = UUID.randomUUID();
    RewardQueueItem existing = new RewardQueueItem(
        itemId, userId, UUID.randomUUID(), "WatchDogs 2", "https://epicgames.com/wd2",
        false, null, 0, LocalDateTime.now());

    when(queuePort.findById(itemId)).thenReturn(Optional.of(existing));
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    RewardQueueItem afterTitleOnly = queueUseCase.updateItem(itemId, "WatchDogs 2 (PC)", null, null, userId);
    assertEquals("WatchDogs 2 (PC)", afterTitleOnly.getTitle());
    assertEquals(Optional.of("https://epicgames.com/wd2"), afterTitleOnly.getUrl());

    RewardQueueItem afterClearUrl = queueUseCase.updateItem(itemId, null, "", true, userId);
    assertEquals("WatchDogs 2 (PC)", afterClearUrl.getTitle());
    assertTrue(afterClearUrl.getUrl().isEmpty());
    assertTrue(afterClearUrl.isCompleted());
  }

  @Test
  @DisplayName("Normaliza domínios sem protocolo para https:// mantendo bloqueio a esquemas inseguros e texto sem domínio")
  void shouldNormalizeBareDomainUrlsWhileRejectingInvalidOrUnsafeLinks() {
    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Assistir Filmes", BigDecimal.TEN, List.of(),
        RewardType.SINGLE_USE, 0, "video", null, RewardCategory.ENTERTAINMENT,
        null, null);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward));
    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection())).thenReturn(0);
    when(queuePort.getMaxOrderIndexForRewardIds(any(), anyCollection())).thenReturn(-1);
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    RewardQueueItem bare = queueUseCase.addItem(rewardId, "Trailer", "youtube.com/watch?v=abc", userId);
    assertEquals("https://youtube.com/watch?v=abc", bare.getUrl().orElse(null));

    RewardQueueItem domainWithPort = queueUseCase.addItem(rewardId, "App", "example.com:8443/app", userId);
    assertEquals("https://example.com:8443/app", domainWithPort.getUrl().orElse(null));

    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(rewardId, "Sem domínio", "apenas texto", userId));
    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(rewardId, "Single word", "palavrasimples", userId));
    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(rewardId, "XSS", "javascript:alert(1)", userId));
  }

  @Test
  @DisplayName("listByRewardIdForUser atribui fila apenas ao card canônico do grupo e resolveValidQueueItemForReward usa findAllByIds")
  void shouldAssignCanonicalQueueOncePerGroupAndResolveCrossVariantWithFindAllByIds() {
    UUID basicId = UUID.randomUUID();
    UUID premiumId = UUID.randomUUID();
    Reward basic = new Reward(
        basicId, userId, "Ler Livro (Básico)", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "book", null, RewardCategory.ENTERTAINMENT,
        30, RewardPackageLevel.BASIC);
    Reward premium = new Reward(
        premiumId, userId, "Ler Livro (Premium)", new BigDecimal("20.00"), List.of(),
        RewardType.TIME_BASED, 1, "book", null, RewardCategory.ENTERTAINMENT,
        60, RewardPackageLevel.PREMIUM);

    UUID qId = UUID.randomUUID();
    RewardQueueItem item = new RewardQueueItem(
        qId, userId, basicId, "Clean Architecture", null, false, null, 0, LocalDateTime.now());

    when(queuePort.findAllByUserId(userId)).thenReturn(List.of(item));
    var byReward = queueUseCase.listByRewardIdForUser(userId, List.of(basic, premium));
    assertEquals(1, byReward.size());
    assertEquals(List.of(item), byReward.get(basicId));
    assertFalse(byReward.containsKey(premiumId));

    when(queuePort.findById(qId)).thenReturn(Optional.of(item));
    when(rewardPort.findAllByIds(anyCollection())).thenReturn(Optional.of(List.of(basic, premium)));

    RewardQueueItem resolved = queueUseCase.resolveValidQueueItemForReward(premiumId, qId, userId);
    assertEquals(qId, resolved.getId());
    verify(rewardPort).findAllByIds(anyCollection());
    verify(rewardPort, never()).findAllByUserId(userId);
  }

  @Test
  @DisplayName("clearCompleted remove apenas os itens concluídos dentro de todo o escopo do grupo")
  void shouldClearCompletedAcrossGroupScope() {
    UUID basicId = UUID.randomUUID();
    UUID premiumId = UUID.randomUUID();
    Reward basic = new Reward(
        basicId, userId, "Série (Básico)", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "tv", null, RewardCategory.ENTERTAINMENT,
        30, RewardPackageLevel.BASIC);
    Reward premium = new Reward(
        premiumId, userId, "Série (Premium)", new BigDecimal("20.00"), List.of(),
        RewardType.TIME_BASED, 1, "tv", null, RewardCategory.ENTERTAINMENT,
        60, RewardPackageLevel.PREMIUM);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(basic, premium));
    when(queuePort.deleteCompletedByUserIdAndRewardIds(any(), anyCollection())).thenReturn(3);

    int deleted = queueUseCase.clearCompleted(premiumId, userId);
    assertEquals(3, deleted);
    verify(queuePort).deleteCompletedByUserIdAndRewardIds(userId, java.util.Set.of(basicId, premiumId));
  }

  @Test
  @DisplayName("updateItem, deleteItem e clearCompleted sincronizam snapshots de itens ativos no inventário")
  void shouldSyncAndClearActiveInventoryQueueSnapshotsOnQueueMutations() {
    queueUseCase.setInventoryItemPort(inventoryItemPort);

    UUID basicId = UUID.randomUUID();
    Reward basic = new Reward(
        basicId, userId, "Jogar Game", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        30, RewardPackageLevel.BASIC);

    UUID pendingId = UUID.randomUUID();
    UUID doneId = UUID.randomUUID();
    RewardQueueItem pendingItem = new RewardQueueItem(
        pendingId, userId, basicId, "Hades", "https://supergiantgames.com/hades", false, null, 0, LocalDateTime.now());
    RewardQueueItem doneItem = new RewardQueueItem(
        doneId, userId, basicId, "Celeste", null, true, LocalDateTime.now(), 1, LocalDateTime.now());

    when(queuePort.findById(pendingId)).thenReturn(Optional.of(pendingItem));
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(basic));
    when(queuePort.findByUserIdAndRewardIds(any(), anyCollection())).thenReturn(List.of(pendingItem, doneItem));
    when(queuePort.deleteCompletedByUserIdAndRewardIds(any(), anyCollection())).thenReturn(1);

    queueUseCase.updateItem(pendingId, "Hades II", "https://example.com/hades2", null, userId);
    verify(inventoryItemPort).syncQueueItemDetailsForActiveItems(
        userId, pendingId, "Hades II", "https://example.com/hades2");

    int removed = queueUseCase.clearCompleted(basicId, userId);
    assertEquals(1, removed);
    verify(inventoryItemPort).clearQueueItemForActiveItems(userId, List.of(doneId));

    queueUseCase.deleteItem(pendingId, userId);
    verify(inventoryItemPort).clearQueueItemForActiveItems(userId, List.of(pendingId));
  }

  @Test
  @DisplayName("markItemCompletedIfOwned retorna true apenas na transição pendente -> concluído")
  void shouldReturnTrueOnlyWhenMarkingPendingQueueItemCompleted() {
    UUID rewardId = UUID.randomUUID();
    UUID pendingId = UUID.randomUUID();
    UUID completedId = UUID.randomUUID();
    RewardQueueItem pendingItem = new RewardQueueItem(
        pendingId, userId, rewardId, "Subnautica", null, false, null, 0, LocalDateTime.now());
    RewardQueueItem completedItem = new RewardQueueItem(
        completedId, userId, rewardId, "Journey", null, true, LocalDateTime.now(), 1, LocalDateTime.now());

    when(queuePort.findById(pendingId)).thenReturn(Optional.of(pendingItem));
    when(queuePort.findById(completedId)).thenReturn(Optional.of(completedItem));
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    assertTrue(queueUseCase.markItemCompletedIfOwned(pendingId, userId));
    assertTrue(pendingItem.isCompleted());
    assertFalse(queueUseCase.markItemCompletedIfOwned(completedId, userId));
  }

  @Test
  @DisplayName("addItem e updateItem persistem trackTime opcional e getTrackedSecondsByItemIds agrega tempo")
  void shouldPersistTrackTimeAndAggregateTrackedSeconds() {
    var focusRecordPort = mock(com.habitparty.application.ports.FocusRecordRepository.class);
    queueUseCase.setFocusRecordPort(focusRecordPort);

    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Jogar Game", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        30, RewardPackageLevel.BASIC);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward));
    when(rewardPort.findById(rewardId)).thenReturn(Optional.of(reward));
    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection())).thenReturn(0);
    when(queuePort.getMaxOrderIndexForRewardIds(any(), anyCollection())).thenReturn(0);
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    RewardQueueItem untracked = queueUseCase.addItem(rewardId, "Vídeo curto", null, userId);
    assertFalse(untracked.isTrackTime());

    RewardQueueItem tracked = queueUseCase.addItem(rewardId, "Hades", null, true, userId);
    assertTrue(tracked.isTrackTime());

    when(queuePort.findById(untracked.getId())).thenReturn(Optional.of(untracked));
    RewardQueueItem toggled = queueUseCase.updateItem(untracked.getId(), null, null, null, true, userId);
    assertTrue(toggled.isTrackTime());

    UUID singleUseRewardId = UUID.randomUUID();
    Reward singleUseReward = new Reward(
        singleUseRewardId, userId, "Sobremesa", BigDecimal.TEN, List.of(),
        RewardType.SINGLE_USE, 0, "cookie", null, RewardCategory.ENTERTAINMENT,
        null, null);
    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward, singleUseReward));
    when(rewardPort.findById(singleUseRewardId)).thenReturn(Optional.of(singleUseReward));

    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.addItem(singleUseRewardId, "Sorvete", null, true, userId));

    RewardQueueItem singleUseItem = new RewardQueueItem(
        UUID.randomUUID(), userId, singleUseRewardId, "Sorvete", null, false, false, null, 0, LocalDateTime.now());
    when(queuePort.findById(singleUseItem.getId())).thenReturn(Optional.of(singleUseItem));
    assertThrows(
        DomainValidationException.class,
        () -> queueUseCase.updateItem(singleUseItem.getId(), null, null, null, true, userId));

    when(focusRecordPort.sumTrackedSecondsByQueueItemIds(eq(userId), anyCollection()))
        .thenReturn(java.util.Map.of(tracked.getId(), 5400L));

    var trackedMap = queueUseCase.getTrackedSecondsByItemIds(userId, List.of(tracked, untracked));
    assertEquals(5400L, trackedMap.get(tracked.getId()));
  }

  @Test
  @DisplayName("ConsumeInventoryItemUseCase grava vínculo de foco apenas quando trackTime = true")
  void shouldRecordTrackedQueueLinkOnImmediateUseOnlyWhenTrackTimeEnabled() {
    var focusPort = mock(com.habitparty.application.ports.FocusRecordRepository.class);
    var isolatedConsume = new ConsumeInventoryItemUseCase(inventoryItemPort, transactionHistoryPort);
    isolatedConsume.setRewardQueueUseCase(queueUseCase);
    isolatedConsume.setFocusRecordPort(focusPort);
    isolatedConsume.setClock(fixedClock);

    UUID rewardId = UUID.randomUUID();
    UUID untrackedQueueId = UUID.randomUUID();
    UUID trackedQueueId = UUID.randomUUID();

    InventoryItem untrackedCoupon = new InventoryItem(
        UUID.randomUUID(), userId, rewardId, "Cupom", new BigDecimal("10.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, "gamepad",
        null, 1800, LocalDateTime.now(), null, untrackedQueueId, "Vídeo 5 min", null);
    RewardQueueItem untrackedItem = new RewardQueueItem(
        untrackedQueueId, userId, rewardId, "Vídeo 5 min", null, false, false, null, 0, LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(untrackedCoupon.getId())).thenReturn(Optional.of(untrackedCoupon));
    when(queuePort.findById(untrackedQueueId)).thenReturn(Optional.of(untrackedItem));
    when(focusPort.findAllByInventoryItemIdOrderByStartTimeAsc(untrackedCoupon.getId())).thenReturn(List.of());
    when(focusPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var untrackedResult = isolatedConsume.executeUseNow(
        untrackedCoupon.getId(), userId, null, false, false, null);
    assertTrue(untrackedResult.getRewardQueueItemId().isEmpty());
    assertTrue(untrackedResult.getQueueItemTitleSnapshot().isEmpty());
    assertEquals(Optional.of("Vídeo 5 min"), untrackedResult.getNotes());

    InventoryItem trackedCoupon = new InventoryItem(
        UUID.randomUUID(), userId, rewardId, "Cupom", new BigDecimal("10.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 1, "gamepad",
        null, 1800, LocalDateTime.now(), null, trackedQueueId, "Balatro", null);
    RewardQueueItem trackedItem = new RewardQueueItem(
        trackedQueueId, userId, rewardId, "Balatro", null, false, true, null, 1, LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(trackedCoupon.getId())).thenReturn(Optional.of(trackedCoupon));
    when(queuePort.findById(trackedQueueId)).thenReturn(Optional.of(trackedItem));
    when(focusPort.findAllByInventoryItemIdOrderByStartTimeAsc(trackedCoupon.getId())).thenReturn(List.of());

    var trackedResult = isolatedConsume.executeUseNow(
        trackedCoupon.getId(), userId, null, false, false, "Run de ouro");
    assertEquals(trackedQueueId, trackedResult.getRewardQueueItemId().orElse(null));
    assertEquals("Balatro", trackedResult.getQueueItemTitleSnapshot().orElse(null));
    assertEquals(Optional.of("Run de ouro"), trackedResult.getNotes());
  }

  @Test
  @DisplayName("Renomear item sincroniza snapshot em focus_records e clearCompleted respeita keepTracked")
  void shouldSyncTitleSnapshotOnRenameAndKeepTrackedOnClearCompleted() {
    var focusPort = mock(com.habitparty.application.ports.FocusRecordRepository.class);
    queueUseCase.setFocusRecordPort(focusPort);
    queueUseCase.setInventoryItemPort(inventoryItemPort);

    UUID rewardId = UUID.randomUUID();
    Reward game = new Reward(
        rewardId, userId, "Videogame", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        60, RewardPackageLevel.BASIC);

    RewardQueueItem trackedCompleted = new RewardQueueItem(
        UUID.randomUUID(), userId, rewardId, "Hades", null, true, true, LocalDateTime.now(), 0, LocalDateTime.now());
    RewardQueueItem untrackedCompleted = new RewardQueueItem(
        UUID.randomUUID(), userId, rewardId, "Demo", null, true, false, LocalDateTime.now(), 1, LocalDateTime.now());

    when(queuePort.findById(trackedCompleted.getId())).thenReturn(Optional.of(trackedCompleted));
    when(queuePort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(game));
    when(queuePort.findByUserIdAndRewardIds(eq(userId), anyCollection()))
        .thenReturn(List.of(trackedCompleted, untrackedCompleted));
    when(focusPort.sumTrackedSecondsByQueueItemIds(eq(userId), anyCollection()))
        .thenReturn(java.util.Map.of(trackedCompleted.getId(), 3600L));
    when(queuePort.deleteCompletedByUserIdAndRewardIdsExcluding(eq(userId), anyCollection(), anyCollection()))
        .thenReturn(1);

    queueUseCase.updateItem(trackedCompleted.getId(), "Hades II", null, null, null, userId);
    verify(focusPort).syncQueueItemTitleSnapshot(userId, trackedCompleted.getId(), "Hades II");

    int deleted = queueUseCase.clearCompleted(rewardId, userId, true);
    assertEquals(1, deleted);
    verify(queuePort).deleteCompletedByUserIdAndRewardIdsExcluding(
        eq(userId), anyCollection(), eq(java.util.Set.of(trackedCompleted.getId())));
    verify(inventoryItemPort).clearQueueItemForActiveItems(userId, List.of(untrackedCompleted.getId()));
  }

  @Test
  @DisplayName("Concluir cupom esgotado não retro-vincula registros de foco anteriores sem queueItemId")
  void shouldNotRetroAttachTrackableQueueItemWhenCompletingDepletedCoupon() {
    var focusPort = mock(com.habitparty.application.ports.FocusRecordRepository.class);
    var isolatedConsume = new ConsumeInventoryItemUseCase(inventoryItemPort, transactionHistoryPort);
    isolatedConsume.setRewardQueueUseCase(queueUseCase);
    isolatedConsume.setFocusRecordPort(focusPort);
    isolatedConsume.setClock(fixedClock);

    UUID rewardId = UUID.randomUUID();
    UUID queueItemId = UUID.randomUUID();
    InventoryItem depleted = new InventoryItem(
        UUID.randomUUID(), userId, rewardId, "Videogame", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "gamepad",
        RewardPackageLevel.BASIC, 0, LocalDateTime.now());
    RewardQueueItem trackedItem = new RewardQueueItem(
        queueItemId, userId, rewardId, "Hollow Knight", null, false, true, null, 0, LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(depleted.getId())).thenReturn(Optional.of(depleted));
    when(queuePort.findById(queueItemId)).thenReturn(Optional.of(trackedItem));
    when(focusPort.findAllByInventoryItemIdOrderByStartTimeAsc(depleted.getId())).thenReturn(List.of());
    when(inventoryItemPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    isolatedConsume.execute(depleted.getId(), userId, queueItemId, false, false, null);

    verify(focusPort, never()).attachTrackableQueueItemToInventoryRecords(any(), any(), any(), any());
  }

  @Test
  @DisplayName("updateItem bloqueia reabrir item concluído quando o limite de pendentes já foi atingido")
  void shouldRejectReopeningCompletedQueueItemWhenPendingLimitReached() {
    UUID rewardId = UUID.randomUUID();
    Reward game = new Reward(
        rewardId, userId, "Videogame", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        30, RewardPackageLevel.BASIC);
    RewardQueueItem completedItem = new RewardQueueItem(
        UUID.randomUUID(), userId, rewardId, "Hades", null, true, false,
        LocalDateTime.now(), 0, LocalDateTime.now());

    when(queuePort.findById(completedItem.getId())).thenReturn(Optional.of(completedItem));
    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(game));
    when(queuePort.countPendingByUserIdAndRewardIds(eq(userId), anyCollection()))
        .thenReturn(RewardQueueItem.MAX_PENDING_ITEMS_FREE);

    assertThrows(
        LimitExceededException.class,
        () -> queueUseCase.updateItem(completedItem.getId(), null, null, false, userId));
    assertTrue(completedItem.isCompleted());
    verify(queuePort, never()).save(any());
  }

  @Test
  @DisplayName("addItemsBatch valida cota uma única vez e salva todos os itens atomicamente")
  void shouldAddItemsBatchAtomically() {
    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Videogame", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "gamepad", null, RewardCategory.ENTERTAINMENT,
        60, RewardPackageLevel.BASIC);

    var userPort = mock(com.habitparty.application.ports.UserRepository.class);
    var freeUser = mock(com.habitparty.core.domain.entities.User.class);
    when(freeUser.isPremium()).thenReturn(false);
    queueUseCase.setUserPort(userPort);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(freeUser));
    when(queuePort.countPendingByUserIdAndRewardIds(any(), anyCollection())).thenReturn(2);
    when(queuePort.getMaxOrderIndexForRewardIds(any(), anyCollection())).thenReturn(1);
    when(queuePort.saveAll(any())).thenAnswer(inv -> inv.getArgument(0));

    List<RewardQueueItem> saved = queueUseCase.addItemsBatch(
        rewardId,
        List.of(
            new RewardQueueUseCase.QueueItemDraft("Hollow Knight", null, true),
            new RewardQueueUseCase.QueueItemDraft("Celeste", "https://celestegame.com", false)),
        userId);

    assertEquals(2, saved.size());
    assertEquals(2, saved.get(0).getOrderIndex());
    assertTrue(saved.get(0).isTrackTime());
    assertEquals(3, saved.get(1).getOrderIndex());
    assertFalse(saved.get(1).isTrackTime());
    verify(userPort, org.mockito.Mockito.times(1)).findByIdForUpdate(userId);
    verify(queuePort, org.mockito.Mockito.times(1)).saveAll(any());
  }

  @Test
  @DisplayName("listByRewardIdForUser mantém todos pendentes e limita concluídos aos 30 mais recentes")
  void shouldCapCompletedItemsInOverview() {
    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Vídeos", BigDecimal.TEN, List.of(),
        RewardType.SINGLE_USE, 0, "video", null, RewardCategory.ENTERTAINMENT,
        null, null);

    LocalDateTime base = LocalDateTime.of(2026, 12, 1, 10, 0);
    List<RewardQueueItem> all = new java.util.ArrayList<>();
    all.add(new RewardQueueItem(UUID.randomUUID(), userId, rewardId, "Pendente 1", null, false, false, null, 0, base));
    for (int i = 0; i < 35; i++) {
      all.add(new RewardQueueItem(
          UUID.randomUUID(), userId, rewardId, "Concluído " + i, null, true, false,
          base.plusMinutes(i), i + 1, base));
    }

    when(queuePort.findAllByUserId(userId)).thenReturn(all);

    var overview = queueUseCase.listByRewardIdForUser(userId, List.of(reward));
    List<RewardQueueItem> result = overview.get(rewardId);

    assertEquals(1 + RewardQueueItem.MAX_COMPLETED_ITEMS_IN_OVERVIEW, result.size());
    assertEquals(1, result.stream().filter(i -> !i.isCompleted()).count());
    assertEquals(RewardQueueItem.MAX_COMPLETED_ITEMS_IN_OVERVIEW, result.stream().filter(RewardQueueItem::isCompleted).count());
    assertTrue(result.stream().anyMatch(i -> i.getTitle().equals("Concluído 34")));
    assertFalse(result.stream().anyMatch(i -> i.getTitle().equals("Concluído 0")));
  }

  @Test
  @DisplayName("updateItem rejeita ativar trackTime quando a recompensa vinculada não existe")
  void shouldThrowWhenEnablingTrackTimeForMissingReward() {
    UUID rewardId = UUID.randomUUID();
    RewardQueueItem item = new RewardQueueItem(
        UUID.randomUUID(), userId, rewardId, "Jogo", null, false, false, null, 0, LocalDateTime.now());

    when(queuePort.findById(item.getId())).thenReturn(Optional.of(item));
    when(rewardPort.findById(rewardId)).thenReturn(Optional.empty());

    assertThrows(
        com.habitparty.core.exceptions.ResourceNotFoundException.class,
        () -> queueUseCase.updateItem(item.getId(), null, null, null, true, userId));
    verify(queuePort, never()).save(any());
  }
}
