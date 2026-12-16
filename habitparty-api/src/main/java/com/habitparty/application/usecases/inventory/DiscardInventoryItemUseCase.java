package com.habitparty.application.usecases.inventory;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.usecases.focus.FocusRecordSupport;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class DiscardInventoryItemUseCase {
  private final InventoryItemRepository port;
  private final TransactionHistoryRepository transactionHistoryRepositoryPort;
  private FocusRecordRepository focusRecordPort;
  private Clock clock = Clock.systemUTC();

  public DiscardInventoryItemUseCase(InventoryItemRepository port,
      TransactionHistoryRepository transactionHistoryRepositoryPort) {
    this.port = port;
    this.transactionHistoryRepositoryPort = transactionHistoryRepositoryPort;
  }

  @Autowired(required = false)
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    if (clock != null) {
      this.clock = clock;
    }
  }

  @Transactional
  public void execute(UUID itemId, UUID userIdLogado) {
    InventoryItem item = port.findByIdForUpdate(itemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    item.validateOwnership(userIdLogado);

    Integer remainingSeconds = item.getRewardTypeSnapshot() == RewardType.TIME_BASED
        ? item.getRemainingSeconds().filter(seconds -> seconds > 0).orElse(null)
        : null;
    Integer remainingDurationMinutes = remainingSeconds != null
        ? Math.max(1, (int) Math.ceil(remainingSeconds / 60.0))
        : null;

    LocalDateTime discardedAt = LocalDateTime.now(clock);
    if (item.getRewardTypeSnapshot() == RewardType.TIME_BASED
        && item.getOriginalDurationSeconds().isEmpty()) {
      List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
          item.getId(), null, focusRecordPort);
      FocusRecordSupport.ensureOriginalDurationSeconds(
          item, itemRecords, remainingSeconds != null ? remainingSeconds : 0);
    }
    item.discard(); // Muda o status para DISCARDED no domínio
    item.setResolvedAt(discardedAt);

    port.save(item);

    TransactionHistory transaction = TransactionHistory.builder()
        .userId(userIdLogado)
        .referenceId(item.getId())
        .goldAmount(BigDecimal.ZERO)
        .xpAmount(0)
        .priceSnapshot(item.getPriceSnapshot())
        .transactionType(TransactionType.ITEM_DISCARDED)
        .nameSnapshot(item.getNameSnapshot())
        .iconSnapshot(item.getIconSnapshot().orElse(null))
        .packageLevelSnapshot(item.getPackageLevelSnapshot().orElse(null))
        .rewardTypeSnapshot(item.getRewardTypeSnapshot())
        .durationMinutesSnapshot(remainingDurationMinutes)
        .createdAt(discardedAt)
        .build();

    transactionHistoryRepositoryPort.save(transaction);
  }
}
