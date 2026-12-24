package com.habitparty.adapters.in.web.dtos.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VerifyEmailRequestDTO(
    @NotBlank(message = "O token de verificação é obrigatório.")
    @Size(max = 255, message = "O token de verificação deve ter no máximo 255 caracteres.")
    String token
) {
}
