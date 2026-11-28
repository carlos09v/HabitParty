package com.habitparty.core.domain.enums;

import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Fonte única de verdade para categorias de recompensa/dívida persistidas em
 * {@code transaction_history.reward_category_snapshot}, utilizadas nos filtros do histórico e exportação CSV.
 */
public final class RewardHistoryCategory {
  public static final String ENTERTAINMENT = RewardCategory.ENTERTAINMENT.name();
  public static final String CONSTRUCTIVE = DebtReferenceProfile.CONSTRUCTIVE.name();
  public static final String HOBBIES = RewardCategory.HOBBIES.name();
  public static final String DEVELOPMENT = RewardCategory.DEVELOPMENT.name();
  public static final String WELLNESS = RewardCategory.WELLNESS.name();
  public static final String SHOPPING = RewardCategory.SHOPPING.name();
  public static final String LUCK = RewardCategory.LUCK.name();

  public static final List<String> CONSTRUCTIVE_GROUP = List.of(
      CONSTRUCTIVE,
      HOBBIES,
      DEVELOPMENT,
      WELLNESS);

  public static final Set<String> ALLOWED_FILTERS = Set.of(
      ENTERTAINMENT,
      CONSTRUCTIVE,
      HOBBIES,
      DEVELOPMENT,
      WELLNESS,
      SHOPPING,
      LUCK);

  private RewardHistoryCategory() {}

  public static String normalizeFilter(String rawCategory) {
    if (rawCategory == null || rawCategory.isBlank()) {
      return null;
    }
    String upper = rawCategory.trim().toUpperCase(Locale.ROOT);
    return ALLOWED_FILTERS.contains(upper) ? upper : null;
  }

  public static boolean isConstructiveGroup(String normalizedCategory) {
    return CONSTRUCTIVE.equals(normalizedCategory);
  }
}
