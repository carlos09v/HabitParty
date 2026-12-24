package com.habitparty.adapters.in.web.dtos.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RefreshTokenRequestDTO(
  @NotBlank(message = "O Refresh Token é obrigatório")
  @Size(max = 255, message = "O Refresh Token deve ter no máximo 255 caracteres")
  String refreshToken
) {
  
}
