package com.habitparty.adapters.out.security;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTCreationException;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.core.domain.entities.User;

import jakarta.annotation.PostConstruct;

@Component
public class JwtAdapter implements TokenPort {
  private static final Logger log = LoggerFactory.getLogger(JwtAdapter.class);
  private static final String ISSUER = "habitparty-api";
  private static final int MIN_SECRET_BYTES = 32;
  private static final long MAX_REVOKED_JTI_ENTRIES = 50_000L;
  public static final long DEFAULT_ACCESS_TOKEN_TTL_MINUTES = 15L;

  @Value("${api.security.token.secret}")
  private String secret;

  private long accessTtlMinutes = DEFAULT_ACCESS_TOKEN_TTL_MINUTES;

  private final Clock clock;
  /**
   * Denylist local curta (single-replica) de {@code jti} para revogação imediata do JWT
   * no logout da sessão atual sem incrementar {@code tokenVersion} e derrubar outros dispositivos.
   */
  private final Cache<String, Boolean> revokedJtis;
  private volatile CachedCrypto cachedCrypto;

  private record CachedCrypto(String secretSnapshot, Algorithm algorithm, JWTVerifier verifier) {}

  public JwtAdapter() {
    this.clock = Clock.systemUTC();
    this.revokedJtis = buildRevokedJtiCache(DEFAULT_ACCESS_TOKEN_TTL_MINUTES);
  }

  public JwtAdapter(String secret, Clock clock) {
    this(secret, DEFAULT_ACCESS_TOKEN_TTL_MINUTES, clock);
  }

  @Autowired
  public JwtAdapter(
      @Value("${api.security.token.secret}") String secret,
      @Value("${api.security.token.access-ttl-minutes:15}") long accessTtlMinutes,
      @Autowired(required = false) Clock clock) {
    this.secret = secret;
    this.accessTtlMinutes = accessTtlMinutes > 0 ? accessTtlMinutes : DEFAULT_ACCESS_TOKEN_TTL_MINUTES;
    this.clock = clock != null ? clock : Clock.systemUTC();
    this.revokedJtis = buildRevokedJtiCache(this.accessTtlMinutes);
  }

  private static Cache<String, Boolean> buildRevokedJtiCache(long ttlMinutes) {
    return Caffeine.newBuilder()
        .expireAfterWrite(Math.max(1L, ttlMinutes), TimeUnit.MINUTES)
        .maximumSize(MAX_REVOKED_JTI_ENTRIES)
        .build();
  }

  @PostConstruct
  void initializeCrypto() {
    resolveCrypto();
  }

  private CachedCrypto resolveCrypto() {
    String currentSecret = this.secret;
    CachedCrypto current = this.cachedCrypto;
    if (current != null && Objects.equals(current.secretSnapshot(), currentSecret)) {
      return current;
    }
    if (currentSecret == null || currentSecret.isBlank()
        || currentSecret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
      throw new IllegalStateException(
          "JWT_SECRET inválido: deve possuir pelo menos " + MIN_SECRET_BYTES + " bytes para assinatura HMAC-SHA256.");
    }
    Algorithm algorithm = Algorithm.HMAC256(currentSecret);
    JWTVerifier verifier = JWT.require(algorithm)
        .withIssuer(ISSUER)
        .build();
    CachedCrypto fresh = new CachedCrypto(currentSecret, algorithm, verifier);
    this.cachedCrypto = fresh;
    return fresh;
  }

  @Override
  public String generateToken(User user) {
    try {
      CachedCrypto crypto = resolveCrypto();
      return JWT.create()
          .withIssuer(ISSUER)
          .withJWTId(UUID.randomUUID().toString())
          .withSubject(user.getId().toString())
          .withClaim("role", user.getRole().name())
          .withClaim("tv", user.getTokenVersion())
          .withExpiresAt(genExpirationDate())
          .sign(crypto.algorithm());
    } catch (JWTCreationException exception) {
      throw new RuntimeException("Erro ao gerar token", exception);
    }
  }

  @Override
  public Optional<TokenPayload> validateToken(String token) {
    JWTVerifier verifier = resolveCrypto().verifier();
    try {
      var jwt = verifier.verify(token);
      String jti = jwt.getId();
      if (jti != null && !jti.isBlank() && Boolean.TRUE.equals(revokedJtis.getIfPresent(jti))) {
        return Optional.empty();
      }
      UUID userId = UUID.fromString(jwt.getSubject());
      String rawRole = jwt.getClaim("role").asString();
      String normalizedRole = (rawRole != null && !rawRole.isBlank()) ? rawRole.trim() : "USER";
      Integer tokenVersionClaim = jwt.getClaim("tv").asInt();
      int tokenVersion = tokenVersionClaim != null ? tokenVersionClaim : 0;
      return Optional.of(new TokenPayload(userId, normalizedRole, tokenVersion));
    } catch (JWTVerificationException | IllegalArgumentException exception) {
      return Optional.empty();
    } catch (Exception exception) {
      log.warn("[JwtAdapter] Erro inesperado ao validar token JWT: {}", exception.getMessage());
      return Optional.empty();
    }
  }

  @Override
  public void revokeToken(String token) {
    if (token == null || token.isBlank()) {
      return;
    }
    try {
      var jwt = resolveCrypto().verifier().verify(token.trim());
      String jti = jwt.getId();
      if (jti != null && !jti.isBlank()) {
        revokedJtis.put(jti, Boolean.TRUE);
      }
    } catch (JWTVerificationException | IllegalArgumentException ignored) {
      // Token já inválido ou expirado; nunca insere entradas não verificadas na denylist.
    } catch (Exception exception) {
      log.warn("[JwtAdapter] Erro inesperado ao revogar token JWT: {}", exception.getMessage());
    }
  }

  private Instant genExpirationDate() {
    long ttl = this.accessTtlMinutes > 0 ? this.accessTtlMinutes : DEFAULT_ACCESS_TOKEN_TTL_MINUTES;
    return Instant.now(clock).plus(ttl, ChronoUnit.MINUTES);
  }
}
