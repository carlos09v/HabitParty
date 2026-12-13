package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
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
    when(queuePort.countByUserIdAndRewardIds(any(), anyCollection())).thenReturn(0);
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
  @DisplayName("Bloqueia adição acima do limite de 50 itens na fila do card")
  void shouldEnforceMaxQueueItemsPerGroup() {
    UUID rewardId = UUID.randomUUID();
    Reward reward = new Reward(
        rewardId, userId, "Assistir Vídeos", BigDecimal.TEN, List.of(),
        RewardType.SINGLE_USE, 0, "video", null, RewardCategory.ENTERTAINMENT,
        null, null);

    when(rewardPort.findAllByUserId(userId)).thenReturn(List.of(reward));
    when(queuePort.countByUserIdAndRewardIds(any(), anyCollection()))
        .thenReturn(RewardQueueItem.MAX_ITEMS_PER_REWARD_GROUP);

    assertThrows(
        LimitExceededException.class,
        () -> queueUseCase.addItem(rewardId, "Vídeo Extra", "https://youtube.com/watch?v=123", userId));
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
    when(queuePort.countByUserIdAndRewardIds(any(), anyCollection())).thenReturn(0);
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
}
