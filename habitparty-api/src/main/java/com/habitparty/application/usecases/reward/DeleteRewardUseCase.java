package com.habitparty.application.usecases.reward;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class DeleteRewardUseCase {
  private final RewardRepository port;
  private final TransactionHistoryRepository transactionPort;
  private RewardQueueItemRepository queuePort;
  private InventoryItemRepository inventoryItemPort;

  public DeleteRewardUseCase(RewardRepository port, TransactionHistoryRepository transactionPort) {
    this.port = port;
    this.transactionPort = transactionPort;
  }

  @Autowired(required = false)
  public void setQueuePort(RewardQueueItemRepository queuePort) {
    this.queuePort = queuePort;
  }

  @Autowired(required = false)
  public void setInventoryItemPort(InventoryItemRepository inventoryItemPort) {
    this.inventoryItemPort = inventoryItemPort;
  }

  public void execute(UUID rewardId, UUID userIdLogado) {
    execute(rewardId, userIdLogado, false);
  }

  /**
   * @param deleteHistory quando verdadeiro, remove também os registros de compra (REWARD_BOUGHT)
   *                      desta recompensa no Histórico.
   */
  public void execute(UUID rewardId, UUID userIdLogado, boolean deleteHistory) {
    Reward reward = port.findById(rewardId)
        .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada!"));

    reward.validateOwnership(userIdLogado);

    if (reward.isHardcoreModeEnabled()) {
      throw new DomainValidationException(
          "Compromisso Hardcore ativo: dívidas em Modo Hardcore não podem ser excluídas. Quite o saldo para encerrá-la.");
    }

    if (queuePort != null) {
      String groupKey = RewardGrouping.groupKey(reward);
      Reward survivingSibling = port.findAllByUserId(userIdLogado).stream()
          .filter(r -> !Objects.equals(r.getId(), rewardId) && Objects.equals(RewardGrouping.groupKey(r), groupKey))
          .findFirst()
          .orElse(null);
      if (survivingSibling != null) {
        queuePort.reassignRewardIds(userIdLogado, List.of(rewardId), survivingSibling.getId());
      } else {
        int deletedQueueCount = queuePort.deleteAllAndCountByUserIdAndRewardIds(
            userIdLogado, List.of(rewardId));
        if (deletedQueueCount > 0 && inventoryItemPort != null) {
          inventoryItemPort.clearQueueItemForActiveItemsByRewardIds(userIdLogado, List.of(rewardId));
        }
      }
    }

    if (deleteHistory) {
      transactionPort.deleteAllByReferenceIdAndUserId(rewardId, userIdLogado);
    }

    port.deleteById(rewardId);
  }
}
