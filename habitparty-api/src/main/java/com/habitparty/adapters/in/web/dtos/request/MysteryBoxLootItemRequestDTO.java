package com.habitparty.adapters.in.web.dtos.request;

import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MysteryBoxLootItemRequestDTO(
    @NotBlank(message = "O nome do item da caixa é obrigatório")
    @Size(max = 60, message = "O nome do item deve ter até 60 caracteres")
    String name,

    @Size(max = 20, message = "O ícone do item deve ter até 20 caracteres")
    String icon,

    @Min(value = 1, message = "A duração mínima do item é 1 minuto")
    @Max(value = 1440, message = "A duração máxima do item é 1440 minutos")
    Integer minutes,

    @Size(max = 30, message = "A categoria do item deve ter até 30 caracteres")
    String category,

    @Size(max = 140, message = "A descrição do item deve ter até 140 caracteres")
    String description
) {
  public MysteryBoxLootItem toDomain() {
    return new MysteryBoxLootItem(
        name != null ? name.trim() : null,
        icon != null ? icon.trim() : null,
        minutes,
        category != null ? category.trim() : null,
        description != null ? description.trim() : null);
  }
}
