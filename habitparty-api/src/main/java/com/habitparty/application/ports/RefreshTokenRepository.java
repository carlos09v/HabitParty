package com.habitparty.application.ports;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.RefreshToken;

public interface RefreshTokenRepository {
  RefreshToken save(RefreshToken refreshToken);
  Optional<RefreshToken> findByToken(String token);
  default Optional<RefreshToken> findByTokenForUpdate(String token) {
    return findByToken(token);
  }
  int countActiveByUserId(UUID userId); // Limitar sessões ativas (famílias distintas)
  default int countActiveByFamilyId(UUID familyId) {
    return 0;
  }
  void revokeOldestSession(UUID userId); // Revogar a sessão (família) mais antiga
  default int revokeStaleActiveSiblingsByFamilyId(UUID familyId, UUID excludeTokenId, Instant staleBefore) {
    return 0;
  }
  default void revokeAllByFamilyId(UUID familyId) {}
  void revokeAllByUserId(UUID userId); // Revogar todas as sessões ativas (reset/troca de senha, rebaixamento)
  void deleteObsoleteTokens(Instant now, LocalDateTime revokedCutoff); // Apagar os campos obsoletos no db
  void deleteAllByUserId(UUID userId);
}
