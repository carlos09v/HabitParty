package com.habitparty.application.usecases.transaction;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;

/**
 * Avalia em lote quais transações visíveis de uma página podem ser estornadas,
 * eliminando consultas N+1 durante a listagem do extrato.
 */
public final class TransactionReversibilityEvaluator {
  private TransactionReversibilityEvaluator() {}

  private record ReversibilityLookupSeeds(
      Set<UUID> debtRefIds,
      Map<UUID, TransactionReversalPayload> debtPayloadsByTxId,
      Map<UUID, UUID> boughtItemIdByTxId,
      Set<UUID> boughtItemIds,
      Set<UUID> allInventoryItemIds) {}

  private record ReversibilityLookupContext(
      ReversibilityLookupSeeds seeds,
      Map<UUID, UUID> latestActiveDebtTxByRef,
      Map<UUID, Reward> existingRewardsById,
      Map<UUID, InventoryItem> itemsById,
      Set<UUID> itemsWithFocusRecords) {}

  public static Map<UUID, Boolean> evaluateReversibility(
      UUID userId,
      List<TransactionHistory> pageItems,
      TransactionHistoryRepository txPort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort) {
    if (userId == null
        || pageItems == null
        || pageItems.isEmpty()
        || txPort == null
        || rewardPort == null
        || inventoryItemPort == null
        || focusRecordPort == null) {
      return Map.of();
    }

    ReversibilityLookupSeeds seeds = collectLookupSeeds(pageItems);
    ReversibilityLookupContext context = loadLookupContext(
        userId, seeds, txPort, rewardPort, inventoryItemPort, focusRecordPort);

    Map<UUID, Boolean> result = new HashMap<>(pageItems.size());
    for (TransactionHistory tx : pageItems) {
      result.put(tx.getId(), evaluateSingleTransaction(tx, context));
    }
    return result;
  }

  private static ReversibilityLookupSeeds collectLookupSeeds(List<TransactionHistory> pageItems) {
    Set<UUID> debtRefIds = new HashSet<>();
    Map<UUID, TransactionReversalPayload> debtPayloadsByTxId = new HashMap<>();
    Map<UUID, UUID> boughtItemIdByTxId = new HashMap<>();
    Set<UUID> boughtItemIds = new HashSet<>();
    Set<UUID> allInventoryItemIds = new HashSet<>();

    for (TransactionHistory tx : pageItems) {
      if (tx.isReversed()) {
        continue;
      }
      if (tx.getTransactionType() == TransactionType.DEBT_PAID && tx.getReversalSnapshot().isPresent()) {
        tx.getReversalSnapshot()
            .flatMap(TransactionReversalPayload::fromJson)
            .filter(p -> TransactionReversalPayload.KIND_DEBT_PAID.equals(p.kind()) && p.rewardId() != null)
            .ifPresent(payload -> {
              debtPayloadsByTxId.put(tx.getId(), payload);
              debtRefIds.add(tx.getReferenceId().orElse(payload.rewardId()));
              debtRefIds.add(payload.rewardId());
            });
      } else if (tx.getTransactionType() == TransactionType.REWARD_BOUGHT && tx.getReversalSnapshot().isPresent()) {
        tx.getReversalSnapshot()
            .flatMap(TransactionReversalPayload::fromJson)
            .filter(p -> TransactionReversalPayload.KIND_REWARD_BOUGHT.equals(p.kind())
                && p.inventoryItemId() != null)
            .ifPresent(payload -> {
              boughtItemIdByTxId.put(tx.getId(), payload.inventoryItemId());
              boughtItemIds.add(payload.inventoryItemId());
              allInventoryItemIds.add(payload.inventoryItemId());
            });
      } else if (tx.getTransactionType() == TransactionType.ITEM_DISCARDED && tx.getReferenceId().isPresent()) {
        allInventoryItemIds.add(tx.getReferenceId().get());
      } else if (tx.getTransactionType() == TransactionType.ITEM_CONSUMED
          && tx.getReferenceId().isPresent()
          && tx.getRewardTypeSnapshot().orElse(null) == RewardType.SINGLE_USE) {
        allInventoryItemIds.add(tx.getReferenceId().get());
      }
    }

    return new ReversibilityLookupSeeds(
        debtRefIds,
        debtPayloadsByTxId,
        boughtItemIdByTxId,
        boughtItemIds,
        allInventoryItemIds);
  }

