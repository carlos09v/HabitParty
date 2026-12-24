package com.habitparty.adapters.out.persistence.mappers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.mapstruct.Named;

import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;

/**
 * Helpers reutilizáveis pelo MapStruct para desembrulhar {@link Optional} do domínio
 * e aplicar cópias defensivas em listas persistidas via JPA.
 */
public final class MapStructOptionalSupport {

  private MapStructOptionalSupport() {}

  public static String unwrapString(Optional<String> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static UUID unwrapUuid(Optional<UUID> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static Integer unwrapInteger(Optional<Integer> value) {
    return value != null ? value.orElse(null) : null;
  }

  @Named("unwrapIntOrZero")
  public static Integer unwrapIntOrZero(Optional<Integer> value) {
    return value != null ? value.orElse(0) : 0;
  }

  public static BigDecimal unwrapBigDecimal(Optional<BigDecimal> value) {
    return value != null ? value.orElse(null) : null;
  }

  @Named("unwrapDecimalOrZero")
  public static BigDecimal unwrapDecimalOrZero(Optional<BigDecimal> value) {
    return value != null ? value.orElse(BigDecimal.ZERO) : BigDecimal.ZERO;
  }

  public static LocalDate unwrapLocalDate(Optional<LocalDate> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static LocalDateTime unwrapLocalDateTime(Optional<LocalDateTime> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static RewardPackageLevel unwrapRewardPackageLevel(Optional<RewardPackageLevel> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static RewardCategory unwrapRewardCategory(Optional<RewardCategory> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static FocusRecordType unwrapFocusRecordType(Optional<FocusRecordType> value) {
    return value != null ? value.orElse(null) : null;
  }

  public static DebtReferenceProfile unwrapDebtReferenceProfile(Optional<DebtReferenceProfile> value) {
    return value != null ? value.orElse(null) : null;
  }

  @Named("copyStringListOrEmpty")
  public static List<String> copyStringListOrEmpty(List<String> value) {
    return value != null ? new ArrayList<>(value) : new ArrayList<>();
  }

  @Named("copyLootItemsNullable")
  public static List<MysteryBoxLootItem> copyLootItemsNullable(List<MysteryBoxLootItem> value) {
    return value != null ? new ArrayList<>(value) : null;
  }
}
