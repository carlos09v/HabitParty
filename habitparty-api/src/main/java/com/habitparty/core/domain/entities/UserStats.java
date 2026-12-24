package com.habitparty.core.domain.entities;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOffer;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOutcome;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.exceptions.DomainValidationException;

public class UserStats {
  private UUID userId;
  private BigDecimal currentCoins;
  private BigDecimal totalGoldEarned;
  private int totalXp;
  private int currentStreak;
  private int highestStreak;
  private int totalTasksCompleted;
  private int totalHardTasksCompleted;
  private int totalHardcoreTasksCompleted;
  private int totalFocusMinutes;
  private int totalFocusSessions;
  private int longestFocusSessionMinutes;
  private int totalPomodorosCompleted;
  private int totalRewardsRedeemed;
  private int totalMysteryBoxesOpened;
  private int achievementPoints;
  // Contadores comportamentais das conquistas expandidas (Release 1.2)
  private int totalNightFocusSessions;
  private int totalEarlyFocusSessions;
  private int totalCouponsDepleted;
  private int totalWorkspacesCreated;
  private int totalChecklistTasksCompleted;
  private int totalOnTimeTodosCompleted;
  private int totalCleanHabitCycles;
  private int totalActivityGoalsMet;
  private LocalDate lastStreakDate;
  private int recoverableStreak;
  private LocalDate recoverableStreakMissedDate;
  private LocalDate recoverableStreakExpiresOn;
  private LocalDate lastStreakRecoveryDate;
  private LocalDate lastRecoveredMissedDate;
  private LocalDateTime updatedAt;
  private transient Clock clock = Clock.systemDefaultZone();

  /** Janela "Coruja da Meia-Noite": sessões que terminam entre 23:00 e 04:59 (horário local do usuário). */
  public static final int NIGHT_OWL_START_HOUR = 23;
  public static final int NIGHT_OWL_END_HOUR = 5;
  /** Janela "Madrugador": sessões que começam entre 05:00 e 06:59 (horário local do usuário). */
  public static final int EARLY_BIRD_START_HOUR = 5;
  public static final int EARLY_BIRD_END_HOUR = 7;
  /** Duração mínima (minutos) para uma sessão contar nos contadores de foco. */
  public static final int MIN_FOCUS_MINUTES_FOR_STATS = 10;

  public UserStats(
      UUID userId,
      BigDecimal currentCoins,
      BigDecimal totalGoldEarned,
      int totalXp,
      int currentStreak,
      int highestStreak,
      LocalDateTime updatedAt) {
    this(
        userId,
        currentCoins,
        totalGoldEarned,
        totalXp,
        currentStreak,
        highestStreak,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        updatedAt);
  }

  public UserStats(
      UUID userId,
      BigDecimal currentCoins,
      BigDecimal totalGoldEarned,
      int totalXp,
      int currentStreak,
      int highestStreak,
      int totalTasksCompleted,
      int totalHardTasksCompleted,
      int totalHardcoreTasksCompleted,
      int totalFocusMinutes,
      int totalFocusSessions,
      int longestFocusSessionMinutes,
      int totalPomodorosCompleted,
      int totalRewardsRedeemed,
      int totalMysteryBoxesOpened,
      int achievementPoints,
      LocalDateTime updatedAt) {
    this.userId = userId;
    this.currentCoins = currentCoins != null ? currentCoins : BigDecimal.ZERO;
    this.totalGoldEarned = totalGoldEarned != null ? totalGoldEarned : BigDecimal.ZERO;
    this.totalXp = totalXp;
    this.currentStreak = currentStreak;
    this.highestStreak = highestStreak;
    this.totalTasksCompleted = Math.max(0, totalTasksCompleted);
    this.totalHardTasksCompleted = Math.max(0, totalHardTasksCompleted);
    this.totalHardcoreTasksCompleted = Math.max(0, totalHardcoreTasksCompleted);
    this.totalFocusMinutes = Math.max(0, totalFocusMinutes);
    this.totalFocusSessions = Math.max(0, totalFocusSessions);
    this.longestFocusSessionMinutes = Math.max(0, longestFocusSessionMinutes);
    this.totalPomodorosCompleted = Math.max(0, totalPomodorosCompleted);
    this.totalRewardsRedeemed = Math.max(0, totalRewardsRedeemed);
    this.totalMysteryBoxesOpened = Math.max(0, totalMysteryBoxesOpened);
    this.achievementPoints = Math.max(0, achievementPoints);
    this.updatedAt = updatedAt != null ? updatedAt : LocalDateTime.now();
  }

  public static UserStats createInitial(UUID userId) {
    return new UserStats(
        userId,
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        0,
        0,
        0,
        LocalDateTime.now()
    );
  }

  public UserStats withClock(Clock clock) {
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
    return this;
  }

  private void touch() {
    this.updatedAt = LocalDateTime.now(this.clock != null ? this.clock : Clock.systemDefaultZone());
  }

