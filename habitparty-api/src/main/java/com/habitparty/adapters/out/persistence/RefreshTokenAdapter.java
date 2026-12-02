package com.habitparty.adapters.out.persistence;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.out.persistence.entities.RefreshTokenJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.RefreshTokenMapper;
import com.habitparty.adapters.out.persistence.repository.RefreshTokenJpaRepository;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.UserToken;

@Component
public class RefreshTokenAdapter implements RefreshTokenRepository {
  private final RefreshTokenJpaRepository repository;
  private final RefreshTokenMapper mapper;
  private final Clock clock;

  public RefreshTokenAdapter(RefreshTokenJpaRepository repository, RefreshTokenMapper mapper) {
    this(repository, mapper, Clock.systemUTC());
  }

  @Autowired
  public RefreshTokenAdapter(
      RefreshTokenJpaRepository repository,
      RefreshTokenMapper mapper,
      @Autowired(required = false) Clock clock) {
    this.repository = repository;
    this.mapper = mapper;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  @Override
  public RefreshToken save(RefreshToken refreshToken) {
    RefreshTokenJpaEntity entity = repository.findById(refreshToken.getId())
        .map(existing -> {
          mapper.updateEntityFromDomain(existing, refreshToken);
          return existing;
        })
        .orElseGet(() -> {
          RefreshTokenJpaEntity created = mapper.toEntity(refreshToken);
          if (created.getCreatedAt() == null) {
            created.setCreatedAt(LocalDateTime.now(clock));
          }
          return created;
        });
    RefreshTokenJpaEntity savedEntity = repository.save(entity);
    return mapper.toDomain(savedEntity);
  }

  @Override
  public Optional<RefreshToken> findByToken(String token) {
    if (token == null || token.isBlank()) {
      return Optional.empty();
    }
    String hashed = UserToken.hashToken(token);
    // Busca primeiro por hash SHA-256; fallback para texto plano garante transição transparente de sessões legadas
    return repository.findByToken(hashed)
        .or(() -> repository.findByToken(token.trim()))
        .map(mapper::toDomain);
  }

  @Override
  public Optional<RefreshToken> findByTokenForUpdate(String token) {
    if (token == null || token.isBlank()) {
      return Optional.empty();
    }
    String hashed = UserToken.hashToken(token);
    return repository.findByTokenForUpdate(hashed)
        .or(() -> repository.findByTokenForUpdate(token.trim()))
        .map(mapper::toDomain);
  }

  @Override
  public int countActiveByUserId(UUID userId) {
    return repository.countActiveTokensByUserId(userId, Instant.now(clock));
  }

  @Override
  public int countActiveByFamilyId(UUID familyId) {
    if (familyId == null) {
      return 0;
    }
    return repository.countActiveTokensByFamilyId(familyId, Instant.now(clock));
  }

  @Override
  @Transactional
  public void revokeOldestSession(UUID userId) {
    Instant now = Instant.now(clock);
    repository
        .findFirstByUserIdAndRevokedFalseAndExpirationDateAfterAndAbsoluteExpirationDateAfterOrderByCreatedAtAsc(
            userId, now, now)
        .ifPresent(oldestToken -> {
          if (oldestToken.getFamilyId() != null) {
            repository.revokeAllByFamilyId(oldestToken.getFamilyId());
          } else {
            oldestToken.setRevoked(true);
            repository.save(oldestToken);
          }
        });
  }

  @Override
  @Transactional
  public int revokeStaleActiveSiblingsByFamilyId(UUID familyId, UUID excludeTokenId, Instant staleBefore) {
    if (familyId == null || excludeTokenId == null || staleBefore == null) {
      return 0;
    }
    LocalDateTime staleCutoff = LocalDateTime.ofInstant(staleBefore, clock.getZone());
    return repository.revokeStaleActiveSiblingsByFamilyId(familyId, excludeTokenId, staleCutoff);
  }

  @Override
  @Transactional
  public void revokeAllByFamilyId(UUID familyId) {
    if (familyId != null) {
      repository.revokeAllByFamilyId(familyId);
    }
  }

  @Override
  @Transactional
  public void revokeAllByUserId(UUID userId) {
    repository.revokeAllByUserId(userId);
  }

  @Override
  public void deleteObsoleteTokens(Instant now, LocalDateTime revokedCutoff) {
    Instant effectiveNow = now != null ? now : Instant.now(clock);
    LocalDateTime effectiveCutoff = revokedCutoff != null
        ? revokedCutoff
        : LocalDateTime.now(clock).minusMonths(1);
    Instant revokedCutoffInstant = effectiveCutoff.atZone(clock.getZone()).toInstant();
    repository.deleteObsoleteTokens(effectiveNow, effectiveCutoff, revokedCutoffInstant);
  }

  @Override
  public void deleteAllByUserId(UUID userId) {
    repository.deleteAllByUserId(userId);
  }
}
