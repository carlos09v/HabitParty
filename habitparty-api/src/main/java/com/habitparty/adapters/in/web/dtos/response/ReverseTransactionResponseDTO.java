package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.core.domain.enums.TransactionType;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ReverseTransactionResponseDTO(
    UUID transactionId,
    TransactionType transactionType,
    BigDecimal currentCoins,
    OffsetDateTime reversedAt,
    UUID restoredRewardId,
    UUID affectedInventoryItemId
) {}
