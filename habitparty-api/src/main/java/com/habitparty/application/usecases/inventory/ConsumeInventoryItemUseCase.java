package com.habitparty.application.usecases.inventory;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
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
import com.habitparty.application.usecases.reward.RewardQueueUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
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
  private RewardQueueUseCase rewardQueueUseCase;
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

  @Autowired(required = false)
  public void setRewardQueueUseCase(RewardQueueUseCase rewardQueueUseCase) {
    this.rewardQueueUseCase = rewardQueueUseCase;
  }

  @Transactional
  public void execute(UUID itemId, UUID userIdLogado) {
    execute(itemId, userIdLogado, null, false, false, null);
  }

  @Transactional
  public void execute(
      UUID itemId,
      UUID userIdLogado,
      UUID queueItemId,
      boolean markQueueItemCompleted,
      String customNote) {
    execute(itemId, userIdLogado, queueItemId, false, markQueueItemCompleted, customNote);
  }

  @Transactional
  public void execute(
      UUID itemId,
      UUID userIdLogado,
      UUID queueItemId,
      boolean clearQueueItem,
      boolean markQueueItemCompleted,
      String customNote) {
    InventoryItem item = port.findByIdForUpdate(itemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    item.validateOwnership(userIdLogado);

    Optional<RewardQueueItem> resolvedQueueItem = bindQueueItemIfPresent(
        item, queueItemId, clearQueueItem, userIdLogado);

    // Funciona tanto para SINGLE_USE (botão Usar da mochila)
    // quanto para TIME_BASED esgotado (botão Concluir da tela de Foco ou mochila)
    item.consume();

    LocalDateTime consumedAt = LocalDateTime.now(clock);
    item.setResolvedAt(consumedAt);

    String cleanCustomNote = normalizeCustomNote(customNote);
    String descriptionSnapshot = cleanCustomNote;
    Integer durationMinutesSnapshot = null;
    RewardQueueItem trackableQueueItem = null;
    if (item.getRewardTypeSnapshot() == RewardType.TIME_BASED) {
      trackableQueueItem = resolveTrackableQueueItemOnce(
          item, resolvedQueueItem.orElse(null), userIdLogado);
      List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
          item.getId(), null, focusRecordPort);
      String sessionNotes = FocusRecordSupport.consolidateInventoryNotes(itemRecords);
      descriptionSnapshot = mergeSessionNotesAndCustomNote(sessionNotes, cleanCustomNote);
      durationMinutesSnapshot = FocusRecordSupport.resolveConsumedDurationMinutes(item, itemRecords, 0);
      FocusRecordSupport.ensureOriginalDurationSeconds(
          item, itemRecords, durationMinutesSnapshot != null ? durationMinutesSnapshot * 60 : 0);
    }

    port.save(item);

    // Atualiza registros anteriores após port.save(item) para que @Modifying(clearAutomatically = true)
    // não evict a entidade gerenciada antes do save e force um SELECT extra.
    if (item.getRewardTypeSnapshot() == RewardType.TIME_BASED
        && focusRecordPort != null
        && FocusRecordSupport.isTrackableOwnedQueueItem(trackableQueueItem, userIdLogado)) {
      focusRecordPort.attachTrackableQueueItemToInventoryRecords(
          userIdLogado, item.getId(), trackableQueueItem.getId(), trackableQueueItem.getTitle());
    }

    markQueueItemCompletedIfRequested(item, markQueueItemCompleted, userIdLogado);

    TransactionHistory transaction = FocusRecordSupport.buildItemConsumedTransaction(
        userIdLogado,
        item,
        descriptionSnapshot,
        durationMinutesSnapshot,
        consumedAt);

    transactionHistoryRepositoryPort.save(transaction);
  }

  /**
   * Consome imediatamente o tempo restante de um cupom TIME_BASED (AVAILABLE ou IN_FOCUS),
   * criando o FocusRecord correspondente, gerando a transação ITEM_CONSUMED no histórico
   * e avaliando conquistas de esgotamento sem exigir passagem pela tela de Foco.
   */
  @Transactional
  public FocusRecord executeUseNow(UUID itemId, UUID userIdLogado) {
    return executeUseNow(itemId, userIdLogado, null, false, false, null);
  }

  @Transactional
  public FocusRecord executeUseNow(
      UUID itemId,
      UUID userIdLogado,
      UUID queueItemId,
      boolean markQueueItemCompleted,
      String customNote) {
    return executeUseNow(itemId, userIdLogado, queueItemId, false, markQueueItemCompleted, customNote);
  }

  @Transactional
  public FocusRecord executeUseNow(
      UUID itemId,
      UUID userIdLogado,
      UUID queueItemId,
      boolean clearQueueItem,
      boolean markQueueItemCompleted,
      String customNote) {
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

    Optional<RewardQueueItem> resolvedQueueItem = bindQueueItemIfPresent(
        item, queueItemId, clearQueueItem, userIdLogado);

    int secondsBefore = item.getRemainingSeconds().orElse(0);
    if (secondsBefore <= 1) {
      throw new DomainValidationException(
          "Este cupom não possui tempo restante. Use a ação Concluir para finalizá-lo.");
    }

    LocalDateTime serverEndTime = LocalDateTime.now(clock);
    LocalDateTime serverStartTime = serverEndTime.minusSeconds(secondsBefore);

    item.consumeImmediately();
    item.setResolvedAt(serverEndTime);

    UUID completedQueueItemId = markQueueItemCompletedIfRequested(item, markQueueItemCompleted, userIdLogado);

    RewardQueueItem trackableQueueItem = resolveTrackableQueueItemOnce(
        item, resolvedQueueItem.orElse(null), userIdLogado);
    boolean isTrackedQueue = FocusRecordSupport.isTrackableOwnedQueueItem(trackableQueueItem, userIdLogado);

    String cleanCustomNote = normalizeCustomNote(customNote);
    String focusRecordNotes = isTrackedQueue
        ? cleanCustomNote
        : FocusRecordSupport.enrichWithQueueSelection(item, cleanCustomNote);

    FocusRecord rawRecord = new FocusRecord(
        null,
        userIdLogado,
        null,
        item.getId(),
        null,
        null,
        focusRecordNotes,
        serverStartTime,
        serverEndTime,
        FocusRecordType.STOPWATCH,
        null,
        0,
        BigDecimal.ZERO);
    FocusRecord newRecord = FocusRecordSupport.attachTrackableQueueSnapshot(
        rawRecord, trackableQueueItem, userIdLogado);
    FocusRecord savedRecord = focusRecordPort.save(newRecord);

    List<FocusRecord> itemRecords = FocusRecordSupport.collectInventoryRecordsIncluding(
        item.getId(), savedRecord, focusRecordPort);
    FocusRecordSupport.ensureOriginalDurationSeconds(item, itemRecords, secondsBefore);
    port.save(item);

    // Retro-vincula sessões anteriores sem vínculo ao item rastreável após port.save(item)
    // para evitar SELECT extra causado por @Modifying(clearAutomatically = true).
    if (isTrackedQueue) {
      focusRecordPort.attachTrackableQueueItemToInventoryRecords(
          userIdLogado, item.getId(), trackableQueueItem.getId(), trackableQueueItem.getTitle());
    }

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

    FocusRecord enriched = savedRecord
        .withInventoryItemMetadata(
            item.getNameSnapshot(),
            item.getIconSnapshot().orElse(null),
            item.getStatus())
        .withInventoryItemConsumed(true);
    return completedQueueItemId != null
        ? enriched.withCompletedQueueItemId(completedQueueItemId)
        : enriched;
  }

  private Optional<RewardQueueItem> bindQueueItemIfPresent(
      InventoryItem item,
      UUID queueItemId,
      boolean clearQueueItem,
      UUID userIdLogado) {
    if (queueItemId != null && rewardQueueUseCase != null) {
      RewardQueueItem queueItem = rewardQueueUseCase.resolveValidQueueItemForReward(
          item.getRewardId(), queueItemId, userIdLogado);
      item.bindQueueItem(queueItem.getId(), queueItem.getTitle(), queueItem.getUrl().orElse(null));
      return Optional.of(queueItem);
    }
    if (clearQueueItem) {
      item.clearQueueItem();
    }
    return Optional.empty();
  }

  private RewardQueueItem resolveTrackableQueueItemOnce(
      InventoryItem item,
      RewardQueueItem preloadedQueueItem,
      UUID userIdLogado) {
    if (preloadedQueueItem != null) {
      return preloadedQueueItem;
    }
    if (rewardQueueUseCase == null || item.getSelectedQueueItemId().isEmpty()) {
      return null;
    }
    UUID selectedQueueId = item.getSelectedQueueItemId().get();
    return rewardQueueUseCase.findOwnedQueueItem(selectedQueueId, userIdLogado)
        .orElse(null);
  }

  private UUID markQueueItemCompletedIfRequested(
      InventoryItem item, boolean markQueueItemCompleted, UUID userIdLogado) {
    if (markQueueItemCompleted && rewardQueueUseCase != null && item.getSelectedQueueItemId().isPresent()) {
      UUID qId = item.getSelectedQueueItemId().get();
      if (rewardQueueUseCase.markItemCompletedIfOwned(qId, userIdLogado)) {
        return qId;
      }
    }
    return null;
  }

  private static String mergeSessionNotesAndCustomNote(String sessionNotes, String cleanCustomNote) {
    if (sessionNotes == null) {
      return cleanCustomNote;
    }
    if (cleanCustomNote == null) {
      return sessionNotes;
    }
    for (String line : sessionNotes.split("\\R")) {
      if (line.trim().equals(cleanCustomNote)) {
        return sessionNotes;
      }
    }
    return sessionNotes + "\n" + cleanCustomNote;
  }

  private static String normalizeCustomNote(String customNote) {
    if (customNote == null) {
      return null;
    }
    String trimmed = customNote.trim();
    if (trimmed.isEmpty()) {
      return null;
    }
    return trimmed.length() > 500 ? trimmed.substring(0, 500) : trimmed;
  }
}
