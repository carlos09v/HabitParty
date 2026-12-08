package com.habitparty.core.domain.entities.user;

import java.util.Locale;

import com.habitparty.core.exceptions.DomainValidationException;

/**
 * Etapas obrigatórias do guia inicial exibido na Dashboard para contas recém-criadas.
 */
public enum OnboardingGuideStep {
  COMPLETE_FIRST_TASK,
  COMPLETE_FIRST_FOCUS,
  CREATE_FIRST_REWARD,
  EXPLORE_KANBAN;

  public static final int TOTAL_REQUIRED_STEPS = values().length;

  public static OnboardingGuideStep fromValue(String raw) {
    if (raw == null || raw.isBlank()) {
      throw new DomainValidationException("Etapa do guia inicial inválida.");
    }
    try {
      return OnboardingGuideStep.valueOf(raw.trim().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      throw new DomainValidationException("Etapa do guia inicial inválida: " + raw);
    }
  }
}
