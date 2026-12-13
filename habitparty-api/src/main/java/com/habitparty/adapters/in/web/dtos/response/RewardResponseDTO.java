package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.DebtInterestPolicy;
import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

@JsonInclude(JsonInclude.Include.NON_NULL) // <-- Esconde do JSON tudo que for 'null'
public record RewardResponseDTO(
    UUID id,
    UUID userId,
    String name,
    int orderIndex,
    String icon,
    BigDecimal price,
    List<String> tags,
    RewardType type,
    String description,
    RewardCategory category,
    RewardPackageLevel packageLevel,
    Integer baseDurationMinutes,
    List<MysteryBoxLootItem> lootItems,
    DebtReferenceProfile debtReferenceProfile,
    Boolean hardcoreModeEnabled,
    DebtInterestResponseDTO debtInterest,
    OffsetDateTime createdAt,
    List<RewardQueueItemResponseDTO> queueItems
) {
  public static RewardResponseDTO fromDomain(Reward reward) {
    ZoneId defaultZone = ZoneId.of(User.DEFAULT_TIMEZONE);
    return fromDomain(reward, LocalDate.now(defaultZone), defaultZone, null);
  }

  public static RewardResponseDTO fromDomain(Reward reward, LocalDate userToday) {
    return fromDomain(reward, userToday, ZoneOffset.UTC, null);
  }

  public static RewardResponseDTO fromDomain(Reward reward, LocalDate userToday, ZoneId userZone) {
    return fromDomain(reward, userToday, userZone, null);
  }

  public static RewardResponseDTO fromDomain(
      Reward reward,
      LocalDate userToday,
      ZoneId userZone,
      List<RewardQueueItemResponseDTO> queueItems) {
    DebtInterestPolicy.DebtInterestSnapshot debtSnapshot =
        DebtInterestPolicy.calculate(reward, userToday).orElse(null);
    BigDecimal effectivePrice = debtSnapshot != null ? debtSnapshot.effectivePrice() : reward.getPrice();
    Boolean hardcoreFlag = reward.isDebt() ? reward.isHardcoreModeEnabled() : null;
    OffsetDateTime createdAt =
        UtcDateTimeMapper.toUserOffsetDateTime(reward.getCreatedAt().orElse(null), userZone);
    List<RewardQueueItemResponseDTO> safeQueueItems =
        (queueItems != null && !queueItems.isEmpty()) ? queueItems : null;

    return new RewardResponseDTO(
        reward.getId(),
        reward.getUserId(),
        reward.getName(),
        reward.getOrder_index(),
        reward.getIcon().orElse(null),
        effectivePrice,
        reward.getTags(),
        reward.getType(),
        reward.getDescription().orElse(null),
        reward.getCategory().orElse(null),
        reward.getPackageLevel().orElse(null),
        reward.getBaseDurationMinutes().orElse(null),
        reward.getLootItems(),
        reward.getDebtReferenceProfile().orElse(null),
        hardcoreFlag,
        DebtInterestResponseDTO.fromSnapshot(debtSnapshot),
        createdAt,
        safeQueueItems
    );
  }
}
