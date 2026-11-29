package com.habitparty.core.domain.entities;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

public class RefreshToken {
  private static final long DEFAULT_ABSOLUTE_FALLBACK_DAYS = 60L;

  private UUID id;
  private UUID userId;
  private UUID familyId;
  private String token;
  private Instant expirationDate;
  private Instant absoluteExpirationDate;
  private boolean revoked;
  private Instant rotatedAt;

  public RefreshToken(UUID id, UUID userId, String token, Instant expirationDate, boolean revoked) {
    this(
        id,
        userId,
        id != null ? id : UUID.randomUUID(),
        token,
        expirationDate,
        expirationDate != null ? expirationDate.plus(DEFAULT_ABSOLUTE_FALLBACK_DAYS, ChronoUnit.DAYS) : null,
        revoked,
        null);
  }

  public RefreshToken(
      UUID id,
      UUID userId,
      UUID familyId,
      String token,
      Instant expirationDate,
      Instant absoluteExpirationDate,
      boolean revoked,
      Instant rotatedAt) {
    this.id = id;
    this.userId = userId;
    this.familyId = familyId != null ? familyId : (id != null ? id : UUID.randomUUID());
    this.token = token;
    this.expirationDate = expirationDate;
    this.absoluteExpirationDate = absoluteExpirationDate;
    this.revoked = revoked;
    this.rotatedAt = rotatedAt;
  }

  // --- Regras de Negócio do Domínio ---
  public void revoke() {
    this.revoked = true;
  }

  public void markRotated(Instant now) {
    this.revoked = true;
    this.rotatedAt = now != null ? now : Instant.now();
  }

  public boolean isExpired() {
    return isExpired(Instant.now());
  }

  public boolean isExpired(Instant now) {
    if (this.expirationDate == null || now.isAfter(this.expirationDate)) {
      return true;
    }
    return this.absoluteExpirationDate != null && now.isAfter(this.absoluteExpirationDate);
  }

  public boolean isValid() {
    return isValid(Instant.now());
  }

  public boolean isValid(Instant now) {
    return !this.revoked && !isExpired(now);
  }

  /**
   * Indica se este token já foi rotacionado recentemente dentro da janela de tolerância
   * (concorrência de abas, requisições paralelas ou resposta perdida antes do Set-Cookie).
   */
  public boolean isWithinRotationGraceWindow(Instant now, long graceWindowSeconds) {
    if (!this.revoked || this.rotatedAt == null || isExpired(now)) {
      return false;
    }
    return !now.isAfter(this.rotatedAt.plusSeconds(graceWindowSeconds));
  }

  /**
   * Indica reuso suspeito de um token já rotacionado após o término da janela de tolerância.
   */
  public boolean isReuseViolation(Instant now, long graceWindowSeconds) {
    return this.revoked
        && this.rotatedAt != null
        && now.isAfter(this.rotatedAt.plusSeconds(graceWindowSeconds));
  }

  // --- Getters and Setters ---
  public UUID getId() {
    return id;
  }

  public void setId(UUID id) {
    this.id = id;
  }

  public UUID getUserId() {
    return userId;
  }

  public void setUserId(UUID userId) {
    this.userId = userId;
  }

  public UUID getFamilyId() {
    return familyId;
  }

  public void setFamilyId(UUID familyId) {
    this.familyId = familyId;
  }

  public String getToken() {
    return token;
  }

  public void setToken(String token) {
    this.token = token;
  }

  public Instant getExpirationDate() {
    return expirationDate;
  }

  public void setExpirationDate(Instant expirationDate) {
    this.expirationDate = expirationDate;
  }

  public Instant getAbsoluteExpirationDate() {
    return absoluteExpirationDate;
  }

  public void setAbsoluteExpirationDate(Instant absoluteExpirationDate) {
    this.absoluteExpirationDate = absoluteExpirationDate;
  }

  public boolean isRevoked() {
    return revoked;
  }

  public void setRevoked(boolean revoked) {
    this.revoked = revoked;
  }

  public Instant getRotatedAt() {
    return rotatedAt;
  }

  public void setRotatedAt(Instant rotatedAt) {
    this.rotatedAt = rotatedAt;
  }
}
