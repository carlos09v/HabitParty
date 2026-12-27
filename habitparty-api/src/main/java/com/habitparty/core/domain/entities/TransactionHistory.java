package com.habitparty.core.domain.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.exceptions.DomainValidationException;

public record TransactionHistory(
    UUID id,
    UUID userId,
    UUID referenceId,
    BigDecimal goldAmount,
    int xpAmount,
    BigDecimal priceSnapshot,
    TransactionType transactionType,
    String nameSnapshot,
    String iconSnapshot,
    RewardPackageLevel packageLevelSnapshot,
    TaskDifficulty difficultySnapshot,
    List<String> tagsSnapshot,
    String columnNameSnapshot,
    String descriptionSnapshot,
    Boolean checklistCompletedSnapshot,
    Integer effortUnitsSnapshot,
    RewardType rewardTypeSnapshot,
    String rewardCategorySnapshot,
    Integer durationMinutesSnapshot,
    BigDecimal debtPrincipalSnapshot,
    BigDecimal debtInterestSnapshot,
    BigDecimal debtRemainingSnapshot,
    LocalDateTime createdAt,
    String reversalSnapshot,
    LocalDateTime reversedAt,
    boolean hiddenFromHistory,
    boolean hardcoreBonusApplied,
    int hardcoreBonusXp,
    BigDecimal hardcoreBonusCoins) implements OwnedByUser {

  public TransactionHistory {
    if (userId == null) {
      throw new DomainValidationException("O ID do usuário é obrigatório na transação.");
    }
    if (transactionType == null) {
      throw new DomainValidationException("O tipo da transação é obrigatório.");
    }
    if (nameSnapshot == null || nameSnapshot.trim().isEmpty()) {
      throw new DomainValidationException("O nome do snapshot é obrigatório para manter o histórico visível.");
    }

    id = id != null ? id : UUID.randomUUID();
    goldAmount = goldAmount != null ? goldAmount : BigDecimal.ZERO;
    effortUnitsSnapshot = (effortUnitsSnapshot != null && effortUnitsSnapshot >= 0) ? effortUnitsSnapshot : null;
    rewardCategorySnapshot = (rewardCategorySnapshot != null && !rewardCategorySnapshot.trim().isEmpty())
        ? rewardCategorySnapshot.trim().toUpperCase(Locale.ROOT)
        : null;
    durationMinutesSnapshot = (durationMinutesSnapshot != null && durationMinutesSnapshot > 0)
        ? durationMinutesSnapshot
        : null;
    debtPrincipalSnapshot = (debtPrincipalSnapshot != null && debtPrincipalSnapshot.compareTo(BigDecimal.ZERO) >= 0)
        ? debtPrincipalSnapshot
        : null;
    debtInterestSnapshot = (debtInterestSnapshot != null && debtInterestSnapshot.compareTo(BigDecimal.ZERO) >= 0)
        ? debtInterestSnapshot
        : null;
    debtRemainingSnapshot = (debtRemainingSnapshot != null && debtRemainingSnapshot.compareTo(BigDecimal.ZERO) >= 0)
        ? debtRemainingSnapshot
        : null;
    hardcoreBonusXp = hardcoreBonusApplied ? Math.max(0, hardcoreBonusXp) : 0;
    hardcoreBonusCoins = (hardcoreBonusApplied && hardcoreBonusCoins != null)
        ? hardcoreBonusCoins.max(BigDecimal.ZERO)
        : BigDecimal.ZERO;
    createdAt = createdAt != null ? createdAt : LocalDateTime.now(ZoneOffset.UTC);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      BigDecimal debtPrincipalSnapshot,
      BigDecimal debtInterestSnapshot,
      BigDecimal debtRemainingSnapshot,
      LocalDateTime createdAt,
      String reversalSnapshot,
      LocalDateTime reversedAt,
      boolean hiddenFromHistory,
      boolean hardcoreBonusApplied) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, debtPrincipalSnapshot, debtInterestSnapshot,
        debtRemainingSnapshot, createdAt, reversalSnapshot, reversedAt, hiddenFromHistory,
        hardcoreBonusApplied, 0, BigDecimal.ZERO);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      BigDecimal debtPrincipalSnapshot,
      BigDecimal debtInterestSnapshot,
      BigDecimal debtRemainingSnapshot,
      LocalDateTime createdAt,
      String reversalSnapshot,
      LocalDateTime reversedAt,
      boolean hiddenFromHistory) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, debtPrincipalSnapshot, debtInterestSnapshot,
        debtRemainingSnapshot, createdAt, reversalSnapshot, reversedAt, hiddenFromHistory, false);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      BigDecimal debtPrincipalSnapshot,
      BigDecimal debtInterestSnapshot,
      BigDecimal debtRemainingSnapshot,
      LocalDateTime createdAt,
      String reversalSnapshot,
      LocalDateTime reversedAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, debtPrincipalSnapshot, debtInterestSnapshot,
        debtRemainingSnapshot, createdAt, reversalSnapshot, reversedAt, false);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      BigDecimal debtPrincipalSnapshot,
      BigDecimal debtInterestSnapshot,
      BigDecimal debtRemainingSnapshot,
      LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, debtPrincipalSnapshot, debtInterestSnapshot,
        debtRemainingSnapshot, createdAt, null, null, false);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      BigDecimal debtPrincipalSnapshot,
      BigDecimal debtInterestSnapshot,
      LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, debtPrincipalSnapshot, debtInterestSnapshot,
        null, createdAt);
  }

  public TransactionHistory(
      UUID id,
      UUID userId,
      UUID referenceId,
      BigDecimal goldAmount,
      int xpAmount,
      BigDecimal priceSnapshot,
      TransactionType transactionType,
      String nameSnapshot,
      String iconSnapshot,
      RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot,
      List<String> tagsSnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot,
      Boolean checklistCompletedSnapshot,
      Integer effortUnitsSnapshot,
      RewardType rewardTypeSnapshot,
      String rewardCategorySnapshot,
      Integer durationMinutesSnapshot,
      LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, rewardTypeSnapshot,
        rewardCategorySnapshot, durationMinutesSnapshot, null, null, null, createdAt);
  }

  public TransactionHistory(UUID id, UUID userId, UUID referenceId,
      BigDecimal goldAmount, int xpAmount, BigDecimal priceSnapshot,
      TransactionType transactionType, String nameSnapshot,
      String iconSnapshot, RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot, List<String> tagsSnapshot, LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, null, null, null, null,
        null, null, null, createdAt);
  }

  public TransactionHistory(UUID id, UUID userId, UUID referenceId,
      BigDecimal goldAmount, int xpAmount, BigDecimal priceSnapshot,
      TransactionType transactionType, String nameSnapshot,
      String iconSnapshot, RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot, List<String> tagsSnapshot, String columnNameSnapshot,
      LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot, null, null, null,
        null, null, null, createdAt);
  }

  public TransactionHistory(UUID id, UUID userId, UUID referenceId,
      BigDecimal goldAmount, int xpAmount, BigDecimal priceSnapshot,
      TransactionType transactionType, String nameSnapshot,
      String iconSnapshot, RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot, List<String> tagsSnapshot, String columnNameSnapshot,
      String descriptionSnapshot, LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, null, null, null, null, null, createdAt);
  }

  public TransactionHistory(UUID id, UUID userId, UUID referenceId,
      BigDecimal goldAmount, int xpAmount, BigDecimal priceSnapshot,
      TransactionType transactionType, String nameSnapshot,
      String iconSnapshot, RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot, List<String> tagsSnapshot, String columnNameSnapshot,
      String descriptionSnapshot, Boolean checklistCompletedSnapshot, LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, null, null, null, null, createdAt);
  }

  public TransactionHistory(UUID id, UUID userId, UUID referenceId,
      BigDecimal goldAmount, int xpAmount, BigDecimal priceSnapshot,
      TransactionType transactionType, String nameSnapshot,
      String iconSnapshot, RewardPackageLevel packageLevelSnapshot,
      TaskDifficulty difficultySnapshot, List<String> tagsSnapshot, String columnNameSnapshot,
      String descriptionSnapshot, Boolean checklistCompletedSnapshot, Integer effortUnitsSnapshot,
      LocalDateTime createdAt) {
    this(id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType, nameSnapshot,
        iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot, columnNameSnapshot,
        descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot, null, null, null, createdAt);
  }

  public static Builder builder() {
    return new Builder();
  }

  public static String truncateDescription(String raw) {
    if (raw == null) {
      return null;
    }
    String trimmed = raw.trim();
    if (trimmed.isEmpty()) {
      return null;
    }
    return trimmed.length() > 500 ? trimmed.substring(0, 500) : trimmed;
  }

  public static final class Builder {
    private UUID id;
    private UUID userId;
    private UUID referenceId;
    private BigDecimal goldAmount;
    private int xpAmount;
    private BigDecimal priceSnapshot;
    private TransactionType transactionType;
    private String nameSnapshot;
    private String iconSnapshot;
    private RewardPackageLevel packageLevelSnapshot;
    private TaskDifficulty difficultySnapshot;
    private List<String> tagsSnapshot;
    private String columnNameSnapshot;
    private String descriptionSnapshot;
    private Boolean checklistCompletedSnapshot;
    private Integer effortUnitsSnapshot;
    private RewardType rewardTypeSnapshot;
    private String rewardCategorySnapshot;
    private Integer durationMinutesSnapshot;
    private BigDecimal debtPrincipalSnapshot;
    private BigDecimal debtInterestSnapshot;
    private BigDecimal debtRemainingSnapshot;
    private LocalDateTime createdAt;
    private String reversalSnapshot;
    private LocalDateTime reversedAt;
    private boolean hiddenFromHistory;
    private boolean hardcoreBonusApplied;
    private int hardcoreBonusXp;
    private BigDecimal hardcoreBonusCoins = BigDecimal.ZERO;

    public Builder id(UUID id) {
      this.id = id;
      return this;
    }

    public Builder userId(UUID userId) {
      this.userId = userId;
      return this;
    }

    public Builder referenceId(UUID referenceId) {
      this.referenceId = referenceId;
      return this;
    }

    public Builder goldAmount(BigDecimal goldAmount) {
      this.goldAmount = goldAmount;
      return this;
    }

    public Builder xpAmount(int xpAmount) {
      this.xpAmount = xpAmount;
      return this;
    }

    public Builder priceSnapshot(BigDecimal priceSnapshot) {
      this.priceSnapshot = priceSnapshot;
      return this;
    }

    public Builder transactionType(TransactionType transactionType) {
      this.transactionType = transactionType;
      return this;
    }

    public Builder nameSnapshot(String nameSnapshot) {
      this.nameSnapshot = nameSnapshot;
      return this;
    }

    public Builder iconSnapshot(String iconSnapshot) {
      this.iconSnapshot = iconSnapshot;
      return this;
    }

    public Builder packageLevelSnapshot(RewardPackageLevel packageLevelSnapshot) {
      this.packageLevelSnapshot = packageLevelSnapshot;
      return this;
    }

    public Builder difficultySnapshot(TaskDifficulty difficultySnapshot) {
      this.difficultySnapshot = difficultySnapshot;
      return this;
    }

    public Builder tagsSnapshot(List<String> tagsSnapshot) {
      this.tagsSnapshot = tagsSnapshot;
      return this;
    }

    public Builder columnNameSnapshot(String columnNameSnapshot) {
      this.columnNameSnapshot = columnNameSnapshot;
      return this;
    }

    public Builder descriptionSnapshot(String descriptionSnapshot) {
      this.descriptionSnapshot = descriptionSnapshot;
      return this;
    }

    public Builder checklistCompletedSnapshot(Boolean checklistCompletedSnapshot) {
      this.checklistCompletedSnapshot = checklistCompletedSnapshot;
      return this;
    }

    public Builder effortUnitsSnapshot(Integer effortUnitsSnapshot) {
      this.effortUnitsSnapshot = effortUnitsSnapshot;
      return this;
    }

    public Builder rewardTypeSnapshot(RewardType rewardTypeSnapshot) {
      this.rewardTypeSnapshot = rewardTypeSnapshot;
      return this;
    }

    public Builder rewardCategorySnapshot(String rewardCategorySnapshot) {
      this.rewardCategorySnapshot = rewardCategorySnapshot;
      return this;
    }

    public Builder durationMinutesSnapshot(Integer durationMinutesSnapshot) {
      this.durationMinutesSnapshot = durationMinutesSnapshot;
      return this;
    }

    public Builder debtPrincipalSnapshot(BigDecimal debtPrincipalSnapshot) {
      this.debtPrincipalSnapshot = debtPrincipalSnapshot;
      return this;
    }

    public Builder debtInterestSnapshot(BigDecimal debtInterestSnapshot) {
      this.debtInterestSnapshot = debtInterestSnapshot;
      return this;
    }

    public Builder debtRemainingSnapshot(BigDecimal debtRemainingSnapshot) {
      this.debtRemainingSnapshot = debtRemainingSnapshot;
      return this;
    }

    public Builder createdAt(LocalDateTime createdAt) {
      this.createdAt = createdAt;
      return this;
    }

    public Builder reversalSnapshot(String reversalSnapshot) {
      this.reversalSnapshot = reversalSnapshot;
      return this;
    }

    public Builder reversedAt(LocalDateTime reversedAt) {
      this.reversedAt = reversedAt;
      return this;
    }

    public Builder hiddenFromHistory(boolean hiddenFromHistory) {
      this.hiddenFromHistory = hiddenFromHistory;
      return this;
    }

    public Builder hardcoreBonusApplied(boolean hardcoreBonusApplied) {
      this.hardcoreBonusApplied = hardcoreBonusApplied;
      return this;
    }

    public Builder hardcoreBonusXp(int hardcoreBonusXp) {
      this.hardcoreBonusXp = hardcoreBonusXp;
      return this;
    }

    public Builder hardcoreBonusCoins(BigDecimal hardcoreBonusCoins) {
      this.hardcoreBonusCoins = hardcoreBonusCoins != null ? hardcoreBonusCoins : BigDecimal.ZERO;
      return this;
    }

    public Builder hardcoreBonus(int xp, BigDecimal coins) {
      this.hardcoreBonusApplied = xp > 0 || (coins != null && coins.compareTo(BigDecimal.ZERO) > 0);
      this.hardcoreBonusXp = Math.max(0, xp);
      this.hardcoreBonusCoins = coins != null ? coins.max(BigDecimal.ZERO) : BigDecimal.ZERO;
      return this;
    }

    public TransactionHistory build() {
      return new TransactionHistory(
          id, userId, referenceId, goldAmount, xpAmount, priceSnapshot, transactionType,
          nameSnapshot, iconSnapshot, packageLevelSnapshot, difficultySnapshot, tagsSnapshot,
          columnNameSnapshot, descriptionSnapshot, checklistCompletedSnapshot, effortUnitsSnapshot,
          rewardTypeSnapshot, rewardCategorySnapshot, durationMinutesSnapshot,
          debtPrincipalSnapshot, debtInterestSnapshot, debtRemainingSnapshot,
          createdAt, reversalSnapshot, reversedAt, hiddenFromHistory,
          hardcoreBonusApplied, hardcoreBonusXp, hardcoreBonusCoins);
    }
  }

  @Override
  public String ownershipDeniedMessage() {
    return "Você não tem permissão para acessar esta transação.";
  }

  // --- Getters ---
  public UUID getId() {
    return id;
  }

  @Override
  public UUID getUserId() {
    return userId;
  }

  public TransactionType getTransactionType() {
    return transactionType;
  }

  public LocalDateTime getCreatedAt() {
    return createdAt;
  }

  public String getNameSnapshot() {
    return nameSnapshot;
  }

  public int getXpAmount() {
    return xpAmount;
  }

  public Optional<UUID> getReferenceId() {
    return Optional.ofNullable(referenceId);
  }

  public Optional<BigDecimal> getGoldAmount() {
    return Optional.ofNullable(goldAmount);
  }

  public Optional<BigDecimal> getPriceSnapshot() {
    return Optional.ofNullable(priceSnapshot);
  }

  public Optional<String> getIconSnapshot() {
    return Optional.ofNullable(iconSnapshot);
  }

  public Optional<TaskDifficulty> getDifficultySnapshot() {
    return Optional.ofNullable(difficultySnapshot);
  }

  public Optional<RewardPackageLevel> getPackageLevelSnapshot() {
    return Optional.ofNullable(packageLevelSnapshot);
  }

  public Optional<List<String>> getTagsSnapshot() {
    return Optional.ofNullable(tagsSnapshot);
  }

  public Optional<String> getColumnNameSnapshot() {
    return Optional.ofNullable(columnNameSnapshot);
  }

  public Optional<String> getDescriptionSnapshot() {
    return Optional.ofNullable(descriptionSnapshot);
  }

  public Optional<Boolean> getChecklistCompletedSnapshot() {
    return Optional.ofNullable(checklistCompletedSnapshot);
  }

  public Optional<Integer> getEffortUnitsSnapshot() {
    return Optional.ofNullable(effortUnitsSnapshot).filter(v -> v >= 0);
  }

  public Optional<RewardType> getRewardTypeSnapshot() {
    return Optional.ofNullable(rewardTypeSnapshot);
  }

  public Optional<String> getRewardCategorySnapshot() {
    return Optional.ofNullable(rewardCategorySnapshot);
  }

  public Optional<Integer> getDurationMinutesSnapshot() {
    return Optional.ofNullable(durationMinutesSnapshot).filter(v -> v > 0);
  }

  public Optional<BigDecimal> getDebtPrincipalSnapshot() {
    return Optional.ofNullable(debtPrincipalSnapshot);
  }

  public Optional<BigDecimal> getDebtInterestSnapshot() {
    return Optional.ofNullable(debtInterestSnapshot);
  }

  public Optional<BigDecimal> getDebtRemainingSnapshot() {
    return Optional.ofNullable(debtRemainingSnapshot);
  }

  public boolean isReversed() {
    return reversedAt != null;
  }

  public boolean isNoteEditable() {
    return !isReversed()
        && (descriptionSnapshot == null || !descriptionSnapshot.trim().startsWith("ARTIFACT_DROP:"));
  }

  public Optional<String> getReversalSnapshot() {
    return Optional.ofNullable(reversalSnapshot);
  }

  public Optional<LocalDateTime> getReversedAt() {
    return Optional.ofNullable(reversedAt);
  }

  public boolean isHiddenFromHistory() {
    return hiddenFromHistory;
  }

  public boolean isHardcoreBonusApplied() {
    return hardcoreBonusApplied;
  }

  public int getHardcoreBonusXp() {
    return hardcoreBonusXp;
  }

  public BigDecimal getHardcoreBonusCoins() {
    return hardcoreBonusCoins != null ? hardcoreBonusCoins : BigDecimal.ZERO;
  }
}
