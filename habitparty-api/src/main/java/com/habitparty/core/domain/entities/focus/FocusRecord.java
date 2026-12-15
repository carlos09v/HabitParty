package com.habitparty.core.domain.entities.focus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.OwnedByUser;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.exceptions.DomainValidationException;

public class FocusRecord implements OwnedByUser {
  public static final int MAX_POMO_TARGET_MINUTES = 180;
  public static final int MAX_COMPLETED_POMOS = 200;

  private final UUID id;
  private final UUID userId;
  private final UUID focusActivityId;
  private final UUID inventoryItemId;
  private final String inventoryItemName;
  private final String inventoryItemIcon;
  private final InventoryItemStatus inventoryItemStatus;
  private final UUID taskId;
  private final String taskNameSnapshot;
  private String notes;
  private final LocalDateTime startTime;
  private final LocalDateTime endTime;
  private final int durationMinutes;

  private final FocusRecordType recordType;
  private final Integer completedPomos;
  private final Integer pomoTargetMinutes;

  private final Integer xpEarned;
  private final BigDecimal coinsEarned;
  private final boolean rewardLocked;
  private final boolean taskLinkLocked;
  private final boolean inventoryItemConsumed;
  private final boolean inventoryItemReactivated;
  private final UUID inventoryQueueItemId;
  private final String inventoryQueueItemTitle;
  private final UUID completedQueueItemId;
  private final UUID rewardQueueItemId;
  private final String queueItemTitleSnapshot;

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos) {
    this(id, userId, focusActivityId, inventoryItemId, null, null, notes, startTime, endTime, recordType,
        completedPomos, 0, BigDecimal.ZERO);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer xpEarned, BigDecimal coinsEarned) {
    this(id, userId, focusActivityId, inventoryItemId, null, null, notes, startTime, endTime, recordType,
        completedPomos, xpEarned, coinsEarned);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos) {
    this(id, userId, focusActivityId, inventoryItemId, taskId, taskNameSnapshot, notes, startTime, endTime, recordType,
        completedPomos, 0, BigDecimal.ZERO);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer xpEarned, BigDecimal coinsEarned) {
    this(id, userId, focusActivityId, inventoryItemId, taskId, taskNameSnapshot, notes, startTime, endTime,
        recordType, completedPomos, null, xpEarned, coinsEarned);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer pomoTargetMinutes, Integer xpEarned, BigDecimal coinsEarned) {
    this(id, userId, focusActivityId, inventoryItemId, taskId, taskNameSnapshot, notes, startTime, endTime,
        recordType, completedPomos, pomoTargetMinutes, xpEarned, coinsEarned, false);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer pomoTargetMinutes, Integer xpEarned, BigDecimal coinsEarned,
      boolean rewardLocked) {
    this(id, userId, focusActivityId, inventoryItemId, taskId, taskNameSnapshot, notes,
        startTime, endTime, recordType, completedPomos, pomoTargetMinutes, xpEarned, coinsEarned,
        rewardLocked, false);
  }

  public FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer pomoTargetMinutes, Integer xpEarned, BigDecimal coinsEarned,
      boolean rewardLocked, boolean taskLinkLocked) {
    this(id, userId, focusActivityId, inventoryItemId, null, null, null, taskId, taskNameSnapshot, notes,
        startTime, endTime, recordType, completedPomos, pomoTargetMinutes, xpEarned, coinsEarned,
        rewardLocked, taskLinkLocked, false, false, null, null, null, null, null);
  }

  private FocusRecord(UUID id, UUID userId, UUID focusActivityId, UUID inventoryItemId,
      String inventoryItemName, String inventoryItemIcon, InventoryItemStatus inventoryItemStatus,
      UUID taskId, String taskNameSnapshot, String notes,
      LocalDateTime startTime, LocalDateTime endTime, FocusRecordType recordType,
      Integer completedPomos, Integer pomoTargetMinutes, Integer xpEarned, BigDecimal coinsEarned,
      boolean rewardLocked, boolean taskLinkLocked, boolean inventoryItemConsumed, boolean inventoryItemReactivated,
      UUID inventoryQueueItemId, String inventoryQueueItemTitle, UUID completedQueueItemId,
      UUID rewardQueueItemId, String queueItemTitleSnapshot) {
    // 1. Validações Básicas
    if (userId == null) {
      throw new DomainValidationException("O ID do usuário é obrigatório.");
    }
    if (startTime == null || endTime == null) {
      throw new DomainValidationException("Os horários de início e fim são obrigatórios.");
    }
    if (endTime.isBefore(startTime)) {
      throw new DomainValidationException("O horário de fim não pode ser anterior ao horário de início.");
    }

    // 2. Validação de Vínculo na criação (Deve ter pelo menos Atividade, Tarefa ou Item de Inventário; Inventário é exclusivo)
    if (id == null && focusActivityId == null && inventoryItemId == null && taskId == null) {
      throw new DomainValidationException(
          "O registro deve estar vinculado a uma Atividade, Tarefa ou a um Item de Inventário.");
    }
    if (inventoryItemId != null && (focusActivityId != null || taskId != null)) {
      throw new DomainValidationException(
          "Um registro não pode estar vinculado simultaneamente a uma Atividade/Tarefa e a um Item de Inventário.");
    }

    if (recordType == FocusRecordType.POMO) {
      if (completedPomos == null || completedPomos < 0) {
        throw new DomainValidationException(
            "A quantidade de pomodoros concluídos é obrigatória e não pode ser negativa.");
      }
      if (completedPomos > MAX_COMPLETED_POMOS) {
        throw new DomainValidationException(
            "A quantidade de pomodoros concluídos não pode exceder " + MAX_COMPLETED_POMOS + " por sessão.");
      }
      if (id == null && pomoTargetMinutes != null
          && (pomoTargetMinutes < 1 || pomoTargetMinutes > MAX_POMO_TARGET_MINUTES)) {
        throw new DomainValidationException(
            "A duração alvo do Pomodoro deve estar entre 1 e " + MAX_POMO_TARGET_MINUTES + " minutos.");
      }
      this.completedPomos = completedPomos;
      this.pomoTargetMinutes = (pomoTargetMinutes != null && pomoTargetMinutes > 0 && pomoTargetMinutes <= MAX_POMO_TARGET_MINUTES)
          ? pomoTargetMinutes
          : null;
    } else {
      this.completedPomos = null;
      this.pomoTargetMinutes = null;
    }

    this.id = id != null ? id : UUID.randomUUID();
    this.userId = userId;
    this.focusActivityId = focusActivityId;
    this.inventoryItemId = inventoryItemId;
    this.inventoryItemName = inventoryItemName;
    this.inventoryItemIcon = inventoryItemIcon;
    this.inventoryItemStatus = inventoryItemStatus;
    this.taskId = taskId;
    this.taskNameSnapshot = taskNameSnapshot;
    this.notes = notes;
    this.startTime = startTime;
    this.endTime = endTime;
    this.recordType = recordType;

    this.durationMinutes = (int) Duration.between(startTime, endTime).toMinutes();
    this.xpEarned = xpEarned != null ? Math.max(0, xpEarned) : 0;
    this.coinsEarned = coinsEarned != null
        ? coinsEarned.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
        : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    this.rewardLocked = rewardLocked;
    this.taskLinkLocked = taskLinkLocked;
    this.inventoryItemConsumed = inventoryItemConsumed;
    this.inventoryItemReactivated = inventoryItemReactivated;
    this.inventoryQueueItemId = inventoryQueueItemId;
    this.inventoryQueueItemTitle = inventoryQueueItemTitle;
    this.completedQueueItemId = completedQueueItemId;
    this.rewardQueueItemId = rewardQueueItemId;
    String normalizedSnapshot = queueItemTitleSnapshot != null ? queueItemTitleSnapshot.trim() : null;
    this.queueItemTitleSnapshot = (normalizedSnapshot != null && !normalizedSnapshot.isEmpty())
        ? normalizedSnapshot
        : null;
  }

  public FocusRecord withInventoryItemMetadata(
      String itemName,
      String itemIcon,
      InventoryItemStatus itemStatus) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        itemName,
        itemIcon,
        itemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        inventoryItemConsumed,
        inventoryItemReactivated,
        inventoryQueueItemId,
        inventoryQueueItemTitle,
        completedQueueItemId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public FocusRecord withInventoryItemConsumed(boolean consumed) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        inventoryItemName,
        inventoryItemIcon,
        inventoryItemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        consumed,
        inventoryItemReactivated,
        inventoryQueueItemId,
        inventoryQueueItemTitle,
        completedQueueItemId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public FocusRecord withInventoryItemReactivated(boolean reactivated) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        inventoryItemName,
        inventoryItemIcon,
        inventoryItemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        inventoryItemConsumed,
        reactivated,
        inventoryQueueItemId,
        inventoryQueueItemTitle,
        completedQueueItemId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public FocusRecord withInventoryQueuePendingItem(UUID queueItemId, String queueItemTitle) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        inventoryItemName,
        inventoryItemIcon,
        inventoryItemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        inventoryItemConsumed,
        inventoryItemReactivated,
        queueItemId,
        queueItemTitle,
        completedQueueItemId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public FocusRecord withCompletedQueueItemId(UUID completedQueueId) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        inventoryItemName,
        inventoryItemIcon,
        inventoryItemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        inventoryItemConsumed,
        inventoryItemReactivated,
        inventoryQueueItemId,
        inventoryQueueItemTitle,
        completedQueueId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public FocusRecord withTrackedQueueItem(UUID rewardQueueItemId, String queueItemTitleSnapshot) {
    return new FocusRecord(
        id,
        userId,
        focusActivityId,
        inventoryItemId,
        inventoryItemName,
        inventoryItemIcon,
        inventoryItemStatus,
        taskId,
        taskNameSnapshot,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        xpEarned,
        coinsEarned,
        rewardLocked,
        taskLinkLocked,
        inventoryItemConsumed,
        inventoryItemReactivated,
        inventoryQueueItemId,
        inventoryQueueItemTitle,
        completedQueueItemId,
        rewardQueueItemId,
        queueItemTitleSnapshot);
  }

  public void updateNotes(String newNotes) {
    this.notes = newNotes;
  }

  // --- GETTERS ---
  public UUID getId() {
    return id;
  }

  public UUID getUserId() {
    return userId;
  }

  public Optional<UUID> getFocusActivityId() {
    return Optional.ofNullable(focusActivityId);
  }

  public Optional<UUID> getInventoryItemId() {
    return Optional.ofNullable(inventoryItemId);
  }

  public Optional<String> getInventoryItemName() {
    return Optional.ofNullable(inventoryItemName);
  }

  public Optional<String> getInventoryItemIcon() {
    return Optional.ofNullable(inventoryItemIcon);
  }

  public Optional<InventoryItemStatus> getInventoryItemStatus() {
    return Optional.ofNullable(inventoryItemStatus);
  }

  public Optional<UUID> getTaskId() {
    return Optional.ofNullable(taskId);
  }

  public Optional<String> getTaskNameSnapshot() {
    return Optional.ofNullable(taskNameSnapshot);
  }

  public Optional<String> getNotes() {
    return Optional.ofNullable(notes);
  }

  public LocalDateTime getStartTime() {
    return startTime;
  }

  public LocalDateTime getEndTime() {
    return endTime;
  }

  public int getDurationMinutes() {
    return durationMinutes;
  }

  public int getDurationSeconds() {
    long durationSeconds = Duration.between(startTime, endTime).toSeconds();
    if (durationSeconds > 0) {
      return (int) Math.min(Integer.MAX_VALUE, durationSeconds);
    }
    return Math.max(0, durationMinutes * 60);
  }

  public Optional<FocusRecordType> getRecordType() {
    return Optional.ofNullable(recordType);
  }

  public Optional<Integer> getCompletedPomos() {
    return Optional.ofNullable(completedPomos);
  }

  public Optional<Integer> getPomoTargetMinutes() {
    return Optional.ofNullable(pomoTargetMinutes);
  }

  public Optional<Integer> getXpEarned() {
    return Optional.ofNullable(xpEarned);
  }

  public Optional<BigDecimal> getCoinsEarned() {
    return Optional.ofNullable(coinsEarned);
  }

  public boolean isRewardLocked() {
    return rewardLocked;
  }

  public boolean isTaskLinkLocked() {
    return taskLinkLocked;
  }

  public boolean isInventoryItemConsumed() {
    return inventoryItemConsumed;
  }

  public boolean isInventoryItemReactivated() {
    return inventoryItemReactivated;
  }

  public Optional<UUID> getInventoryQueueItemId() {
    return Optional.ofNullable(inventoryQueueItemId);
  }

  public Optional<String> getInventoryQueueItemTitle() {
    return Optional.ofNullable(inventoryQueueItemTitle);
  }

  public Optional<UUID> getCompletedQueueItemId() {
    return Optional.ofNullable(completedQueueItemId);
  }

  public Optional<UUID> getRewardQueueItemId() {
    return Optional.ofNullable(rewardQueueItemId);
  }

  public Optional<String> getQueueItemTitleSnapshot() {
    return Optional.ofNullable(queueItemTitleSnapshot);
  }
}
