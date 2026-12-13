package com.habitparty.application.usecases.inventory;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.usecases.reward.RewardQueueUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class SelectInventoryQueueItemUseCase {
  private final InventoryItemRepository inventoryItemPort;
  private final RewardQueueUseCase rewardQueueUseCase;

  @Autowired
  public SelectInventoryQueueItemUseCase(
      InventoryItemRepository inventoryItemPort,
      RewardQueueUseCase rewardQueueUseCase) {
    this.inventoryItemPort = inventoryItemPort;
    this.rewardQueueUseCase = rewardQueueUseCase;
  }

  @Transactional
  public InventoryItem execute(UUID itemId, UUID queueItemId, UUID userId) {
    InventoryItem item = inventoryItemPort.findByIdForUpdate(itemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado."));
    item.validateOwnership(userId);

    if (item.getStatus() != InventoryItemStatus.AVAILABLE
        && item.getStatus() != InventoryItemStatus.IN_FOCUS) {
      throw new DomainValidationException("Apenas itens disponíveis ou em foco podem trocar o item da fila.");
    }
    if (item.getRewardTypeSnapshot() == RewardType.MISTERY_BOX) {
      throw new DomainValidationException("Caixas misteriosas não possuem vínculo de fila.");
    }

    if (queueItemId == null) {
      item.clearQueueItem();
    } else {
      RewardQueueItem queueItem = rewardQueueUseCase.resolveValidQueueItemForReward(
          item.getRewardId(), queueItemId, userId);
      item.bindQueueItem(queueItem.getId(), queueItem.getTitle(), queueItem.getUrl().orElse(null));
    }

    return inventoryItemPort.save(item);
  }
}
