package com.habitparty.adapters.in.web.dtos.response;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record RewardQueueItemResponseDTO(
    UUID id,
    UUID rewardId,
    String title,
    String url,
    boolean completed,
    boolean trackTime,
    Long trackedSeconds,
    OffsetDateTime completedAt,
    int orderIndex,
    OffsetDateTime createdAt
) {
  public static RewardQueueItemResponseDTO fromDomain(RewardQueueItem item, ZoneId userZone) {
    return fromDomain(item, userZone, 0L);
  }

  public static RewardQueueItemResponseDTO fromDomain(
      RewardQueueItem item,
      ZoneId userZone,
      long trackedSeconds) {
    Long normalizedTrackedSeconds = (item.isTrackTime() || trackedSeconds > 0L)
        ? Math.max(0L, trackedSeconds)
        : null;
    return new RewardQueueItemResponseDTO(
        item.getId(),
        item.getRewardId(),
        item.getTitle(),
        item.getUrl().orElse(null),
        item.isCompleted(),
        item.isTrackTime(),
        normalizedTrackedSeconds,
        item.getCompletedAt().map(at -> UtcDateTimeMapper.toUserOffsetDateTime(at, userZone)).orElse(null),
        item.getOrderIndex(),
        UtcDateTimeMapper.toUserOffsetDateTime(item.getCreatedAt(), userZone));
  }
}
