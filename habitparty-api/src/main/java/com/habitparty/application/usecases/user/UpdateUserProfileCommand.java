package com.habitparty.application.usecases.user;

import java.time.LocalDate;
import java.util.List;

import com.habitparty.core.domain.enums.UserExperienceMode;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserUiStyle;

public record UpdateUserProfileCommand(
    String fullName,
    LocalDate birthDate,
    UserGender gender,
    UserExperienceMode experienceMode,
    String timezone,
    String theme,
    String usageMode,
    List<String> primaryGoals,
    String mainObstacle,
    Integer dailyFocusGoalMinutes,
    boolean clearDailyFocusGoal,
    String peakPeriod,
    String disciplineStyle,
    UserUiStyle uiStyle,
    Boolean autoUpgradeEffortOnComplete
) {
  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode,
      String timezone,
      String theme,
      String usageMode,
      List<String> primaryGoals,
      String mainObstacle,
      Integer dailyFocusGoalMinutes,
      boolean clearDailyFocusGoal,
      String peakPeriod,
      String disciplineStyle,
      UserUiStyle uiStyle) {
    this(fullName, birthDate, gender, experienceMode, timezone, theme, usageMode, primaryGoals, mainObstacle,
        dailyFocusGoalMinutes, clearDailyFocusGoal, peakPeriod, disciplineStyle, uiStyle, null);
  }
  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode,
      String timezone,
      String theme,
      String usageMode,
      List<String> primaryGoals,
      String mainObstacle,
      Integer dailyFocusGoalMinutes,
      boolean clearDailyFocusGoal,
      String peakPeriod,
      String disciplineStyle) {
    this(fullName, birthDate, gender, experienceMode, timezone, theme, usageMode, primaryGoals, mainObstacle,
        dailyFocusGoalMinutes, clearDailyFocusGoal, peakPeriod, disciplineStyle, null);
  }

  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode,
      String timezone,
      String theme,
      String usageMode,
      List<String> primaryGoals,
      String mainObstacle,
      Integer dailyFocusGoalMinutes,
      String peakPeriod,
      String disciplineStyle) {
    this(fullName, birthDate, gender, experienceMode, timezone, theme, usageMode, primaryGoals, mainObstacle,
        dailyFocusGoalMinutes, false, peakPeriod, disciplineStyle, null);
  }

  public UpdateUserProfileCommand(String fullName, LocalDate birthDate, UserGender gender) {
    this(fullName, birthDate, gender, null, null, null, null, null, null, null, false, null, null, null);
  }

  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode) {
    this(fullName, birthDate, gender, experienceMode, null, null, null, null, null, null, false, null, null, null);
  }

  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode,
      String timezone) {
    this(fullName, birthDate, gender, experienceMode, timezone, null, null, null, null, null, false, null, null, null);
  }

  public UpdateUserProfileCommand(
      String fullName,
      LocalDate birthDate,
      UserGender gender,
      UserExperienceMode experienceMode,
      String timezone,
      String theme) {
    this(fullName, birthDate, gender, experienceMode, timezone, theme, null, null, null, null, false, null, null, null);
  }
}
