package com.habitparty.support;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.FocusRecordType;

/**
 * Builder fluente para instâncias reais de {@link FocusRecord} em testes.
 */
public final class FocusRecordTestBuilder {

  private UUID id = UUID.randomUUID();
  private UUID userId = UUID.randomUUID();
  private UUID focusActivityId = UUID.randomUUID();
  private UUID inventoryItemId;
  private UUID taskId;
  private String taskNameSnapshot;
  private String notes = "Sessão de foco teste";
  private LocalDateTime startTime = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC).minusMinutes(30);
  private LocalDateTime endTime = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC);
  private FocusRecordType recordType = FocusRecordType.POMO;
  private Integer completedPomos = 1;
  private Integer pomoTargetMinutes = 25;
  private Integer xpEarned = 20;
  private BigDecimal coinsEarned = new BigDecimal("10.00");
  private boolean rewardLocked = false;
  private boolean taskLinkLocked = false;

  private FocusRecordTestBuilder() {
  }

  public static FocusRecordTestBuilder aFocusRecord() {
    return new FocusRecordTestBuilder();
  }

  public FocusRecordTestBuilder withId(UUID id) {
    this.id = id;
    return this;
  }

  public FocusRecordTestBuilder withUserId(UUID userId) {
    this.userId = userId;
    return this;
  }

  public FocusRecordTestBuilder withFocusActivityId(UUID focusActivityId) {
    this.focusActivityId = focusActivityId;
    return this;
  }

  public FocusRecordTestBuilder forInventoryItem(UUID inventoryItemId) {
    this.focusActivityId = null;
    this.taskId = null;
    this.taskNameSnapshot = null;
    this.inventoryItemId = inventoryItemId;
    this.recordType = FocusRecordType.STOPWATCH;
    this.completedPomos = 0;
    this.pomoTargetMinutes = null;
    this.xpEarned = 0;
    this.coinsEarned = BigDecimal.ZERO;
    return this;
  }

  public FocusRecordTestBuilder withTask(UUID taskId, String taskNameSnapshot) {
    this.taskId = taskId;
    this.taskNameSnapshot = taskNameSnapshot;
    return this;
  }

  public FocusRecordTestBuilder withNotes(String notes) {
    this.notes = notes;
    return this;
  }

  public FocusRecordTestBuilder withInterval(LocalDateTime startTime, LocalDateTime endTime) {
    this.startTime = startTime;
    this.endTime = endTime;
    return this;
  }

  public FocusRecordTestBuilder withType(FocusRecordType recordType, Integer completedPomos, Integer pomoTargetMinutes) {
    this.recordType = recordType;
    this.completedPomos = completedPomos;
    this.pomoTargetMinutes = pomoTargetMinutes;
    return this;
  }

  public FocusRecordTestBuilder withRewards(Integer xpEarned, BigDecimal coinsEarned) {
    this.xpEarned = xpEarned;
    this.coinsEarned = coinsEarned;
    return this;
  }

  public FocusRecordTestBuilder withLocks(boolean rewardLocked, boolean taskLinkLocked) {
    this.rewardLocked = rewardLocked;
    this.taskLinkLocked = taskLinkLocked;
    return this;
  }

  public FocusRecord build() {
    return new FocusRecord(
        id, userId, focusActivityId, inventoryItemId, taskId, taskNameSnapshot, notes,
        startTime, endTime, recordType, completedPomos, pomoTargetMinutes,
        xpEarned, coinsEarned, rewardLocked, taskLinkLocked);
  }
}
