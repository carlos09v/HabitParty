package com.habitparty.core.domain.entities;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserUiStyle;
import com.habitparty.core.exceptions.DomainValidationException;

class UserUiStyleDomainTest {

  private User createUser(boolean isPremium) {
    return new User(
        UUID.randomUUID(),
        UserRole.USER,
        isPremium,
        "Aventureiro",
        "aventureiro",
        "aventureiro@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1998, 5, 20),
        null,
        UserGender.PREFER_NOT_TO_SAY,
        0,
        0,
        0,
        LocalDateTime.of(2026, 1, 1, 12, 0));
  }

  @Test
  @DisplayName("Usuário deve iniciar com estilo visual padrão CLEAN")
  void defaultUiStyleShouldBeClean() {
    User user = createUser(false);

    assertEquals(UserUiStyle.CLEAN, user.getUiStyle());
  }

  @Test
  @DisplayName("Usuário gratuito ou Premium pode alternar livremente entre CLEAN e COLORFUL")
  void anyUserCanToggleBetweenCleanAndColorful() {
    User freeUser = createUser(false);
    freeUser.updateUiStyle(UserUiStyle.COLORFUL);
    assertEquals(UserUiStyle.COLORFUL, freeUser.getUiStyle());

    freeUser.updateUiStyle(UserUiStyle.CLEAN);
    assertEquals(UserUiStyle.CLEAN, freeUser.getUiStyle());
  }

  @Test
  @DisplayName("Deve rejeitar uiStyle nulo com DomainValidationException")
  void shouldRejectNullUiStyle() {
    User user = createUser(true);

    assertThrows(DomainValidationException.class, () -> user.updateUiStyle(null));
  }

  @Test
  @DisplayName("fromStringOrDefault deve normalizar valores e usar CLEAN como fallback seguro")
  void fromStringOrDefaultShouldNormalizeAndFallbackToClean() {
    assertEquals(UserUiStyle.COLORFUL, UserUiStyle.fromStringOrDefault("colorful"));
    assertEquals(UserUiStyle.COLORFUL, UserUiStyle.fromStringOrDefault(" COLORFUL "));
    assertEquals(UserUiStyle.CLEAN, UserUiStyle.fromStringOrDefault("clean"));
    assertEquals(UserUiStyle.CLEAN, UserUiStyle.fromStringOrDefault("unknown"));
    assertEquals(UserUiStyle.CLEAN, UserUiStyle.fromStringOrDefault(null));
  }
}
