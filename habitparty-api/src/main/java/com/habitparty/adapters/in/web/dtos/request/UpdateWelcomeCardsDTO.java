package com.habitparty.adapters.in.web.dtos.request;

import java.util.List;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateWelcomeCardsDTO(
    @NotNull(message = "A lista de cards ocultos é obrigatória.")
    @Size(max = 20, message = "Máximo de 20 cards configuráveis.")
    List<@Size(max = 40, message = "Identificador de card inválido.") String> hiddenWelcomeCards) {
}
