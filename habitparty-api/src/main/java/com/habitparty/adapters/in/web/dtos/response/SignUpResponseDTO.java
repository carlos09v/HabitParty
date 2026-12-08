package com.habitparty.adapters.in.web.dtos.response;

import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.User;

public record SignUpResponseDTO(
    UserResponseDTO user,
    String accessToken,
    String refreshToken
) {
  public static SignUpResponseDTO fromDomain(User user, AuthTokens tokens) {
    return new SignUpResponseDTO(
        UserResponseDTO.fromDomain(user),
        tokens != null ? tokens.accessToken() : null,
        tokens != null ? tokens.refreshToken() : null
    );
  }
}
