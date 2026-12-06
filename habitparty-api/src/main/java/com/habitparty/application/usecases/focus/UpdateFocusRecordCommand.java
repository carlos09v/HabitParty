package com.habitparty.application.usecases.focus;

import java.time.LocalDateTime;
import java.util.UUID;

import com.habitparty.core.domain.enums.FocusRecordType;

public record UpdateFocusRecordCommand(
    UUID focusActivityId,
    UUID inventoryItemId,
    UUID taskId,
    String notes,
    LocalDateTime startTime,
    LocalDateTime endTime,
    FocusRecordType recordType,
    Integer completedPomos,
    Integer pomoTargetMinutes,
    boolean autoConsumeOnDepletion) {

  public UpdateFocusRecordCommand(
      UUID focusActivityId,
      UUID inventoryItemId,
      UUID taskId,
      String notes,
      LocalDateTime startTime,
      LocalDateTime endTime,
      FocusRecordType recordType,
      Integer completedPomos,
      Integer pomoTargetMinutes) {
    this(
        focusActivityId,
        inventoryItemId,
        taskId,
        notes,
        startTime,
        endTime,
        recordType,
        completedPomos,
        pomoTargetMinutes,
        false);
  }

  public static UpdateFocusRecordCommand notesOnly(String notes) {
    return new UpdateFocusRecordCommand(null, null, null, notes, null, null, null, null, null, false);
  }

  public boolean isNotesOnlyUpdate() {
    return focusActivityId == null
        && inventoryItemId == null
        && taskId == null
        && startTime == null
        && endTime == null
        && recordType == null
        && completedPomos == null
        && pomoTargetMinutes == null
        && !autoConsumeOnDepletion;
  }
}
