package com.habitparty.application.ports;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;

public interface InventoryItemRepository {
    InventoryItem save(InventoryItem inventoryItem);
    Optional<InventoryItem> findById(UUID id);
    Optional<InventoryItem> findByIdForUpdate(UUID id);
    default List<InventoryItem> findAllByIds(Collection<UUID> ids) {
        return List.of();
    }
    List<InventoryItem> saveAll(List<InventoryItem> inventoryItems);
    int countByUserId(UUID userId);
    
    // Busca os itens na mochila para exibir no Front-end
    List<InventoryItem> findByUserIdAndStatusIn(UUID userId, List<InventoryItemStatus> statuses);

    record PastInventoryPage(
        List<InventoryItem> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        long consumedCount,
        long discardedCount) {}

    default PastInventoryPage findPastPage(
        UUID userId,
        List<InventoryItemStatus> statuses,
        String search,
        int page,
        int size) {
      return new PastInventoryPage(List.of(), page, size, 0L, 0, 0L, 0L);
    }
    
    // Para a criação da coluna gerar o index a partir do ultimo gerado
    int getMaxOrderIndex(UUID userId);

    default void syncQueueItemDetailsForActiveItems(UUID userId, UUID queueItemId, String title, String url) {}

    default void clearQueueItemForActiveItems(UUID userId, Collection<UUID> queueItemIds) {}

    default void clearQueueItemForActiveItemsByRewardIds(UUID userId, Collection<UUID> rewardIds) {}

    default void deleteById(UUID id) {}

    void deleteAllByUserId(UUID userId);
}
