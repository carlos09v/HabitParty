package com.habitparty.adapters.out.persistence.repository;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.out.persistence.entities.RefreshTokenJpaEntity;

import jakarta.persistence.LockModeType;

public interface RefreshTokenJpaRepository extends JpaRepository<RefreshTokenJpaEntity, UUID> {

  Optional<RefreshTokenJpaEntity> findByToken(String token);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT r FROM RefreshTokenJpaEntity r WHERE r.token = :token")
  Optional<RefreshTokenJpaEntity> findByTokenForUpdate(@Param("token") String token);

  @Query("""
      SELECT COUNT(DISTINCT r.familyId)
      FROM RefreshTokenJpaEntity r
      WHERE r.userId = :userId
        AND r.revoked = false
        AND r.expirationDate > :now
        AND r.absoluteExpirationDate > :now
      """)
  int countActiveTokensByUserId(@Param("userId") UUID userId, @Param("now") Instant now);

  @Query("""
      SELECT COUNT(r)
      FROM RefreshTokenJpaEntity r
      WHERE r.familyId = :familyId
        AND r.revoked = false
        AND r.expirationDate > :now
        AND r.absoluteExpirationDate > :now
      """)
  int countActiveTokensByFamilyId(@Param("familyId") UUID familyId, @Param("now") Instant now);

  Optional<RefreshTokenJpaEntity> findFirstByUserIdAndRevokedFalseAndExpirationDateAfterAndAbsoluteExpirationDateAfterOrderByCreatedAtAsc(
      UUID userId,
      Instant nowForSliding,
      Instant nowForAbsolute);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Transactional
  @Query("""
      UPDATE RefreshTokenJpaEntity r
      SET r.revoked = true
      WHERE r.familyId = :familyId
        AND r.id <> :excludeTokenId
        AND r.revoked = false
        AND r.createdAt < :staleBefore
      """)
  int revokeStaleActiveSiblingsByFamilyId(
      @Param("familyId") UUID familyId,
      @Param("excludeTokenId") UUID excludeTokenId,
      @Param("staleBefore") LocalDateTime staleBefore);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Transactional
  @Query("UPDATE RefreshTokenJpaEntity r SET r.revoked = true WHERE r.familyId = :familyId AND r.revoked = false")
  void revokeAllByFamilyId(@Param("familyId") UUID familyId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Transactional
  @Query("UPDATE RefreshTokenJpaEntity r SET r.revoked = true WHERE r.userId = :userId AND r.revoked = false")
  void revokeAllByUserId(@Param("userId") UUID userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Transactional
  @Query("""
      DELETE FROM RefreshTokenJpaEntity r
      WHERE r.expirationDate < :now
         OR r.absoluteExpirationDate < :now
         OR (r.revoked = true AND (
              (r.rotatedAt IS NOT NULL AND r.rotatedAt < :revokedCutoffInstant)
              OR (r.rotatedAt IS NULL AND r.createdAt < :revokedCutoff)
            ))
      """)
  void deleteObsoleteTokens(
      @Param("now") Instant now,
      @Param("revokedCutoff") LocalDateTime revokedCutoff,
      @Param("revokedCutoffInstant") Instant revokedCutoffInstant);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("DELETE FROM RefreshTokenJpaEntity r WHERE r.userId = :userId")
  void deleteAllByUserId(@Param("userId") UUID userId);
}
