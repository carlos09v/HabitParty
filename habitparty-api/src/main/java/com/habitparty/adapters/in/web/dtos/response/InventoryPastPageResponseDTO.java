package com.habitparty.adapters.in.web.dtos.response;

import java.util.List;

public record InventoryPastPageResponseDTO(
    List<InventoryItemResponseDTO> items,
    int page,
    int size,
    long totalElements,
    int totalPages,
    long consumedCount,
    long discardedCount
) {}
