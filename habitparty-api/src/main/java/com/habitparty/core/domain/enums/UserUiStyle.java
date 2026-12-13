package com.habitparty.core.domain.enums;

import java.util.Locale;

public enum UserUiStyle {
  CLEAN,
  COLORFUL;

  public static UserUiStyle fromStringOrDefault(String value) {
    if (value == null || value.isBlank()) {
      return CLEAN;
    }
    String normalized = value.trim().toUpperCase(Locale.ROOT);
    if ("COLORFUL".equals(normalized)) {
      return COLORFUL;
    }
    return CLEAN;
  }
}
