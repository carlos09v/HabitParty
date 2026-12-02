package com.habitparty.application.usecases.boardcolumn;

import java.util.UUID;

public record CreateBoardColumnCommand(
    UUID workspaceId,
    String name,
    String icon,
    Integer orderIndex,
    Boolean includeInFocus,
    UUID linkedFocusActivityId
) {
  public CreateBoardColumnCommand(UUID workspaceId, String name, String icon) {
    this(workspaceId, name, icon, null, null, null);
  }

  public CreateBoardColumnCommand(UUID workspaceId, String name, String icon, Integer orderIndex) {
    this(workspaceId, name, icon, orderIndex, null, null);
  }
}
