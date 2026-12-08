package com.habitparty.adapters.in.web.dtos.response;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import com.habitparty.core.domain.entities.user.OnboardingGuideState;

public record OnboardingGuideResponseDTO(
    boolean dismissed,
    boolean collapsed,
    List<String> completedSteps,
    OffsetDateTime completedAt,
    OffsetDateTime resetAt) {

  public static OnboardingGuideResponseDTO fromDomain(OnboardingGuideState state) {
    OnboardingGuideState safe = OnboardingGuideState.safeOf(state);
    return new OnboardingGuideResponseDTO(
        safe.dismissed(),
        safe.collapsed(),
        safe.completedSteps(),
        parseUtcTimestamp(safe.completedAt()),
        parseUtcTimestamp(safe.resetAt()));
  }

  private static OffsetDateTime parseUtcTimestamp(String raw) {
    if (raw == null || raw.isBlank()) {
      return null;
    }
    try {
      return Instant.parse(raw).atOffset(ZoneOffset.UTC);
    } catch (Exception ignored) {
      return null;
    }
  }
}
