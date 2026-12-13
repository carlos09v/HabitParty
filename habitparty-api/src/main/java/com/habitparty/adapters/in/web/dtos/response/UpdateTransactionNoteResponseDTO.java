package com.habitparty.adapters.in.web.dtos.response;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record UpdateTransactionNoteResponseDTO(
    UUID transactionId,
    String description
) {}
