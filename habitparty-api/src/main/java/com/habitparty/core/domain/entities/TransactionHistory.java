package com.habitparty.core.domain.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
    LocalDateTime reversedAt) implements OwnedByUser {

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
    createdAt = createdAt != null ? createdAt : LocalDateTime.now();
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
        debtRemainingSnapshot, createdAt, null, null);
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

  public Optional<String> getReversalSnapshot() {
    return Optional.ofNullable(reversalSnapshot);
  }

  public Optional<LocalDateTime> getReversedAt() {
    return Optional.ofNullable(reversedAt);
  }
}