  public UserLevel getCurrentLevel() {
    return UserLevel.calculateLevel(this.totalXp);
  }

  public UserLevel getNextLevel() {
    return getCurrentLevel().getNextLevel();
  }

  public int getXpToNextLevel() {
    UserLevel current = getCurrentLevel();
    UserLevel nextLevel = current.getNextLevel();
    if (current == nextLevel) {
      return 0;
    }
    return nextLevel.getMinXpRequired() - this.totalXp;
  }

  public void addXp(int xpToAdd) {
    if (xpToAdd <= 0) {
      throw new DomainValidationException("O XP a ser adicionado deve ser maior que zero.");
    }
    this.totalXp += xpToAdd;
    touch();
  }

  public void removeXp(int xpToRemove) {
    if (xpToRemove <= 0) {
      throw new DomainValidationException("O XP a ser removido deve ser maior que zero.");
    }
    this.totalXp = Math.max(0, this.totalXp - xpToRemove);
    touch();
  }

  public void applyPenalty(BigDecimal penaltyAmount, int xpPenalty) {
    if (penaltyAmount != null) {
      this.removeCoins(penaltyAmount);
    }

    if (xpPenalty > 0) {
      int minXpForCurrentLevel = this.getCurrentLevel().getMinXpRequired();
      int xpAfterPenalty = this.totalXp - xpPenalty;
      this.totalXp = Math.max(minXpForCurrentLevel, xpAfterPenalty);
    }
    touch();
  }

  public void incrementStreak() {
    this.currentStreak += 1;
    if (this.currentStreak > this.highestStreak) {
      this.highestStreak = this.currentStreak;
    }
    touch();
  }

  /**
   * Incrementa o streak global de forma idempotente para a data civil {@code streakDate}.
   * Se a ofensiva já foi contabilizada nesta mesma data ou em data posterior, não incrementa novamente.
   */
  public boolean incrementStreakForDate(LocalDate streakDate) {
    if (streakDate == null) {
      incrementStreak();
      return true;
    }
    if (this.lastStreakDate != null && !streakDate.isAfter(this.lastStreakDate)) {
      return false;
    }
    // Somente continua a ofensiva se for o dia imediatamente consecutivo; após hiato > 1 dia reinicia em 1
    if (this.lastStreakDate != null && this.lastStreakDate.plusDays(1).equals(streakDate)) {
      this.currentStreak += 1;
    } else {
      this.currentStreak = 1;
    }
    if (this.currentStreak > this.highestStreak) {
      this.highestStreak = this.currentStreak;
    }
    this.lastStreakDate = streakDate;
    touch();
    return true;
  }

  /**
   * Reverte o incremento de +1 streak ganho hoje quando a única sessão produtiva do dia é excluída.
   */
  public boolean revertTodayStreakIncrement(LocalDate todayDate) {
    if (todayDate == null || !todayDate.equals(this.lastStreakDate) || this.currentStreak <= 0) {
      return false;
    }
    this.currentStreak -= 1;
    this.lastStreakDate = this.currentStreak > 0 ? todayDate.minusDays(1) : null;
    touch();
    return true;
  }

  public void resetStreak() {
    this.currentStreak = 0;
    this.lastStreakDate = null;
    touch();
  }

  /**
   * Expira a ofensiva global na data local {@code today}, preservando uma oferta de recuperação
   * paga por 1 dia quando o usuário perdeu exatamente ontem, tinha streak >= 14 e não está em cooldown.
   */
  public void expireStreakForDate(LocalDate today) {
    if (today != null
        && GlobalStreakRecoveryPolicy.isEligibleStreak(this.currentStreak)
        && this.lastStreakDate != null
        && this.lastStreakDate.equals(today.minusDays(2))
        && !GlobalStreakRecoveryPolicy.isInCooldown(this.lastStreakRecoveryDate, today)) {
      this.recoverableStreak = this.currentStreak;
      this.recoverableStreakMissedDate = today.minusDays(1);
      this.recoverableStreakExpiresOn = today;
    } else if (today != null) {
      clearExpiredStreakRecoveryInternal(today);
    }
    this.currentStreak = 0;
    this.lastStreakDate = null;
    touch();
  }

  public boolean clearExpiredStreakRecovery(LocalDate today) {
    if (clearExpiredStreakRecoveryInternal(today)) {
      touch();
      return true;
    }
    return false;
  }

  private boolean clearExpiredStreakRecoveryInternal(LocalDate today) {
    if (this.recoverableStreak <= 0
        && this.recoverableStreakMissedDate == null
        && this.recoverableStreakExpiresOn == null) {
      return false;
    }
    boolean expired = today == null
        || !GlobalStreakRecoveryPolicy.isEligibleStreak(this.recoverableStreak)
        || this.recoverableStreakExpiresOn == null
        || today.isAfter(this.recoverableStreakExpiresOn);
    if (!expired) {
      return false;
    }
    this.recoverableStreak = 0;
    this.recoverableStreakMissedDate = null;
    this.recoverableStreakExpiresOn = null;
    return true;
  }

