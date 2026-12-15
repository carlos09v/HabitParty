package com.habitparty.application.usecases.transaction;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReversalSnapshotCandidate;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;

/**
 * Executa a rotina noturna de retenção em lotes pequenos (transações curtas independentes):
 * <ol>
 *   <li>Purga física de registros ocultos há mais de {@value #RETENTION_DAYS} dias cujo tipo
 *       não alimenta a Retrospectiva (e pagamentos {@code DEBT_PAID} já estornados ou órfãos).</li>
 *   <li>Enxugamento (scrubbing) de colunas pesadas em registros ocultos há mais de
 *       {@value #RETENTION_DAYS} dias que precisam permanecer mínimos para a Retrospectiva.</li>
 *   <li>Limpeza de {@code reversal_snapshot} obsoletos (transações já estornadas ou compras
 *       {@code REWARD_BOUGHT} cujo item não existe mais ou já foi consumido/descartado).</li>
 * </ol>
 */
@Service
public class CleanupTransactionHistoryUseCase {
  private static final Logger logger = LoggerFactory.getLogger(CleanupTransactionHistoryUseCase.class);

  public static final int RETENTION_DAYS = 30;
  public static final int BATCH_SIZE = 500;
  public static final int MAX_BATCHES_PER_RUN = 50;

  /** Tipos ocultos que não alimentam a Retrospectiva Anual nem limites operacionais após a janela. */
  public static final List<TransactionType> PURGEABLE_HIDDEN_TYPES = List.of(
      TransactionType.REWARD_BOUGHT,
      TransactionType.ITEM_CONSUMED,
      TransactionType.ITEM_DISCARDED,
      TransactionType.MYSTERY_BOX_OPENED,
      TransactionType.TASK_FAILED,
      TransactionType.BAD_HABIT_PENALTY,
      TransactionType.STREAK_RECOVERED,
      TransactionType.MANUAL_ADJUSTMENT);

  /** Tipos ocultos que permanecem enxugados (apenas métricas mínimas) para preservar a Retrospectiva Anual. */
  public static final List<TransactionType> RETROSPECTIVE_RETENTION_TYPES = List.of(
      TransactionType.HABIT_COMPLETED,
      TransactionType.DAILY_COMPLETED,
      TransactionType.TODO_COMPLETED,
      TransactionType.TASK_COMPLETED,
      TransactionType.FOCUS_COMPLETED);

  public record CleanupSummary(
      int purgedHiddenRows,
      int scrubbedHiddenRows,
      int clearedReversalSnapshots,
      boolean allSucceeded) {}

  private final TransactionHistoryRepository transactionHistoryRepository;
  private final InventoryItemRepository inventoryItemRepository;
  private final Clock clock;
  private final AtomicReference<ScanCursor> rewardScanResumeCursor = new AtomicReference<>();
  private TransactionOperations transactionOperations;

