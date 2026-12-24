package com.habitparty.support;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserUiStyle;

/**
 * Builder fluente para instâncias reais de {@link User} em testes unitários e de integração.
 */
public final class UserTestBuilder {

  private UUID id = UUID.randomUUID();
  private UserRole role = UserRole.USER;
  private boolean premium = false;
  private boolean founder = false;
  private String fullName = "Test Adventurer";
  private String username;
  private String email;
  private String password = "hashed-password";
  private boolean emailVerified = true;
  private BigDecimal currentCoins = BigDecimal.ZERO;
  private BigDecimal totalCoinsEarned = BigDecimal.ZERO;
  private int totalXp = 0;
  private LocalDate birthDate = LocalDate.of(1996, 4, 15);
  private UserGender gender = UserGender.PREFER_NOT_TO_SAY;
  private String timezone = "UTC";
  private UserUiStyle uiStyle = UserUiStyle.CLEAN;
  private LocalDateTime createdAt = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC);
  private LocalDate lastDailyResetDate;
  private Instant nextDailyResetAt;
  private Clock clock = TestClock.fixedUtc();

  private UserTestBuilder() {
  }

  public static UserTestBuilder aUser() {
    return new UserTestBuilder();
  }

  public UserTestBuilder withId(UUID id) {
    this.id = id;
    return this;
  }

  public UserTestBuilder withRole(UserRole role) {
    this.role = role;
    return this;
  }

  public UserTestBuilder withPremium(boolean premium) {
    this.premium = premium;
    return this;
  }

  public UserTestBuilder withFounder(boolean founder) {
    this.founder = founder;
    return this;
  }

  public UserTestBuilder withFullName(String fullName) {
    this.fullName = fullName;
    return this;
  }

  public UserTestBuilder withUsername(String username) {
    this.username = username;
    return this;
  }

  public UserTestBuilder withEmail(String email) {
    this.email = email;
    return this;
  }

  public UserTestBuilder withPassword(String password) {
    this.password = password;
    return this;
  }

  public UserTestBuilder withEmailVerified(boolean emailVerified) {
    this.emailVerified = emailVerified;
    return this;
  }

  public UserTestBuilder withCoins(BigDecimal currentCoins) {
    this.currentCoins = currentCoins;
    return this;
  }

  public UserTestBuilder withTotalCoinsEarned(BigDecimal totalCoinsEarned) {
    this.totalCoinsEarned = totalCoinsEarned;
    return this;
  }

  public UserTestBuilder withXp(int totalXp) {
    this.totalXp = totalXp;
    return this;
  }

  public UserTestBuilder withBirthDate(LocalDate birthDate) {
    this.birthDate = birthDate;
    return this;
  }

  public UserTestBuilder withGender(UserGender gender) {
    this.gender = gender;
    return this;
  }

  public UserTestBuilder withTimezone(String timezone) {
    this.timezone = timezone;
    return this;
  }

  public UserTestBuilder withUiStyle(UserUiStyle uiStyle) {
    this.uiStyle = uiStyle;
    return this;
  }

  public UserTestBuilder withCreatedAt(LocalDateTime createdAt) {
    this.createdAt = createdAt;
    return this;
  }

  public UserTestBuilder withLastDailyResetDate(LocalDate lastDailyResetDate) {
    this.lastDailyResetDate = lastDailyResetDate;
    return this;
  }

  public UserTestBuilder withNextDailyResetAt(Instant nextDailyResetAt) {
    this.nextDailyResetAt = nextDailyResetAt;
    return this;
  }

  public UserTestBuilder withClock(Clock clock) {
    this.clock = clock;
    return this;
  }

  public User build() {
    String suffix = id.toString().replace("-", "").substring(0, 10);
    String resolvedUsername = username != null ? username : "user_" + suffix;
    String resolvedEmail = email != null ? email : resolvedUsername + "@habitparty.test";

    User user = new User(
        id,
        role,
        premium,
        fullName,
        resolvedUsername,
        resolvedEmail,
        password,
        currentCoins,
        totalCoinsEarned,
        birthDate,
        null,
        gender,
        totalXp,
        0,
        0,
        createdAt);
    user.setEmailVerified(emailVerified);
    if (emailVerified) {
      user.setEmailVerifiedAt(createdAt);
    }
    user.setUiStyle(uiStyle);
    if (timezone != null) {
      user.initializeTimezone(timezone, clock);
    } else {
      user.setTimezone(null);
    }
    if (lastDailyResetDate != null) {
      user.setLastDailyResetDate(lastDailyResetDate);
    }
    if (nextDailyResetAt != null) {
      user.setNextDailyResetAt(nextDailyResetAt);
    }
    if (founder) {
      user.getSubscription().setFounder(true);
    }
    if (premium) {
      user.getSubscription().syncActiveSubscription(
          "cus_" + suffix, "sub_" + suffix, createdAt.plusDays(30), false);
    } else {
      user.getSubscription().setSubscriptionStatus(SubscriptionStatus.FREE);
    }
    return user;
  }
}
