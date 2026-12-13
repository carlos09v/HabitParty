package com.habitparty.adapters.in.web.dtos.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

public record UpdateTransactionNoteDTO(
    @Schema(description = "Anotação ou descrição personalizada da transação (até 500 caracteres; vazio remove a nota)")
    @Size(max = 500, message = "A anotação deve ter no máximo 500 caracteres.")
    String note
) {}
