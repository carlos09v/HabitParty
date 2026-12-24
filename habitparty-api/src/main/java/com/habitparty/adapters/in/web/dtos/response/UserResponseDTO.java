package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import com.habitparty.application.usecases.user.EffectiveStreakResolver.UserWithEffectiveStreak;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOffer;
import com.habitparty.core.domain.enums.FriendRequestPolicy;
import com.habitparty.core.domain.enums.PrivacyLevel;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserExperienceMode;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserUiStyle;

public record UserResponseDTO(
        UUID id,
        boolean isPremium,
        boolean isFounder,
        boolean emailVerified,
        boolean hasPassword,
        SubscriptionStatus subscriptionStatus,
        OffsetDateTime subscriptionEndsAt,
        boolean hasActiveRecurringSubscription,
        boolean cancelAtPeriodEnd,
        UserRole role,
        String fullName,
        String username,
        UserGender gender,
        UserExperienceMode experienceMode,
        String timezone,
        Instant timezoneUpdatedAt,
        String email,
        String profilePhotoUrl,
        String bio,
        String avatarFrame,
        String equippedTitle,
        String avatarPreset,
        String theme,
        UserUiStyle uiStyle,
        LocalDate birthDate,
        OffsetDateTime createdAt,

        // Atributos Derivados (Calculados no Domínio)
        Integer age,
        String currentLevelTitle,
        String nextLevelTitle,
        int xpToNextLevel,

        // Economia e Gamificação
        BigDecimal currentCoins,
        BigDecimal totalGoldEarned,
        int totalXp,
        int currentStreak,
        int highestStreak,
        StreakRecoveryResponseDTO streakRecovery,
        int achievementPoints,
        String friendCode,
        PrivacyLevel profileVisibility,
        PrivacyLevel statsVisibility,
        PrivacyLevel achievementsVisibility,
        FriendRequestPolicy friendRequestPolicy,
        String usageMode,
        List<String> primaryGoals,
        String mainObstacle,
        Integer dailyFocusGoalMinutes,
        String peakPeriod,
        String disciplineStyle,
        UserFocusPreferencesResponseDTO focusPreferences,
        OnboardingGuideResponseDTO onboardingGuide,
        List<String> hiddenWelcomeCards,
        boolean autoUpgradeEffortOnComplete,
        boolean hasCancelableStripeSubscription) {
    public static UserResponseDTO fromDomain(User user) {
        return fromDomain(user, user.getCurrentStreak());
    }

    public static UserResponseDTO fromDomain(UserWithEffectiveStreak wrapped) {
        return fromDomain(wrapped.user(), wrapped.effectiveStreak(), wrapped.streakRecoveryOffer());
    }

    private static OffsetDateTime toUtcOffsetDateTime(LocalDateTime raw) {
        return com.habitparty.application.usecases.common.UtcDateTimeMapper.toUtcOffsetDateTime(raw);
    }

    public static UserResponseDTO fromDomain(User user, int effectiveStreak) {
        ZoneId effectiveZone = user.resolveZoneId(ZoneId.of(User.DEFAULT_TIMEZONE));
        StreakRecoveryOffer offer = user.getStats() != null
            ? user.resolveStreakRecoveryOffer(LocalDate.now(effectiveZone))
            : null;
        return fromDomain(user, effectiveStreak, offer);
    }

    public static UserResponseDTO fromDomain(User user, int effectiveStreak, StreakRecoveryOffer streakRecoveryOffer) {
        return new UserResponseDTO(
                user.getId(),
                user.isPremium(),
                user.isFounder(),
                user.isEmailVerified(),
                user.hasPassword(),
                user.getEffectiveSubscriptionStatus(),
                toUtcOffsetDateTime(user.getSubscriptionEndsAt()),
                user.hasActiveRecurringSubscription(),
                user.isCancelAtPeriodEnd(),
                user.getRole(),
                user.getFullName(),
                user.getUsername(),
                user.getGender(),
                user.getExperienceMode(),
                user.getTimezone(),
                user.getTimezoneUpdatedAt(),
                user.getEmail(),
                user.getProfilePhotoUrl().orElse(null),
                user.getBio().orElse(null),
                user.getAvatarFrame(),
                user.getEquippedTitle().orElse(null),
                user.getAvatarPreset().orElse(null),
                user.getEffectiveTheme(),
                user.getUiStyle(),
                user.getBirthDate(),
                toUtcOffsetDateTime(user.getCreatedAt()),

                user.getAge(),
                user.getCurrentLevel().getTitle(),
                user.getNextLevel().getTitle(),
                user.getXpToNextLevel(),

                user.getCurrentCoins(),
                user.getTotalGoldEarned(),
                user.getTotalXp(),
                effectiveStreak,
                user.getHighestStreak(),
                StreakRecoveryResponseDTO.fromDomain(streakRecoveryOffer),
                user.getStats() != null ? user.getStats().getAchievementPoints() : 0,
                user.getFriendCode(),
                user.getProfileVisibility(),
                user.getStatsVisibility(),
                user.getAchievementsVisibility(),
                user.getFriendRequestPolicy(),
                user.getUsageMode(),
                user.getPrimaryGoals(),
                user.getMainObstacle(),
                user.getDailyFocusGoalMinutes(),
                user.getPeakPeriod(),
                user.getDisciplineStyle(),
                UserFocusPreferencesResponseDTO.fromDomain(user.getFocusPreferences()),
                OnboardingGuideResponseDTO.fromDomain(user.getOnboardingGuide()),
                user.getHiddenWelcomeCards(),
                user.isAutoUpgradeEffortOnComplete(),
                user.hasCancelableStripeSubscription());
    }
}
