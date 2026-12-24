package com.habitparty.application.usecases.user;

import java.time.Clock;
import java.time.ZoneId;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.user.EffectiveStreakResolver.UserWithEffectiveStreak;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.user.UserFocusPreferences;
import com.habitparty.core.domain.enums.UserUiStyle;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class UpdateUserProfileUseCase {
  private final UserRepository port;
  private final EffectiveStreakResolver effectiveStreakResolver;
  private final Clock clock;
  private com.habitparty.application.usecases.task.DailyResetUseCase dailyResetUseCase;
  private TransactionOperations transactionOperations;

  @Autowired
  public UpdateUserProfileUseCase(
      UserRepository port,
      EffectiveStreakResolver effectiveStreakResolver,
      Clock clock) {
    this.port = port;
    this.effectiveStreakResolver = effectiveStreakResolver != null
        ? effectiveStreakResolver
        : new EffectiveStreakResolver(null);
    this.clock = clock != null ? clock : Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE));
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  @Autowired(required = false)
  public void setDailyResetUseCase(com.habitparty.application.usecases.task.DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  public UpdateUserProfileUseCase(
      UserRepository port,
      EffectiveStreakResolver effectiveStreakResolver) {
    this(port, effectiveStreakResolver, Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  public UpdateUserProfileUseCase(UserRepository port) {
    this(port, new EffectiveStreakResolver(null), Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  private User findUserForUpdateOrThrow(UUID userIdLogado) {
    return port.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
  }

  private <T> T executeInTransaction(Supplier<T> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }

  public User execute(UUID userIdLogado, UpdateUserProfileCommand command) {
    boolean isTimezoneRequested = command.timezone() != null && !command.timezone().isBlank();
    // Mantém resetUserIfDue (REQUIRES_NEW) estritamente fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null && isTimezoneRequested) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }

    record ProfileUpdateOutcome(User savedUser, boolean timezoneChanged) {}

    ProfileUpdateOutcome outcome = executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      String previousTimezone = user.getTimezone();
      boolean timezoneChanged = false;

      if (isTimezoneRequested) {
        user.changeTimezone(command.timezone(), clock);
        timezoneChanged = !User.areTimezonesEquivalent(previousTimezone, user.getTimezone());
      }

      user.updateProfile(
          command.fullName() != null ? command.fullName() : user.getFullName(),
          command.birthDate() != null ? command.birthDate() : user.getBirthDate(),
          command.gender() != null ? command.gender() : user.getGender(),
          user.resolveLocalDate(clock)
      );

      if (command.experienceMode() != null) {
        user.updateExperienceMode(command.experienceMode());
      }

      if (command.theme() != null && !command.theme().isBlank()) {
        user.updateTheme(command.theme());
      }

      if (command.uiStyle() != null) {
        user.updateUiStyle(command.uiStyle());
      }

      if (command.autoUpgradeEffortOnComplete() != null) {
        user.updateAutoUpgradeEffortOnComplete(command.autoUpgradeEffortOnComplete());
      }

      user.updateOnboardingPreferences(
          command.usageMode(),
          command.primaryGoals(),
          command.mainObstacle(),
          command.dailyFocusGoalMinutes(),
          command.clearDailyFocusGoal(),
          command.peakPeriod(),
          command.disciplineStyle()
      );

      return new ProfileUpdateOutcome(port.save(user), timezoneChanged);
    });

    if (dailyResetUseCase != null && outcome.timezoneChanged()) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
      return port.findById(userIdLogado).orElse(outcome.savedUser());
    }
    return outcome.savedUser();
  }

  public UserWithEffectiveStreak executeWithEffectiveStreak(
      UUID userIdLogado, UpdateUserProfileCommand command) {
    return effectiveStreakResolver.wrap(execute(userIdLogado, command));
  }

  public User updateTheme(UUID userIdLogado, String theme) {
    return executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      user.updateTheme(theme);
      return port.save(user);
    });
  }

  public UserWithEffectiveStreak updateThemeWithEffectiveStreak(UUID userIdLogado, String theme) {
    return effectiveStreakResolver.wrap(updateTheme(userIdLogado, theme));
  }

  public User updateUiStyle(UUID userIdLogado, UserUiStyle uiStyle) {
    return executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      if (uiStyle != null && uiStyle.equals(user.getUiStyle())) {
        return user;
      }
      user.updateUiStyle(uiStyle);
      return port.save(user);
    });
  }

  public UserWithEffectiveStreak updateUiStyleWithEffectiveStreak(UUID userIdLogado, UserUiStyle uiStyle) {
    return effectiveStreakResolver.wrap(updateUiStyle(userIdLogado, uiStyle));
  }

  public User updateFocusPreferences(UUID userIdLogado, UserFocusPreferences patch) {
    return executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      user.updateFocusPreferences(patch);
      return port.save(user);
    });
  }

  public UserWithEffectiveStreak updateFocusPreferencesWithEffectiveStreak(
      UUID userIdLogado, UserFocusPreferences patch) {
    return effectiveStreakResolver.wrap(updateFocusPreferences(userIdLogado, patch));
  }

  public User updateOnboardingGuide(
      UUID userIdLogado,
      String completeStep,
      Boolean collapsed,
      Boolean dismissed,
      Boolean reset) {
    return executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      var previous = user.getOnboardingGuide();
      user.updateOnboardingGuide(completeStep, collapsed, dismissed, reset, clock);
      if (previous.equals(user.getOnboardingGuide())) {
        return user;
      }
      return port.save(user);
    });
  }

  public UserWithEffectiveStreak updateOnboardingGuideWithEffectiveStreak(
      UUID userIdLogado,
      String completeStep,
      Boolean collapsed,
      Boolean dismissed,
      Boolean reset) {
    return effectiveStreakResolver.wrap(
        updateOnboardingGuide(userIdLogado, completeStep, collapsed, dismissed, reset));
  }

  public User updateHiddenWelcomeCards(UUID userIdLogado, java.util.List<String> hiddenWelcomeCards) {
    return executeInTransaction(() -> {
      User user = findUserForUpdateOrThrow(userIdLogado);
      var previous = user.getHiddenWelcomeCards();
      user.updateHiddenWelcomeCards(hiddenWelcomeCards);
      if (previous.equals(user.getHiddenWelcomeCards())) {
        return user;
      }
      return port.save(user);
    });
  }

  public UserWithEffectiveStreak updateHiddenWelcomeCardsWithEffectiveStreak(
      UUID userIdLogado, java.util.List<String> hiddenWelcomeCards) {
    return effectiveStreakResolver.wrap(updateHiddenWelcomeCards(userIdLogado, hiddenWelcomeCards));
  }
}
