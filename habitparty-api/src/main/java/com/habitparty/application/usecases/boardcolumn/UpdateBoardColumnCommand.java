package com.habitparty.application.usecases.boardcolumn;

import java.util.UUID;

public record UpdateBoardColumnCommand(
    String name,
    String icon,
    Boolean includeInFocus,
    UUID linkedFocusActivityId,
    Boolean clearLinkedFocusActivity
) {
  public UpdateBoardColumnCommand(String name, String icon) {
    this(name, icon, null, null, null);
  }
}
