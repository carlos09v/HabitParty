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
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.focus.FocusRecordSupport;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ConsumeInventoryItemUseCase {
  private final InventoryItemRepository port;
  private final TransactionHistoryRepository transactionHistoryRepositoryPort;
  private FocusRecordRepository focusRecordPort;
  private UserRepository userPort;
  private EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private Clock clock = Clock.systemUTC();

  public ConsumeInventoryItemUseCase(InventoryItemRepository port,
      TransactionHistoryRepository transactionHistoryRepositoryPort) {
    this.port = port;
    this.transactionHistoryRepositoryPort = transactionHistoryRepositoryPort;
  }

  @Autowired(required = false)
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
  }

  @Autowired(required = false)
  public void setUserPort(UserRepository userPort) {
    this.userPort = userPort;
  }

  @Autowired(required = false)
  public void setEvaluateUserAchievementsUseCase(
      EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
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

    // Funciona tanto para SINGLE_USE (botão Usar da mochila)
    // quanto para TIME_BASED esgotado (botão Concluir da tela de Foco ou mochila)
    item.consume();

    port.save(item);

    String descriptionSnapshot = null;
    Integer durationMinutesSnapshot = null;
    if (item.getRewardTypeSnapshot() == RewardType.TIME_BASED) {
      List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
          item.getId(), null, focusRecordPort);
      descriptionSnapshot = FocusRecordSupport.consolidateInventoryNotes(itemRecords);
      durationMinutesSnapshot = FocusRecordSupport.resolveConsumedDurationMinutes(item, itemRecords, 0);
    }

    TransactionHistory transaction = FocusRecordSupport.buildItemConsumedTransaction(
        userIdLogado,
        item,
        descriptionSnapshot,
        durationMinutesSnapshot,
        LocalDateTime.now(clock));

    transactionHistoryRepositoryPort.save(transaction);
  }

  /**
   * Consome imediatamente o tempo restante de um cupom TIME_BASED (AVAILABLE ou IN_FOCUS),
   * criando o FocusRecord correspondente, gerando a transação ITEM_CONSUMED no histórico
   * e avaliando conquistas de esgotamento sem exigir passagem pela tela de Foco.
   */
  @Transactional
  public FocusRecord executeUseNow(UUID itemId, UUID userIdLogado) {
    if (focusRecordPort == null) {
      throw new IllegalStateException("Repositório de registros de foco não disponível.");
    }

    // Adquire lock exclusivo na ordem canônica User -> InventoryItem (mesma de OpenMysteryBoxUseCase)
    User lockedUser = userPort != null ? userPort.findByIdForUpdate(userIdLogado).orElse(null) : null;

    InventoryItem item = port.findByIdForUpdate(itemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    item.validateOwnership(userIdLogado);

    if (item.getRewardTypeSnapshot() != RewardType.TIME_BASED) {
      throw new DomainValidationException(
          "Apenas cupons de tempo podem ser usados imediatamente por esta ação.");
    }
    if (item.getStatus() != InventoryItemStatus.AVAILABLE
        && item.getStatus() != InventoryItemStatus.IN_FOCUS) {
      throw new DomainValidationException("Este item não pode ser consumido no estado atual.");
    }

    int secondsBefore = item.getRemainingSeconds().orElse(0);
    if (secondsBefore <= 1) {
      throw new DomainValidationException(
          "Este cupom não possui tempo restante. Use a ação Concluir para finalizá-lo.");
    }

    LocalDateTime serverEndTime = LocalDateTime.now(clock);
    LocalDateTime serverStartTime = serverEndTime.minusSeconds(secondsBefore);

    item.consumeImmediately();
    port.save(item);

    FocusRecord newRecord = new FocusRecord(
        null,
        userIdLogado,
        null,
        item.getId(),
        null,
        null,
        null,
        serverStartTime,
        serverEndTime,
        FocusRecordType.STOPWATCH,
        null,
        0,
        BigDecimal.ZERO);
    FocusRecord savedRecord = focusRecordPort.save(newRecord);

    List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
        item.getId(), savedRecord, focusRecordPort);
    String consolidatedNotes = FocusRecordSupport.consolidateInventoryNotes(itemRecords);
    Integer durationMinutesSnapshot = FocusRecordSupport.resolveConsumedDurationMinutes(
        item, itemRecords, secondsBefore);

    TransactionHistory transaction = FocusRecordSupport.buildItemConsumedTransaction(
        userIdLogado,
        item,
        consolidatedNotes,
        durationMinutesSnapshot,
        serverEndTime);
    transactionHistoryRepositoryPort.save(transaction);

    FocusRecordSupport.evaluateCouponDepletionAchievement(
        userIdLogado,
        item,
        secondsBefore,
        0,
        lockedUser,
        userPort,
        evaluateUserAchievementsUseCase);

    return savedRecord
        .withInventoryItemMetadata(
            item.getNameSnapshot(),
            item.getIconSnapshot().orElse(null),
            item.getStatus())
        .withInventoryItemConsumed(true);
  }
}
