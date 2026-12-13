package com.habitparty.adapters.in.web.dtos.request;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

public record ConsumeInventoryItemRequestDTO(
    @Schema(description = "ID opcional de um item da fila vinculado para registrar no consumo")
    UUID queueItemId,

    @Schema(description = "Quando verdadeiro, remove o vínculo com item da fila antes de registrar o consumo")
    Boolean clearQueueItem,

    @Schema(description = "Quando verdadeiro, marca o item da fila vinculado como concluído ao consumir")
    Boolean markQueueItemCompleted,

    @Schema(description = "Nota personalizada opcional salva no registro do Histórico (máx. 500 caracteres)")
    @Size(max = 500, message = "A nota deve ter no máximo 500 caracteres.")
    String customNote
) {}
