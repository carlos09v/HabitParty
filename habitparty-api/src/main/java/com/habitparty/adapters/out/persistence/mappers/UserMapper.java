package com.habitparty.adapters.out.persistence.mappers;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.UserJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserPreferencesJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserStatsJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserSubscriptionJpaEntity;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserStats;
import com.habitparty.core.domain.entities.UserSubscription;
import com.habitparty.core.domain.entities.user.OnboardingGuideState;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserExperienceMode;
import com.habitparty.core.domain.enums.UserUiStyle;

@Component
public class UserMapper {

  public UserJpaEntity toEntity(User domain) {
    UserJpaEntity entity = UserJpaEntity.builder().build();
    updateEntityFromDomain(entity, domain);
    return entity;
  }

  public void updateEntityFromDomain(UserJpaEntity entity, User domain) {
    entity.setId(domain.getId());
    entity.setRole(domain.getRole());
    entity.setFullName(domain.getFullName());
    entity.setEmail(domain.getEmail());
    entity.setUsername(domain.getUsername());
    entity.setPassword(domain.getPassword());
    entity.setHasPassword(domain.hasPassword());
    entity.setEmailVerified(domain.isEmailVerified());
    entity.setEmailVerifiedAt(domain.getEmailVerifiedAt());
    entity.setGender(domain.getGender());
    entity.setTimezone(domain.getTimezone());
    entity.setTimezoneUpdatedAt(domain.getTimezoneUpdatedAt());
    entity.setLastDailyResetDate(domain.getLastDailyResetDate());
    entity.setNextDailyResetAt(domain.getNextDailyResetAt());
    entity.setTokenVersion(domain.getTokenVersion());
    entity.setFriendCode(domain.getFriendCode());
    entity.setProfileVisibility(domain.getProfileVisibility());
    entity.setStatsVisibility(domain.getStatsVisibility());
    entity.setAchievementsVisibility(domain.getAchievementsVisibility());
    entity.setFriendRequestPolicy(domain.getFriendRequestPolicy());
    entity.setBirthDate(domain.getBirthDate());
    entity.setProfilePhotoUrl(domain.getProfilePhotoUrl().orElse(null));
    entity.setBio(domain.getBio().orElse(null));
    entity.setAvatarFrame(domain.getAvatarFrame());
    entity.setEquippedTitle(domain.getEquippedTitle().orElse(null));
    entity.setAvatarPreset(domain.getAvatarPreset().orElse(null));
    if (entity.getCreatedAt() == null) {
      entity.setCreatedAt(domain.getCreatedAt() != null ? domain.getCreatedAt() : LocalDateTime.now());
    }

    // Mapeia UserPreferencesJpaEntity (1:1 PK compartilhada via @MapsId)
    // Só marca como dirty/atualiza updatedAt quando a linha é nova ou alguma preferência realmente mudou,
    // evitando UPDATE + incremento de @Version em user_preferences a cada save de stats/tarefas.
    UserPreferencesJpaEntity prefsEntity = entity.getPreferences();
    boolean isNewPrefs = prefsEntity == null;
    if (isNewPrefs) {
      prefsEntity = UserPreferencesJpaEntity.builder()
          .id(entity.getId())
          .user(entity)
          .build();
      entity.setPreferences(prefsEntity);
    } else if (prefsEntity.getUser() == null) {
      prefsEntity.setUser(entity);
    }

    String nextTheme = domain.getTheme();
    UserUiStyle nextUiStyle = domain.getUiStyle();
    UserExperienceMode nextExperienceMode = domain.getExperienceMode() != null
        ? domain.getExperienceMode()
        : UserExperienceMode.PRODUCTIVITY;
    String nextUsageMode = domain.getUsageMode();
    List<String> nextPrimaryGoals = domain.getPrimaryGoals() != null
        ? new ArrayList<>(domain.getPrimaryGoals())
        : null;
    String nextMainObstacle = domain.getMainObstacle();
    Integer nextDailyFocusGoal = domain.getDailyFocusGoalMinutes();
    String nextPeakPeriod = domain.getPeakPeriod();
    String nextDisciplineStyle = domain.getDisciplineStyle();
    var nextFocusPreferences = domain.getFocusPreferences();
    OnboardingGuideState nextOnboardingGuide = OnboardingGuideState.safeOf(domain.getOnboardingGuide());
    List<String> nextHiddenWelcomeCards = new ArrayList<>(domain.getHiddenWelcomeCards());
    boolean nextAutoUpgradeEffort = domain.isAutoUpgradeEffortOnComplete();

    boolean prefsChanged = isNewPrefs
        || !Objects.equals(prefsEntity.getTheme(), nextTheme)
        || !Objects.equals(prefsEntity.getUiStyle(), nextUiStyle)
        || !Objects.equals(prefsEntity.getExperienceMode(), nextExperienceMode)
        || !Objects.equals(prefsEntity.getUsageMode(), nextUsageMode)
        || !Objects.equals(prefsEntity.getPrimaryGoals(), nextPrimaryGoals)
        || !Objects.equals(prefsEntity.getMainObstacle(), nextMainObstacle)
        || !Objects.equals(prefsEntity.getDailyFocusGoalMinutes(), nextDailyFocusGoal)
        || !Objects.equals(prefsEntity.getPeakPeriod(), nextPeakPeriod)
        || !Objects.equals(prefsEntity.getDisciplineStyle(), nextDisciplineStyle)
        || !Objects.equals(prefsEntity.getFocusPreferences(), nextFocusPreferences)
        || !Objects.equals(prefsEntity.getOnboardingGuide(), nextOnboardingGuide)
        || !Objects.equals(prefsEntity.getHiddenWelcomeCards(), nextHiddenWelcomeCards)
        || prefsEntity.isAutoUpgradeEffortOnComplete() != nextAutoUpgradeEffort;

    if (prefsChanged) {
      prefsEntity.setTheme(nextTheme);
      prefsEntity.setUiStyle(nextUiStyle);
      prefsEntity.setExperienceMode(nextExperienceMode);
      prefsEntity.setUsageMode(nextUsageMode);
      prefsEntity.setPrimaryGoals(nextPrimaryGoals);
      prefsEntity.setMainObstacle(nextMainObstacle);
      prefsEntity.setDailyFocusGoalMinutes(nextDailyFocusGoal);
      prefsEntity.setPeakPeriod(nextPeakPeriod);
      prefsEntity.setDisciplineStyle(nextDisciplineStyle);
      prefsEntity.setFocusPreferences(nextFocusPreferences);
      prefsEntity.setOnboardingGuide(nextOnboardingGuide);
      prefsEntity.setHiddenWelcomeCards(nextHiddenWelcomeCards);
      prefsEntity.setAutoUpgradeEffortOnComplete(nextAutoUpgradeEffort);
      prefsEntity.setUpdatedAt(LocalDateTime.now());
    }

    // Mapeia UserStatsJpaEntity (1:1 PK compartilhada via @MapsId)
    UserStatsJpaEntity statsEntity = entity.getStats();
    if (statsEntity == null) {
      statsEntity = UserStatsJpaEntity.builder()
          .id(entity.getId())
          .user(entity)
          .build();
      entity.setStats(statsEntity);
    } else if (statsEntity.getUser() == null) {
      statsEntity.setUser(entity);
    }
    UserStats domainStats = domain.getStats();
    statsEntity.setCurrentCoins(domainStats != null && domainStats.getCurrentCoins() != null
        ? domainStats.getCurrentCoins()
        : BigDecimal.ZERO);
    statsEntity.setTotalGoldEarned(domainStats != null && domainStats.getTotalGoldEarned() != null
        ? domainStats.getTotalGoldEarned()
        : BigDecimal.ZERO);
    statsEntity.setTotalXp(domainStats != null ? domainStats.getTotalXp() : 0);
    statsEntity.setCurrentStreak(domainStats != null ? domainStats.getCurrentStreak() : 0);
    statsEntity.setHighestStreak(domainStats != null ? domainStats.getHighestStreak() : 0);
    statsEntity.setLastStreakDate(domainStats != null ? domainStats.getLastStreakDate() : null);
    statsEntity.setRecoverableStreak(domainStats != null ? domainStats.getRecoverableStreak() : 0);
    statsEntity.setRecoverableStreakMissedDate(domainStats != null ? domainStats.getRecoverableStreakMissedDate() : null);
    statsEntity.setRecoverableStreakExpiresOn(domainStats != null ? domainStats.getRecoverableStreakExpiresOn() : null);
    statsEntity.setLastStreakRecoveryDate(domainStats != null ? domainStats.getLastStreakRecoveryDate() : null);
    statsEntity.setLastRecoveredMissedDate(domainStats != null ? domainStats.getLastRecoveredMissedDate() : null);
    statsEntity.setTotalTasksCompleted(domainStats != null ? domainStats.getTotalTasksCompleted() : 0);
    statsEntity.setTotalHardTasksCompleted(domainStats != null ? domainStats.getTotalHardTasksCompleted() : 0);
    statsEntity.setTotalHardcoreTasksCompleted(domainStats != null ? domainStats.getTotalHardcoreTasksCompleted() : 0);
    statsEntity.setTotalFocusMinutes(domainStats != null ? domainStats.getTotalFocusMinutes() : 0);
    statsEntity.setTotalFocusSessions(domainStats != null ? domainStats.getTotalFocusSessions() : 0);
    statsEntity.setLongestFocusSessionMinutes(domainStats != null ? domainStats.getLongestFocusSessionMinutes() : 0);
    statsEntity.setTotalPomodorosCompleted(domainStats != null ? domainStats.getTotalPomodorosCompleted() : 0);
    statsEntity.setTotalRewardsRedeemed(domainStats != null ? domainStats.getTotalRewardsRedeemed() : 0);
    statsEntity.setTotalMysteryBoxesOpened(domainStats != null ? domainStats.getTotalMysteryBoxesOpened() : 0);
    statsEntity.setAchievementPoints(domainStats != null ? domainStats.getAchievementPoints() : 0);
    statsEntity.setTotalNightFocusSessions(domainStats != null ? domainStats.getTotalNightFocusSessions() : 0);
    statsEntity.setTotalEarlyFocusSessions(domainStats != null ? domainStats.getTotalEarlyFocusSessions() : 0);
    statsEntity.setTotalCouponsDepleted(domainStats != null ? domainStats.getTotalCouponsDepleted() : 0);
    statsEntity.setTotalWorkspacesCreated(domainStats != null ? domainStats.getTotalWorkspacesCreated() : 0);
    statsEntity.setTotalChecklistTasksCompleted(domainStats != null ? domainStats.getTotalChecklistTasksCompleted() : 0);
    statsEntity.setTotalOnTimeTodosCompleted(domainStats != null ? domainStats.getTotalOnTimeTodosCompleted() : 0);
    statsEntity.setTotalCleanHabitCycles(domainStats != null ? domainStats.getTotalCleanHabitCycles() : 0);
    statsEntity.setTotalActivityGoalsMet(domainStats != null ? domainStats.getTotalActivityGoalsMet() : 0);
    statsEntity.setUpdatedAt(domainStats != null && domainStats.getUpdatedAt() != null
        ? domainStats.getUpdatedAt()
        : LocalDateTime.now());

    // Mapeia UserSubscriptionJpaEntity (1:1 PK compartilhada via @MapsId)
    UserSubscriptionJpaEntity subEntity = entity.getSubscription();
    if (subEntity == null) {
      subEntity = UserSubscriptionJpaEntity.builder()
          .id(entity.getId())
          .user(entity)
          .build();
      entity.setSubscription(subEntity);
    } else if (subEntity.getUser() == null) {
      subEntity.setUser(entity);
    }
    UserSubscription domainSub = domain.getSubscription();
    // Persiste o flag bruto do domínio (rawIsPremium) para evitar sobrescrever o estado com avaliação dinâmica de relógio
    subEntity.setPremium(domainSub != null && domainSub.getRawIsPremium());
    subEntity.setFounder(domainSub != null && domainSub.isFounder());
    subEntity.setStripeCustomerId(domainSub != null ? domainSub.getStripeCustomerId() : null);
    subEntity.setStripeSubscriptionId(domainSub != null ? domainSub.getStripeSubscriptionId() : null);
    subEntity.setSubscriptionStatus(domainSub != null && domainSub.getSubscriptionStatus() != null
        ? domainSub.getSubscriptionStatus()
        : SubscriptionStatus.FREE);
    subEntity.setSubscriptionEndsAt(domainSub != null ? domainSub.getSubscriptionEndsAt() : null);
    subEntity.setPrepaidEndsAt(domainSub != null ? domainSub.getPrepaidEndsAt() : null);
    subEntity.setPrepaidDaysBonus(domainSub != null ? domainSub.getPrepaidDaysBonus() : 0);
    subEntity.setCancelAtPeriodEnd(domainSub != null && domainSub.isCancelAtPeriodEnd());
    subEntity.setLastStripeEventCreatedAt(domainSub != null ? domainSub.getLastStripeEventCreatedAt() : null);
    subEntity.setUpdatedAt(domainSub != null && domainSub.getUpdatedAt() != null
        ? domainSub.getUpdatedAt()
        : LocalDateTime.now());
  }

