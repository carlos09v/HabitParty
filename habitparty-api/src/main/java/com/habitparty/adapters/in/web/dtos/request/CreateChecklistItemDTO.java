package com.habitparty.adapters.in.web.dtos.request;

import com.habitparty.core.domain.entities.task.ChecklistItem;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateChecklistItemDTO(
    @NotBlank(message = "O nome do item não pode estar vazio")
    @Size(max = ChecklistItem.MAX_NAME_LENGTH, message = "O nome deve ter até 40 caracteres") String name,
    Boolean isRewarded) {

  public CreateChecklistItemDTO(String name) {
    this(name, null);
  }
}
