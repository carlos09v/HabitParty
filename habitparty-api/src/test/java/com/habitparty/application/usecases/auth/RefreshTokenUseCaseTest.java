package com.habitparty.application.usecases.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.ConcurrentRefreshConflictException;
import com.habitparty.core.exceptions.UnauthenticatedException;

class RefreshTokenUseCaseTest {

  private RefreshTokenRepository refreshTokenRepository;
  private UserRepository userRepository;
  private TokenPort tokenPort;
  private Instant baseInstant;
  private UUID userId;
  private UUID familyId;
  private User user;

  @BeforeEach
  void setUp() {
    refreshTokenRepository = mock(RefreshTokenRepository.class);
    userRepository = mock(UserRepository.class);
    tokenPort = mock(TokenPort.class);
    baseInstant = Instant.parse("2026-11-28T12:00:00Z");
    userId = UUID.randomUUID();
    familyId = UUID.randomUUID();
    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero",
        "hero",
        "hero@habitparty.com",
        "hashed",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  @Test
  @DisplayName("Deve rotacionar refresh token preservando familyId, absoluteExpirationDate e marcando rotatedAt")
  void shouldRotateTokenPreservingFamilyAndAbsoluteExpiration() {
    Instant absExp = baseInstant.plus(50, ChronoUnit.DAYS);
    RefreshToken current = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-1"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        absExp,
        false,
        null);

    when(refreshTokenRepository.findByTokenForUpdate("raw-1")).thenReturn(Optional.of(current));
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(tokenPort.generateToken(user)).thenReturn("jwt-new");

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    AuthTokens tokens = useCase.execute("raw-1");

    assertEquals("jwt-new", tokens.accessToken());
    assertNotNull(tokens.refreshToken());
    assertTrue(tokens.refreshToken().length() >= 40);
    assertTrue(current.isRevoked());
    assertEquals(baseInstant, current.getRotatedAt());

    ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
    verify(refreshTokenRepository, times(2)).save(captor.capture());
    verify(refreshTokenRepository).revokeStaleActiveSiblingsByFamilyId(
        familyId,
        current.getId(),
        baseInstant.minusSeconds(RefreshTokenUseCase.STALE_SIBLING_TTL_SECONDS));

    RefreshToken newlyIssued = captor.getAllValues().get(1);
    assertEquals(familyId, newlyIssued.getFamilyId());
    assertEquals(absExp, newlyIssued.getAbsoluteExpirationDate());
    assertEquals(baseInstant.plus(AuthSessionIssuer.REFRESH_TOKEN_TTL_DAYS, ChronoUnit.DAYS),
        newlyIssued.getExpirationDate());
    assertFalse(newlyIssued.isRevoked());
    assertNull(newlyIssued.getRotatedAt());
  }

  @Test
  @DisplayName("Deve limitar expirationDate deslizante pelo teto absoluteExpirationDate")
  void shouldCapSlidingExpirationByAbsoluteExpirationDate() {
    Instant absExp = baseInstant.plus(3, ChronoUnit.DAYS);
    RefreshToken current = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-near-cap"),
        baseInstant.plus(2, ChronoUnit.DAYS),
        absExp,
        false,
        null);