  public StreakRecoveryOffer resolveStreakRecoveryOffer(LocalDate today) {
    LocalDate effectiveToday = today != null
        ? today
        : LocalDate.now(this.clock != null ? this.clock : Clock.systemDefaultZone());

    boolean inCooldown = GlobalStreakRecoveryPolicy.isInCooldown(this.lastStreakRecoveryDate, effectiveToday);
    LocalDate activeNextEligible = inCooldown
        ? GlobalStreakRecoveryPolicy.calculateNextEligibleRecoveryDate(this.lastStreakRecoveryDate)
        : null;

    if (inCooldown) {
      return StreakRecoveryOffer.unavailable(activeNextEligible, this.lastRecoveredMissedDate);
    }

    if (GlobalStreakRecoveryPolicy.isEligibleStreak(this.recoverableStreak)
        && this.recoverableStreakMissedDate != null
        && this.recoverableStreakExpiresOn != null
        && effectiveToday.isAfter(this.recoverableStreakMissedDate)
        && !effectiveToday.isAfter(this.recoverableStreakExpiresOn)) {
      boolean alreadySecuredToday = effectiveToday.equals(this.lastStreakDate) && this.currentStreak >= 1;
      int preview = alreadySecuredToday ? this.recoverableStreak + 1 : this.recoverableStreak;
      return new StreakRecoveryOffer(
          true,
          this.recoverableStreak,
          preview,
          GlobalStreakRecoveryPolicy.calculateCost(this.recoverableStreak),
          this.recoverableStreakMissedDate,
          this.recoverableStreakExpiresOn,
          GlobalStreakRecoveryPolicy.MIN_RECOVERABLE_STREAK,
          GlobalStreakRecoveryPolicy.RECOVERY_COOLDOWN_DAYS,
          null,
          this.lastRecoveredMissedDate);
    }

    if (GlobalStreakRecoveryPolicy.isEligibleStreak(this.currentStreak)
        && this.lastStreakDate != null
        && this.lastStreakDate.equals(effectiveToday.minusDays(2))) {
      return new StreakRecoveryOffer(
          true,
          this.currentStreak,
          this.currentStreak,
          GlobalStreakRecoveryPolicy.calculateCost(this.currentStreak),
          effectiveToday.minusDays(1),
          effectiveToday,
          GlobalStreakRecoveryPolicy.MIN_RECOVERABLE_STREAK,
          GlobalStreakRecoveryPolicy.RECOVERY_COOLDOWN_DAYS,
          null,
          this.lastRecoveredMissedDate);
    }

    return StreakRecoveryOffer.unavailable(null, this.lastRecoveredMissedDate);
  }

  public StreakRecoveryOutcome recoverStreak(LocalDate today) {
    LocalDate effectiveToday = today != null
        ? today
        : LocalDate.now(this.clock != null ? this.clock : Clock.systemDefaultZone());

    if (GlobalStreakRecoveryPolicy.isInCooldown(this.lastStreakRecoveryDate, effectiveToday)) {
      LocalDate nextEligible = GlobalStreakRecoveryPolicy.calculateNextEligibleRecoveryDate(this.lastStreakRecoveryDate);
      throw new DomainValidationException(
          "Você já utilizou a proteção de ofensiva recentemente. Próxima recuperação disponível a partir de "
              + nextEligible + ".");
    }

    StreakRecoveryOffer offer = resolveStreakRecoveryOffer(effectiveToday);
    if (!offer.available()) {
      throw new DomainValidationException("Nenhuma ofensiva elegível disponível para recuperação hoje.");
    }

    BigDecimal cost = offer.cost();
    spendMoney(cost, "Você não tem moedas suficientes para recuperar sua ofensiva.");

    boolean alreadySecuredToday = effectiveToday.equals(this.lastStreakDate) && this.currentStreak >= 1;
    int newStreak = alreadySecuredToday ? offer.recoverableStreak() + 1 : offer.recoverableStreak();
    this.currentStreak = newStreak;
    if (this.currentStreak > this.highestStreak) {
      this.highestStreak = this.currentStreak;
    }
    this.lastStreakDate = alreadySecuredToday ? effectiveToday : offer.missedDate();
    this.lastStreakRecoveryDate = effectiveToday;
    this.lastRecoveredMissedDate = offer.missedDate();
    this.recoverableStreak = 0;
    this.recoverableStreakMissedDate = null;
    this.recoverableStreakExpiresOn = null;
    touch();

    return new StreakRecoveryOutcome(
        offer.recoverableStreak(),
        newStreak,
        cost,
        offer.missedDate(),
        alreadySecuredToday);
  }

  public LocalDate getLastStreakDate() {
    return lastStreakDate;
  }

  public void setLastStreakDate(LocalDate lastStreakDate) {
    this.lastStreakDate = lastStreakDate;
  }

  public int getRecoverableStreak() {
    return recoverableStreak;
  }

