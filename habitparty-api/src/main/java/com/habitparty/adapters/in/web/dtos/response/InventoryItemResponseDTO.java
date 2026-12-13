package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.adapters.in.web.dtos.response.showcase.ArtifactItemResponseDTO;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.achievement.Artifact;
import com.habitparty.core.domain.entities.achievement.UserArtifact;
import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record InventoryItemResponseDTO(
    UUID inventoryItemId,
    UUID rewardId,
    String rewardName,
    String rewardIcon,
    BigDecimal rewardPrice,
    RewardType rewardType,
    RewardPackageLevel rewardPackageLevel,
    InventoryItemStatus status,
    int orderIndex,
    Integer remainingMinutes,
    Integer remainingSeconds,
    List<MysteryBoxLootItem> lootItems,
    ArtifactItemResponseDTO droppedArtifact,
    UUID selectedQueueItemId,
    String selectedQueueTitle,
    String selectedQueueUrl
) {
  public static InventoryItemResponseDTO fromDomain(InventoryItem domain) {
    return fromDomain(domain, null, null);
  }

  public static InventoryItemResponseDTO fromDomain(
      InventoryItem domain,
      Artifact droppedArtifact,
      UserArtifact droppedUserArtifact) {
    return new InventoryItemResponseDTO(
        domain.getId(),
        domain.getRewardId(),
        domain.getNameSnapshot(),
        domain.getIconSnapshot().orElse(null),
        domain.getPriceSnapshot(),
        domain.getRewardTypeSnapshot(),
        domain.getPackageLevelSnapshot().orElse(null),
        domain.getStatus(),
        domain.getOrderIndex(),
        domain.getRemainingMinutes().orElse(null),
        domain.getRemainingSeconds().orElse(null),
        domain.getLootItemsSnapshot(),
        ArtifactItemResponseDTO.fromDrop(droppedArtifact, droppedUserArtifact),
        domain.getSelectedQueueItemId().orElse(null),
        domain.getSelectedQueueTitle().orElse(null),
        domain.getSelectedQueueUrl().orElse(null)
    );
  }
}