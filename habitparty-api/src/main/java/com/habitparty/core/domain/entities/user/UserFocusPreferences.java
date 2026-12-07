package com.habitparty.core.domain.entities.user;

import java.util.Locale;
import java.util.Set;

/**
 * Value Object imutável com as preferências sincronizadas de Pomodoro e Áudio do usuário.
 */
public record UserFocusPreferences(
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

  public static final UserFocusPreferences DEFAULT = new UserFocusPreferences(
      5,
      15,
      4,
      false,
      false,
      true,
      true,
      true,
      0.8,
      "zen",
      false,
      "none",
      0.5);

  private static final Set<String> VALID_TIMER_SOUND_TYPES = Set.of("zen", "arcade", "digital", "harp");
  private static final Set<String> VALID_AMBIENT_SOUND_TYPES = Set.of("none", "rain", "cafe", "lofi", "fire");

  public UserFocusPreferences merge(UserFocusPreferences patch) {
    if (patch == null) {
      return this;
    }
    return new UserFocusPreferences(
        patch.shortBreakMinutes != null
            ? clampInt(patch.shortBreakMinutes, 1, 30)
            : (this.shortBreakMinutes != null ? this.shortBreakMinutes : DEFAULT.shortBreakMinutes),
        patch.longBreakMinutes != null
            ? clampInt(patch.longBreakMinutes, 5, 60)
            : (this.longBreakMinutes != null ? this.longBreakMinutes : DEFAULT.longBreakMinutes),
        patch.cyclesUntilLongBreak != null
            ? clampInt(patch.cyclesUntilLongBreak, 2, 8)
            : (this.cyclesUntilLongBreak != null ? this.cyclesUntilLongBreak : DEFAULT.cyclesUntilLongBreak),
        patch.autoStartBreak != null
            ? patch.autoStartBreak
            : (this.autoStartBreak != null ? this.autoStartBreak : DEFAULT.autoStartBreak),
        patch.autoStartNextCycle != null
            ? patch.autoStartNextCycle
            : (this.autoStartNextCycle != null ? this.autoStartNextCycle : DEFAULT.autoStartNextCycle),
        patch.pauseAmbientWithTimer != null
            ? patch.pauseAmbientWithTimer
            : (this.pauseAmbientWithTimer != null ? this.pauseAmbientWithTimer : DEFAULT.pauseAmbientWithTimer),
        patch.uiSoundsEnabled != null
            ? patch.uiSoundsEnabled
            : (this.uiSoundsEnabled != null ? this.uiSoundsEnabled : DEFAULT.uiSoundsEnabled),
        patch.timerSoundsEnabled != null
            ? patch.timerSoundsEnabled
            : (this.timerSoundsEnabled != null ? this.timerSoundsEnabled : DEFAULT.timerSoundsEnabled),
        patch.timerVolume != null
            ? clampDouble(patch.timerVolume, 0.0, 1.0)
            : (this.timerVolume != null ? this.timerVolume : DEFAULT.timerVolume),
        patch.timerSoundType != null
            ? sanitizeEnum(patch.timerSoundType, VALID_TIMER_SOUND_TYPES,
                this.timerSoundType != null ? this.timerSoundType : DEFAULT.timerSoundType)
            : (this.timerSoundType != null ? this.timerSoundType : DEFAULT.timerSoundType),
        patch.browserNotificationsEnabled != null
            ? patch.browserNotificationsEnabled
            : (this.browserNotificationsEnabled != null
                ? this.browserNotificationsEnabled
                : DEFAULT.browserNotificationsEnabled),
        patch.ambientSoundType != null
            ? sanitizeEnum(patch.ambientSoundType, VALID_AMBIENT_SOUND_TYPES,
                this.ambientSoundType != null ? this.ambientSoundType : DEFAULT.ambientSoundType)
            : (this.ambientSoundType != null ? this.ambientSoundType : DEFAULT.ambientSoundType),
        patch.ambientVolume != null
            ? clampDouble(patch.ambientVolume, 0.0, 1.0)
            : (this.ambientVolume != null ? this.ambientVolume : DEFAULT.ambientVolume));
  }

  private static int clampInt(int value, int min, int max) {
    return Math.max(min, Math.min(max, value));
  }

  private static double clampDouble(double value, double min, double max) {
    if (!Double.isFinite(value)) {
      return min;
    }
    return Math.round(Math.max(min, Math.min(max, value)) * 100.0) / 100.0;
  }

  private static String sanitizeEnum(String value, Set<String> allowed, String fallback) {
    if (value == null || value.isBlank()) {
      return fallback;
    }
    String normalized = value.trim().toLowerCase(Locale.ROOT);
    return allowed.contains(normalized) ? normalized : fallback;
  }
}
