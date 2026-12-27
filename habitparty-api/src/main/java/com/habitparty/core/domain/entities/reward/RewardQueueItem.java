package com.habitparty.core.domain.entities.reward;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.OwnedByUser;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;

/**
 * Item opcional da fila/backlog associada a uma recompensa ({@code SINGLE_USE} ou {@code TIME_BASED}),
 * permitindo ao usuário registrar o conteúdo concreto (jogo, vídeo, episódio, link) separado da
 * descrição geral da regra do mimo.
 */
public class RewardQueueItem implements OwnedByUser {
  public static final int MAX_TITLE_LENGTH = 120;
  public static final int MAX_URL_LENGTH = 500;
  public static final int MAX_PENDING_ITEMS_FREE = 25;
  public static final int MAX_PENDING_ITEMS_PREMIUM = 50;
  public static final int MAX_COMPLETED_ITEMS_IN_OVERVIEW = 30;

  public static int getMaxPendingItems(boolean isPremium) {
    return isPremium ? MAX_PENDING_ITEMS_PREMIUM : MAX_PENDING_ITEMS_FREE;
  }

  private final UUID id;
  private final UUID userId;
  private UUID rewardId;
  private String title;
  private String url;
  private boolean completed;
  private boolean trackTime;
  private LocalDateTime completedAt;
  private int orderIndex;
  private final LocalDateTime createdAt;

  public RewardQueueItem(
      UUID id,
      UUID userId,
      UUID rewardId,
      String title,
      String url,
      boolean completed,
      LocalDateTime completedAt,
      int orderIndex,
      LocalDateTime createdAt) {
    this(id, userId, rewardId, title, url, completed, false, completedAt, orderIndex, createdAt);
  }

  public RewardQueueItem(
      UUID id,
      UUID userId,
      UUID rewardId,
      String title,
      String url,
      boolean completed,
      boolean trackTime,
      LocalDateTime completedAt,
      int orderIndex,
      LocalDateTime createdAt) {
    if (userId == null) {
      throw new DomainValidationException("O usuário do item da fila é obrigatório.");
    }
    if (rewardId == null) {
      throw new DomainValidationException("A recompensa vinculada ao item da fila é obrigatória.");
    }
    this.id = id != null ? id : UUID.randomUUID();
    this.userId = userId;
    this.rewardId = rewardId;
    this.title = validateTitle(title);
    this.url = validateUrl(url);
    this.completed = completed;
    this.trackTime = trackTime;
    this.completedAt = completed ? (completedAt != null ? completedAt : LocalDateTime.now()) : null;
    this.orderIndex = Math.max(0, orderIndex);
    this.createdAt = createdAt != null ? createdAt : LocalDateTime.now();
  }

  public static boolean supportsQueue(Reward reward) {
    if (reward == null || reward.isDebt()) {
      return false;
    }
    return reward.getType() == RewardType.SINGLE_USE || reward.getType() == RewardType.TIME_BASED;
  }

  public static boolean supportsTrackTime(Reward reward) {
    return supportsQueue(reward) && reward.getType() == RewardType.TIME_BASED;
  }

  public static String validateTitle(String rawTitle) {
    if (rawTitle == null || rawTitle.trim().isEmpty()) {
      throw new DomainValidationException("Informe o título do item da fila.");
    }
    String trimmed = rawTitle.trim();
    if (trimmed.length() > MAX_TITLE_LENGTH) {
      throw new DomainValidationException(
          "O título do item da fila deve ter no máximo " + MAX_TITLE_LENGTH + " caracteres.");
    }
    return trimmed;
  }

  public static String validateUrl(String rawUrl) {
    if (rawUrl == null) {
      return null;
    }
    String trimmed = rawUrl.trim();
    if (trimmed.isEmpty()) {
      return null;
    }
    String candidate = normalizeCandidateUrl(trimmed);
    if (candidate.length() > MAX_URL_LENGTH) {
      throw new DomainValidationException(
          "O link do item da fila deve ter no máximo " + MAX_URL_LENGTH + " caracteres.");
    }
    boolean autoPrefixed = !candidate.equals(trimmed);
    try {
      URI uri = URI.create(candidate);
      String scheme = uri.getScheme();
      String host = uri.getHost();
      if (scheme == null
          || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))
          || host == null
          || host.isBlank()) {
        throw new DomainValidationException("Informe uma URL válida começando com http:// ou https://.");
      }
      if (autoPrefixed
          && (!host.contains(".")
              || host.startsWith(".")
              || host.endsWith(".")
              || host.contains(".."))) {
        throw new DomainValidationException("Informe uma URL válida começando com http:// ou https://.");
      }
      return candidate;
    } catch (IllegalArgumentException ex) {
      throw new DomainValidationException("Informe uma URL válida começando com http:// ou https://.");
    }
  }

  private static String normalizeCandidateUrl(String trimmed) {
    if (trimmed.contains("://")) {
      return trimmed;
    }
    int slashIdx = trimmed.indexOf('/');
    int queryIdx = trimmed.indexOf('?');
    int hashIdx = trimmed.indexOf('#');
    int authorityEnd = trimmed.length();
    if (slashIdx >= 0) authorityEnd = Math.min(authorityEnd, slashIdx);
    if (queryIdx >= 0) authorityEnd = Math.min(authorityEnd, queryIdx);
    if (hashIdx >= 0) authorityEnd = Math.min(authorityEnd, hashIdx);

    String authority = trimmed.substring(0, authorityEnd);
    int colonIdx = authority.indexOf(':');
    if (colonIdx >= 0) {
      String beforeColon = authority.substring(0, colonIdx);
      String afterColon = authority.substring(colonIdx + 1);
      boolean looksLikeDomainWithPort = beforeColon.contains(".") && afterColon.matches("\\d{1,5}");
      if (!looksLikeDomainWithPort) {
        return trimmed;
      }
    }
    return "https://" + trimmed;
  }

  public void updateDetails(String rawTitle, String rawUrl) {
    this.title = validateTitle(rawTitle);
    this.url = validateUrl(rawUrl);
  }

  public void markCompleted(boolean completed, LocalDateTime now) {
    this.completed = completed;
    this.completedAt = completed ? (now != null ? now : LocalDateTime.now()) : null;
  }

  public void setOrderIndex(int orderIndex) {
    this.orderIndex = Math.max(0, orderIndex);
  }

  public void reassignReward(UUID targetRewardId) {
    if (targetRewardId == null) {
      throw new DomainValidationException("Recompensa de destino inválida para a fila.");
    }
    this.rewardId = targetRewardId;
  }

  @Override
  public String ownershipDeniedMessage() {
    return "Você não tem permissão para gerenciar este item da fila.";
  }

  public UUID getId() {
    return id;
  }

  @Override
  public UUID getUserId() {
    return userId;
  }

  public UUID getRewardId() {
    return rewardId;
  }

  public String getTitle() {
    return title;
  }

  public Optional<String> getUrl() {
    return Optional.ofNullable(url);
  }

  public boolean isCompleted() {
    return completed;
  }

  public boolean isTrackTime() {
    return trackTime;
  }

  public void setTrackTime(boolean trackTime) {
    this.trackTime = trackTime;
  }

  public Optional<LocalDateTime> getCompletedAt() {
    return Optional.ofNullable(completedAt);
  }

  public int getOrderIndex() {
    return orderIndex;
  }

  public LocalDateTime getCreatedAt() {
    return createdAt;
  }
}
