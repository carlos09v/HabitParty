package com.habitparty.adapters.in.web.dtos.request;

import java.math.BigDecimal;
import java.util.UUID;

import com.habitparty.core.domain.enums.RewardPackageLevel;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RewardGroupVariantDTO(
    UUID id,

    @NotBlank(message = "O nome do pacote é obrigatório")
    @Size(max = 30, message = "O nome deve ter até 30 caracteres")
    String name,

    @NotNull(message = "O preço é obrigatório")
    @DecimalMin(value = "0.01", message = "O preço deve ser de pelo menos 0.01")
    @Digits(integer = 8, fraction = 2, message = "O preço deve ter no máximo 8 dígitos inteiros e 2 casas decimais")
    BigDecimal price,

    RewardPackageLevel packageLevel,

    Integer baseDurationMinutes
) {}
