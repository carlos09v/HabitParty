package com.habitparty.application.usecases.auth;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.exceptions.DomainValidationException;

@DisplayName("LogoutUseCase — Revogação de família de sessão e JWT atual")
class LogoutUseCaseTest {

  @Test
  @DisplayName("Deve revogar a família do refresh token mesmo sem JWT válido (userIdLogado=null)")
  void shouldRevokeFamilyWithoutAccessToken() {
    RefreshTokenRepository refreshRepo = mock(RefreshTokenRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);
    UUID userId = UUID.randomUUID();
    UUID familyId = UUID.randomUUID();
    RefreshToken token = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-refresh"),
        Instant.now().plus(14, ChronoUnit.DAYS),
        Instant.now().plus(60, ChronoUnit.DAYS),
        false,
        null);

    when(refreshRepo.findByToken("raw-refresh")).thenReturn(Optional.of(token));

    LogoutUseCase useCase = new LogoutUseCase(refreshRepo, tokenPort);
    useCase.execute("raw-refresh", null, null);

    verify(refreshRepo).revokeAllByFamilyId(familyId);
    verify(tokenPort, never()).revokeToken(any());
  }

  @Test
  @DisplayName("Deve validar posse quando JWT está presente e revogar família + jti do access token")
  void shouldVerifyOwnershipAndRevokeBothFamilyAndAccessToken() {
    RefreshTokenRepository refreshRepo = mock(RefreshTokenRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);
    UUID userId = UUID.randomUUID();
    UUID familyId = UUID.randomUUID();
    RefreshToken token = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-refresh"),
        Instant.now().plus(14, ChronoUnit.DAYS),
        Instant.now().plus(60, ChronoUnit.DAYS),
        false,
        null);

    when(refreshRepo.findByToken("raw-refresh")).thenReturn(Optional.of(token));

    LogoutUseCase useCase = new LogoutUseCase(refreshRepo, tokenPort);
    useCase.execute("raw-refresh", userId, "bearer.jwt.token");

    verify(refreshRepo).revokeAllByFamilyId(familyId);
    verify(tokenPort).revokeToken("bearer.jwt.token");
  }

  @Test
  @DisplayName("Deve rejeitar tentativa de revogar refresh token de outro usuário sem revogar o JWT do chamador")
  void shouldRejectRevokingAnotherUsersRefreshToken() {
    RefreshTokenRepository refreshRepo = mock(RefreshTokenRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);
    UUID ownerId = UUID.randomUUID();
    UUID otherUserId = UUID.randomUUID();
    UUID familyId = UUID.randomUUID();
    RefreshToken token = new RefreshToken(
        UUID.randomUUID(),
        ownerId,
        familyId,
        UserToken.hashToken("victim-refresh"),
        Instant.now().plus(14, ChronoUnit.DAYS),
        Instant.now().plus(60, ChronoUnit.DAYS),
        false,
        null);

    when(refreshRepo.findByToken("victim-refresh")).thenReturn(Optional.of(token));

    LogoutUseCase useCase = new LogoutUseCase(refreshRepo, tokenPort);
    assertThrows(
        DomainValidationException.class,
        () -> useCase.execute("victim-refresh", otherUserId, "attacker.jwt.token"));

    verify(refreshRepo, never()).revokeAllByFamilyId(any());
    verify(tokenPort, never()).revokeToken(any());
  }

  @Test
  @DisplayName("Deve revogar o JWT atual mesmo quando o refresh token não é encontrado")
  void shouldStillRevokeCurrentJwtWhenRefreshTokenIsMissing() {
    RefreshTokenRepository refreshRepo = mock(RefreshTokenRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);
    UUID userId = UUID.randomUUID();

    when(refreshRepo.findByToken("missing-refresh")).thenReturn(Optional.empty());

    LogoutUseCase useCase = new LogoutUseCase(refreshRepo, tokenPort);
    useCase.execute("missing-refresh", userId, "current.jwt.token");

    verify(refreshRepo, never()).revokeAllByFamilyId(any());
    verify(tokenPort).revokeToken("current.jwt.token");
  }
}
