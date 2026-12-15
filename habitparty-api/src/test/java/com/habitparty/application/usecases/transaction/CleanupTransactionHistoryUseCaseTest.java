package com.habitparty.application.usecases.transaction;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReversalSnapshotCandidate;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;

class CleanupTransactionHistoryUseCaseTest {

  private static final Clock FIXED_CLOCK =
      Clock.fixed(Instant.parse("2026-12-14T06:30:00Z"), ZoneOffset.UTC);

  @Test
  @DisplayName("execute purga ocultos antigos, enxuga retrospectiva e limpa apenas reversal_snapshot obsoletos")
  void executesPurgeScrubAndObsoleteReversalSnapshotCleanup() {
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    InventoryItemRepository inventoryRepo = mock(InventoryItemRepository.class);
    CleanupTransactionHistoryUseCase useCase =
        new CleanupTransactionHistoryUseCase(txRepo, inventoryRepo, FIXED_CLOCK);

    LocalDateTime expectedCutoff = LocalDateTime.of(2026, 11, 14, 6, 30);

    UUID purgeId = UUID.randomUUID();
    UUID scrubId = UUID.randomUUID();
    UUID reversedTxId = UUID.randomUUID();

    UUID consumedSingleTxId = UUID.randomUUID();
    UUID consumedSingleItemId = UUID.randomUUID();
    UUID consumedTimeTxId = UUID.randomUUID();
    UUID consumedTimeItemId = UUID.randomUUID();
    UUID consumedBoxTxId = UUID.randomUUID();
    UUID consumedBoxItemId = UUID.randomUUID();
    UUID discardedTxId = UUID.randomUUID();
    UUID discardedItemId = UUID.randomUUID();
    UUID missingTxId = UUID.randomUUID();
    UUID missingItemId = UUID.randomUUID();
    UUID availableTxId = UUID.randomUUID();
    UUID availableItemId = UUID.randomUUID();
    UUID inFocusTxId = UUID.randomUUID();
    UUID inFocusItemId = UUID.randomUUID();
    UUID invalidPayloadTxId = UUID.randomUUID();

    when(txRepo.findPurgeableHiddenIds(
        CleanupTransactionHistoryUseCase.PURGEABLE_HIDDEN_TYPES,
        expectedCutoff,
        CleanupTransactionHistoryUseCase.BATCH_SIZE))
        .thenReturn(List.of(purgeId));
    when(txRepo.deleteAllByIds(List.of(purgeId))).thenReturn(1);

    when(txRepo.findScrubbableHiddenIds(
        CleanupTransactionHistoryUseCase.RETROSPECTIVE_RETENTION_TYPES,
        expectedCutoff,
        CleanupTransactionHistoryUseCase.BATCH_SIZE))
        .thenReturn(List.of(scrubId));
    when(txRepo.scrubHiddenRecordsByIds(List.of(scrubId))).thenReturn(1);

    when(txRepo.findReversedIdsWithReversalSnapshot(
        expectedCutoff, CleanupTransactionHistoryUseCase.BATCH_SIZE))
        .thenReturn(List.of(reversedTxId));
    when(txRepo.clearReversalSnapshotByIds(List.of(reversedTxId))).thenReturn(1);

    when(txRepo.findActiveRewardBoughtReversalCandidates(
        expectedCutoff, null, null, CleanupTransactionHistoryUseCase.BATCH_SIZE))
        .thenReturn(List.of(
            new ReversalSnapshotCandidate(
                consumedSingleTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(consumedSingleItemId)),
                expectedCutoff.minusDays(7)),
            new ReversalSnapshotCandidate(
                consumedTimeTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(consumedTimeItemId)),
                expectedCutoff.minusDays(6)),
            new ReversalSnapshotCandidate(
                consumedBoxTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(consumedBoxItemId)),
                expectedCutoff.minusDays(5)),
            new ReversalSnapshotCandidate(
                discardedTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(discardedItemId)),
                expectedCutoff.minusDays(4)),
            new ReversalSnapshotCandidate(
                missingTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(missingItemId)),
                expectedCutoff.minusDays(3)),
            new ReversalSnapshotCandidate(
                availableTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(availableItemId)),
                expectedCutoff.minusDays(2)),
            new ReversalSnapshotCandidate(
                inFocusTxId,
                TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(inFocusItemId)),
                expectedCutoff.minusDays(1)),
            new ReversalSnapshotCandidate(
                invalidPayloadTxId,
                "{invalid-json",
                expectedCutoff.minusHours(1))));

    UUID userId = UUID.randomUUID();
    when(inventoryRepo.findAllByIds(Set.of(
        consumedSingleItemId, consumedTimeItemId, consumedBoxItemId,
        discardedItemId, missingItemId, availableItemId, inFocusItemId)))
        .thenReturn(List.of(
            new InventoryItem(consumedSingleItemId, userId, UUID.randomUUID(), "CS", BigDecimal.TEN,
                RewardType.SINGLE_USE, InventoryItemStatus.CONSUMED, 0, null, null, null, expectedCutoff),
            new InventoryItem(consumedTimeItemId, userId, UUID.randomUUID(), "CT", BigDecimal.TEN,
                RewardType.TIME_BASED, InventoryItemStatus.CONSUMED, 1, null, null, 0, expectedCutoff),
            new InventoryItem(consumedBoxItemId, userId, UUID.randomUUID(), "CB", BigDecimal.TEN,
                RewardType.MISTERY_BOX, InventoryItemStatus.CONSUMED, 2, null, null, null, expectedCutoff),
            new InventoryItem(discardedItemId, userId, UUID.randomUUID(), "D", BigDecimal.TEN,
                RewardType.SINGLE_USE, InventoryItemStatus.DISCARDED, 3, null, null, null, expectedCutoff),
            new InventoryItem(availableItemId, userId, UUID.randomUUID(), "A", BigDecimal.TEN,
                RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 4, null, null, null, expectedCutoff),
            new InventoryItem(inFocusItemId, userId, UUID.randomUUID(), "F", BigDecimal.TEN,
                RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 5, null, null, 600, expectedCutoff)));

    // Preserva CONSUMED(SINGLE_USE), DISCARDED, AVAILABLE e IN_FOCUS (ainda reversíveis)
    List<UUID> expectedCleared = List.of(invalidPayloadTxId, consumedTimeTxId, consumedBoxTxId, missingTxId);
    when(txRepo.clearReversalSnapshotByIds(expectedCleared)).thenReturn(4);

    var summary = useCase.execute();

    assertTrue(summary.allSucceeded());
    assertEquals(1, summary.purgedHiddenRows());
    assertEquals(1, summary.scrubbedHiddenRows());
    assertEquals(5, summary.clearedReversalSnapshots());
    verify(txRepo).clearReversalSnapshotByIds(expectedCleared);
  }

  @Test
  @DisplayName("execute deve avançar cursor rotativo entre execuções para evitar starvation em compras antigas")
  void advancesRotatingCursorAcrossRunsToPreventStarvation() {
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    InventoryItemRepository inventoryRepo = mock(InventoryItemRepository.class);
    CleanupTransactionHistoryUseCase useCase =
        new CleanupTransactionHistoryUseCase(txRepo, inventoryRepo, FIXED_CLOCK);

    LocalDateTime cutoff = LocalDateTime.of(2026, 11, 14, 6, 30);
    UUID userId = UUID.randomUUID();
    when(txRepo.findPurgeableHiddenIds(any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of());
    when(txRepo.findScrubbableHiddenIds(any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of());
    when(txRepo.findReversedIdsWithReversalSnapshot(any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of());

    java.util.concurrent.atomic.AtomicInteger batchCounter = new java.util.concurrent.atomic.AtomicInteger();
    java.util.concurrent.atomic.AtomicReference<LocalDateTime> lastCursorAt =
        new java.util.concurrent.atomic.AtomicReference<>();
    java.util.concurrent.atomic.AtomicReference<UUID> lastCursorId =
        new java.util.concurrent.atomic.AtomicReference<>();
    java.util.List<LocalDateTime> runStarts = new java.util.ArrayList<>();

    when(txRepo.findActiveRewardBoughtReversalCandidates(
        eq(cutoff), any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenAnswer(inv -> {
          LocalDateTime cursorAt = inv.getArgument(1);
          int b = batchCounter.getAndIncrement();
          if (b == 0 || b == CleanupTransactionHistoryUseCase.MAX_BATCHES_PER_RUN) {
            runStarts.add(cursorAt);
          }
          if (b < CleanupTransactionHistoryUseCase.MAX_BATCHES_PER_RUN) {
            java.util.List<ReversalSnapshotCandidate> page = new java.util.ArrayList<>();
            for (int i = 0; i < CleanupTransactionHistoryUseCase.BATCH_SIZE; i++) {
              UUID itemId = UUID.randomUUID();
              UUID txId = UUID.randomUUID();
              LocalDateTime ts = cutoff.minusDays(100).plusSeconds((long) b * 1000L + i);
              page.add(new ReversalSnapshotCandidate(
                  txId,
                  TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(itemId)),
                  ts));
              lastCursorAt.set(ts);
              lastCursorId.set(txId);
            }
            return page;
          }
          return List.of();
        });

    when(inventoryRepo.findAllByIds(any())).thenAnswer(inv -> {
      java.util.Collection<UUID> ids = inv.getArgument(0);
      return ids.stream()
          .map(id -> new InventoryItem(id, userId, UUID.randomUUID(), "A", BigDecimal.TEN,
              RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 0, null, null, null, cutoff))
          .toList();
    });

    assertTrue(useCase.execute().allSucceeded());
    LocalDateTime savedCursorAt = lastCursorAt.get();
    UUID savedCursorId = lastCursorId.get();

    // Segunda execução deve retomar do cursor salvo (sem reescanear do início)
    assertTrue(useCase.execute().allSucceeded());
    assertEquals(null, runStarts.get(0));
    assertEquals(savedCursorAt, runStarts.get(1));
    verify(txRepo).findActiveRewardBoughtReversalCandidates(
        cutoff, savedCursorAt, savedCursorId, CleanupTransactionHistoryUseCase.BATCH_SIZE);
  }

  @Test
  @DisplayName("execute deve reportar falha parcial mas continuar executando as demais etapas")
  void continuesRemainingPhasesOnPartialFailure() {
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    InventoryItemRepository inventoryRepo = mock(InventoryItemRepository.class);
    CleanupTransactionHistoryUseCase useCase =
        new CleanupTransactionHistoryUseCase(txRepo, inventoryRepo, FIXED_CLOCK);

    when(txRepo.findPurgeableHiddenIds(any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenThrow(new RuntimeException("DB timeout"));
    when(txRepo.findScrubbableHiddenIds(any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of(UUID.randomUUID()));
    when(txRepo.scrubHiddenRecordsByIds(any())).thenReturn(1);
    when(txRepo.findReversedIdsWithReversalSnapshot(any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of());
    when(txRepo.findActiveRewardBoughtReversalCandidates(
        any(), any(), any(), eq(CleanupTransactionHistoryUseCase.BATCH_SIZE)))
        .thenReturn(List.of());

    var summary = useCase.execute();

    assertFalse(summary.allSucceeded());
    assertEquals(0, summary.purgedHiddenRows());
    assertEquals(1, summary.scrubbedHiddenRows());
    assertEquals(0, summary.clearedReversalSnapshots());
  }
}