  private static ReversibilityLookupContext loadLookupContext(
      UUID userId,
      ReversibilityLookupSeeds seeds,
      TransactionHistoryRepository txPort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort) {
    Map<UUID, UUID> latestActiveDebtTxByRef = seeds.debtRefIds().isEmpty()
        ? Map.of()
        : txPort.findLatestNonReversedDebtPaymentIdByReferenceIds(userId, seeds.debtRefIds());

    Map<UUID, Reward> existingRewardsById = seeds.debtRefIds().isEmpty()
        ? Map.of()
        : rewardPort.findAllByIds(seeds.debtRefIds())
            .orElse(List.of())
            .stream()
            .filter(r -> Objects.equals(r.getUserId(), userId))
            .collect(Collectors.toMap(Reward::getId, r -> r, (a, b) -> a));

    Map<UUID, InventoryItem> itemsById = seeds.allInventoryItemIds().isEmpty()
        ? Map.of()
        : inventoryItemPort.findAllByIds(seeds.allInventoryItemIds()).stream()
            .filter(item -> Objects.equals(item.getUserId(), userId))
            .collect(Collectors.toMap(InventoryItem::getId, i -> i, (a, b) -> a));

    Set<UUID> itemsWithFocusRecords = seeds.boughtItemIds().isEmpty()
        ? Set.of()
        : focusRecordPort.findInventoryItemIdsWithFocusRecords(seeds.boughtItemIds());

    return new ReversibilityLookupContext(
        seeds,
        latestActiveDebtTxByRef,
        existingRewardsById,
        itemsById,
        itemsWithFocusRecords);
  }

  private static boolean evaluateSingleTransaction(
      TransactionHistory tx,
      ReversibilityLookupContext context) {
    if (tx.isReversed()) {
      return false;
    }

    return switch (tx.getTransactionType()) {
      case DEBT_PAID -> {
        TransactionReversalPayload payload = context.seeds().debtPayloadsByTxId().get(tx.getId());
        if (payload == null) {
          yield false;
        }
        UUID debtRefId = tx.getReferenceId().orElse(payload.rewardId());
        UUID latestTxId = context.latestActiveDebtTxByRef().get(debtRefId);
        if (latestTxId == null || !latestTxId.equals(tx.getId())) {
          yield false;
        }
        boolean exists = context.existingRewardsById().containsKey(payload.rewardId());
        yield Boolean.TRUE.equals(payload.rewardDeletedOnPayment()) ? !exists : exists;
      }
      case REWARD_BOUGHT -> {
        UUID itemId = context.seeds().boughtItemIdByTxId().get(tx.getId());
        InventoryItem item = itemId != null ? context.itemsById().get(itemId) : null;
        yield item != null
            && item.getStatus() == InventoryItemStatus.AVAILABLE
            && !context.itemsWithFocusRecords().contains(itemId);
      }
      case ITEM_DISCARDED -> {
        InventoryItem item = tx.getReferenceId().map(context.itemsById()::get).orElse(null);
        yield item != null && item.getStatus() == InventoryItemStatus.DISCARDED;
      }
      case ITEM_CONSUMED -> {
        InventoryItem item = tx.getReferenceId().map(context.itemsById()::get).orElse(null);
        yield item != null
            && item.getStatus() == InventoryItemStatus.CONSUMED
            && item.getRewardTypeSnapshot() == RewardType.SINGLE_USE;
      }
      default -> false;
    };
  }
}
