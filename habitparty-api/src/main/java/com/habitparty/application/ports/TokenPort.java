package com.habitparty.application.ports;

import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.User;

public interface TokenPort {
  record TokenPayload(UUID userId, String role, int tokenVersion) {
    public TokenPayload(UUID userId, String role) {
      this(userId, role, 0);
    }
  }

  String generateToken(User user);
  Optional<TokenPayload> validateToken(String token);

  /**
   * Revoga imediatamente um access token específico (por {@code jti}), sem invalidar outros dispositivos.
   */
  default void revokeToken(String token) {}
}