  public void setRecoverableStreak(int recoverableStreak) {
    this.recoverableStreak = Math.max(0, recoverableStreak);
  }

  public LocalDate getRecoverableStreakMissedDate() {
    return recoverableStreakMissedDate;
  }

  public void setRecoverableStreakMissedDate(LocalDate recoverableStreakMissedDate) {
    this.recoverableStreakMissedDate = recoverableStreakMissedDate;
  }

  public LocalDate getRecoverableStreakExpiresOn() {
    return recoverableStreakExpiresOn;
  }

  public void setRecoverableStreakExpiresOn(LocalDate recoverableStreakExpiresOn) {
    this.recoverableStreakExpiresOn = recoverableStreakExpiresOn;
  }

  public LocalDate getLastStreakRecoveryDate() {
    return lastStreakRecoveryDate;
  }

  public void setLastStreakRecoveryDate(LocalDate lastStreakRecoveryDate) {
    this.lastStreakRecoveryDate = lastStreakRecoveryDate;
  }

  public LocalDate getLastRecoveredMissedDate() {
    return lastRecoveredMissedDate;
  }

  public void setLastRecoveredMissedDate(LocalDate lastRecoveredMissedDate) {
    this.lastRecoveredMissedDate = lastRecoveredMissedDate;
  }

  public void addCoins(BigDecimal amount) {
    if (amount != null && amount.compareTo(BigDecimal.ZERO) > 0) {
      this.currentCoins = this.currentCoins.add(amount);
      this.totalGoldEarned = this.totalGoldEarned.add(amount);
      touch();
    }
  }

  /**
   * Devolve moedas gastas em compras/dívidas estornadas sem inflar {@code totalGoldEarned}.
   */
  public void refundCoins(BigDecimal amount) {
    if (amount != null && amount.compareTo(BigDecimal.ZERO) > 0) {
      this.currentCoins = this.currentCoins.add(amount);
      touch();
    }
  }

  public void removeCoins(BigDecimal penaltyAmount) {
    if (penaltyAmount != null && penaltyAmount.compareTo(BigDecimal.ZERO) > 0) {
      this.currentCoins = this.currentCoins.subtract(penaltyAmount);
      if (this.currentCoins.compareTo(BigDecimal.ZERO) < 0) {
        this.currentCoins = BigDecimal.ZERO;
      }
      touch();
    }
  }

  public void spendMoney(BigDecimal amountToSpend) {
    spendMoney(amountToSpend, "Você não tem moedas suficientes para resgatar esta recompensa.");
  }

  public void spendMoney(BigDecimal amountToSpend, String insufficientFundsMessage) {
    if (amountToSpend == null || amountToSpend.compareTo(BigDecimal.ZERO) < 0) {
      throw new DomainValidationException("Valor de cobrança inválido.");
    }
    if (this.currentCoins.compareTo(amountToSpend) < 0) {
      String message = (insufficientFundsMessage != null && !insufficientFundsMessage.isBlank())
          ? insufficientFundsMessage
          : "Você não tem moedas suficientes para concluir esta operação.";
      throw new DomainValidationException(message);
    }
    this.currentCoins = this.currentCoins.subtract(amountToSpend);
    touch();
  }

  // --- CONTADORES DE CONQUISTAS E VITRINE ---
  public void recordTaskCompleted(boolean isHard, boolean isHardcore) {
    recordTaskCompleted(isHard, isHardcore, 1);
  }

  /**
   * Registra a conclusão de uma tarefa escalando os contadores por {@code effortUnits}
   * (1 unidade base + até 4 etapas recompensadas em tarefas difíceis).
   */
  public void recordTaskCompleted(boolean isHard, boolean isHardcore, int effortUnits) {
    int safeUnits = Math.max(1, effortUnits);
    this.totalTasksCompleted += safeUnits;
    if (isHard) {
      this.totalHardTasksCompleted += safeUnits;
    }
    if (isHardcore) {
      this.totalHardcoreTasksCompleted += safeUnits;
    }
    touch();
  }

  /**
   * Ajusta incrementalmente os contadores de conclusão quando uma tarefa já concluída
   * tem seu esforço/dificuldade elevados após sessão de foco superior, mantendo simetria exata
   * com {@link #revertTaskCompletion}.
   */
  public void recordTaskEffortUpgrade(
      boolean wasHard,
      boolean isNowHard,
      boolean isHardcore,
      int previousUnits,
      int newUnits) {
    int safePrev = Math.max(1, previousUnits);
    int safeNew = Math.max(safePrev, newUnits);
    int deltaUnits = safeNew - safePrev;
    this.totalTasksCompleted += deltaUnits;
    if (isNowHard) {
      this.totalHardTasksCompleted += wasHard ? deltaUnits : safeNew;
    }
    if (isHardcore) {
      this.totalHardcoreTasksCompleted += deltaUnits;
    }
    touch();
  }

  public record TaskReversalOutcome(
      int xpReverted,
      BigDecimal coinsReverted,
      boolean fullyReverted) {
  }

