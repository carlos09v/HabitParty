package com.habitparty.adapters.in.web.dtos.request;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SelectInventoryQueueItemDTO(
    @Schema(description = "ID do item da fila a vincular ao cupom/item (nulo para limpar vínculo)")
    UUID queueItemId
) {}
