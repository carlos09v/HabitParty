package com.habitparty.adapters.in.web.dtos.request;

import java.util.UUID;

import jakarta.validation.constraints.Size;

public record UpdateBoardColumnDTO(
  @Size(min = 1, max = 30, message = "O nome deve ter até 30 caracteres")
  String name,

  @Size(max = 20, message = "O ícone deve ter até 20 caracteres")
  String icon,

  Boolean includeInFocus,

  UUID linkedFocusActivityId,

  Boolean clearLinkedFocusActivity
) {
  public UpdateBoardColumnDTO(String name, String icon) {
    this(name, icon, null, null, null);
  }
}
