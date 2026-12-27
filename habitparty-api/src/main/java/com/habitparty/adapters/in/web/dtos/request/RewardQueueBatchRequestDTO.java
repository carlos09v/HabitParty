package com.habitparty.adapters.in.web.dtos.request;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RewardQueueBatchRequestDTO(
    @Schema(description = "Itens iniciais a serem adicionados atomicamente na fila da recompensa")
    @NotEmpty(message = "Informe ao menos um item para adicionar na fila.")
    @Size(max = 50, message = "Máximo de 50 itens por envio em lote.")
    List<@NotNull @Valid RewardQueueItemRequestDTO> items
) {}
