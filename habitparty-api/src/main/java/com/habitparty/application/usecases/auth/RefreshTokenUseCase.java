package com.habitparty.application.usecases.auth;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.exceptions.ConcurrentRefreshConflictException;
import com.habitparty.core.exceptions.UnauthenticatedException;

@Service
public class RefreshTokenUseCase {
  private static final Logger log = LoggerFactory.getLogger(RefreshTokenUseCase.class);

  /**
   * Janela curta de tolerância para rotação concorrente (ex.: múltiplas abas simultâneas).
   */
  public static final long ROTATION_GRACE_WINDOW_SECONDS = 10L;

  /**
   * Idade mínima para considerar irmãos ativos anteriores da mesma família como órfãos
   * de ciclos antigos de concorrência e revogá-los preventivamente (2x a janela de tolerância).
   */
  public static final long STALE_SIBLING_TTL_SECONDS = ROTATION_GRACE_WINDOW_SECONDS * 2L;

  /**
   * Limite estrito de tokens ativos simultâneos na mesma família durante a janela de tolerância.
   */
  public static final int MAX_ACTIVE_TOKENS_PER_FAMILY = 2;

  private final RefreshTokenRepository refreshTokenRepository;
  private final UserRepository userRepository;
  private final TokenPort tokenPort;
  private final Clock clock;

  public RefreshTokenUseCase(
      RefreshTokenRepository refreshTokenRepository,
      UserRepository userRepository,
      TokenPort tokenPort) {
    this(refreshTokenRepository, userRepository, tokenPort, Clock.systemUTC());
  }

  @Autowired
  public RefreshTokenUseCase(
      RefreshTokenRepository refreshTokenRepository,
      UserRepository userRepository,
      TokenPort tokenPort,
      @Autowired(required = false) Clock clock) {
    this.refreshTokenRepository = refreshTokenRepository;
    this.userRepository = userRepository;
    this.tokenPort = tokenPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  /**
   * Rotaciona o refresh token com lock pessimista, Token Family, janela de tolerância de 10s
   * para concorrência legítima, limpeza de irmãos órfãos de ciclos antigos e detecção de reuso
   * (revoga toda a família se reutilizado após a janela).
   *
   * {@code noRollbackFor = UnauthenticatedException.class} garante que a revogação da família
   * por detecção de reuso seja persistida mesmo lançando 401.
   */
  @Transactional(noRollbackFor = UnauthenticatedException.class)
  public AuthTokens execute(String rawRefreshToken) {
    if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
      throw new UnauthenticatedException("Refresh Token ausente ou inválido.");
    }

    Instant now = Instant.now(clock);
    Instant staleSiblingCutoff = now.minusSeconds(STALE_SIBLING_TTL_SECONDS);
    RefreshToken tokenDomain = refreshTokenRepository.findByTokenForUpdate(rawRefreshToken)
        .orElseThrow(() -> new UnauthenticatedException("Refresh Token inválido ou não encontrado."));

    if (!tokenDomain.isValid(now)) {
      if (tokenDomain.isWithinRotationGraceWindow(now, ROTATION_GRACE_WINDOW_SECONDS)) {
        // Não revoga irmãos ativos durante replay na janela de tolerância (impede revogar o token legítimo).
        int activeInFamily = refreshTokenRepository.countActiveByFamilyId(tokenDomain.getFamilyId());
        if (activeInFamily > 0 && activeInFamily < MAX_ACTIVE_TOKENS_PER_FAMILY) {
          User user = userRepository.findById(tokenDomain.getUserId())
              .orElseThrow(() -> new UnauthenticatedException("Usuário da sessão não encontrado."));
          return issueRotatedTokenInFamily(user, tokenDomain, now);
        }
        if (activeInFamily >= MAX_ACTIVE_TOKENS_PER_FAMILY) {
          throw new ConcurrentRefreshConflictException(
              "Renovação de sessão concorrente em andamento. Tente novamente em instantes.");
        }
        throw new UnauthenticatedException("Refresh Token expirado ou revogado. Faça login novamente.");
      }

      if (tokenDomain.isReuseViolation(now, ROTATION_GRACE_WINDOW_SECONDS)) {
        log.warn(
            "[Auth] Detecção de reuso de Refresh Token já rotacionado (userId={}, familyId={}). Revogando família.",
            tokenDomain.getUserId(),
            tokenDomain.getFamilyId());
        refreshTokenRepository.revokeAllByFamilyId(tokenDomain.getFamilyId());
        throw new UnauthenticatedException("Sessão invalidada por segurança. Faça login novamente.");
      }

      throw new UnauthenticatedException("Refresh Token expirado ou revogado. Faça login novamente.");
    }

    User user = userRepository.findById(tokenDomain.getUserId())
        .orElseThrow(() -> new UnauthenticatedException("Usuário da sessão não encontrado."));

    // Rotação de Refresh Token: marca o token anterior como rotacionado, revoga irmãos órfãos
    // de ciclos anteriores (fora da janela de tolerância) e emite novo token na mesma família
    tokenDomain.markRotated(now);
    refreshTokenRepository.save(tokenDomain);
    refreshTokenRepository.revokeStaleActiveSiblingsByFamilyId(
        tokenDomain.getFamilyId(),
        tokenDomain.getId(),
        staleSiblingCutoff);

    return issueRotatedTokenInFamily(user, tokenDomain, now);
  }

  private AuthTokens issueRotatedTokenInFamily(User user, RefreshToken parentToken, Instant now) {
    String newAccessToken = tokenPort.generateToken(user);
    String newRawRefreshToken = AuthSessionIssuer.generateRawRefreshToken();

    Instant absoluteExp = parentToken.getAbsoluteExpirationDate() != null
        ? parentToken.getAbsoluteExpirationDate()
        : now.plus(AuthSessionIssuer.ABSOLUTE_SESSION_TTL_DAYS, ChronoUnit.DAYS);
    Instant slidingExp = now.plus(AuthSessionIssuer.REFRESH_TOKEN_TTL_DAYS, ChronoUnit.DAYS);
    Instant nextExpiration = slidingExp.isAfter(absoluteExp) ? absoluteExp : slidingExp;

    RefreshToken rotatedToken = new RefreshToken(
        UUID.randomUUID(),
        user.getId(),
        parentToken.getFamilyId(),
        UserToken.hashToken(newRawRefreshToken),
        nextExpiration,
        absoluteExp,
        false,
        null
    );
    refreshTokenRepository.save(rotatedToken);

    return new AuthTokens(newAccessToken, newRawRefreshToken);
  }
}
