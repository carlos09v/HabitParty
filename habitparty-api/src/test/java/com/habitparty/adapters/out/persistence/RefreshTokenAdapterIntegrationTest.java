package com.habitparty.adapters.out.persistence;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.UserToken;

import jakarta.persistence.EntityManager;

@SpringBootTest
@Transactional
class RefreshTokenAdapterIntegrationTest {

  @Autowired
  private RefreshTokenRepository refreshTokenRepository;

  @Autowired
  private JdbcTemplate jdbcTemplate;

  @Autowired
  private EntityManager entityManager;

  @Autowired
  private Clock clock;

  @Test
  @DisplayName("Deve localizar token com lock pessimista, contar famílias distintas e revogar família inteira")
  void shouldLockByTokenCountDistinctFamiliesAndRevokeEntireFamily() {
    UUID userId = UUID.randomUUID();
    UUID family1 = UUID.randomUUID();
    UUID family2 = UUID.randomUUID();
    Instant now = Instant.now();

    // Dois irmãos ativos na mesma family1 (simulando retry na janela de tolerância)
    RefreshToken f1TokenA = new RefreshToken(
        UUID.randomUUID(),
        userId,
        family1,
        UserToken.hashToken("raw-f1-a"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null);
    RefreshToken f1TokenB = new RefreshToken(
        UUID.randomUUID(),
        userId,
        family1,
        UserToken.hashToken("raw-f1-b"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null);

    // Uma segunda sessão independente em family2
    RefreshToken f2Token = new RefreshToken(
        UUID.randomUUID(),
        userId,
        family2,
        UserToken.hashToken("raw-f2"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null);

    refreshTokenRepository.save(f1TokenA);
    refreshTokenRepository.save(f1TokenB);
    refreshTokenRepository.save(f2Token);

    // Lock pessimista encontra o registro pelo token bruto (via SHA-256)
    Optional<RefreshToken> locked = refreshTokenRepository.findByTokenForUpdate("raw-f1-a");
    assertTrue(locked.isPresent());
    assertEquals(family1, locked.get().getFamilyId());

    // countActiveByUserId conta famílias ativas distintas (2, e não 3 tokens)
    assertEquals(2, refreshTokenRepository.countActiveByUserId(userId));
    assertEquals(2, refreshTokenRepository.countActiveByFamilyId(family1));
    assertEquals(1, refreshTokenRepository.countActiveByFamilyId(family2));

    // Revogar family1 revoga ambos os irmãos sem afetar family2
    refreshTokenRepository.revokeAllByFamilyId(family1);
    assertEquals(0, refreshTokenRepository.countActiveByFamilyId(family1));
    assertEquals(1, refreshTokenRepository.countActiveByUserId(userId));
    assertEquals(1, refreshTokenRepository.countActiveByFamilyId(family2));
  }

  @Test
  @DisplayName("deleteObsoleteTokens deve limpar tokens cujo absoluteExpirationDate venceu")
  void shouldDeleteTokensPastAbsoluteExpiration() {
    UUID userId = UUID.randomUUID();
    Instant now = Instant.now();

    RefreshToken expiredAbsolute = new RefreshToken(
        UUID.randomUUID(),
        userId,
        UUID.randomUUID(),
        UserToken.hashToken("raw-abs-expired"),
        now.plus(5, ChronoUnit.DAYS),
        now.minus(1, ChronoUnit.MINUTES),
        false,
        null);
    refreshTokenRepository.save(expiredAbsolute);

    refreshTokenRepository.deleteObsoleteTokens(now, LocalDateTime.now().minusMonths(1));

    assertTrue(refreshTokenRepository.findByToken("raw-abs-expired").isEmpty());
  }

  @Test
  @DisplayName("revokeStaleActiveSiblingsByFamilyId deve revogar apenas irmãos órfãos antigos da mesma família")
  void shouldRevokeOnlyStaleActiveSiblingsInSameFamily() {
    UUID userId = UUID.randomUUID();
    UUID family1 = UUID.randomUUID();
    UUID family2 = UUID.randomUUID();
    Instant now = Instant.now();

    UUID staleOrphanId = UUID.randomUUID();
    UUID currentTokenId = UUID.randomUUID();
    UUID freshSiblingId = UUID.randomUUID();
    UUID otherFamilyOldId = UUID.randomUUID();

    refreshTokenRepository.save(new RefreshToken(
        staleOrphanId,
        userId,
        family1,
        UserToken.hashToken("raw-stale-orphan"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null));
    refreshTokenRepository.save(new RefreshToken(
        currentTokenId,
        userId,
        family1,
        UserToken.hashToken("raw-current-token"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null));
    refreshTokenRepository.save(new RefreshToken(
        freshSiblingId,
        userId,
        family1,
        UserToken.hashToken("raw-fresh-sibling"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null));
    refreshTokenRepository.save(new RefreshToken(
        otherFamilyOldId,
        userId,
        family2,
        UserToken.hashToken("raw-other-family-old"),
        now.plus(14, ChronoUnit.DAYS),
        now.plus(60, ChronoUnit.DAYS),
        false,
        null));

    entityManager.flush();

    LocalDateTime fiveMinutesAgo = LocalDateTime.ofInstant(now.minus(5, ChronoUnit.MINUTES), clock.getZone());
    int updated = jdbcTemplate.update(
        "UPDATE refresh_tokens SET created_at = ? WHERE refresh_token_id IN (?, ?, ?)",
        fiveMinutesAgo,
        staleOrphanId,
        currentTokenId,
        otherFamilyOldId);
    assertEquals(3, updated);

    int revoked = refreshTokenRepository.revokeStaleActiveSiblingsByFamilyId(
        family1,
        currentTokenId,
        now.minusSeconds(60));

    assertEquals(1, revoked);
    assertTrue(refreshTokenRepository.findByToken("raw-stale-orphan").orElseThrow().isRevoked());
    assertFalse(refreshTokenRepository.findByToken("raw-current-token").orElseThrow().isRevoked());
    assertFalse(refreshTokenRepository.findByToken("raw-fresh-sibling").orElseThrow().isRevoked());
    assertFalse(refreshTokenRepository.findByToken("raw-other-family-old").orElseThrow().isRevoked());
    assertEquals(2, refreshTokenRepository.countActiveByFamilyId(family1));
    assertEquals(1, refreshTokenRepository.countActiveByFamilyId(family2));
  }
}
