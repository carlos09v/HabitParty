package com.habitparty.adapters.out.persistence.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "transaction_history")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class TransactionHistoryJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "transaction_history_id")
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @ToString.Include
  @Enumerated(EnumType.STRING)
  @Column(name = "transaction_type", nullable = false)
  private TransactionType transactionType;

  @Column(name = "reference_id")
  private UUID referenceId;

  @Column(name = "name_snapshot", nullable = false)
  private String nameSnapshot;

  @Column(name = "gold_amount", precision = 10, scale = 2)
  private BigDecimal goldAmount;

  @Column(name = "xp_amount")
  private Integer xpAmount;

  @Column(name = "price_snapshot", precision = 10, scale = 2)
  private BigDecimal priceSnapshot;

  @Column(name = "icon_snapshot")
  private String iconSnapshot;

  @Enumerated(EnumType.STRING)
  @Column(name = "difficulty_snapshot")
  private TaskDifficulty difficultySnapshot;

  @Enumerated(EnumType.STRING)
  @Column(name = "package_level_snapshot")
  private RewardPackageLevel packageLevelSnapshot;

  @Builder.Default
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "tags_snapshot", columnDefinition = "text[]")
  private List<String> tagsSnapshot = new ArrayList<>();

  @Column(name = "column_name_snapshot")
  private String columnNameSnapshot;

  @Column(name = "description_snapshot", length = 500)
  private String descriptionSnapshot;

  @Column(name = "checklist_completed_snapshot")
  private Boolean checklistCompletedSnapshot;

  @Column(name = "effort_units_snapshot")
  private Integer effortUnitsSnapshot;

  @Enumerated(EnumType.STRING)
  @Column(name = "reward_type_snapshot", length = 30)
  private RewardType rewardTypeSnapshot;

  @Column(name = "reward_category_snapshot", length = 30)
  private String rewardCategorySnapshot;

  @Column(name = "duration_minutes_snapshot")
  private Integer durationMinutesSnapshot;

  @Column(name = "debt_principal_snapshot", precision = 10, scale = 2)
  private BigDecimal debtPrincipalSnapshot;

  @Column(name = "debt_interest_snapshot", precision = 10, scale = 2)
  private BigDecimal debtInterestSnapshot;

  @Column(name = "debt_remaining_snapshot", precision = 10, scale = 2)
  private BigDecimal debtRemainingSnapshot;

  @Builder.Default
  @Column(name = "hardcore_bonus_applied", nullable = false, columnDefinition = "boolean default false")
  private boolean hardcoreBonusApplied = false;

  @Builder.Default
  @Column(name = "hardcore_bonus_xp", nullable = false, columnDefinition = "integer default 0")
  private int hardcoreBonusXp = 0;

  @Builder.Default
  @Column(name = "hardcore_bonus_coins", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) default 0.00")
  private BigDecimal hardcoreBonusCoins = BigDecimal.ZERO;

  @Builder.Default
  @Column(name = "hidden_from_history", nullable = false, columnDefinition = "boolean default false")
  private boolean hiddenFromHistory = false;

  @Column(name = "hidden_at")
  private LocalDateTime hiddenAt;

  @Column(name = "reversal_snapshot", columnDefinition = "text")
  private String reversalSnapshot;

  @Column(name = "reversed_at")
  private LocalDateTime reversedAt;

  @Column(name = "search_text", columnDefinition = "text")
  private String searchText;

  @Column(name = "tags_search", columnDefinition = "text")
  private String tagsSearch;

  @Column(name = "created_at", nullable = false, updatable = false)
  private LocalDateTime createdAt;

  @PrePersist
  @PreUpdate
  public void syncSearchColumns() {
    this.searchText = computeSearchText(nameSnapshot, columnNameSnapshot, descriptionSnapshot, tagsSnapshot);
    this.tagsSearch = computeTagsSearch(tagsSnapshot);
  }

  public static String computeSearchText(
      String nameSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      List<String> tagsSnapshot) {
    StringBuilder sb = new StringBuilder();
    if (nameSnapshot != null && !nameSnapshot.isBlank()) {
      sb.append(nameSnapshot.trim());
    }
    if (columnNameSnapshot != null && !columnNameSnapshot.isBlank()) {
      if (!sb.isEmpty()) sb.append(' ');
      sb.append(columnNameSnapshot.trim());
    }
    if (descriptionSnapshot != null && !descriptionSnapshot.isBlank()) {
      if (!sb.isEmpty()) sb.append(' ');
      sb.append(descriptionSnapshot.trim());
    }
    if (tagsSnapshot != null && !tagsSnapshot.isEmpty()) {
      for (String tag : tagsSnapshot) {
        if (tag != null && !tag.isBlank()) {
          if (!sb.isEmpty()) sb.append(' ');
          sb.append(tag.trim());
        }
      }
    }
    return sb.toString().toLowerCase(Locale.ROOT);
  }

  public static String computeTagsSearch(List<String> tagsSnapshot) {
    if (tagsSnapshot == null || tagsSnapshot.isEmpty()) {
      return null;
    }
    StringBuilder sb = new StringBuilder();
    for (String tag : tagsSnapshot) {
      if (tag == null) continue;
      String clean = tag.replace('\r', ' ').replace('\n', ' ').trim().toLowerCase(Locale.ROOT);
      if (clean.isEmpty()) continue;
      if (sb.isEmpty()) {
        sb.append('\n');
      }
      sb.append(clean).append('\n');
    }
    return sb.isEmpty() ? null : sb.toString();
  }
}
