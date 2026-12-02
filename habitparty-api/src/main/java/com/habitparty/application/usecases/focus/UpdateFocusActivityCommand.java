package com.habitparty.application.usecases.focus;

import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.enums.FocusRecordType;

public record UpdateFocusActivityCommand(
    String name,
    String icon,
    FocusRecordType recordType,
    Integer pomoTimeMinutes,
    List<UUID> linkedColumnIds
) {
  public UpdateFocusActivityCommand(
      String name,
      String icon,
      FocusRecordType recordType,
      Integer pomoTimeMinutes) {
    this(name, icon, recordType, pomoTimeMinutes, null);
  }
}
