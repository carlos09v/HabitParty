package com.habitparty.adapters.out.persistence.entities;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "refresh_tokens")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class RefreshTokenJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "refresh_token_id")
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "family_id", nullable = false)
  private UUID familyId;

  @Column(nullable = false, unique = true)
  private String token;

  @Column(name = "expiration_date", nullable = false)
  private Instant expirationDate;

  @Column(name = "absolute_expiration_date", nullable = false)
  private Instant absoluteExpirationDate;

  @ToString.Include
  @Column(nullable = false)
  private boolean revoked;

  @Column(name = "rotated_at")
  private Instant rotatedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private LocalDateTime createdAt;

  @PrePersist
  protected void ensureCreatedAtUtc() {
    if (this.createdAt == null) {
      this.createdAt = LocalDateTime.now(ZoneOffset.UTC);
    }
  }
}
