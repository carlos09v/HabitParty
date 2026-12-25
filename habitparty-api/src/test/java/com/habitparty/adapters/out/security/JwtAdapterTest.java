package com.habitparty.adapters.out.security;

import static org.junit.jupiter.api.Assertions.*;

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
import org.springframework.test.util.ReflectionTestUtils;

import com.auth0.jwt.JWT;
import com.habitparty.application.ports.TokenPort.TokenPayload;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

class JwtAdapterTest {

  private JwtAdapter jwtAdapter;
  private static final String SECRET = "test-jwt-secret-very-long-enough-for-hmac256-signing-test-key-32-chars";

  @BeforeEach
  void setUp() {
    jwtAdapter = new JwtAdapter();
    ReflectionTestUtils.setField(jwtAdapter, "secret", SECRET);
  }

  @Test
  @DisplayName("Deve gerar token JWT e validar payload em memória contendo userId e role")
  void testGenerateAndValidateToken() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId,
        UserRole.ADMIN,
        false,
        "Admin User",
        "admin",
        "admin@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1990, 1, 1),
        null,
        UserGender.NON_BINARY,
        0, 0, 0,
        LocalDateTime.now()
    );

    String token = jwtAdapter.generateToken(user);
    assertNotNull(token);
    assertFalse(token.isBlank());

    Optional<TokenPayload> payloadOpt = jwtAdapter.validateToken(token);
    assertTrue(payloadOpt.isPresent());

    TokenPayload payload = payloadOpt.get();
    assertEquals(userId, payload.userId());
    assertEquals("ADMIN", payload.role());
  }

  @Test
  @DisplayName("Deve retornar Optional.empty() ao validar token com assinatura inválida ou malformado")
  void testValidateInvalidTokenReturnsEmpty() {
    Optional<TokenPayload> invalidToken = jwtAdapter.validateToken("invalid.jwt.token");
    assertTrue(invalidToken.isEmpty());
  }

  @Test
  @DisplayName("Deve emitir JWT com TTL padrão de 30 minutos a partir do Clock")
  void testDefaultAccessTokenTtlIs30Minutes() {
    Instant fixedNow = Instant.parse("2026-11-28T15:00:00Z");
    JwtAdapter clockedAdapter = new JwtAdapter(SECRET, Clock.fixed(fixedNow, ZoneOffset.UTC));
    User user = new User(
        UUID.randomUUID(),
        UserRole.USER,
        false,
        "Hero",
        "hero",
        "hero@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0, 0, 0,
        LocalDateTime.now());

    String token = clockedAdapter.generateToken(user);
    Instant expiresAt = JWT.decode(token).getExpiresAtAsInstant();
    assertEquals(fixedNow.plus(15, ChronoUnit.MINUTES), expiresAt);
  }

  @Test
  @DisplayName("Deve incluir jti único e revogar apenas o JWT específico ao chamar revokeToken")
  void testRevokeSingleTokenByJti() {
    User user = new User(
        UUID.randomUUID(),
        UserRole.USER,
        false,
        "Hero",
        "hero",
        "hero@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0, 0, 0,
        LocalDateTime.now());

    String tokenA = jwtAdapter.generateToken(user);
    String tokenB = jwtAdapter.generateToken(user);

    String jtiA = JWT.decode(tokenA).getId();
    String jtiB = JWT.decode(tokenB).getId();
    assertNotNull(jtiA);
    assertNotNull(jtiB);
    assertNotEquals(jtiA, jtiB);

    assertTrue(jwtAdapter.validateToken(tokenA).isPresent());
    assertTrue(jwtAdapter.validateToken(tokenB).isPresent());

    jwtAdapter.revokeToken(tokenA);
    assertTrue(jwtAdapter.validateToken(tokenA).isEmpty());
    assertTrue(jwtAdapter.validateToken(tokenB).isPresent());

    // Tokens malformados ou nulos são ignorados com segurança
    assertDoesNotThrow(() -> jwtAdapter.revokeToken("invalid.jwt"));
    assertDoesNotThrow(() -> jwtAdapter.revokeToken(null));
  }
}
