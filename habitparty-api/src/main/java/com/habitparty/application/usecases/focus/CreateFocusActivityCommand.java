package com.habitparty.application.usecases.focus;

import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.enums.FocusRecordType;

public record CreateFocusActivityCommand(
    String name,
    String icon,
    FocusRecordType recordType,
    Integer targetTimeMinutes,
    List<UUID> linkedColumnIds
) {
  public CreateFocusActivityCommand(
      String name,
      String icon,
      FocusRecordType recordType,
      Integer targetTimeMinutes) {
    this(name, icon, recordType, targetTimeMinutes, null);
  }
}