  public record TaskReversalCheck(
      int requiredXp,
      int availableXp,
      int missingXp,
      BigDecimal requiredCoins,
      BigDecimal availableCoins,
      BigDecimal missingCoins,
      boolean insufficientXp,
      boolean insufficientCoins) {
    public boolean canFullyRevert() {
      return !insufficientXp && !insufficientCoins;
    }
  }

  /**
   * Avalia sem mutar o estado se o usuário possui moedas e XP disponíveis (acima do piso
   * do nível atual) suficientes para estornar integralmente uma tarefa concluída.
   */
  public TaskReversalCheck evaluateTaskReversal(int xpToRevert, BigDecimal coinsToRevert) {
    int requiredXp = Math.max(0, xpToRevert);
    int minXpForCurrentLevel = this.getCurrentLevel().getMinXpRequired();
    int availableXp = Math.max(0, this.totalXp - minXpForCurrentLevel);
    int missingXp = Math.max(0, requiredXp - availableXp);
    boolean insufficientXp = missingXp > 0;

    BigDecimal requiredCoins = coinsToRevert != null && coinsToRevert.compareTo(BigDecimal.ZERO) > 0
        ? coinsToRevert
        : BigDecimal.ZERO;
    BigDecimal availableCoins = this.currentCoins != null && this.currentCoins.compareTo(BigDecimal.ZERO) > 0
        ? this.currentCoins
        : BigDecimal.ZERO;
    BigDecimal missingCoins = requiredCoins.subtract(availableCoins).max(BigDecimal.ZERO);
    boolean insufficientCoins = missingCoins.compareTo(BigDecimal.ZERO) > 0;

    return new TaskReversalCheck(
        requiredXp,
        availableXp,
        missingXp,
        requiredCoins,
        availableCoins,
        missingCoins,
        insufficientXp,
        insufficientCoins);
  }

  public TaskReversalOutcome revertTaskCompletion(
      int xpToRevert,
      BigDecimal coinsToRevert,
      boolean isHard,
      boolean isHardcore,
      boolean hasCompletedChecklist,
      boolean wasOnTimeTodo) {
    return revertTaskCompletion(
        xpToRevert,
        coinsToRevert,
        isHard,
        isHardcore,
        hasCompletedChecklist,
        wasOnTimeTodo,
        1);
  }

  /**
   * Estorna os ganhos e contadores de uma tarefa desmarcada (COMPLETED -> PENDING).
   * Respeita o piso do nível atual para XP e saldo não negativo para moedas.
   * {@code fullyReverted} só é verdadeiro quando 100% do XP e das moedas puderam ser estornados.
   */
  public TaskReversalOutcome revertTaskCompletion(
      int xpToRevert,
      BigDecimal coinsToRevert,
      boolean isHard,
      boolean isHardcore,
      boolean hasCompletedChecklist,
      boolean wasOnTimeTodo,
      int effortUnits) {
    int safeUnits = Math.max(1, effortUnits);
    int xpReverted = 0;
    boolean xpFullyReverted = true;
    if (xpToRevert > 0) {
      int minXpForCurrentLevel = this.getCurrentLevel().getMinXpRequired();
      int targetXp = this.totalXp - xpToRevert;
      int nextXp = Math.max(minXpForCurrentLevel, targetXp);
      xpReverted = Math.max(0, this.totalXp - nextXp);
      xpFullyReverted = targetXp >= minXpForCurrentLevel;
      this.totalXp = nextXp;
    }

    BigDecimal coinsReverted = BigDecimal.ZERO;
    boolean coinsFullyReverted = true;
    if (coinsToRevert != null && coinsToRevert.compareTo(BigDecimal.ZERO) > 0) {
      coinsFullyReverted = this.currentCoins.compareTo(coinsToRevert) >= 0;
      coinsReverted = this.currentCoins.min(coinsToRevert);
      this.currentCoins = this.currentCoins.subtract(coinsToRevert);
      if (this.currentCoins.compareTo(BigDecimal.ZERO) < 0) {
        this.currentCoins = BigDecimal.ZERO;
      }
      this.totalGoldEarned = this.totalGoldEarned.subtract(coinsToRevert);
      if (this.totalGoldEarned.compareTo(BigDecimal.ZERO) < 0) {
        this.totalGoldEarned = BigDecimal.ZERO;
      }
    }

    this.totalTasksCompleted = Math.max(0, this.totalTasksCompleted - safeUnits);
    if (isHard) {
      this.totalHardTasksCompleted = Math.max(0, this.totalHardTasksCompleted - safeUnits);
    }
    if (isHardcore) {
      this.totalHardcoreTasksCompleted = Math.max(0, this.totalHardcoreTasksCompleted - safeUnits);
    }
    if (hasCompletedChecklist) {
      this.totalChecklistTasksCompleted = Math.max(0, this.totalChecklistTasksCompleted - 1);
    }
    if (wasOnTimeTodo) {
      this.totalOnTimeTodosCompleted = Math.max(0, this.totalOnTimeTodosCompleted - 1);
    }

    touch();
    return new TaskReversalOutcome(xpReverted, coinsReverted, xpFullyReverted && coinsFullyReverted);
  }

