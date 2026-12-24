package com.habitparty.application.usecases.social;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.UUID;

import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.achievement.CosmeticCatalog;
import com.habitparty.core.domain.enums.FriendRequestPolicy;
import com.habitparty.core.domain.enums.PrivacyLevel;

/**
 * Projeção sanitizada de usuário para o módulo social e vitrine pública (sem email/data nascimento/PII).
 */
public record SocialUserSummary(
    UUID id,
    String fullName,
    String username,
    String profilePhotoUrl,
    String bio,
    String avatarFrame,
    String equippedTitle,
    String avatarPreset,
    boolean isPremium,
    boolean isFounder,
    boolean emailVerified,
    OffsetDateTime createdAt,
    String levelTitle,
    int totalXp,
    int currentStreak,
    int highestStreak,
    int achievementPoints,
    PrivacyLevel profileVisibility,
    PrivacyLevel statsVisibility,
    PrivacyLevel achievementsVisibility,
    FriendRequestPolicy friendRequestPolicy,
    String friendCode) {

  public static SocialUserSummary fromUserForViewer(
      User user,
      int effectiveStreak,
      SocialRelationshipStatus status) {
    boolean isSelf = status == SocialRelationshipStatus.SELF;
    boolean isFriend = status == SocialRelationshipStatus.FRIENDS;
    boolean isBlocked = status == SocialRelationshipStatus.BLOCKED
        || status == SocialRelationshipStatus.BLOCKED_BY_VIEWER;
    boolean canViewProfile = !isBlocked && isAllowed(user.getProfileVisibility(), isSelf, isFriend);
    boolean canViewStats = canViewProfile && isAllowed(user.getStatsVisibility(), isSelf, isFriend);
    boolean canViewAchievements = canViewProfile && isAllowed(user.getAchievementsVisibility(), isSelf, isFriend);
    boolean includeFriendCode = !isBlocked && (isSelf || isFriend);
    boolean maskStats = !canViewStats;

    int achPoints = user.getStats() != null ? user.getStats().getAchievementPoints() : 0;
    return new SocialUserSummary(
        user.getId(),
        canViewProfile ? user.getFullName() : null,
        user.getUsername(),
        user.getProfilePhotoUrl().orElse(null),
        canViewProfile ? user.getBio().orElse(null) : null,
        sanitizeAvatarFrame(user.getAvatarFrame(), user.isPremium()),
        canViewProfile ? user.getEquippedTitle().orElse(null) : null,
        user.getAvatarPreset().orElse(null),
        user.isPremium(),
        user.isFounder(),
        isSelf && user.isEmailVerified(),
        canViewProfile ? UtcDateTimeMapper.toUtcOffsetDateTime(user.getCreatedAt()) : null,
        maskStats ? null : user.getCurrentLevel().getTitle(),
        maskStats ? 0 : user.getTotalXp(),
        maskStats ? 0 : Math.max(0, effectiveStreak),
        maskStats ? 0 : user.getHighestStreak(),
        !canViewAchievements ? 0 : achPoints,
        user.getProfileVisibility(),
        canViewProfile ? user.getStatsVisibility() : null,
        canViewProfile ? user.getAchievementsVisibility() : null,
        canViewProfile ? user.getFriendRequestPolicy() : null,
        includeFriendCode ? user.getFriendCode() : null);
  }

  public static String sanitizeAvatarFrame(String rawFrame, boolean isPremium) {
    if (rawFrame == null || rawFrame.isBlank()) {
      return "none";
    }
    String normalized = rawFrame.trim().toLowerCase(Locale.ROOT);
    if (!isPremium && CosmeticCatalog.PREMIUM_AVATAR_FRAMES.contains(normalized)) {
      return "none";
    }
    return rawFrame;
  }

  public static boolean isAllowed(
      PrivacyLevel level,
      boolean isSelf,
      boolean isFriend) {
    if (isSelf) {
      return true;
    }
    PrivacyLevel resolved = level != null ? level : PrivacyLevel.PUBLIC;
    return switch (resolved) {
      case PUBLIC -> true;
      case FRIENDS_ONLY -> isFriend;
      case PRIVATE -> false;
    };
  }
}
