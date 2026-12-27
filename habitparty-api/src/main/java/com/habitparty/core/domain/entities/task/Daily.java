package com.habitparty.core.domain.entities.task;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatMonthlyOption;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;

public non-sealed class Daily extends Task {
  public static final int CONSISTENCY_BONUS_THRESHOLD = 14;
  public static final int WEEKLY_CONSISTENCY_BONUS_THRESHOLD = 8;
  public static final int MONTHLY_CONSISTENCY_BONUS_THRESHOLD = 3;
  public static final int YEARLY_CONSISTENCY_BONUS_THRESHOLD = 2;

  public static int consistencyBonusThresholdFor(DailyRepeatType repeatType) {
    if (repeatType == null) {
      return CONSISTENCY_BONUS_THRESHOLD;
    }
    return switch (repeatType) {
      case DAILY -> CONSISTENCY_BONUS_THRESHOLD;
      case WEEKLY -> WEEKLY_CONSISTENCY_BONUS_THRESHOLD;
      case MONTHLY -> MONTHLY_CONSISTENCY_BONUS_THRESHOLD;
      case YEARLY -> YEARLY_CONSISTENCY_BONUS_THRESHOLD;
    };
  }

  public int getConsistencyBonusThreshold() {
    return consistencyBonusThresholdFor(this.repeatType);
  }

  private int currentStreak;
  private int highestStreak;
  private boolean highestStreakPreviouslyAchieved;
  private int previousStreakBeforeBreak;
  private LocalDate streakBrokenOnDate;
  private LocalDate startDate;
  private DailyRepeatType repeatType;
  private int repeatEvery;
  private List<DailyDaysOfWeek> daysOfWeek;
  private EnumSet<DayOfWeek> allowedDaysOfWeek = EnumSet.noneOf(DayOfWeek.class);
  private DailyRepeatMonthlyOption monthlyOpt;
  private LocalDateTime lastCompletedAt;

  public Daily(
      // --- Campos da Base (Task) ---
      UUID id, UUID boardColumnId, UUID userId, String name,
      String description, int orderIndex, TaskPriority priority,
      List<String> tags, TaskDifficulty difficulty, TaskStatus status,
      TaskType taskType, boolean isHardcoreModeEnabled, LocalDate dueDate,
      LocalDateTime createdAt, List<ChecklistItem> checklist,

      // --- Campos Específicos (Daily) ---
      int currentStreak, LocalDate startDate, DailyRepeatType repeatType,
      int repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOpt,
      LocalDateTime lastCompletedAt) {

    super(id, boardColumnId, userId, name, description, orderIndex, priority,
        tags, difficulty, status, taskType, isHardcoreModeEnabled, dueDate, createdAt, checklist);

    // --- VALIDAÇÕES DE DOMÍNIO ---
    if (startDate == null) {
      throw new DomainValidationException("A data de início (startDate) é obrigatória para tarefas Diárias.");
    }
    if (repeatType == null) {
      throw new DomainValidationException("O tipo de repetição (repeatType) é obrigatório.");
    }
    if (repeatEvery <= 0) {
      throw new DomainValidationException("O intervalo de repetição (repeatEvery) deve ser maior que zero.");
    }

    switch (repeatType) {
      case DAILY -> {
        this.daysOfWeek = null;
        this.monthlyOpt = null;
      }
      case WEEKLY -> {
        if (daysOfWeek == null || daysOfWeek.isEmpty()) {
          throw new DomainValidationException("Para repetições semanais, informe ao menos um dia da semana.");
        }
        this.daysOfWeek = daysOfWeek;
        this.monthlyOpt = null;
      }
      case MONTHLY -> {
        if (monthlyOpt == null) {
          throw new DomainValidationException("Para repetições mensais, a regra do mês (monthlyOpt) é obrigatória.");
        }
        this.monthlyOpt = monthlyOpt;
        this.daysOfWeek = null;
      }
      case YEARLY -> {
        this.daysOfWeek = null;
        this.monthlyOpt = null;
      }
    }

    this.allowedDaysOfWeek = buildAllowedDaysOfWeek(this.daysOfWeek);
    this.currentStreak = currentStreak;
    this.highestStreak = Math.max(0, currentStreak);
    this.startDate = startDate;
    this.repeatType = repeatType;
    this.repeatEvery = repeatEvery;
    this.lastCompletedAt = lastCompletedAt;

    LocalDate today = LocalDate.now();
    LocalDate initialReferenceDate = today.isAfter(this.startDate) ? today : this.startDate;
    this.dueDate = (dueDate != null) ? dueDate : calculateNextOccurrence(initialReferenceDate, true);
  }

  public LocalDate calculateNextOccurrence(LocalDate referenceDate, boolean isFirstTime) {
    // Se for a primeira vez que a tarefa é criada, não aplicamos o multiplicador.
    // Se estivermos concluindo a tarefa, aplicamos o salto (ex: +2 meses, +1 ano).
    int jump = isFirstTime ? 0 : this.repeatEvery;

    switch (this.repeatType) {
      case DAILY:
        return referenceDate.plusDays(jump);

      case WEEKLY:
        if (this.daysOfWeek == null || this.daysOfWeek.isEmpty()) {
          return referenceDate;
        }
        if (isFirstTime) {
          for (int i = 0; i < 7; i++) {
            LocalDate candidate = referenceDate.plusDays(i);
            if (matchesDayOfWeek(candidate)) {
              return candidate;
            }
          }
          return referenceDate;
        }

        // 1. Procura o próximo dia compatível ainda dentro da semana ISO corrente (Seg..Dom)
        LocalDate currentWeekEnd = referenceDate.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        LocalDate cursor = referenceDate.plusDays(1);
        while (!cursor.isAfter(currentWeekEnd)) {
          if (matchesDayOfWeek(cursor)) {
            return cursor;
          }
          cursor = cursor.plusDays(1);
        }

        // 2. Sem dias restantes na semana atual: salta repeatEvery semanas para o próximo ciclo semanal
        LocalDate currentWeekStart = referenceDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate nextCycleWeekStart = currentWeekStart.plusWeeks(this.repeatEvery);
        for (int i = 0; i < 7; i++) {
          LocalDate candidate = nextCycleWeekStart.plusDays(i);
          if (matchesDayOfWeek(candidate)) {
            return candidate;
          }
        }
        return referenceDate; // Fallback

      case MONTHLY: {
        if (isFirstTime) {
          return referenceDate;
        }
        LocalDate anchor = this.startDate != null ? this.startDate : referenceDate;
        YearMonth targetYm = YearMonth.from(referenceDate).plusMonths(jump);

        if (this.monthlyOpt == DailyRepeatMonthlyOption.DAY_OF_THE_MONTH) {
          // Ancora no dia original de startDate (ex: dia 31 -> 28 em Fev -> 31 em Mar)
          return targetYm.atDay(Math.min(anchor.getDayOfMonth(), targetYm.lengthOfMonth()));
        } else {
          // DAY_OF_THE_WEEK (Ex: Repete toda "5ª Quinta-feira" ou "2ª Terça-feira" do mês)
          int ordinalWeek = (anchor.getDayOfMonth() - 1) / 7 + 1;
          DayOfWeek dayOfWeek = anchor.getDayOfWeek();
          LocalDate candidate = targetYm.atDay(1)
              .with(TemporalAdjusters.dayOfWeekInMonth(ordinalWeek, dayOfWeek));
          // Se a 5ª ocorrência não existir no mês alvo (ex: Fevereiro), limita à última ocorrência do mês
          if (!YearMonth.from(candidate).equals(targetYm)) {
            candidate = targetYm.atEndOfMonth().with(TemporalAdjusters.previousOrSame(dayOfWeek));
          }
          return candidate;
        }
      }

      case YEARLY: {
        if (isFirstTime) {
          return referenceDate;
        }
        LocalDate anchor = this.startDate != null ? this.startDate : referenceDate;
        YearMonth targetYm = YearMonth.of(referenceDate.getYear() + jump, anchor.getMonth());
        // Ancora no dia original (ex: 29/Fev em ano bissexto -> 28/Fev em anos comuns -> 29/Fev no próximo bissexto)
        return targetYm.atDay(Math.min(anchor.getDayOfMonth(), targetYm.lengthOfMonth()));
      }

      default:
        return referenceDate;
    }
  }

  public void updateDailyDetails(LocalDate newStartDate, DailyRepeatType newRepeatType, int newRepeatEvery,
      List<DailyDaysOfWeek> newDaysOfWeek, DailyRepeatMonthlyOption newMonthlyOpt) {
    updateDailyDetails(newStartDate, newRepeatType, newRepeatEvery, newDaysOfWeek, newMonthlyOpt, LocalDate.now());
  }

  public void updateDailyDetails(LocalDate newStartDate, DailyRepeatType newRepeatType, int newRepeatEvery,
      List<DailyDaysOfWeek> newDaysOfWeek, DailyRepeatMonthlyOption newMonthlyOpt, LocalDate todayReference) {
    LocalDate previousStartDate = this.startDate;
    DailyRepeatType previousRepeatType = this.repeatType;
    int previousRepeatEvery = this.repeatEvery;
    List<DailyDaysOfWeek> previousDaysOfWeek = this.daysOfWeek != null ? List.copyOf(this.daysOfWeek) : List.of();
    DailyRepeatMonthlyOption previousMonthlyOpt = this.monthlyOpt;

    // Valida todas as invariantes ANTES de mutar o estado (evita poison pills)
    LocalDate nextStartDate = newStartDate != null ? newStartDate : this.startDate;
    DailyRepeatType nextRepeatType = newRepeatType != null ? newRepeatType : this.repeatType;
    int nextRepeatEvery = newRepeatEvery > 0 ? newRepeatEvery : this.repeatEvery;
    List<DailyDaysOfWeek> nextDaysOfWeek;
    DailyRepeatMonthlyOption nextMonthlyOpt;

    switch (nextRepeatType) {
      case DAILY, YEARLY -> {
        nextDaysOfWeek = null;
        nextMonthlyOpt = null;
      }
      case WEEKLY -> {
        nextDaysOfWeek = (newDaysOfWeek != null && !newDaysOfWeek.isEmpty())
            ? List.copyOf(newDaysOfWeek)
            : this.daysOfWeek;
        if (nextDaysOfWeek == null || nextDaysOfWeek.isEmpty()) {
          throw new DomainValidationException("Para repetições semanais, informe ao menos um dia da semana.");
        }
        nextMonthlyOpt = null;
      }
      case MONTHLY -> {
        nextMonthlyOpt = newMonthlyOpt != null ? newMonthlyOpt : this.monthlyOpt;
        if (nextMonthlyOpt == null) {
          throw new DomainValidationException("Para repetições mensais, a regra do mês (monthlyOpt) é obrigatória.");
        }
        nextDaysOfWeek = null;
      }
      default -> throw new DomainValidationException("Tipo de repetição inválido.");
    }

    this.startDate = nextStartDate;
    this.repeatType = nextRepeatType;
    this.repeatEvery = nextRepeatEvery;
    this.daysOfWeek = nextDaysOfWeek;
    this.monthlyOpt = nextMonthlyOpt;
    this.allowedDaysOfWeek = buildAllowedDaysOfWeek(this.daysOfWeek);

    LocalDate today = todayReference != null ? todayReference : LocalDate.now();
    this.refreshStreakForDate(today);

    List<DailyDaysOfWeek> resolvedDays = this.daysOfWeek != null ? List.copyOf(this.daysOfWeek) : List.of();
    boolean sameDays = resolvedDays.size() == previousDaysOfWeek.size()
        && new java.util.HashSet<>(resolvedDays).equals(new java.util.HashSet<>(previousDaysOfWeek));
    boolean scheduleChanged = !Objects.equals(this.startDate, previousStartDate)
        || this.repeatType != previousRepeatType
        || this.repeatEvery != previousRepeatEvery
        || !sameDays
        || this.monthlyOpt != previousMonthlyOpt;

    if (!scheduleChanged && this.dueDate != null) {
      return;
    }

    // Recalcula o dueDate mantendo a âncora de startDate para repetições com salto (DAILY > 1, MONTHLY, YEARLY)
    this.dueDate = calculateNextOccurrence(this.startDate, true);
    if (today.isAfter(this.dueDate)) {
      advanceDueDateToAtLeast(today);
    }
  }

  public void recalculateInitialDueDate(LocalDate todayReference) {
    LocalDate today = todayReference != null ? todayReference : LocalDate.now();
    LocalDate initialReferenceDate = today.isAfter(this.startDate) ? today : this.startDate;
    this.dueDate = calculateNextOccurrence(initialReferenceDate, true);
  }

  private static EnumSet<DayOfWeek> buildAllowedDaysOfWeek(List<DailyDaysOfWeek> days) {
    EnumSet<DayOfWeek> result = EnumSet.noneOf(DayOfWeek.class);
    if (days != null) {
      for (DailyDaysOfWeek day : days) {
        if (day != null) {
          result.add(DayOfWeek.valueOf(day.name()));
        }
      }
    }
    return result;
  }

  private boolean matchesDayOfWeek(LocalDate date) {
    return this.allowedDaysOfWeek.contains(date.getDayOfWeek());
  }

  /**
   * Verifica se uma data específica corresponde a uma ocorrência agendada desta Diária,
   * respeitando {@code startDate}, {@code repeatType}, {@code repeatEvery}, {@code daysOfWeek}
   * e {@code monthlyOpt}.
   */
  public boolean isScheduledOn(LocalDate date) {
    return isScheduledOn(
        date,
        this.startDate,
        this.repeatType,
        this.repeatEvery,
        this.allowedDaysOfWeek,
        this.monthlyOpt);
  }

  /**
   * Variante estática compartilhada com projeções de leitura enxutas (ex.: tarefas focáveis),
   * mantendo fonte única de verdade da recorrência de Diárias no domínio.
   */
  public static boolean isScheduledOn(
      LocalDate date,
      LocalDate startDate,
      DailyRepeatType repeatType,
      int repeatEvery,
      EnumSet<DayOfWeek> allowedDays,
      DailyRepeatMonthlyOption monthlyOpt) {
    if (date == null || repeatType == null) {
      return false;
    }
    if (startDate != null && date.isBefore(startDate)) {
      return false;
    }
    LocalDate anchor = startDate != null ? startDate : date;
    int safeEvery = Math.max(1, repeatEvery);

    return switch (repeatType) {
      case DAILY -> {
        if (safeEvery == 1) {
          yield true;
        }
        long daysSinceStart = ChronoUnit.DAYS.between(anchor, date);
        yield daysSinceStart >= 0 && daysSinceStart % safeEvery == 0;
      }
      case WEEKLY -> {
        if (allowedDays == null || !allowedDays.contains(date.getDayOfWeek())) {
          yield false;
        }
        if (safeEvery == 1) {
          yield true;
        }
        LocalDate firstOccurrence = findFirstWeeklyOccurrence(anchor, allowedDays);
        if (date.isBefore(firstOccurrence)) {
          yield false;
        }
        LocalDate startWeek = firstOccurrence.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate targetWeek = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        long weeksBetween = ChronoUnit.WEEKS.between(startWeek, targetWeek);
        yield weeksBetween >= 0 && weeksBetween % safeEvery == 0;
      }
      case MONTHLY -> {
        YearMonth startYm = YearMonth.from(anchor);
        YearMonth targetYm = YearMonth.from(date);
        long monthsBetween = ChronoUnit.MONTHS.between(startYm, targetYm);
        if (monthsBetween < 0 || monthsBetween % safeEvery != 0) {
          yield false;
        }
        if (monthlyOpt == DailyRepeatMonthlyOption.DAY_OF_THE_MONTH) {
          LocalDate expected = targetYm.atDay(Math.min(anchor.getDayOfMonth(), targetYm.lengthOfMonth()));
          yield date.equals(expected);
        }
        int ordinalWeek = (anchor.getDayOfMonth() - 1) / 7 + 1;
        DayOfWeek dayOfWeek = anchor.getDayOfWeek();
        LocalDate expected = targetYm.atDay(1)
            .with(TemporalAdjusters.dayOfWeekInMonth(ordinalWeek, dayOfWeek));
        if (!YearMonth.from(expected).equals(targetYm)) {
          expected = targetYm.atEndOfMonth().with(TemporalAdjusters.previousOrSame(dayOfWeek));
        }
        yield date.equals(expected);
      }
      case YEARLY -> {
        int yearsBetween = date.getYear() - anchor.getYear();
        if (yearsBetween < 0 || yearsBetween % safeEvery != 0) {
          yield false;
        }
        if (date.getMonth() != anchor.getMonth()) {
          yield false;
        }
        YearMonth targetYm = YearMonth.of(date.getYear(), anchor.getMonth());
        LocalDate expected = targetYm.atDay(Math.min(anchor.getDayOfMonth(), targetYm.lengthOfMonth()));
        yield date.equals(expected);
      }
    };
  }

  private static LocalDate findFirstWeeklyOccurrence(LocalDate anchor, EnumSet<DayOfWeek> allowedDays) {
    if (allowedDays == null || allowedDays.isEmpty()) {
      return anchor;
    }
    for (int i = 0; i < 7; i++) {
      LocalDate candidate = anchor.plusDays(i);
      if (allowedDays.contains(candidate.getDayOfWeek())) {
        return candidate;
      }
    }
    return anchor;
  }

  public void shiftToNextOccurrence(LocalDate referenceDate) {
    this.dueDate = calculateNextOccurrence(referenceDate, false);
  }

  /**
   * Avança dueDate para a primeira ocorrência válida >= minDate caso esteja atrasada.
   */
  public void advanceDueDateToAtLeast(LocalDate minDate) {
    if (minDate == null || (this.dueDate != null && !this.dueDate.isBefore(minDate))) {
      return;
    }
    LocalDate cursor = this.dueDate != null ? this.dueDate : minDate;
    if (this.repeatType == DailyRepeatType.DAILY && cursor.isBefore(minDate)) {
      long daysBetween = java.time.temporal.ChronoUnit.DAYS.between(cursor, minDate);
      long steps = (daysBetween + this.repeatEvery - 1) / this.repeatEvery;
      this.dueDate = cursor.plusDays(steps * this.repeatEvery);
      return;
    }
    int guard = 0;
    while (cursor.isBefore(minDate) && guard < 1000) {
      LocalDate next = calculateNextOccurrence(cursor, false);
      if (!next.isAfter(cursor)) {
        cursor = minDate;
        break;
      }
      cursor = next;
      guard++;
    }
    this.dueDate = cursor.isBefore(minDate) ? minDate : cursor;
  }

  public boolean isStreakStillActive(LocalDate referenceDate) {
    if (this.currentStreak <= 0) {
      return false;
    }
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    if (this.getStatus() == TaskStatus.PENDING && this.dueDate != null) {
      return !this.dueDate.isBefore(effectiveDate);
    }
    if (this.lastCompletedAt != null) {
      LocalDate lastDate = this.lastCompletedAt.toLocalDate();
      if (lastDate.isBefore(effectiveDate)) {
        LocalDate nextExpected = calculateNextOccurrence(lastDate, false);
        if (nextExpected.isBefore(effectiveDate)) {
          return false;
        }
      }
    }
    return true;
  }

  public int getEffectiveStreak(LocalDate referenceDate) {
    return isStreakStillActive(referenceDate) ? this.currentStreak : 0;
  }

  public void refreshStreakForDate(LocalDate referenceDate) {
    if (this.currentStreak > 0 && !isStreakStillActive(referenceDate)) {
      breakStreak(referenceDate);
    }
  }

  @Override
  public TaskReward calculateReward() {
    return calculateReward(LocalDate.now());
  }

  @Override
  public TaskReward calculateReward(LocalDate referenceDate) {
    return calculateRewardForUnits(referenceDate, 1, true);
  }

  private boolean isStreakContinuousForDate(LocalDate targetDate) {
    if (this.currentStreak <= 0 || targetDate == null) {
      return false;
    }
    if (this.lastCompletedAt != null) {
      LocalDate lastDate = this.lastCompletedAt.toLocalDate();
      if (!lastDate.isBefore(targetDate)) {
        return true;
      }
      LocalDate nextExpected = calculateNextOccurrence(lastDate, false);
      return !nextExpected.isBefore(targetDate);
    }
    return this.dueDate != null && !this.dueDate.isBefore(targetDate);
  }

  private boolean canPreserveStreakForYesterdayBreak(LocalDate brokenOnDate) {
    if (brokenOnDate == null) {
      return false;
    }
    LocalDate yesterday = brokenOnDate.minusDays(1);
    if (!isScheduledOn(yesterday)) {
      return false;
    }
    if (this.lastCompletedAt != null) {
      LocalDate lastDate = this.lastCompletedAt.toLocalDate();
      if (!lastDate.isBefore(yesterday)) {
        return false;
      }
      LocalDate nextExpected = calculateNextOccurrence(lastDate, false);
      if (nextExpected.equals(yesterday)) {
        return true;
      }
      return this.dueDate != null
          && this.dueDate.equals(yesterday)
          && calculateNextOccurrence(nextExpected, false).equals(yesterday);
    }
    return this.dueDate != null && this.dueDate.equals(yesterday);
  }

  @Override
  public void initializeHardcoreBonusEligibility(LocalDate referenceDate) {
    LocalDate effectiveToday = referenceDate != null ? referenceDate : LocalDate.now();
    if (!this.isHardcoreModeEnabled()) {
      restoreHardcoreBonusEligibleFrom(null);
      return;
    }
    LocalDate nextEligible;
    if (this.startDate != null && this.startDate.isAfter(effectiveToday)) {
      LocalDate firstOccurrence = calculateNextOccurrence(this.startDate, true);
      nextEligible = firstOccurrence.isAfter(effectiveToday) ? firstOccurrence : effectiveToday.plusDays(1);
    } else {
      LocalDate nextOccurrence = calculateNextOccurrence(effectiveToday, false);
      nextEligible = nextOccurrence.isAfter(effectiveToday) ? nextOccurrence : effectiveToday.plusDays(1);
    }
    restoreHardcoreBonusEligibleFrom(nextEligible);
  }

  @Override
  public boolean isHardcoreBonusEligible(LocalDate referenceDate) {
    if (!this.isHardcoreModeEnabled()) {
      return false;
    }
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    return getHardcoreBonusEligibleFrom()
        .map(eligibleFrom -> !effectiveDate.isBefore(eligibleFrom))
        .orElse(false);
  }

  public TaskReward calculateYesterdayReward(LocalDate yesterday, LocalDate today) {
    LocalDate effectiveToday = today != null ? today : LocalDate.now();
    LocalDate effectiveYesterday = yesterday != null ? yesterday : effectiveToday.minusDays(1);
    boolean completedTodayAlready = this.getStatus() == TaskStatus.COMPLETED
        && this.lastCompletedAt != null
        && !this.lastCompletedAt.toLocalDate().isBefore(effectiveToday);
    int restoredBaseStreak;
    if (this.previousStreakBeforeBreak > 0
        && this.streakBrokenOnDate != null
        && this.streakBrokenOnDate.equals(effectiveToday)) {
      restoredBaseStreak = this.previousStreakBeforeBreak;
    } else if (completedTodayAlready) {
      restoredBaseStreak = 0;
    } else if (isStreakContinuousForDate(effectiveYesterday)) {
      restoredBaseStreak = this.currentStreak;
    } else {
      restoredBaseStreak = 0;
    }
    boolean applyBonus = restoredBaseStreak >= this.getConsistencyBonusThreshold();
    return calculateRewardForUnitsWithBonus(1, applyBonus);
  }

  @Override
  public TaskReward calculatePenalty(LocalDate referenceDate) {
    // Penalidades não devem ser amplificadas pelo bônus de consistência de +10% (alinha com rollover e frontend)
    TaskReward pendingBase = calculateDifficultyBaseReward(1);
    return calculateHalfPenalty(pendingBase);
  }

  private TaskReward calculateRewardForUnits(
      LocalDate referenceDate,
      int effortUnits,
      boolean applyConsistencyBonus) {
    int effectiveStreak = getEffectiveStreak(referenceDate);
    boolean applyBonus = applyConsistencyBonus && effectiveStreak >= this.getConsistencyBonusThreshold();
    return calculateRewardForUnitsWithBonus(effortUnits, applyBonus);
  }

  private TaskReward calculateRewardForUnitsWithBonus(int effortUnits, boolean applyConsistencyBonus) {
    // 1. Base pela DIFICULDADE (Exclusivo de Daily/Todo) escalada pelas unidades de esforço
    TaskReward unitScaledBase = calculateDifficultyBaseReward(effortUnits);
    int baseXp = unitScaledBase.xp();
    BigDecimal baseCoins = unitScaledBase.coins();

    // 2. Bônus de consistência de +10% após 14 execuções seguidas nos dias agendados (sem decaimento)
    BigDecimal multiplier = applyConsistencyBonus
        ? DAILY_CONSISTENCY_BONUS_RATE
        : BigDecimal.ONE;

    int finalXp = Math.max(
        1,
        BigDecimal.valueOf(baseXp)
            .multiply(multiplier)
            .setScale(0, java.math.RoundingMode.HALF_UP)
            .intValue());

    BigDecimal finalCoins = baseCoins
        .multiply(multiplier)
        .setScale(2, java.math.RoundingMode.HALF_UP);

    if (finalCoins.compareTo(MIN_COINS) < 0) {
      finalCoins = MIN_COINS;
    }

    return new TaskReward(finalXp, finalCoins);
  }

  @Override
  public void registerCompletion() {
    registerCompletion(LocalDateTime.now());
  }

  @Override
  public void registerCompletion(LocalDateTime completionTime) {
    LocalDateTime effectiveTime = completionTime != null ? completionTime : LocalDateTime.now();
    LocalDate today = effectiveTime.toLocalDate();
    if (this.streakBrokenOnDate != null && !this.streakBrokenOnDate.equals(today)) {
      this.previousStreakBeforeBreak = 0;
      this.streakBrokenOnDate = null;
    }
    if (this.currentStreak > 0 && !isStreakStillActive(today)) {
      if (canPreserveStreakForYesterdayBreak(today)) {
        this.previousStreakBeforeBreak = this.currentStreak;
        this.streakBrokenOnDate = today;
      } else {
        this.previousStreakBeforeBreak = 0;
        this.streakBrokenOnDate = null;
      }
      this.currentStreak = 1;
    } else {
      this.currentStreak++;
    }
    if (this.currentStreak > this.highestStreak) {
      this.highestStreak = this.currentStreak;
      this.highestStreakPreviouslyAchieved = false;
    } else if (this.currentStreak == this.highestStreak && this.highestStreak > 0) {
      this.highestStreakPreviouslyAchieved = true;
    }
    this.lastCompletedAt = effectiveTime;
  }

  /**
   * Registra conclusão retroativa referente ao dia anterior (D-1), restaurando a ofensiva
   * quebrada na virada de hoje quando aplicável e preservando o estado pendente/concluído de hoje.
   */
  public void registerYesterdayCompletion(LocalDate yesterday, LocalDate today) {
    LocalDate effectiveToday = today != null ? today : LocalDate.now();
    LocalDate effectiveYesterday = yesterday != null ? yesterday : effectiveToday.minusDays(1);
    boolean completedTodayAlready = this.getStatus() == TaskStatus.COMPLETED
        && this.lastCompletedAt != null
        && !this.lastCompletedAt.toLocalDate().isBefore(effectiveToday);
    boolean canRestoreBrokenStreak = this.previousStreakBeforeBreak > 0
        && this.streakBrokenOnDate != null
        && this.streakBrokenOnDate.equals(effectiveToday);

    if (canRestoreBrokenStreak) {
      this.currentStreak = this.previousStreakBeforeBreak + 1 + (completedTodayAlready ? 1 : 0);
      this.previousStreakBeforeBreak = 0;
      this.streakBrokenOnDate = null;
    } else if (completedTodayAlready) {
      this.currentStreak = Math.max(1, this.currentStreak) + 1;
    } else if (this.currentStreak > 0 && isStreakContinuousForDate(effectiveYesterday)) {
      this.currentStreak++;
    } else {
      this.currentStreak = 1;
    }

    if (this.currentStreak > this.highestStreak) {
      this.highestStreak = this.currentStreak;
      this.highestStreakPreviouslyAchieved = false;
    } else if (this.currentStreak == this.highestStreak && this.highestStreak > 0) {
      this.highestStreakPreviouslyAchieved = true;
    }

    LocalDateTime yesterdayEndOfDay = effectiveYesterday.atTime(23, 59, 0);
    if (this.lastCompletedAt == null || this.lastCompletedAt.toLocalDate().isBefore(effectiveYesterday)) {
      this.lastCompletedAt = yesterdayEndOfDay;
    }
  }

  public void restoreHighestStreak(int highestStreak) {
    int restored = Math.max(Math.max(0, this.currentStreak), Math.max(0, highestStreak));
    if (restored > this.currentStreak) {
      this.highestStreakPreviouslyAchieved = true;
    }
    this.highestStreak = restored;
  }

  public void restoreHighestStreakPreviouslyAchieved(boolean previouslyAchieved) {
    this.highestStreakPreviouslyAchieved = this.highestStreakPreviouslyAchieved || previouslyAchieved;
  }

  public boolean isHighestStreakPreviouslyAchieved() {
    return highestStreakPreviouslyAchieved;
  }

  public void restoreStreakBreakMetadata(int previousStreakBeforeBreak, LocalDate streakBrokenOnDate) {
    this.previousStreakBeforeBreak = Math.max(0, previousStreakBeforeBreak);
    this.streakBrokenOnDate = this.previousStreakBeforeBreak > 0 ? streakBrokenOnDate : null;
  }

  @Override
  public boolean isRewardAlreadyClaimed() {
    return isRewardAlreadyClaimed(LocalDate.now());
  }

  @Override
  public boolean isRewardAlreadyClaimed(LocalDate referenceDate) {
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    return this.lastCompletedAt != null && !this.lastCompletedAt.toLocalDate().isBefore(effectiveDate);
  }

  public void breakStreak() {
    breakStreak(null);
  }

  public void breakStreak(LocalDate brokenOnDate) {
    if (this.currentStreak > 0) {
      if (canPreserveStreakForYesterdayBreak(brokenOnDate)) {
        this.previousStreakBeforeBreak = this.currentStreak;
        this.streakBrokenOnDate = brokenOnDate;
      } else {
        this.previousStreakBeforeBreak = 0;
        this.streakBrokenOnDate = null;
      }
      this.currentStreak = 0;
    }
    if (this.highestStreak > 0) {
      this.highestStreakPreviouslyAchieved = true;
    }
  }

  /**
   * Reverte a conclusão atual da diária ao desmarcá-la para PENDING.
   * Só restaura {@code lastCompletedAt} para {@code previousCompletedAt} quando o estorno
   * econômico foi integral ({@code unlockRewardForCycle}), evitando ganho duplo no mesmo dia.
   * Também preserva {@code highestStreak} histórico quando o recorde já havia sido alcançado
   * antes desta conclusão.
   */
  public void revertCompletion(LocalDateTime previousCompletedAt, boolean unlockRewardForCycle) {
    if (this.currentStreak > 0) {
      if (unlockRewardForCycle
          && this.highestStreak == this.currentStreak
          && !this.highestStreakPreviouslyAchieved) {
        this.highestStreak = Math.max(0, this.currentStreak - 1);
      }
      this.currentStreak = Math.max(0, this.currentStreak - 1);
    }
    if (unlockRewardForCycle) {
      this.lastCompletedAt = previousCompletedAt;
    }
  }

  // Apenas Getters (Sem Setters!)
  public int getCurrentStreak() {
    return currentStreak;
  }

  public int getHighestStreak() {
    return highestStreak;
  }

  public int getPreviousStreakBeforeBreak() {
    return previousStreakBeforeBreak;
  }

  public LocalDate getStreakBrokenOnDate() {
    return streakBrokenOnDate;
  }

  public LocalDate getStartDate() {
    return startDate;
  }

  public DailyRepeatType getRepeatType() {
    return repeatType;
  }

  public int getRepeatEvery() {
    return repeatEvery;
  }

  public List<DailyDaysOfWeek> getDaysOfWeek() {
    return daysOfWeek;
  }

  public Optional<DailyRepeatMonthlyOption> getMonthlyOpt() {
    return Optional.ofNullable(monthlyOpt);
  }

  public LocalDateTime getLastCompletedAt() {
    return lastCompletedAt;
  }
}