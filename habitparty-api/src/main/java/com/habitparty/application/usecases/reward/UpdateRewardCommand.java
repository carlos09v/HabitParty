package com.habitparty.application.usecases.reward;

import java.math.BigDecimal;
import java.util.List;

import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

public record UpdateRewardCommand(
    String name,
    String icon,
    String description,
    BigDecimal price,
    RewardCategory category,
    List<String> tags,
    RewardType type,
    RewardPackageLevel packageLevel,
    Integer baseDurationMinutes,
    List<MysteryBoxLootItem> lootItems,
    DebtReferenceProfile debtReferenceProfile,
    Boolean hardcoreModeEnabled
) {
  public UpdateRewardCommand(
      String name,
      String icon,
      String description,
      BigDecimal price,
      RewardCategory category,
      List<String> tags,
      RewardType type,
      RewardPackageLevel packageLevel,
      Integer baseDurationMinutes) {
    this(name, icon, description, price, category, tags, type, packageLevel, baseDurationMinutes, null, null, null);
  }

  public UpdateRewardCommand(
      String name,
      String icon,
      String description,
      BigDecimal price,
      RewardCategory category,
      List<String> tags,
      RewardType type,
      RewardPackageLevel packageLevel,
      Integer baseDurationMinutes,
      List<MysteryBoxLootItem> lootItems) {
    this(name, icon, description, price, category, tags, type, packageLevel, baseDurationMinutes, lootItems, null, null);
  }

  public UpdateRewardCommand(
      String name,
      String icon,
      String description,
      BigDecimal price,
      RewardCategory category,
      List<String> tags,
      RewardType type,
      RewardPackageLevel packageLevel,
      Integer baseDurationMinutes,
      List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile) {
    this(name, icon, description, price, category, tags, type, packageLevel, baseDurationMinutes, lootItems,
        debtReferenceProfile, null);
  }
}
