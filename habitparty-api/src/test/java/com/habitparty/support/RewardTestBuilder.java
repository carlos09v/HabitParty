package com.habitparty.support;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

/**
 * Builder fluente para instâncias reais de {@link Reward} em testes.
 */
public final class RewardTestBuilder {

  private UUID id = UUID.randomUUID();
  private UUID userId = UUID.randomUUID();
  private String name = "Recompensa Teste";
  private BigDecimal price = new BigDecimal("10.00");
  private List<String> tags = List.of();
  private RewardType type = RewardType.SINGLE_USE;
  private int orderIndex = 0;
  private String icon = "gift";
  private String description;
  private RewardCategory category = RewardCategory.ENTERTAINMENT;
  private Integer baseDurationMinutes;
  private RewardPackageLevel packageLevel = RewardPackageLevel.BASIC;
  private List<MysteryBoxLootItem> lootItems;
  private DebtReferenceProfile debtReferenceProfile;

  private RewardTestBuilder() {
  }

  public static RewardTestBuilder aReward() {
    return new RewardTestBuilder();
  }

  public static RewardTestBuilder aTimeBasedReward(int durationMinutes) {
    return new RewardTestBuilder()
        .withType(RewardType.TIME_BASED)
        .withDurationMinutes(durationMinutes)
        .withIcon("gamepad");
  }

  public static RewardTestBuilder aMysteryBox(RewardPackageLevel level) {
    return new RewardTestBuilder()
        .withName("Caixa Misteriosa")
        .withType(RewardType.MISTERY_BOX)
        .withCategory(RewardCategory.NONE)
        .withPackageLevel(level)
        .withIcon("mystery_box");
  }

  public static RewardTestBuilder aDebt() {
    return new RewardTestBuilder()
        .withName("Dívida Teste")
        .withType(RewardType.SINGLE_USE)
        .withCategory(RewardCategory.DEBT)
        .withPackageLevel(RewardPackageLevel.NONE)
        .withDebtReferenceProfile(DebtReferenceProfile.SINGLE_USE)
        .withIcon("receipt");
  }

  public RewardTestBuilder withId(UUID id) {
    this.id = id;
    return this;
  }

  public RewardTestBuilder withUserId(UUID userId) {
    this.userId = userId;
    return this;
  }

  public RewardTestBuilder withName(String name) {
    this.name = name;
    return this;
  }

  public RewardTestBuilder withPrice(BigDecimal price) {
    this.price = price;
    return this;
  }

  public RewardTestBuilder withTags(List<String> tags) {
    this.tags = tags;
    return this;
  }

  public RewardTestBuilder withType(RewardType type) {
    this.type = type;
    return this;
  }

  public RewardTestBuilder withOrderIndex(int orderIndex) {
    this.orderIndex = orderIndex;
    return this;
  }

  public RewardTestBuilder withIcon(String icon) {
    this.icon = icon;
    return this;
  }

  public RewardTestBuilder withDescription(String description) {
    this.description = description;
    return this;
  }

  public RewardTestBuilder withCategory(RewardCategory category) {
    this.category = category;
    return this;
  }

  public RewardTestBuilder withDurationMinutes(Integer baseDurationMinutes) {
    this.baseDurationMinutes = baseDurationMinutes;
    return this;
  }

  public RewardTestBuilder withPackageLevel(RewardPackageLevel packageLevel) {
    this.packageLevel = packageLevel;
    return this;
  }

  public RewardTestBuilder withLootItems(List<MysteryBoxLootItem> lootItems) {
    this.lootItems = lootItems;
    return this;
  }

  public RewardTestBuilder withDebtReferenceProfile(DebtReferenceProfile debtReferenceProfile) {
    this.debtReferenceProfile = debtReferenceProfile;
    return this;
  }

  public Reward build() {
    if (category == RewardCategory.DEBT) {
      return new Reward(
          id, userId, name, price, tags, type, orderIndex, icon, description,
          category, baseDurationMinutes, packageLevel, lootItems, debtReferenceProfile);
    }
    if (lootItems != null) {
      return new Reward(
          id, userId, name, price, tags, type, orderIndex, icon, description,
          category, baseDurationMinutes, packageLevel, lootItems);
    }
    return new Reward(
        id, userId, name, price, tags, type, orderIndex, icon, description,
        category, baseDurationMinutes, packageLevel);
  }
}
