package com.habitparty.adapters.in.web.dtos.response;

import com.habitparty.core.domain.entities.user.UserFocusPreferences;

public record UserFocusPreferencesResponseDTO(
    Integer shortBreakMinutes,
    Integer longBreakMinutes,
    Integer cyclesUntilLongBreak,
    Boolean autoStartBreak,
    Boolean autoStartNextCycle,
    Boolean pauseAmbientWithTimer,
    Boolean uiSoundsEnabled,
    Boolean timerSoundsEnabled,
    Double timerVolume,
    String timerSoundType,
    Boolean browserNotificationsEnabled,
    String ambientSoundType,
    Double ambientVolume) {

  public static UserFocusPreferencesResponseDTO fromDomain(UserFocusPreferences prefs) {
    if (prefs == null) {
      return null;
    }
    return new UserFocusPreferencesResponseDTO(
        prefs.shortBreakMinutes(),
        prefs.longBreakMinutes(),
        prefs.cyclesUntilLongBreak(),
        prefs.autoStartBreak(),
        prefs.autoStartNextCycle(),
        prefs.pauseAmbientWithTimer(),
        prefs.uiSoundsEnabled(),
        prefs.timerSoundsEnabled(),
        prefs.timerVolume(),
        prefs.timerSoundType(),
        prefs.browserNotificationsEnabled(),
        prefs.ambientSoundType(),
        prefs.ambientVolume());
  }
}