  public User toDomain(UserJpaEntity entity) {
    UserStatsJpaEntity s = entity.getStats();
    UserStats domainStats = (s != null)
        ? new UserStats(
            entity.getId(),
            s.getCurrentCoins(),
            s.getTotalGoldEarned(),
            s.getTotalXp(),
            s.getCurrentStreak(),
            s.getHighestStreak(),
            s.getTotalTasksCompleted(),
            s.getTotalHardTasksCompleted(),
            s.getTotalHardcoreTasksCompleted(),
            s.getTotalFocusMinutes(),
            s.getTotalFocusSessions(),
            s.getLongestFocusSessionMinutes(),
            s.getTotalPomodorosCompleted(),
            s.getTotalRewardsRedeemed(),
            s.getTotalMysteryBoxesOpened(),
            s.getAchievementPoints(),
            s.getUpdatedAt())
        : UserStats.createInitial(entity.getId());
    if (s != null) {
      domainStats.setLastStreakDate(s.getLastStreakDate());
      domainStats.setRecoverableStreak(s.getRecoverableStreak());
      domainStats.setRecoverableStreakMissedDate(s.getRecoverableStreakMissedDate());
      domainStats.setRecoverableStreakExpiresOn(s.getRecoverableStreakExpiresOn());
      domainStats.setLastStreakRecoveryDate(s.getLastStreakRecoveryDate());
      domainStats.setLastRecoveredMissedDate(s.getLastRecoveredMissedDate());
      domainStats.setTotalNightFocusSessions(s.getTotalNightFocusSessions());
      domainStats.setTotalEarlyFocusSessions(s.getTotalEarlyFocusSessions());
      domainStats.setTotalCouponsDepleted(s.getTotalCouponsDepleted());
      domainStats.setTotalWorkspacesCreated(s.getTotalWorkspacesCreated());
      domainStats.setTotalChecklistTasksCompleted(s.getTotalChecklistTasksCompleted());
      domainStats.setTotalOnTimeTodosCompleted(s.getTotalOnTimeTodosCompleted());
      domainStats.setTotalCleanHabitCycles(s.getTotalCleanHabitCycles());
      domainStats.setTotalActivityGoalsMet(s.getTotalActivityGoalsMet());
    }

    UserSubscriptionJpaEntity sub = entity.getSubscription();
    UserSubscription domainSub = (sub != null)
        ? new UserSubscription(
            entity.getId(),
            sub.isPremium(),
            sub.isFounder(),
            sub.getStripeCustomerId(),
            sub.getStripeSubscriptionId(),
            sub.getSubscriptionStatus(),
            sub.getSubscriptionEndsAt(),
            sub.getPrepaidEndsAt(),
            sub.isCancelAtPeriodEnd(),
            sub.getUpdatedAt())
        : UserSubscription.createInitial(entity.getId());
    if (sub != null) {
      domainSub.setPrepaidDaysBonus(sub.getPrepaidDaysBonus());
      domainSub.setLastStripeEventCreatedAt(sub.getLastStripeEventCreatedAt());
    }

    UserPreferencesJpaEntity prefs = entity.getPreferences();
    UserExperienceMode resolvedExperienceMode = (prefs != null && prefs.getExperienceMode() != null)
        ? prefs.getExperienceMode()
        : UserExperienceMode.PRODUCTIVITY;

    User user = new User(
        entity.getId(),
        entity.getRole(),
        entity.getFullName(),
        entity.getUsername(),
        entity.getEmail(),
        entity.getPassword(),
        entity.isEmailVerified(),
        entity.getEmailVerifiedAt(),
        entity.getBirthDate(),
        entity.getProfilePhotoUrl(),
        entity.getGender(),
        resolvedExperienceMode,
        entity.getCreatedAt(),
        domainStats,
        domainSub);
    user.setBio(entity.getBio());
    user.setHasPassword(entity.isHasPassword());
    user.setAvatarFrame(entity.getAvatarFrame());
    user.setEquippedTitle(entity.getEquippedTitle());
    user.setAvatarPreset(entity.getAvatarPreset());
    user.setTimezone(entity.getTimezone());
    user.setTimezoneUpdatedAt(entity.getTimezoneUpdatedAt());
    user.setLastDailyResetDate(entity.getLastDailyResetDate());
    user.setNextDailyResetAt(entity.getNextDailyResetAt());
    user.setTokenVersion(entity.getTokenVersion());
    user.setFriendCode(entity.getFriendCode());
    user.setProfileVisibility(entity.getProfileVisibility());
    user.setStatsVisibility(entity.getStatsVisibility());
    user.setAchievementsVisibility(entity.getAchievementsVisibility());
    user.setFriendRequestPolicy(entity.getFriendRequestPolicy());
    if (prefs != null) {
      user.setTheme(prefs.getTheme());
      user.setUiStyle(prefs.getUiStyle());
      user.setUsageMode(prefs.getUsageMode());
      user.setPrimaryGoals(prefs.getPrimaryGoals());
      user.setMainObstacle(prefs.getMainObstacle());
      user.setDailyFocusGoalMinutes(prefs.getDailyFocusGoalMinutes());
      user.setPeakPeriod(prefs.getPeakPeriod());
      user.setDisciplineStyle(prefs.getDisciplineStyle());
      user.setFocusPreferences(prefs.getFocusPreferences());
      user.setOnboardingGuide(prefs.getOnboardingGuide());
      user.setHiddenWelcomeCards(prefs.getHiddenWelcomeCards());
      user.setAutoUpgradeEffortOnComplete(prefs.isAutoUpgradeEffortOnComplete());
    }
    return user;
  }
}
