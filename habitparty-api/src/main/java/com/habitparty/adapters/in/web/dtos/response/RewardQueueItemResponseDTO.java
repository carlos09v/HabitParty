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
    OffsetDateTime completedAt,
    int orderIndex,
    OffsetDateTime createdAt
) {
  public static RewardQueueItemResponseDTO fromDomain(RewardQueueItem item, ZoneId userZone) {
    return new RewardQueueItemResponseDTO(
        item.getId(),
        item.getRewardId(),
        item.getTitle(),
        item.getUrl().orElse(null),
        item.isCompleted(),
        item.getCompletedAt().map(at -> UtcDateTimeMapper.toUserOffsetDateTime(at, userZone)).orElse(null),
        item.getOrderIndex(),
        UtcDateTimeMapper.toUserOffsetDateTime(item.getCreatedAt(), userZone));
  }
}
