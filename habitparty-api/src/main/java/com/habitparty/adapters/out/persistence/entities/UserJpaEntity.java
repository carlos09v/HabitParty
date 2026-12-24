package com.habitparty.adapters.out.persistence.entities;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.habitparty.core.domain.enums.FriendRequestPolicy;
import com.habitparty.core.domain.enums.PrivacyLevel;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "users")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class UserJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "user_id")
  private UUID id;

  @Enumerated(EnumType.STRING)
  @Column(name = "role", nullable = false)
  private UserRole role;

  @Column(nullable = false, length = 150, name = "full_name")
  private String fullName;

  @ToString.Include
  @Column(unique = true, nullable = false)
  private String username;

  @Column(unique = true, nullable = false)
  private String email;

  @Column(nullable = false)
  private String password;

  @Builder.Default
  @Column(name = "has_password", nullable = false, columnDefinition = "boolean default true")
  private boolean hasPassword = true;

  @Builder.Default
  @Column(name = "email_verified", nullable = false, columnDefinition = "boolean default false")
  private boolean emailVerified = false;

  @Column(name = "email_verified_at")
  private LocalDateTime emailVerifiedAt;

  @Column(name = "profile_photo_url")
  private String profilePhotoUrl;

  @Column(name = "bio", length = 160)
  private String bio;

  @Builder.Default
  @Column(name = "avatar_frame", nullable = false, length = 40, columnDefinition = "varchar(40) default 'none'")
  private String avatarFrame = "none";

  @Column(name = "equipped_title", length = 60)
  private String equippedTitle;

  @Column(name = "avatar_preset", length = 40)
  private String avatarPreset;

  @Column(name = "birth_date", nullable = true)
  private LocalDate birthDate;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private UserGender gender;

  @Builder.Default
  @Column(name = "timezone", nullable = false, length = 64, columnDefinition = "varchar(64) default 'America/Sao_Paulo'")
  private String timezone = "America/Sao_Paulo";

  @Column(name = "timezone_updated_at")
  private Instant timezoneUpdatedAt;

  @Column(name = "last_daily_reset_date")
  private LocalDate lastDailyResetDate;

  @Column(name = "next_daily_reset_at")
  private Instant nextDailyResetAt;

  @Builder.Default
  @Column(name = "token_version", nullable = false, columnDefinition = "int default 0")
  private int tokenVersion = 0;

  @Column(name = "created_at", nullable = false, updatable = false)
  @CreationTimestamp
  private LocalDateTime createdAt;

  @Column(name = "friend_code", nullable = false, unique = true, length = 12)
  private String friendCode;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "profile_visibility", nullable = false, length = 20)
  private PrivacyLevel profileVisibility = PrivacyLevel.PUBLIC;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "stats_visibility", nullable = false, length = 20)
  private PrivacyLevel statsVisibility = PrivacyLevel.PUBLIC;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "achievements_visibility", nullable = false, length = 20)
  private PrivacyLevel achievementsVisibility = PrivacyLevel.PUBLIC;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "friend_request_policy", nullable = false, length = 25)
  private FriendRequestPolicy friendRequestPolicy = FriendRequestPolicy.EVERYONE;

  @OneToOne(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
  private UserPreferencesJpaEntity preferences;

  @OneToOne(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
  private UserStatsJpaEntity stats;

  @OneToOne(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
  private UserSubscriptionJpaEntity subscription;
}