  /**
   * Estorna apenas uma parcela incremental de um Afazer reaberto, mantendo simetria exata
   * com {@link #recordTaskEffortUpgrade} (sem decrementar contadores de checklist ou pontualidade
   * pertencentes à entrega original e suportando deltas de 0 unidades quando houve apenas elevação de dificuldade).
   */
  public TaskReversalOutcome revertIncrementalTaskCompletion(
      int xpToRevert,
      BigDecimal coinsToRevert,
      int deltaUnitsToRevert,
      int hardUnitsToRevert,
      int hardcoreUnitsToRevert) {
    int xpReverted = 0;
    boolean xpFullyReverted = true;
    if (xpToRevert > 0) {
      int minXpForCurrentLevel = this.getCurrentLevel().getMinXpRequired();
      int targetXp = this.totalXp - xpToRevert;
      int nextXp = Math.max(minXpForCurrentLevel, targetXp);
      xpReverted = Math.max(0, this.totalXp - nextXp);
      xpFullyReverted = targetXp >= minXpForCurrentLevel;
      this.totalXp = nextXp;
    }

    BigDecimal coinsReverted = BigDecimal.ZERO;
    boolean coinsFullyReverted = true;
    if (coinsToRevert != null && coinsToRevert.compareTo(BigDecimal.ZERO) > 0) {
      coinsFullyReverted = this.currentCoins.compareTo(coinsToRevert) >= 0;
      coinsReverted = this.currentCoins.min(coinsToRevert);
      this.currentCoins = this.currentCoins.subtract(coinsToRevert);
      if (this.currentCoins.compareTo(BigDecimal.ZERO) < 0) {
        this.currentCoins = BigDecimal.ZERO;
      }
      this.totalGoldEarned = this.totalGoldEarned.subtract(coinsToRevert);
      if (this.totalGoldEarned.compareTo(BigDecimal.ZERO) < 0) {
        this.totalGoldEarned = BigDecimal.ZERO;
      }
    }

    if (deltaUnitsToRevert > 0) {
      this.totalTasksCompleted = Math.max(0, this.totalTasksCompleted - deltaUnitsToRevert);
    }
    if (hardUnitsToRevert > 0) {
      this.totalHardTasksCompleted = Math.max(0, this.totalHardTasksCompleted - hardUnitsToRevert);
    }
    if (hardcoreUnitsToRevert > 0) {
      this.totalHardcoreTasksCompleted = Math.max(0, this.totalHardcoreTasksCompleted - hardcoreUnitsToRevert);
    }

    touch();
    return new TaskReversalOutcome(xpReverted, coinsReverted, xpFullyReverted && coinsFullyReverted);
  }

  public void recordFocusCompleted(int durationMinutes, int completedPomos) {
    if (durationMinutes >= 10) {
      this.totalFocusMinutes += durationMinutes;
      this.totalFocusSessions += 1;
      if (durationMinutes > this.longestFocusSessionMinutes) {
        this.longestFocusSessionMinutes = durationMinutes;
      }
    }
    if (completedPomos > 0) {
      this.totalPomodorosCompleted += completedPomos;
    }
    touch();
  }

  /**
   * Estorna apenas XP ganho em sessão de foco, respeitando o piso do nível atual.
   */
  public void revertFocusXpOnly(int xpToRevert) {
    if (xpToRevert > 0) {
      int minXpForCurrentLevel = this.getCurrentLevel().getMinXpRequired();
      this.totalXp = Math.max(minXpForCurrentLevel, this.totalXp - xpToRevert);
      touch();
    }
  }

  /**
   * Estorna apenas moedas ganhas em sessão de foco, garantindo saldo e total não negativos.
   */
  public void revertFocusCoinsOnly(BigDecimal coinsToRevert) {
    if (coinsToRevert != null && coinsToRevert.compareTo(BigDecimal.ZERO) > 0) {
      this.currentCoins = this.currentCoins.subtract(coinsToRevert);
      if (this.currentCoins.compareTo(BigDecimal.ZERO) < 0) {
        this.currentCoins = BigDecimal.ZERO;
      }
      this.totalGoldEarned = this.totalGoldEarned.subtract(coinsToRevert);
      if (this.totalGoldEarned.compareTo(BigDecimal.ZERO) < 0) {
        this.totalGoldEarned = BigDecimal.ZERO;
      }
      touch();
    }
  }

  /**
   * Estorna apenas contadores de tempo, sessões e pomodoros de foco.
   */
  public void revertFocusActivityCounters(int durationMinutes, int completedPomos) {
    if (durationMinutes >= MIN_FOCUS_MINUTES_FOR_STATS) {
      this.totalFocusMinutes = Math.max(0, this.totalFocusMinutes - durationMinutes);
      this.totalFocusSessions = Math.max(0, this.totalFocusSessions - 1);
    }

    if (completedPomos > 0) {
      this.totalPomodorosCompleted = Math.max(0, this.totalPomodorosCompleted - completedPomos);
    }

    touch();
  }

