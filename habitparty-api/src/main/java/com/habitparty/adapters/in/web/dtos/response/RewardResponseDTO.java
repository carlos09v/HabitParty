package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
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
    DebtInterestResponseDTO debtInterest
) {
  public static RewardResponseDTO fromDomain(Reward reward) {
    return fromDomain(reward, LocalDate.now(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  public static RewardResponseDTO fromDomain(Reward reward, LocalDate userToday) {
    DebtInterestPolicy.DebtInterestSnapshot debtSnapshot =
        DebtInterestPolicy.calculate(reward, userToday).orElse(null);
    BigDecimal effectivePrice = debtSnapshot != null ? debtSnapshot.effectivePrice() : reward.getPrice();
    Boolean hardcoreFlag = reward.isDebt() ? reward.isHardcoreModeEnabled() : null;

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
        DebtInterestResponseDTO.fromSnapshot(debtSnapshot)
    );
  }
}
