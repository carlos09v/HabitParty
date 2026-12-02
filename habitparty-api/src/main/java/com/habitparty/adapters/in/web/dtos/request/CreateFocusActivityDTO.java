package com.habitparty.adapters.in.web.dtos.request;

import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.enums.FocusRecordType;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFocusActivityDTO(
    @NotBlank(message = "O nome é obrigatório") @Size(max = 30, message = "O nome deve ter até 30 caracteres") String name,

    @NotBlank(message = "O ícone é obrigatório") @Size(max = 10, message = "O icone deve ter até 10 caracteres") String icon,

    @NotNull(message = "O tipo é obrigatório") FocusRecordType recordType,

    Integer targetTimeMinutes,

    @Size(max = 100, message = "Máximo de 100 listas vinculadas.") List<UUID> linkedColumnIds) {
  public CreateFocusActivityDTO(
      String name,
      String icon,
      FocusRecordType recordType,
      Integer targetTimeMinutes) {
    this(name, icon, recordType, targetTimeMinutes, null);
  }
}
