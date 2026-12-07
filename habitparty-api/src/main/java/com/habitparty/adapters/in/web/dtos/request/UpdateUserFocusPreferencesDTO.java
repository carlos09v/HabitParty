package com.habitparty.adapters.in.web.dtos.request;

import com.habitparty.core.domain.entities.user.UserFocusPreferences;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;

public record UpdateUserFocusPreferencesDTO(
    @Min(value = 1, message = "A pausa curta deve ter pelo menos 1 minuto")
    @Max(value = 30, message = "A pausa curta não pode exceder 30 minutos")
    Integer shortBreakMinutes,

    @Min(value = 5, message = "A pausa longa deve ter pelo menos 5 minutos")
    @Max(value = 60, message = "A pausa longa não pode exceder 60 minutos")
    Integer longBreakMinutes,

    @Min(value = 2, message = "Ciclos até pausa longa devem ser entre 2 e 8")
    @Max(value = 8, message = "Ciclos até pausa longa devem ser entre 2 e 8")
    Integer cyclesUntilLongBreak,

    Boolean autoStartBreak,
    Boolean autoStartNextCycle,
    Boolean pauseAmbientWithTimer,
    Boolean uiSoundsEnabled,
    Boolean timerSoundsEnabled,

    @DecimalMin(value = "0.0", message = "Volume do alarme deve ficar entre 0 e 1")
    @DecimalMax(value = "1.0", message = "Volume do alarme deve ficar entre 0 e 1")
    Double timerVolume,

    @Pattern(regexp = "^(zen|arcade|digital|harp)$", message = "Estilo de som inválido")
    String timerSoundType,

    Boolean browserNotificationsEnabled,

    @Pattern(regexp = "^(none|rain|cafe|lofi|fire)$", message = "Som ambiente inválido")
    String ambientSoundType,

    @DecimalMin(value = "0.0", message = "Volume ambiente deve ficar entre 0 e 1")
    @DecimalMax(value = "1.0", message = "Volume ambiente deve ficar entre 0 e 1")
    Double ambientVolume) {

  public UserFocusPreferences toDomainPatch() {
    return new UserFocusPreferences(
        shortBreakMinutes,
        longBreakMinutes,
        cyclesUntilLongBreak,
        autoStartBreak,
        autoStartNextCycle,
        pauseAmbientWithTimer,
        uiSoundsEnabled,
        timerSoundsEnabled,
        timerVolume,
        timerSoundType,
        browserNotificationsEnabled,
        ambientSoundType,
        ambientVolume);
  }
}
