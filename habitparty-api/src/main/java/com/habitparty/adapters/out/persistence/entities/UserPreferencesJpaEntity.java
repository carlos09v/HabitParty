package com.habitparty.adapters.out.persistence.entities;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.habitparty.core.domain.entities.user.OnboardingGuideState;
import com.habitparty.core.domain.entities.user.UserFocusPreferences;
import com.habitparty.core.domain.enums.UserExperienceMode;
import com.habitparty.core.domain.enums.UserUiStyle;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "user_preferences")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class UserPreferencesJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "user_id")
  private UUID id;

  @OneToOne(fetch = FetchType.LAZY)
  @MapsId
  @JoinColumn(name = "user_id")
  private UserJpaEntity user;

  @Builder.Default
  @Column(name = "theme", nullable = false, length = 40, columnDefinition = "varchar(40) default 'light'")
  private String theme = "light";

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "ui_style", nullable = false, length = 20, columnDefinition = "varchar(20) default 'CLEAN'")
  private UserUiStyle uiStyle = UserUiStyle.CLEAN;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "experience_mode", nullable = false, length = 30, columnDefinition = "varchar(30) default 'PRODUCTIVITY'")
  private UserExperienceMode experienceMode = UserExperienceMode.PRODUCTIVITY;

  @Column(name = "usage_mode", length = 20)
  private String usageMode;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "primary_goals")
  private List<String> primaryGoals;

  @Column(name = "main_obstacle", length = 30)
  private String mainObstacle;

  @Column(name = "daily_focus_goal_minutes")
  private Integer dailyFocusGoalMinutes;

  @Column(name = "peak_period", length = 20)
  private String peakPeriod;

  @Column(name = "discipline_style", length = 20)
  private String disciplineStyle;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "focus_preferences")
  private UserFocusPreferences focusPreferences;

  @Builder.Default
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "onboarding_guide", nullable = false)
  private OnboardingGuideState onboardingGuide = OnboardingGuideState.INITIAL;

  @Builder.Default
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "hidden_welcome_cards", nullable = false)
  private List<String> hiddenWelcomeCards = new ArrayList<>();

  @Builder.Default
  @Column(name = "auto_upgrade_effort_on_complete", nullable = false, columnDefinition = "boolean default true")
  private boolean autoUpgradeEffortOnComplete = true;

  @Version
  @Setter(AccessLevel.NONE)
  @Column(name = "version", nullable = false, columnDefinition = "bigint default 0")
  private Long version;

  @Builder.Default
  @Column(name = "updated_at", nullable = false)
  private LocalDateTime updatedAt = LocalDateTime.now();
}