    when(refreshTokenRepository.findByTokenForUpdate("raw-near-cap")).thenReturn(Optional.of(current));
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(tokenPort.generateToken(user)).thenReturn("jwt-new");

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    useCase.execute("raw-near-cap");

    ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
    verify(refreshTokenRepository, times(2)).save(captor.capture());
    assertEquals(absExp, captor.getAllValues().get(1).getExpirationDate());
  }

  @Test
  @DisplayName("Deve permitir retry concorrente dentro da janela de tolerância de 10s sem revogar irmãos ativos")
  void shouldAllowConcurrentRetryWithinGraceWindowWhenFamilyActive() {
    Instant rotatedAt = baseInstant.minusSeconds(5);
    UUID rotatedId = UUID.randomUUID();
    RefreshToken recentlyRotated = new RefreshToken(
        rotatedId,
        userId,
        familyId,
        UserToken.hashToken("raw-1"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        baseInstant.plus(50, ChronoUnit.DAYS),
        true,
        rotatedAt);

    when(refreshTokenRepository.findByTokenForUpdate("raw-1")).thenReturn(Optional.of(recentlyRotated));
    when(refreshTokenRepository.countActiveByFamilyId(familyId)).thenReturn(1);
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(tokenPort.generateToken(user)).thenReturn("jwt-grace");

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    AuthTokens tokens = useCase.execute("raw-1");

    assertEquals("jwt-grace", tokens.accessToken());
    assertNotNull(tokens.refreshToken());
    verify(refreshTokenRepository, never()).revokeStaleActiveSiblingsByFamilyId(any(), any(), any());
    verify(refreshTokenRepository, never()).revokeAllByFamilyId(any());
    verify(refreshTokenRepository, times(1)).save(any(RefreshToken.class));
  }

  @Test
  @DisplayName("Deve lançar ConcurrentRefreshConflictException (409) se a família estiver ativa no limite de tokens durante a grace window")
  void shouldThrowConcurrentConflictWhenGraceWindowHitsActiveTokenCap() {
    Instant rotatedAt = baseInstant.minusSeconds(5);
    RefreshToken recentlyRotated = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-1"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        baseInstant.plus(50, ChronoUnit.DAYS),
        true,
        rotatedAt);

    when(refreshTokenRepository.findByTokenForUpdate("raw-1")).thenReturn(Optional.of(recentlyRotated));
    when(refreshTokenRepository.countActiveByFamilyId(familyId))
        .thenReturn(RefreshTokenUseCase.MAX_ACTIVE_TOKENS_PER_FAMILY);

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    assertThrows(ConcurrentRefreshConflictException.class, () -> useCase.execute("raw-1"));
    verify(refreshTokenRepository, never()).revokeAllByFamilyId(any());
    verify(refreshTokenRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve rejeitar retry na janela de tolerância com 401 se a família já foi revogada (ex: logout)")
  void shouldRejectGraceRetryIfFamilyWasExplicitlyRevoked() {
    Instant rotatedAt = baseInstant.minusSeconds(5);
    RefreshToken recentlyRotated = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-1"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        baseInstant.plus(50, ChronoUnit.DAYS),
        true,
        rotatedAt);

    when(refreshTokenRepository.findByTokenForUpdate("raw-1")).thenReturn(Optional.of(recentlyRotated));
    when(refreshTokenRepository.countActiveByFamilyId(familyId)).thenReturn(0);

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    assertThrows(UnauthenticatedException.class, () -> useCase.execute("raw-1"));
    verify(refreshTokenRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve detectar reuso após a janela de tolerância de 10s, revogar toda a família e lançar 401")
  void shouldRevokeEntireFamilyOnReuseAfterGraceWindow() {
    Instant rotatedAt = baseInstant.minusSeconds(RefreshTokenUseCase.ROTATION_GRACE_WINDOW_SECONDS + 5);
    RefreshToken replayed = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-stolen"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        baseInstant.plus(50, ChronoUnit.DAYS),
        true,
        rotatedAt);

    when(refreshTokenRepository.findByTokenForUpdate("raw-stolen")).thenReturn(Optional.of(replayed));

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    assertThrows(UnauthenticatedException.class, () -> useCase.execute("raw-stolen"));
    verify(refreshTokenRepository).revokeAllByFamilyId(familyId);
    verify(refreshTokenRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve lançar UnauthenticatedException (401) para token expirado ou revogado explicitamente")
  void shouldThrowUnauthenticatedForExpiredOrExplicitlyRevokedToken() {
    RefreshToken explicitlyRevoked = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-logged-out"),
        baseInstant.plus(10, ChronoUnit.DAYS),
        baseInstant.plus(50, ChronoUnit.DAYS),
        true,
        null);

    RefreshToken expiredAbsolute = new RefreshToken(
        UUID.randomUUID(),
        userId,
        familyId,
        UserToken.hashToken("raw-expired-abs"),
        baseInstant.plus(1, ChronoUnit.DAYS),
        baseInstant.minusSeconds(1),
        false,
        null);

    when(refreshTokenRepository.findByTokenForUpdate("raw-logged-out")).thenReturn(Optional.of(explicitlyRevoked));
    when(refreshTokenRepository.findByTokenForUpdate("raw-expired-abs")).thenReturn(Optional.of(expiredAbsolute));
    when(refreshTokenRepository.findByTokenForUpdate("missing")).thenReturn(Optional.empty());

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(
        refreshTokenRepository, userRepository, tokenPort, Clock.fixed(baseInstant, ZoneOffset.UTC));

    assertThrows(UnauthenticatedException.class, () -> useCase.execute("raw-logged-out"));
    assertThrows(UnauthenticatedException.class, () -> useCase.execute("raw-expired-abs"));
    assertThrows(UnauthenticatedException.class, () -> useCase.execute("missing"));
    verify(refreshTokenRepository, never()).revokeAllByFamilyId(any());
  }
}
