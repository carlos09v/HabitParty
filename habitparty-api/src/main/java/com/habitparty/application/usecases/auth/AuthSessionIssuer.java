package com.habitparty.application.usecases.auth;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;

public final class AuthSessionIssuer {
  public static final int MAX_ACTIVE_SESSIONS = 5;
  public static final int REFRESH_TOKEN_TTL_DAYS = 14;
  public static final int ABSOLUTE_SESSION_TTL_DAYS = 60;

  private static final int RAW_REFRESH_TOKEN_BYTES = 32;
  private static final SecureRandom SECURE_RANDOM = new SecureRandom();

  private AuthSessionIssuer() {}

  public static String generateRawRefreshToken() {
    byte[] bytes = new byte[RAW_REFRESH_TOKEN_BYTES];
    SECURE_RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  public static AuthTokens issueSession(
      User user,
      TokenPort tokenPort,
      RefreshTokenRepository refreshTokenRepository) {
    int activeSessions = refreshTokenRepository.countActiveByUserId(user.getId());
    if (activeSessions >= MAX_ACTIVE_SESSIONS) {
      int excess = activeSessions - MAX_ACTIVE_SESSIONS + 1;
      for (int i = 0; i < excess; i++) {
        refreshTokenRepository.revokeOldestSession(user.getId());
      }
    }

    Instant now = Instant.now();
    String accessToken = tokenPort.generateToken(user);
    String rawRefreshToken = generateRawRefreshToken();
    String hashedRefreshToken = UserToken.hashToken(rawRefreshToken);
    UUID familyId = UUID.randomUUID();

    RefreshToken refreshToken = new RefreshToken(
        UUID.randomUUID(),
        user.getId(),
        familyId,
        hashedRefreshToken,
        now.plus(REFRESH_TOKEN_TTL_DAYS, ChronoUnit.DAYS),
        now.plus(ABSOLUTE_SESSION_TTL_DAYS, ChronoUnit.DAYS),
        false,
        null
    );

    refreshTokenRepository.save(refreshToken);

    return new AuthTokens(accessToken, rawRefreshToken);
  }
}
