package com.habitparty.core.domain.entities.reward;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.OwnedByUser;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;

public class Reward implements OwnedByUser {
  public static final int MAX_DEBT_DURATION_MINUTES = 1440;
  public static final int MAX_COUPON_DURATION_MINUTES = 10080;
  private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

  private UUID id;
  private UUID userId; // Chave estrangeira
  private String name;
  private BigDecimal price;
  private List<String> tags;
  private RewardType type;
  private int orderIndex;

  // Atributos opcionais (nullable)
  private String icon;
  private String description;
  private RewardCategory category;
  private RewardPackageLevel packageLevel; // Básico, Premium, Premium Plus
  private Integer baseDurationMinutes; // Duração do Cupom ou da Dívida de tempo (em minutos)
  private List<MysteryBoxLootItem> lootItems;
  private DebtReferenceProfile debtReferenceProfile;
  private LocalDate debtInterestStartedOn;
  private BigDecimal debtInterestDailyRate;
  private BigDecimal debtInterestCapRate;
  private Integer debtGraceDays;
  private boolean hardcoreModeEnabled;
  private BigDecimal debtOriginalPrincipal;
  private BigDecimal debtAccruedInterestCarry;
  private BigDecimal debtInterestPaidTotal;
  private LocalDateTime createdAt;
  private boolean goal;

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, null, null, null, null, null, null, false, null, null, null);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, lootItems, null, null, null, null, null, false, null, null, null);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, lootItems, debtReferenceProfile, null, null, null, null, false, null, null, null);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile,
      LocalDate debtInterestStartedOn,
      BigDecimal debtInterestDailyRate,
      BigDecimal debtInterestCapRate,
      Integer debtGraceDays,
      boolean hardcoreModeEnabled) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, lootItems, debtReferenceProfile, debtInterestStartedOn, debtInterestDailyRate,
        debtInterestCapRate, debtGraceDays, hardcoreModeEnabled, null, null, null);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile,
      LocalDate debtInterestStartedOn,
      BigDecimal debtInterestDailyRate,
      BigDecimal debtInterestCapRate,
      Integer debtGraceDays,
      boolean hardcoreModeEnabled,
      BigDecimal debtOriginalPrincipal,
      BigDecimal debtAccruedInterestCarry,
      BigDecimal debtInterestPaidTotal) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, lootItems, debtReferenceProfile, debtInterestStartedOn, debtInterestDailyRate,
        debtInterestCapRate, debtGraceDays, hardcoreModeEnabled, debtOriginalPrincipal,
        debtAccruedInterestCarry, debtInterestPaidTotal, null);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile,
      LocalDate debtInterestStartedOn,
      BigDecimal debtInterestDailyRate,
      BigDecimal debtInterestCapRate,
      Integer debtGraceDays,
      boolean hardcoreModeEnabled,
      BigDecimal debtOriginalPrincipal,
      BigDecimal debtAccruedInterestCarry,
      BigDecimal debtInterestPaidTotal,
      LocalDateTime createdAt) {
    this(id, userId, name, price, tags, type, orderIndex, icon, description, category, baseDurationMinutes,
        packageLevel, lootItems, debtReferenceProfile, debtInterestStartedOn, debtInterestDailyRate,
        debtInterestCapRate, debtGraceDays, hardcoreModeEnabled, debtOriginalPrincipal,
        debtAccruedInterestCarry, debtInterestPaidTotal, createdAt, false);
  }

  public Reward(UUID id, UUID userId, String name, BigDecimal price, List<String> tags, RewardType type,
      int orderIndex, String icon, String description, RewardCategory category, Integer baseDurationMinutes,
      RewardPackageLevel packageLevel, List<MysteryBoxLootItem> lootItems,
      DebtReferenceProfile debtReferenceProfile,
      LocalDate debtInterestStartedOn,
      BigDecimal debtInterestDailyRate,
      BigDecimal debtInterestCapRate,
      Integer debtGraceDays,
      boolean hardcoreModeEnabled,
      BigDecimal debtOriginalPrincipal,
      BigDecimal debtAccruedInterestCarry,
      BigDecimal debtInterestPaidTotal,
      LocalDateTime createdAt,
      boolean goal) {
    this.id = id;
    this.userId = userId;
    this.name = name;
    this.price = price;
    this.tags = tags;
    this.type = type;
    this.orderIndex = orderIndex;
    this.icon = icon;
    this.description = description;
    this.category = category;
    this.createdAt = createdAt;
    this.goal = category != RewardCategory.DEBT && goal;
    this.debtReferenceProfile = category == RewardCategory.DEBT ? debtReferenceProfile : null;
    this.baseDurationMinutes = category == RewardCategory.DEBT
        ? normalizeDebtDurationMinutes(category, this.debtReferenceProfile, baseDurationMinutes)
        : (type == RewardType.TIME_BASED
            ? validateCouponDurationMinutes(baseDurationMinutes)
            : baseDurationMinutes);
    this.packageLevel = packageLevel;
    this.lootItems = type == RewardType.MISTERY_BOX ? lootItems : null;
    if (category == RewardCategory.DEBT) {
      this.debtInterestStartedOn = debtInterestStartedOn;
      this.debtInterestDailyRate = debtInterestDailyRate != null
          ? DebtInterestPolicy.normalizeDailyRate(debtInterestDailyRate, this.debtReferenceProfile)
          : null;
      this.debtInterestCapRate = debtInterestCapRate != null
          ? DebtInterestPolicy.normalizeCapRate(debtInterestCapRate)
          : null;
      this.debtGraceDays = debtGraceDays != null
          ? DebtInterestPolicy.normalizeGraceDays(debtGraceDays)
          : null;
      this.hardcoreModeEnabled = hardcoreModeEnabled;
      this.debtOriginalPrincipal = (debtOriginalPrincipal != null && debtOriginalPrincipal.compareTo(BigDecimal.ZERO) > 0)
          ? debtOriginalPrincipal.setScale(2, RoundingMode.HALF_UP)
          : (price != null && price.compareTo(BigDecimal.ZERO) > 0 ? price.setScale(2, RoundingMode.HALF_UP) : null);
      this.debtAccruedInterestCarry = normalizeNonNegativeMoney(debtAccruedInterestCarry);
      this.debtInterestPaidTotal = normalizeNonNegativeMoney(debtInterestPaidTotal);
    } else {
      this.debtInterestStartedOn = null;
      this.debtInterestDailyRate = null;
      this.debtInterestCapRate = null;
      this.debtGraceDays = null;
      this.hardcoreModeEnabled = false;
      this.debtOriginalPrincipal = null;
      this.debtAccruedInterestCarry = ZERO_MONEY;
      this.debtInterestPaidTotal = ZERO_MONEY;
    }
  }

  private static BigDecimal normalizeNonNegativeMoney(BigDecimal value) {
    if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) {
      return ZERO_MONEY;
    }
    return value.setScale(2, RoundingMode.HALF_UP);
  }

  public static void validateCategoryAndType(RewardCategory category, RewardType type) {
    if (category == RewardCategory.DEBT && type != RewardType.SINGLE_USE) {
      throw new DomainValidationException(
          "Recompensas na categoria Dívida devem ser do tipo Uso Único.");
    }
  }

  public static Integer normalizeDebtDurationMinutes(
      RewardCategory category,
      DebtReferenceProfile debtReferenceProfile,
      Integer baseDurationMinutes) {
    if (category != RewardCategory.DEBT || debtReferenceProfile == DebtReferenceProfile.SINGLE_USE) {
      return null;
    }
    if (baseDurationMinutes == null) {
      return null;
    }
    if (baseDurationMinutes <= 0 || baseDurationMinutes > MAX_DEBT_DURATION_MINUTES) {
      throw new DomainValidationException(
          "A duração da dívida deve ficar entre 1 e " + MAX_DEBT_DURATION_MINUTES + " minutos.");
    }
    return baseDurationMinutes;
  }

  public static Integer validateCouponDurationMinutes(Integer baseDurationMinutes) {
    if (baseDurationMinutes == null) {
      return null;
    }
    if (baseDurationMinutes <= 0 || baseDurationMinutes > MAX_COUPON_DURATION_MINUTES) {
      throw new DomainValidationException(
          "A duração do cupom deve ficar entre 1 e " + MAX_COUPON_DURATION_MINUTES + " minutos.");
    }
    return baseDurationMinutes;
  }

  public static final BigDecimal MIN_PRICE = new BigDecimal("0.01");

  public static void validatePrice(BigDecimal price) {
    if (price == null || price.compareTo(MIN_PRICE) < 0) {
      throw new DomainValidationException("O preço deve ser de pelo menos 0.01.");
    }
    if (price.stripTrailingZeros().scale() > 2) {
      throw new DomainValidationException("O preço deve ter no máximo 2 casas decimais.");
    }
  }

  public void updateDetails(String newName, String newDescription, BigDecimal newPrice, String newIcon,
      RewardCategory newCategory, List<String> newTags, RewardType newType,
      RewardPackageLevel newPackageLevel, Integer newBaseDurationMinutes) {
    updateDetails(newName, newDescription, newPrice, newIcon, newCategory, newTags, newType,
        newPackageLevel, newBaseDurationMinutes, null, null, null, null);
  }

  public void updateDetails(String newName, String newDescription, BigDecimal newPrice, String newIcon,
      RewardCategory newCategory, List<String> newTags, RewardType newType,
      RewardPackageLevel newPackageLevel, Integer newBaseDurationMinutes,
      List<MysteryBoxLootItem> newLootItems) {
    updateDetails(newName, newDescription, newPrice, newIcon, newCategory, newTags, newType,
        newPackageLevel, newBaseDurationMinutes, newLootItems, null, null, null);
  }

  public void updateDetails(String newName, String newDescription, BigDecimal newPrice, String newIcon,
      RewardCategory newCategory, List<String> newTags, RewardType newType,
      RewardPackageLevel newPackageLevel, Integer newBaseDurationMinutes,
      List<MysteryBoxLootItem> newLootItems, DebtReferenceProfile newDebtReferenceProfile) {
    updateDetails(newName, newDescription, newPrice, newIcon, newCategory, newTags, newType,
        newPackageLevel, newBaseDurationMinutes, newLootItems, newDebtReferenceProfile, null, null);
  }

  public void updateDetails(String newName, String newDescription, BigDecimal newPrice, String newIcon,
      RewardCategory newCategory, List<String> newTags, RewardType newType,
      RewardPackageLevel newPackageLevel, Integer newBaseDurationMinutes,
      List<MysteryBoxLootItem> newLootItems, DebtReferenceProfile newDebtReferenceProfile,
      Boolean newHardcoreModeEnabled, LocalDate referenceDate) {
    String nextName = (newName != null && !newName.trim().isEmpty()) ? newName : this.name;
    // Podem querer apagar a descrição mandando "", mas se mandar nulo, ignoramos
    String nextDescription = newDescription != null ? newDescription : this.description;

    BigDecimal nextPrice = this.price;
    if (newPrice != null) {
      validatePrice(newPrice);
      nextPrice = newPrice;
    }

    String nextIcon = (newIcon != null && !newIcon.trim().isEmpty()) ? newIcon : this.icon;
    RewardCategory nextCategory = newCategory != null ? newCategory : this.category;
    List<String> nextTags = newTags != null ? newTags : this.tags;
    RewardType nextType = newType != null ? newType : this.type;
    RewardPackageLevel nextPackageLevel = this.packageLevel;
    Integer nextBaseDurationMinutes = this.baseDurationMinutes;
    List<MysteryBoxLootItem> nextLootItems = this.lootItems;
    DebtReferenceProfile nextDebtReferenceProfile = this.debtReferenceProfile;
    LocalDate nextDebtInterestStartedOn = this.debtInterestStartedOn;
    BigDecimal nextDebtInterestDailyRate = this.debtInterestDailyRate;
    BigDecimal nextDebtInterestCapRate = this.debtInterestCapRate;
    Integer nextDebtGraceDays = this.debtGraceDays;
    boolean nextHardcoreModeEnabled = this.hardcoreModeEnabled;
    BigDecimal nextDebtOriginalPrincipal = this.debtOriginalPrincipal;
    BigDecimal nextDebtAccruedInterestCarry = this.debtAccruedInterestCarry;
    BigDecimal nextDebtInterestPaidTotal = this.debtInterestPaidTotal;

    if (nextType == RewardType.SINGLE_USE) {
      nextLootItems = null;
      if (nextCategory == RewardCategory.DEBT) {
        nextDebtReferenceProfile = newDebtReferenceProfile != null
            ? newDebtReferenceProfile
            : (this.category == RewardCategory.DEBT ? this.debtReferenceProfile : null);
        if (nextDebtReferenceProfile == DebtReferenceProfile.SINGLE_USE) {
          nextBaseDurationMinutes = null;
        } else if (newBaseDurationMinutes != null || newDebtReferenceProfile != null) {
          nextBaseDurationMinutes = normalizeDebtDurationMinutes(
              nextCategory, nextDebtReferenceProfile, newBaseDurationMinutes);
        } else if (this.category != RewardCategory.DEBT) {
          nextBaseDurationMinutes = null;
        }
      } else {
        nextBaseDurationMinutes = null;
        nextDebtReferenceProfile = null;
        if (newPackageLevel != null) {
          nextPackageLevel = newPackageLevel;
        }
      }
    } else if (nextType == RewardType.TIME_BASED) {
      nextLootItems = null;
      nextDebtReferenceProfile = null;
      if (newPackageLevel != null) {
        nextPackageLevel = newPackageLevel;
      }
      if (newBaseDurationMinutes != null) {
        nextBaseDurationMinutes = validateCouponDurationMinutes(newBaseDurationMinutes);
      }
    } else if (nextType == RewardType.MISTERY_BOX) {
      nextBaseDurationMinutes = null;
      nextDebtReferenceProfile = null;
      if (newPackageLevel != null) {
        if (newPackageLevel == RewardPackageLevel.NONE) {
          throw new DomainValidationException("Precisa ter um nível de pacote selecionado!");
        }
        nextPackageLevel = newPackageLevel;
      }
      if (newLootItems != null) {
        nextLootItems = MysteryBoxLootTable.validateAndNormalizeLootItems(nextPackageLevel, newLootItems);
      } else if (nextLootItems != null && newPackageLevel != null) {
        nextLootItems = MysteryBoxLootTable.validateAndNormalizeLootItems(nextPackageLevel, nextLootItems);
      }
    }

    validateCategoryAndType(nextCategory, nextType);
    boolean wasDebt = this.category == RewardCategory.DEBT;
    if (wasDebt && nextCategory != RewardCategory.DEBT) {
      throw new DomainValidationException(
          "Não é possível alterar a categoria de uma dívida ativa. Quite a dívida para encerrá-la.");
    }
    if (nextCategory == RewardCategory.DEBT) {
      nextPackageLevel = RewardPackageLevel.NONE;
      if (!wasDebt) {
        nextDebtInterestStartedOn = referenceDate;
        nextDebtInterestDailyRate = DebtInterestPolicy.resolveDailyRate(nextDebtReferenceProfile);
        nextDebtInterestCapRate = DebtInterestPolicy.DEFAULT_CAP_RATE;
        nextDebtGraceDays = DebtInterestPolicy.DEFAULT_GRACE_DAYS;
        nextHardcoreModeEnabled = Boolean.TRUE.equals(newHardcoreModeEnabled);
        nextDebtOriginalPrincipal = nextPrice.setScale(2, RoundingMode.HALF_UP);
        nextDebtAccruedInterestCarry = ZERO_MONEY;
        nextDebtInterestPaidTotal = ZERO_MONEY;
      } else {
        BigDecimal currentPriceScaled = this.price != null
            ? this.price.setScale(2, RoundingMode.HALF_UP)
            : ZERO_MONEY;
        BigDecimal scaledNextPrice = nextPrice.setScale(2, RoundingMode.HALF_UP);
        BigDecimal currentDailyRate = this.debtInterestDailyRate != null
            ? this.debtInterestDailyRate
            : DebtInterestPolicy.resolveDailyRate(this.debtReferenceProfile);
        BigDecimal resolvedNextDailyRate = (this.debtInterestDailyRate == null || newDebtReferenceProfile != null)
            ? DebtInterestPolicy.resolveDailyRate(nextDebtReferenceProfile)
            : this.debtInterestDailyRate;

        // Compromisso rígido do Modo Hardcore: impede enfraquecer a dívida via edição
        if (this.hardcoreModeEnabled) {
          if (Boolean.FALSE.equals(newHardcoreModeEnabled)) {
            throw new DomainValidationException(
                "Compromisso Hardcore ativo: não é possível desativar o Modo Hardcore de uma dívida pendente. Quite a dívida para liberar a loja.");
          }
          if (scaledNextPrice.compareTo(currentPriceScaled) < 0) {
            throw new DomainValidationException(
                "Compromisso Hardcore ativo: não é possível reduzir o valor de uma dívida Hardcore.");
          }
          if (resolvedNextDailyRate.compareTo(currentDailyRate) < 0) {
            throw new DomainValidationException(
                "Compromisso Hardcore ativo: não é possível reduzir a taxa de juros de uma dívida Hardcore.");
          }
        }

        // Cristaliza juros já acumulados quando taxa ou principal mudam após a carência,
        // impedindo redução retroativa de juros já vencidos.
        boolean rateChanged = resolvedNextDailyRate.compareTo(currentDailyRate) != 0;
        boolean priceChanged = scaledNextPrice.compareTo(currentPriceScaled) != 0;
        DebtInterestPolicy.DebtInterestSnapshot beforeSnapshot =
            (rateChanged || priceChanged) ? DebtInterestPolicy.calculate(this, referenceDate).orElse(null) : null;

        if (beforeSnapshot != null && !beforeSnapshot.inGracePeriod()
            && beforeSnapshot.accruedInterest().compareTo(BigDecimal.ZERO) > 0) {
          LocalDate safeReferenceDate = referenceDate != null ? referenceDate : LocalDate.now();
          nextDebtAccruedInterestCarry = beforeSnapshot.accruedInterest();
          nextDebtInterestStartedOn = safeReferenceDate;
          nextDebtGraceDays = 0;
        } else {
          // Preserva debtInterestStartedOn para impedir reset do relógio de juros via edição
          if (nextDebtInterestStartedOn == null && referenceDate != null) {
            nextDebtInterestStartedOn = referenceDate;
          }
          if (nextDebtGraceDays == null) {
            nextDebtGraceDays = DebtInterestPolicy.DEFAULT_GRACE_DAYS;
          }
        }

        nextDebtInterestDailyRate = resolvedNextDailyRate;
        if (nextDebtInterestCapRate == null) {
          nextDebtInterestCapRate = DebtInterestPolicy.DEFAULT_CAP_RATE;
        }
        if (newHardcoreModeEnabled != null) {
          nextHardcoreModeEnabled = newHardcoreModeEnabled;
        }

        boolean hasNoPriorPaymentsOrAccrued =
            (nextDebtOriginalPrincipal == null || nextDebtOriginalPrincipal.compareTo(currentPriceScaled) == 0)
                && normalizeNonNegativeMoney(nextDebtInterestPaidTotal).compareTo(BigDecimal.ZERO) == 0
                && normalizeNonNegativeMoney(nextDebtAccruedInterestCarry).compareTo(BigDecimal.ZERO) == 0;
        if (hasNoPriorPaymentsOrAccrued || nextDebtOriginalPrincipal == null
            || scaledNextPrice.compareTo(nextDebtOriginalPrincipal) > 0) {
          nextDebtOriginalPrincipal = scaledNextPrice;
        }
      }
    } else {
      nextDebtInterestStartedOn = null;
      nextDebtInterestDailyRate = null;
      nextDebtInterestCapRate = null;
      nextDebtGraceDays = null;
      nextHardcoreModeEnabled = false;
      nextDebtOriginalPrincipal = null;
      nextDebtAccruedInterestCarry = ZERO_MONEY;
      nextDebtInterestPaidTotal = ZERO_MONEY;
    }

    // Mutação atômica somente após todas as validações passarem
    this.name = nextName;
    this.description = nextDescription;
    this.price = nextPrice;
    this.icon = nextIcon;
    this.category = nextCategory;
    this.tags = nextTags;
    this.type = nextType;
    this.packageLevel = nextPackageLevel;
    this.baseDurationMinutes = nextBaseDurationMinutes;
    this.lootItems = nextLootItems;
    this.debtReferenceProfile = nextDebtReferenceProfile;
    this.debtInterestStartedOn = nextDebtInterestStartedOn;
    this.debtInterestDailyRate = nextDebtInterestDailyRate;
    this.debtInterestCapRate = nextDebtInterestCapRate;
    this.debtGraceDays = nextDebtGraceDays;
    this.hardcoreModeEnabled = nextHardcoreModeEnabled;
    this.debtOriginalPrincipal = nextDebtOriginalPrincipal;
    this.debtAccruedInterestCarry = normalizeNonNegativeMoney(nextDebtAccruedInterestCarry);
    this.debtInterestPaidTotal = normalizeNonNegativeMoney(nextDebtInterestPaidTotal);
    if (nextCategory == RewardCategory.DEBT) {
      this.goal = false;
    }
  }

  public void applyPartialDebtPayment(
      DebtInterestPolicy.PartialPaymentAllocation allocation,
      DebtInterestPolicy.DebtInterestSnapshot currentSnapshot,
      LocalDate userToday) {
    if (!isDebt() || this.type != RewardType.SINGLE_USE) {
      throw new DomainValidationException("Apenas dívidas ativas suportam abatimento parcial.");
    }
    if (allocation == null || currentSnapshot == null) {
      throw new DomainValidationException("Dados de abatimento parcial inválidos.");
    }
    if (allocation.fullyPaid() || allocation.remainingPrincipal().compareTo(BigDecimal.ZERO) <= 0) {
      throw new DomainValidationException("Abatimento parcial não pode zerar o saldo principal.");
    }

    LocalDate safeToday = userToday != null ? userToday : LocalDate.now();
    if (this.debtOriginalPrincipal == null || this.debtOriginalPrincipal.compareTo(BigDecimal.ZERO) <= 0) {
      this.debtOriginalPrincipal = currentSnapshot.originalPrincipal();
    }

    this.price = allocation.remainingPrincipal().setScale(2, RoundingMode.HALF_UP);
    this.debtAccruedInterestCarry = allocation.remainingInterestCarry().setScale(2, RoundingMode.HALF_UP);
    this.debtInterestPaidTotal = allocation.newInterestPaidTotal().setScale(2, RoundingMode.HALF_UP);

    // Regra anti-brecha:
    // - Se ainda está na carência, preserva o relógio original (não ganha novos dias grátis).
    // - Se já saiu da carência, cristaliza juros anteriores em carry e reinicia o relógio hoje
    //   com graceDays = 0 (próximo ciclo de juros sobre o principal reduzido ocorre amanhã).
    if (!currentSnapshot.inGracePeriod()) {
      this.debtInterestStartedOn = safeToday;
      this.debtGraceDays = 0;
    } else if (this.debtInterestStartedOn == null) {
      this.debtInterestStartedOn = safeToday;
    }
  }

  public void updateOrderIndex(int newOrderIndex) {
      if (newOrderIndex < 0) {
          throw new DomainValidationException("O índice de ordem não pode ser negativo.");
      }
      this.orderIndex = newOrderIndex;
  }

  public boolean isGoal() {
    return category != RewardCategory.DEBT && goal;
  }

  public void markAsGoal() {
    if (isDebt()) {
      throw new DomainValidationException("Dívidas não podem ser marcadas como meta de recompensa.");
    }
    this.goal = true;
  }

  public void unmarkAsGoal() {
    this.goal = false;
  }

  // --- Getters  ---

  public UUID getId() {
    return id;
  }

  public UUID getUserId() {
    return userId;
  }

  public String getName() {
    return name;
  }

  public BigDecimal getPrice() {
    return price;
  }

  public List<String> getTags() {
    return tags;
  }

  public RewardType getType() {
    return type;
  }

  public int getOrder_index() {
    return orderIndex;
  }

  public Optional<String> getIcon() {
    return Optional.ofNullable(icon);
  }

  public Optional<String> getDescription() {
    return Optional.ofNullable(description);
  }

  public Optional<RewardCategory> getCategory() {
    return Optional.ofNullable(category);
  }

  public Optional<Integer> getBaseDurationMinutes() {
    return Optional.ofNullable(baseDurationMinutes);
  }

  public Optional<RewardPackageLevel> getPackageLevel() {
    return Optional.ofNullable(packageLevel);
  }

  public List<MysteryBoxLootItem> getLootItems() {
    return lootItems;
  }

  public Optional<DebtReferenceProfile> getDebtReferenceProfile() {
    return Optional.ofNullable(debtReferenceProfile);
  }

  public boolean isDebt() {
    return category == RewardCategory.DEBT;
  }

  public boolean isHardcoreModeEnabled() {
    return category == RewardCategory.DEBT && hardcoreModeEnabled;
  }

  public Optional<LocalDate> getDebtInterestStartedOn() {
    return Optional.ofNullable(debtInterestStartedOn);
  }

  public Optional<BigDecimal> getDebtInterestDailyRate() {
    return Optional.ofNullable(debtInterestDailyRate);
  }

  public Optional<BigDecimal> getDebtInterestCapRate() {
    return Optional.ofNullable(debtInterestCapRate);
  }

  public Optional<Integer> getDebtGraceDays() {
    return Optional.ofNullable(debtGraceDays);
  }

  public Optional<BigDecimal> getDebtOriginalPrincipal() {
    return Optional.ofNullable(debtOriginalPrincipal);
  }

  public BigDecimal getDebtAccruedInterestCarry() {
    return debtAccruedInterestCarry != null ? debtAccruedInterestCarry : ZERO_MONEY;
  }

  public BigDecimal getDebtInterestPaidTotal() {
    return debtInterestPaidTotal != null ? debtInterestPaidTotal : ZERO_MONEY;
  }

  public Optional<LocalDateTime> getCreatedAt() {
    return Optional.ofNullable(createdAt);
  }
}
