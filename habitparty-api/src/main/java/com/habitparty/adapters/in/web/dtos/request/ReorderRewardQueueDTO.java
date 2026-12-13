package com.habitparty.adapters.in.web.dtos.request;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReorderRewardQueueDTO(
    @Schema(description = "Lista ordenada de IDs dos itens da fila")
    @NotNull(message = "Informe a ordem dos itens da fila.")
    @Size(max = 100, message = "Máximo de 100 itens por reordenação.")
    List<UUID> orderedIds
) {}