  /**
   * Estorna os ganhos e contadores de uma sessão de foco excluída.
   * Garante que o XP nunca caia abaixo do mínimo do nível atual e que o saldo de moedas nunca fique negativo.
   */
  public void revertFocusSession(
      int xpToRevert,
      BigDecimal coinsToRevert,
      int durationMinutes,
      int completedPomos) {
    revertFocusXpOnly(xpToRevert);
    revertFocusCoinsOnly(coinsToRevert);
    revertFocusActivityCounters(durationMinutes, completedPomos);
    touch();
  }

  /**
   * Registra o horário da sessão de foco para as conquistas secretas de período
   * (Coruja da Meia-Noite e Madrugador). Usa o horário local enviado pelo cliente.
   */
  public void recordFocusTimeOfDay(LocalDateTime startTime, LocalDateTime endTime, int durationMinutes) {
    adjustFocusTimeOfDayCounters(startTime, endTime, durationMinutes, 1);
  }

  /**
   * Estorna os contadores de período do dia caso uma sessão de foco seja excluída.
   */
  public void revertFocusTimeOfDay(LocalDateTime startTime, LocalDateTime endTime, int durationMinutes) {
    adjustFocusTimeOfDayCounters(startTime, endTime, durationMinutes, -1);
  }

  private void adjustFocusTimeOfDayCounters(
      LocalDateTime startTime, LocalDateTime endTime, int durationMinutes, int delta) {
    if (durationMinutes < MIN_FOCUS_MINUTES_FOR_STATS || startTime == null || endTime == null) {
      return;
    }
    int endHour = endTime.getHour();
    if (endHour >= NIGHT_OWL_START_HOUR || endHour < NIGHT_OWL_END_HOUR) {
      this.totalNightFocusSessions = Math.max(0, this.totalNightFocusSessions + delta);
    }
    int startHour = startTime.getHour();
    if (startHour >= EARLY_BIRD_START_HOUR && startHour < EARLY_BIRD_END_HOUR) {
      this.totalEarlyFocusSessions = Math.max(0, this.totalEarlyFocusSessions + delta);
    }
    touch();
  }

  public void recordCouponDepleted() {
    this.totalCouponsDepleted += 1;
    touch();
  }

  public void revertCouponDepleted() {
    if (this.totalCouponsDepleted > 0) {
      this.totalCouponsDepleted -= 1;
      touch();
    }
  }

  public void recordWorkspaceCreated() {
    this.totalWorkspacesCreated += 1;
    touch();
  }

  public void recordChecklistTaskCompleted() {
    this.totalChecklistTasksCompleted += 1;
    touch();
  }

  public void recordOnTimeTodoCompleted() {
    this.totalOnTimeTodosCompleted += 1;
    touch();
  }

  public void recordCleanHabitCycle() {
    this.totalCleanHabitCycles += 1;
    touch();
  }

  public void recordActivityGoalMet() {
    this.totalActivityGoalsMet += 1;
    touch();
  }

  public void revertActivityGoalMet() {
    if (this.totalActivityGoalsMet > 0) {
      this.totalActivityGoalsMet -= 1;
      touch();
    }
  }

  public void recordRewardRedeemed() {
    this.totalRewardsRedeemed += 1;
    touch();
  }

  public void revertRewardRedeemed() {
    if (this.totalRewardsRedeemed > 0) {
      this.totalRewardsRedeemed -= 1;
      touch();
    }
  }

  public void recordMysteryBoxOpened() {
    this.totalMysteryBoxesOpened += 1;
    touch();
  }

  public void addAchievementPoints(int points) {
    if (points > 0) {
      this.achievementPoints += points;
      touch();
    }
  }

  public UUID getUserId() {
    return userId;
  }

  public void setUserId(UUID userId) {
    this.userId = userId;
  }

  public BigDecimal getCurrentCoins() {
    return currentCoins;
  }

  public void setCurrentCoins(BigDecimal currentCoins) {
    this.currentCoins = currentCoins;
    touch();
  }

  public BigDecimal getTotalGoldEarned() {
    return totalGoldEarned;
  }

  public void setTotalGoldEarned(BigDecimal totalGoldEarned) {
    this.totalGoldEarned = totalGoldEarned;
    touch();
  }

  public int getTotalXp() {
    return totalXp;
  }

  public void setTotalXp(int totalXp) {
    this.totalXp = totalXp;
    touch();
  }

  public int getCurrentStreak() {
    return currentStreak;
  }

  public void setCurrentStreak(int currentStreak) {
    this.currentStreak = currentStreak;
    touch();
  }

  public int getHighestStreak() {
    return highestStreak;
  }

  public void setHighestStreak(int highestStreak) {
    this.highestStreak = highestStreak;
    touch();
  }