  @Autowired
  public CleanupTransactionHistoryUseCase(
      TransactionHistoryRepository transactionHistoryRepository,
      InventoryItemRepository inventoryItemRepository,
      Clock clock) {
    this.transactionHistoryRepository = transactionHistoryRepository;
    this.inventoryItemRepository = inventoryItemRepository;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public CleanupTransactionHistoryUseCase(
      TransactionHistoryRepository transactionHistoryRepository,
      InventoryItemRepository inventoryItemRepository) {
    this(transactionHistoryRepository, inventoryItemRepository, Clock.systemUTC());
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  public CleanupSummary execute() {
    LocalDateTime cutoff = LocalDateTime.now(clock).minusDays(RETENTION_DAYS);
    boolean allSucceeded = true;
    int purged = 0;
    int scrubbed = 0;
    int clearedSnapshots = 0;

    try {
      purged = purgeHiddenNonRetrospectiveRows(cutoff);
    } catch (Exception e) {
      allSucceeded = false;
      logger.error("Erro ao purgar registros ocultos antigos do histórico", e);
    }

    try {
      scrubbed = scrubHiddenRetrospectiveRows(cutoff);
    } catch (Exception e) {
      allSucceeded = false;
      logger.error("Erro ao enxugar metadados pesados de registros ocultos da retrospectiva", e);
    }

    try {
      clearedSnapshots += clearReversedSnapshots(cutoff);
    } catch (Exception e) {
      allSucceeded = false;
      logger.error("Erro ao limpar reversal_snapshot de transações já estornadas", e);
    }

    try {
      clearedSnapshots += clearObsoleteRewardBoughtSnapshots(cutoff);
    } catch (Exception e) {
      allSucceeded = false;
      logger.error("Erro ao limpar reversal_snapshot obsoletos de compras REWARD_BOUGHT", e);
    }

    return new CleanupSummary(purged, scrubbed, clearedSnapshots, allSucceeded);
  }

  private int purgeHiddenNonRetrospectiveRows(LocalDateTime cutoff) {
    int totalDeleted = 0;
    for (int i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      int deleted = runInTransaction(() -> {
        List<UUID> ids = transactionHistoryRepository.findPurgeableHiddenIds(
            PURGEABLE_HIDDEN_TYPES, cutoff, BATCH_SIZE);
        if (ids.isEmpty()) {
          return 0;
        }
        return transactionHistoryRepository.deleteAllByIds(ids);
      });
      totalDeleted += deleted;
      if (deleted < BATCH_SIZE) {
        break;
      }
    }
    return totalDeleted;
  }

  private int scrubHiddenRetrospectiveRows(LocalDateTime cutoff) {
    int totalScrubbed = 0;
    for (int i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      int updated = runInTransaction(() -> {
        List<UUID> ids = transactionHistoryRepository.findScrubbableHiddenIds(
            RETROSPECTIVE_RETENTION_TYPES, cutoff, BATCH_SIZE);
        if (ids.isEmpty()) {
          return 0;
        }
        return transactionHistoryRepository.scrubHiddenRecordsByIds(ids);
      });
      totalScrubbed += updated;
      if (updated < BATCH_SIZE) {
        break;
      }
    }
    return totalScrubbed;
  }

  private int clearReversedSnapshots(LocalDateTime cutoff) {
    int totalCleared = 0;
    for (int i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      int cleared = runInTransaction(() -> {
        List<UUID> ids = transactionHistoryRepository.findReversedIdsWithReversalSnapshot(
            cutoff, BATCH_SIZE);
        if (ids.isEmpty()) {
          return 0;
        }
        return transactionHistoryRepository.clearReversalSnapshotByIds(ids);
      });
      totalCleared += cleared;
      if (cleared < BATCH_SIZE) {
        break;
      }
    }
    return totalCleared;
  }

  private int clearObsoleteRewardBoughtSnapshots(LocalDateTime cutoff) {
    int totalCleared = 0;
    ScanCursor resumeCursor = rewardScanResumeCursor.get();
    LocalDateTime cursorCreatedAt = resumeCursor != null ? resumeCursor.createdAt() : null;
    UUID cursorId = resumeCursor != null ? resumeCursor.id() : null;
    boolean wrappedAround = false;

    for (int i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      final LocalDateTime currentCursorAt = cursorCreatedAt;
      final UUID currentCursorId = cursorId;

      BatchScanResult batchResult = runInTransaction(() -> {
        List<ReversalSnapshotCandidate> candidates =
            transactionHistoryRepository.findActiveRewardBoughtReversalCandidates(
                cutoff, currentCursorAt, currentCursorId, BATCH_SIZE);
        if (candidates.isEmpty()) {
          return new BatchScanResult(0, 0, null, null);
        }

        Map<UUID, UUID> txToInventoryItemId = new LinkedHashMap<>();
        Set<UUID> inventoryItemIds = new HashSet<>();
        List<UUID> idsToClear = new ArrayList<>();

        for (ReversalSnapshotCandidate candidate : candidates) {
          var payloadOpt = TransactionReversalPayload.fromJson(candidate.reversalSnapshot())
              .filter(p -> TransactionReversalPayload.KIND_REWARD_BOUGHT.equals(p.kind())
                  && p.inventoryItemId() != null);
          if (payloadOpt.isEmpty()) {
            // Payload inválido ou incompatível nunca será estornável
            idsToClear.add(candidate.id());
            continue;
          }
          UUID itemId = payloadOpt.get().inventoryItemId();
          txToInventoryItemId.put(candidate.id(), itemId);
          inventoryItemIds.add(itemId);
        }

        if (!inventoryItemIds.isEmpty()) {
          Map<UUID, InventoryItem> itemById = inventoryItemRepository
              .findAllByIds(inventoryItemIds)
              .stream()
              .collect(Collectors.toMap(
                  InventoryItem::getId,
                  item -> item,
                  (a, b) -> a));

          for (Map.Entry<UUID, UUID> entry : txToInventoryItemId.entrySet()) {
            InventoryItem item = itemById.get(entry.getValue());
            // Mantém snapshot para AVAILABLE/IN_FOCUS e também para DISCARDED ou CONSUMED(SINGLE_USE),
            // pois ITEM_DISCARDED e ITEM_CONSUMED(SINGLE_USE) ainda podem ser estornados de volta para AVAILABLE.
            if (item == null
                || (item.getStatus() == InventoryItemStatus.CONSUMED
                    && item.getRewardTypeSnapshot() != RewardType.SINGLE_USE)) {
              idsToClear.add(entry.getKey());
            }
          }
        }

        int cleared = idsToClear.isEmpty()
            ? 0
            : transactionHistoryRepository.clearReversalSnapshotByIds(idsToClear);
        ReversalSnapshotCandidate last = candidates.get(candidates.size() - 1);
        return new BatchScanResult(candidates.size(), cleared, last.createdAt(), last.id());
      });

      totalCleared += batchResult.clearedCount();
      if (batchResult.scannedCount() < BATCH_SIZE) {
        if (batchResult.scannedCount() == 0 && cursorCreatedAt != null && !wrappedAround) {
          wrappedAround = true;
          cursorCreatedAt = null;
          cursorId = null;
          continue;
        }
        rewardScanResumeCursor.set(null);
        break;
      }
      cursorCreatedAt = batchResult.lastCreatedAt();
      cursorId = batchResult.lastId();
      rewardScanResumeCursor.set(new ScanCursor(cursorCreatedAt, cursorId));
    }

    return totalCleared;
  }

  private <T> T runInTransaction(Supplier<T> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }

  private record ScanCursor(LocalDateTime createdAt, UUID id) {}

  private record BatchScanResult(
      int scannedCount,
      int clearedCount,
      LocalDateTime lastCreatedAt,
      UUID lastId) {}
}
