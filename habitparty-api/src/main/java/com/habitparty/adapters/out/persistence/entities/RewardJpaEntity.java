package com.habitparty.adapters.out.persistence.entities;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "rewards")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class RewardJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "reward_id")
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @ToString.Include
  @Column(nullable = false, length = 30)
  private String name;

  @Column(length = 20)
  private String icon;

  @Column(length = 140)
  private String description;

  @Column(name = "order_index", nullable = false)
  private int orderIndex;

  @Column(nullable = false, precision = 10, scale = 2)
  private BigDecimal price;

  @Builder.Default
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "tags", columnDefinition = "text[]")
  private List<String> tags = new ArrayList<>();

  @Enumerated(EnumType.STRING)
  @Column(name = "reward_type", nullable = false)
  private RewardType type;

  @Enumerated(EnumType.STRING)
  @Column(name = "category")
  private RewardCategory category;

  @Enumerated(EnumType.STRING)
  @Column(name = "package_level")
  private RewardPackageLevel packageLevel;

  @Column(name = "base_duration_minutes")
  private Integer baseDurationMinutes;

  @Enumerated(EnumType.STRING)
  @Column(name = "debt_reference_profile", length = 30)
  private DebtReferenceProfile debtReferenceProfile;

  @Column(name = "debt_interest_started_on")
  private LocalDate debtInterestStartedOn;

  @Column(name = "debt_interest_daily_rate", precision = 5, scale = 4)
  private BigDecimal debtInterestDailyRate;

  @Column(name = "debt_interest_cap_rate", precision = 5, scale = 4)
  private BigDecimal debtInterestCapRate;

  @Column(name = "debt_grace_days")
  private Integer debtGraceDays;

  @Builder.Default
  @Column(name = "is_hardcore_mode_enabled", nullable = false, columnDefinition = "boolean default false")
  private boolean hardcoreModeEnabled = false;

  @Builder.Default
  @Column(name = "is_goal", nullable = false, columnDefinition = "boolean default false")
  private boolean goal = false;

  @Column(name = "debt_original_principal", precision = 10, scale = 2)
  private BigDecimal debtOriginalPrincipal;

  @Builder.Default
  @Column(name = "debt_accrued_interest_carry", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) default 0.00")
  private BigDecimal debtAccruedInterestCarry = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

  @Builder.Default
  @Column(name = "debt_interest_paid_total", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) default 0.00")
  private BigDecimal debtInterestPaidTotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "loot_items")
  private List<MysteryBoxLootItem> lootItems;

  @Column(name = "created_at", nullable = false, updatable = false)
  private LocalDateTime createdAt;

  @PrePersist
  void ensureCreatedAt() {
    if (this.createdAt == null) {
      this.createdAt = LocalDateTime.now();
    }
  }
}