  public int getTotalTasksCompleted() {
    return totalTasksCompleted;
  }

  public void setTotalTasksCompleted(int totalTasksCompleted) {
    this.totalTasksCompleted = Math.max(0, totalTasksCompleted);
  }

  public int getTotalHardTasksCompleted() {
    return totalHardTasksCompleted;
  }

  public void setTotalHardTasksCompleted(int totalHardTasksCompleted) {
    this.totalHardTasksCompleted = Math.max(0, totalHardTasksCompleted);
  }

  public int getTotalHardcoreTasksCompleted() {
    return totalHardcoreTasksCompleted;
  }

  public void setTotalHardcoreTasksCompleted(int totalHardcoreTasksCompleted) {
    this.totalHardcoreTasksCompleted = Math.max(0, totalHardcoreTasksCompleted);
  }

  public int getTotalFocusMinutes() {
    return totalFocusMinutes;
  }

  public void setTotalFocusMinutes(int totalFocusMinutes) {
    this.totalFocusMinutes = Math.max(0, totalFocusMinutes);
  }

  public int getTotalFocusSessions() {
    return totalFocusSessions;
  }

  public void setTotalFocusSessions(int totalFocusSessions) {
    this.totalFocusSessions = Math.max(0, totalFocusSessions);
  }

  public int getLongestFocusSessionMinutes() {
    return longestFocusSessionMinutes;
  }

  public void setLongestFocusSessionMinutes(int longestFocusSessionMinutes) {
    this.longestFocusSessionMinutes = Math.max(0, longestFocusSessionMinutes);
  }

  public int getTotalPomodorosCompleted() {
    return totalPomodorosCompleted;
  }

  public void setTotalPomodorosCompleted(int totalPomodorosCompleted) {
    this.totalPomodorosCompleted = Math.max(0, totalPomodorosCompleted);
  }

  public int getTotalRewardsRedeemed() {
    return totalRewardsRedeemed;
  }

  public void setTotalRewardsRedeemed(int totalRewardsRedeemed) {
    this.totalRewardsRedeemed = Math.max(0, totalRewardsRedeemed);
  }

  public int getTotalMysteryBoxesOpened() {
    return totalMysteryBoxesOpened;
  }

  public void setTotalMysteryBoxesOpened(int totalMysteryBoxesOpened) {
    this.totalMysteryBoxesOpened = Math.max(0, totalMysteryBoxesOpened);
  }

  public int getAchievementPoints() {
    return achievementPoints;
  }

  public void setAchievementPoints(int achievementPoints) {
    this.achievementPoints = Math.max(0, achievementPoints);
  }

  public int getTotalNightFocusSessions() {
    return totalNightFocusSessions;
  }

  public void setTotalNightFocusSessions(int totalNightFocusSessions) {
    this.totalNightFocusSessions = Math.max(0, totalNightFocusSessions);
  }

  public int getTotalEarlyFocusSessions() {
    return totalEarlyFocusSessions;
  }

  public void setTotalEarlyFocusSessions(int totalEarlyFocusSessions) {
    this.totalEarlyFocusSessions = Math.max(0, totalEarlyFocusSessions);
  }

  public int getTotalCouponsDepleted() {
    return totalCouponsDepleted;
  }

  public void setTotalCouponsDepleted(int totalCouponsDepleted) {
    this.totalCouponsDepleted = Math.max(0, totalCouponsDepleted);
  }

  public int getTotalWorkspacesCreated() {
    return totalWorkspacesCreated;
  }

  public void setTotalWorkspacesCreated(int totalWorkspacesCreated) {
    this.totalWorkspacesCreated = Math.max(0, totalWorkspacesCreated);
  }

  public int getTotalChecklistTasksCompleted() {
    return totalChecklistTasksCompleted;
  }

  public void setTotalChecklistTasksCompleted(int totalChecklistTasksCompleted) {
    this.totalChecklistTasksCompleted = Math.max(0, totalChecklistTasksCompleted);
  }

  public int getTotalOnTimeTodosCompleted() {
    return totalOnTimeTodosCompleted;
  }

  public void setTotalOnTimeTodosCompleted(int totalOnTimeTodosCompleted) {
    this.totalOnTimeTodosCompleted = Math.max(0, totalOnTimeTodosCompleted);
  }

  public int getTotalCleanHabitCycles() {
    return totalCleanHabitCycles;
  }

  public void setTotalCleanHabitCycles(int totalCleanHabitCycles) {
    this.totalCleanHabitCycles = Math.max(0, totalCleanHabitCycles);
  }

  public int getTotalActivityGoalsMet() {
    return totalActivityGoalsMet;
  }

  public void setTotalActivityGoalsMet(int totalActivityGoalsMet) {
    this.totalActivityGoalsMet = Math.max(0, totalActivityGoalsMet);
  }

  public LocalDateTime getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(LocalDateTime updatedAt) {
    this.updatedAt = updatedAt;
  }
}
