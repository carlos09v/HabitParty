package com.habitparty.adapters.in.web.dtos.request;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateBoardColumnDTO(
  @NotNull(message = "O id do Workspace é obrigatório")
  UUID workspaceId,

  @NotBlank(message = "O nome é obrigatório")
  @Size(max = 30, message = "O nome deve ter até 30 caracteres")
  String name,

  @Size(max = 20, message = "O ícone deve ter até 20 caracteres")
  String icon,

  Integer orderIndex,

  Boolean includeInFocus,

  UUID linkedFocusActivityId
) {
  public CreateBoardColumnDTO(UUID workspaceId, String name, String icon) {
    this(workspaceId, name, icon, null, null, null);
  }

  public CreateBoardColumnDTO(UUID workspaceId, String name, String icon, Integer orderIndex) {
    this(workspaceId, name, icon, orderIndex, null, null);
  }
}
