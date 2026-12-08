package com.habitparty.core.domain.entities.user;

import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Value Object imutável que representa o estado persistido do guia "Primeiros Passos" na Dashboard.
 * Usa timestamps ISO-8601 UTC como string para serialização JSONB portável em qualquer mapper.
 */
public record OnboardingGuideState(
    boolean dismissed,
    boolean collapsed,
    List<String> completedSteps,
    String completedAt,
    String resetAt) {

  public static final OnboardingGuideState INITIAL =
      new OnboardingGuideState(false, false, List.of(), null, null);

  private static final List<String> CANONICAL_STEP_ORDER = Arrays.stream(OnboardingGuideStep.values())
      .map(Enum::name)
      .toList();

  private static final Set<String> VALID_STEP_NAMES = CANONICAL_STEP_ORDER.stream()
      .collect(Collectors.toUnmodifiableSet());

  public OnboardingGuideState {
    completedSteps = sanitizeSteps(completedSteps);
    completedAt = sanitizeIsoTimestamp(completedAt);
    resetAt = sanitizeIsoTimestamp(resetAt);
  }

  public static OnboardingGuideState safeOf(OnboardingGuideState raw) {
    return raw != null ? raw : INITIAL;
  }

  public OnboardingGuideState applyPatch(
      String completeStepRaw,
      Boolean nextCollapsed,
      Boolean nextDismissed,
      Boolean reset,
      Instant now) {
    Instant effectiveNow = now != null ? now : Instant.now();

    if (Boolean.TRUE.equals(reset)) {
      return new OnboardingGuideState(false, false, List.of(), null, effectiveNow.toString());
    }

    Set<String> nextStepSet = new HashSet<>(this.completedSteps);

    if (completeStepRaw != null && !completeStepRaw.isBlank()) {
      OnboardingGuideStep step = OnboardingGuideStep.fromValue(completeStepRaw);
      nextStepSet.add(step.name());
    }

    List<String> nextSteps = CANONICAL_STEP_ORDER.stream()
        .filter(nextStepSet::contains)
        .toList();

    boolean resolvedCollapsed = nextCollapsed != null ? nextCollapsed : this.collapsed;
    boolean resolvedDismissed = nextDismissed != null ? nextDismissed : this.dismissed;
    String resolvedCompletedAt = this.completedAt;
    String resolvedResetAt = this.resetAt;

    if (this.dismissed && !resolvedDismissed && nextSteps.isEmpty() && resolvedResetAt == null) {
      resolvedResetAt = effectiveNow.toString();
    }

    if (resolvedCompletedAt == null && nextSteps.size() >= OnboardingGuideStep.TOTAL_REQUIRED_STEPS) {
      resolvedCompletedAt = effectiveNow.toString();
    }

    return new OnboardingGuideState(
        resolvedDismissed,
        resolvedCollapsed,
        nextSteps,
        resolvedCompletedAt,
        resolvedResetAt);
  }

  private static String sanitizeIsoTimestamp(String raw) {
    if (raw == null || raw.isBlank()) {
      return null;
    }
    try {
      return Instant.parse(raw.trim()).toString();
    } catch (Exception ex) {
      return null;
    }
  }

  private static List<String> sanitizeSteps(List<String> rawSteps) {
    if (rawSteps == null || rawSteps.isEmpty()) {
      return List.of();
    }
    Set<String> present = new HashSet<>();
    for (String step : rawSteps) {
      if (step == null || step.isBlank()) {
        continue;
      }
      String normalized = step.trim().toUpperCase(Locale.ROOT);
      if (VALID_STEP_NAMES.contains(normalized)) {
        present.add(normalized);
      }
    }
    if (present.isEmpty()) {
      return List.of();
    }
    return CANONICAL_STEP_ORDER.stream()
        .filter(present::contains)
        .toList();
  }
}
