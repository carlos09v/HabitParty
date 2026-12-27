package com.habitparty.core.domain.entities.task;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;

public non-sealed class Todo extends Task {
  public static final int MAX_REMINDER_ATTEMPTS = 3;

  private LocalTime dueTime;
  private LocalTime startTime;
  private LocalTime dueEndTime;
  private boolean isAllDay;
  private TodoReminderType reminderType;
  private LocalDateTime reminderAt;
  private LocalDateTime completedAt;
  private boolean isPenaltyApplied;
  private boolean sendEmailReminder;
  private boolean emailReminderSent;
  private int reminderAttempts;
  private int claimedXp = 0;
  private BigDecimal claimedCoins = BigDecimal.ZERO;
  private int claimedEffortUnits = 0;
  private TaskDifficulty claimedDifficulty;
  private boolean lastCompletionGrantedReward = false;

  public Todo(
      // --- Campos da Base (Task) ---
      UUID id, UUID boardColumnId, UUID userId, String name,
      String description, int orderIndex, TaskPriority priority,
      List<String> tags, TaskDifficulty difficulty, TaskStatus status,
      TaskType taskType, boolean isHardcoreModeEnabled, LocalDate dueDate,
      LocalDateTime createdAt, List<ChecklistItem> checklist,

      // --- Campos Específicos (Todo) ---
      TodoReminderType reminderType, LocalDateTime reminderAt, LocalDateTime completedAt,
      boolean isPenaltyApplied, boolean sendEmailReminder, boolean emailReminderSent,
      LocalTime dueTime) {

    super(id, boardColumnId, userId, name, description, orderIndex, priority,
        tags, difficulty, status, taskType, isHardcoreModeEnabled,
        dueDate != null ? dueDate : (dueTime != null ? LocalDate.now() : null),
        createdAt, checklist);

    // --- VALIDAÇÕES DE DOMÍNIO ---
    if (reminderType == null) {
      throw new DomainValidationException("O tipo de lembrete (reminderType) é obrigatório, mesmo que seja NONE.");
    }

    // Regra: Se o usuário escolheu um lembrete customizado, a data/hora exata do alarme não pode ser nula
    if (reminderType.name().equals("CUSTOM") && reminderAt == null) {
      throw new DomainValidationException(
          "Para lembretes personalizados, a data e hora (reminderAt) são obrigatórias.");
    }

    // Regra Hardcore: To-Do no modo Hardcore exige prazo de entrega
    if (isHardcoreModeEnabled && this.dueDate == null) {
      throw new DomainValidationException("Afazeres no modo Hardcore exigem uma data de vencimento.");
    }
   
    this.dueTime = this.dueDate != null ? dueTime : null;
    this.reminderType = reminderType;
    this.reminderAt = reminderAt;
    this.completedAt = completedAt;
    this.isPenaltyApplied = isPenaltyApplied;
    this.sendEmailReminder = sendEmailReminder;
    this.emailReminderSent = emailReminderSent;
    this.lastCompletionGrantedReward = status == TaskStatus.COMPLETED && completedAt != null;
  }

  public Todo(
      // --- Campos da Base (Task) ---
      UUID id, UUID boardColumnId, UUID userId, String name,
      String description, int orderIndex, TaskPriority priority,
      List<String> tags, TaskDifficulty difficulty, TaskStatus status,
      TaskType taskType, boolean isHardcoreModeEnabled, LocalDate dueDate,
      LocalDateTime createdAt, List<ChecklistItem> checklist,

      // --- Campos Específicos (Todo) ---
      TodoReminderType reminderType, LocalDateTime reminderAt, LocalDateTime completedAt,
      boolean isPenaltyApplied, boolean sendEmailReminder, boolean emailReminderSent) {
    this(id, boardColumnId, userId, name, description, orderIndex, priority,
        tags, difficulty, status, taskType, isHardcoreModeEnabled, dueDate, createdAt, checklist,
        reminderType, reminderAt, completedAt, isPenaltyApplied, sendEmailReminder, emailReminderSent, null);
  }

  // Construtores de conveniência (compatibilidade)
  public Todo(
      UUID id, UUID boardColumnId, UUID userId, String name,
      String description, int orderIndex, TaskPriority priority,
      List<String> tags, TaskDifficulty difficulty, TaskStatus status,
      TaskType taskType, boolean isHardcoreModeEnabled, LocalDate dueDate,
      LocalDateTime createdAt, List<ChecklistItem> checklist,
      TodoReminderType reminderType, LocalDateTime reminderAt, LocalDateTime completedAt,
      boolean isPenaltyApplied) {
    this(id, boardColumnId, userId, name, description, orderIndex, priority,
        tags, difficulty, status, taskType, isHardcoreModeEnabled, dueDate, createdAt, checklist,
        reminderType, reminderAt, completedAt, isPenaltyApplied, false, false);
  }

  public Todo(
      UUID id, UUID boardColumnId, UUID userId, String name,
      String description, int orderIndex, TaskPriority priority,
      List<String> tags, TaskDifficulty difficulty, TaskStatus status,
      TaskType taskType, boolean isHardcoreModeEnabled, LocalDate dueDate,
      LocalDateTime createdAt, List<ChecklistItem> checklist,
      TodoReminderType reminderType, LocalDateTime reminderAt, LocalDateTime completedAt) {
    this(id, boardColumnId, userId, name, description, orderIndex, priority,
        tags, difficulty, status, taskType, isHardcoreModeEnabled, dueDate, createdAt, checklist,
        reminderType, reminderAt, completedAt, false, false, false);
  }

  public static LocalDateTime calculateReminderTime(LocalDate dueDate, TodoReminderType type,
      LocalDateTime customReminderAt) {
    if (type == null || type == TodoReminderType.NONE || dueDate == null) {
      return null;
    }

    if (type == TodoReminderType.CUSTOM) {
      if (customReminderAt == null) {
        throw new DomainValidationException("A data customizada do lembrete é obrigatória.");
      }
      return customReminderAt;
    }

    // Regra de negócio: Alarmes padrão tocam sempre às 9h da manhã do dia calculado
    return switch (type) {
      case ONE_DAY_EARLY -> dueDate.minusDays(1).atTime(9, 0);
      case TWO_DAYS_EARLY -> dueDate.minusDays(2).atTime(9, 0);
      case THREE_DAYS_EARLY -> dueDate.minusDays(3).atTime(9, 0);
      case ONE_WEEK_EARLY -> dueDate.minusWeeks(1).atTime(9, 0);
      default -> null;
    };
  }

  public void updateTodoDetails(LocalDate newDueDate, LocalTime newDueTime, TodoReminderType newReminderType, LocalDateTime newReminderAt, Boolean sendEmailReminder) {
    updateTodoDetails(newDueDate, newDueTime, newReminderType, newReminderAt, sendEmailReminder, LocalDate.now());
  }

  public void updateTodoDetails(LocalDate newDueDate, LocalTime newDueTime, TodoReminderType newReminderType, LocalDateTime newReminderAt, Boolean sendEmailReminder, LocalDate referenceDate) {
    LocalDate effectiveReferenceDate = referenceDate != null ? referenceDate : LocalDate.now();
    LocalDate effectiveDueDate = newDueDate != null ? newDueDate : (newDueTime != null ? effectiveReferenceDate : null);

    // Valida todas as invariantes de prazo antes de mutar qualquer campo
    boolean dueDateChanged = !java.util.Objects.equals(effectiveDueDate, this.dueDate);
    if (dueDateChanged) {
      if (this.getStatus() == TaskStatus.COMPLETED) {
        throw new DomainValidationException(
            "Não é permitido alterar a data de vencimento de um afazer já concluído.");
      }
      if (effectiveDueDate == null && this.isHardcoreModeEnabled()) {
        throw new DomainValidationException("Afazeres no modo Hardcore exigem uma data de vencimento.");
      }
      if (this.isHardcoreOverdueLocked(effectiveReferenceDate)) {
        throw new DomainValidationException("Não é permitido alterar a data de um afazer hardcore com prazo vencido.");
      }
      this.dueDate = effectiveDueDate; // Acessa o atributo protected herdado de Task
    }

    this.dueTime = (this.dueDate != null) ? newDueTime : null;
    if (this.dueDate == null) {
      this.startTime = null;
      this.dueEndTime = null;
      this.isAllDay = false;
      this.reminderType = TodoReminderType.NONE;
      this.reminderAt = null;
      this.sendEmailReminder = false;
      this.emailReminderSent = false;
      this.reminderAttempts = 0;
      return;
    } else if (this.dueTime != null) {
      this.startTime = null;
      this.isAllDay = false;
      if (this.dueEndTime != null && !this.dueEndTime.isAfter(this.dueTime)) {
        this.dueEndTime = null;
      }
    } else if (this.startTime == null) {
      this.dueEndTime = null;
    }

    if (newReminderType != null) {
      this.reminderType = newReminderType;
    }

    if (this.reminderType == null || this.reminderType == TodoReminderType.NONE || newReminderAt == null) {
      if (this.reminderAt != null) {
        this.reminderAt = null;
        this.emailReminderSent = false;
        this.reminderAttempts = 0;
      }
      if (this.reminderType == null || this.reminderType == TodoReminderType.NONE) {
        this.reminderType = TodoReminderType.NONE;
        this.sendEmailReminder = false;
        this.emailReminderSent = false;
        this.reminderAttempts = 0;
      }
    } else if (!newReminderAt.equals(this.reminderAt)) {
      this.reminderAt = newReminderAt;
      // Se a data/hora do lembrete mudou, permite que o novo e-mail seja disparado no novo momento
      this.emailReminderSent = false;
      this.reminderAttempts = 0;
    }

    if (sendEmailReminder != null) {
      boolean allowEmailReminder = Boolean.TRUE.equals(sendEmailReminder)
          && this.reminderType != TodoReminderType.NONE
          && this.reminderAt != null;
      this.sendEmailReminder = allowEmailReminder;
      if (!this.sendEmailReminder) {
        this.emailReminderSent = false;
        this.reminderAttempts = 0;
      }
    }
  }

  public void updateTodoDetails(LocalDate newDueDate, TodoReminderType newReminderType, LocalDateTime newReminderAt, Boolean sendEmailReminder) {
    updateTodoDetails(newDueDate, this.dueTime, newReminderType, newReminderAt, sendEmailReminder);
  }

  public void updateTodoDetails(LocalDate newDueDate, TodoReminderType newReminderType, LocalDateTime newReminderAt) {
    updateTodoDetails(newDueDate, this.dueTime, newReminderType, newReminderAt, null);
  }

  public TaskReward calculateBaseReward() {
    return calculateDifficultyBaseReward(1);
  }

  @Override
  public TaskReward calculatePenalty() {
    TaskReward pendingBase = calculateDifficultyBaseReward(1);
    return calculateHalfPenalty(pendingBase);
  }

  @Override
  public TaskReward calculatePenalty(LocalDate referenceDate) {
    return calculatePenalty();
  }

  @Override
  public TaskReward calculateReward() {
    return calculateReward(LocalDate.now());
  }

  @Override
  public void initializeHardcoreBonusEligibility(LocalDate referenceDate) {
    if (!this.isHardcoreModeEnabled()) {
      restoreHardcoreBonusEligibleFrom(null);
      return;
    }
    LocalDate effectiveToday = referenceDate != null ? referenceDate : LocalDate.now();
    restoreHardcoreBonusEligibleFrom(effectiveToday.plusDays(1));
  }

  @Override
  public boolean isHardcoreBonusEligible(LocalDate referenceDate) {
    if (!this.isHardcoreModeEnabled() || this.isPenaltyApplied || this.hasIncrementalClaimBaseline()) {
      return false;
    }
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    if (this.isOverdue(effectiveDate)) {
      return false;
    }
    return getHardcoreBonusEligibleFrom()
        .map(eligibleFrom -> !effectiveDate.isBefore(eligibleFrom))
        .orElse(false);
  }

  @Override
  public TaskReward calculateReward(LocalDate referenceDate) {
    TaskReward base = calculateBaseReward();

    // Se a penalidade já foi aplicada ou o afazer hardcore venceu sem ter sido entregue no prazo original,
    // paga 75% da base (evita dupla punição severa de 0% líquido após a multa de -50% no rollover)
    if (this.isPenaltyApplied || this.isHardcoreOverdueLocked(referenceDate)) {
      int reducedXp = Math.max(
          1,
          BigDecimal.valueOf(base.xp())
              .multiply(LATE_HARDCORE_DELIVERY_RATE)
              .setScale(0, java.math.RoundingMode.HALF_UP)
              .intValue());
      BigDecimal reducedCoins = base.coins()
          .multiply(LATE_HARDCORE_DELIVERY_RATE)
          .setScale(2, java.math.RoundingMode.HALF_UP);

      if (reducedCoins.compareTo(MIN_COINS) < 0) {
        reducedCoins = MIN_COINS;
      }
      return new TaskReward(reducedXp, reducedCoins);
    }

    return base;
  }

  @Override
  public void registerCompletion() {
    registerCompletion(LocalDateTime.now());
  }

  @Override
  public void registerCompletion(LocalDateTime completionTime) {
    this.completedAt = completionTime != null ? completionTime : LocalDateTime.now();
  }

  @Override
  public boolean isRewardAlreadyClaimed() {
    return this.completedAt != null || hasIncrementalClaimBaseline();
  }

  public boolean hasIncrementalClaimBaseline() {
    return this.claimedEffortUnits > 0
        || this.claimedXp > 0
        || (this.claimedCoins != null && this.claimedCoins.compareTo(BigDecimal.ZERO) > 0);
  }

  /**
   * Indica se o Afazer já cumpriu o contrato do prazo original (entrega já remunerada sem penalidade),
   * protegendo Afazeres Hardcore reabertos contra multas indevidas na virada do dia e cortes de 50%.
   */
  public boolean hasMetOriginalDeadline() {
    return hasIncrementalClaimBaseline() && !this.isPenaltyApplied;
  }

  @Override
  public boolean isHardcoreOverdueLocked(LocalDate referenceDate) {
    return this.isHardcoreModeEnabled() && !hasMetOriginalDeadline() && this.isOverdue(referenceDate);
  }

  public void restoreClaimedReward(
      int claimedXp,
      BigDecimal claimedCoins,
      int claimedEffortUnits,
      TaskDifficulty claimedDifficulty) {
    restoreClaimedReward(
        claimedXp,
        claimedCoins,
        claimedEffortUnits,
        claimedDifficulty,
        getStatus() == TaskStatus.COMPLETED && this.completedAt != null);
  }

  public void restoreClaimedReward(
      int claimedXp,
      BigDecimal claimedCoins,
      int claimedEffortUnits,
      TaskDifficulty claimedDifficulty,
      boolean lastCompletionGrantedReward) {
    this.claimedXp = Math.max(0, claimedXp);
    this.claimedCoins = claimedCoins != null && claimedCoins.compareTo(BigDecimal.ZERO) > 0
        ? claimedCoins.setScale(2, java.math.RoundingMode.HALF_UP)
        : BigDecimal.ZERO;
    this.claimedEffortUnits = Math.max(0, claimedEffortUnits);
    this.claimedDifficulty = (this.claimedEffortUnits > 0 || this.claimedXp > 0)
        ? claimedDifficulty
        : null;
    this.lastCompletionGrantedReward = lastCompletionGrantedReward;
  }

  public void markLastCompletionGrantedReward(boolean granted) {
    this.lastCompletionGrantedReward = granted;
  }

  public boolean isLastCompletionGrantedReward() {
    return lastCompletionGrantedReward;
  }

  /**
   * Reabre um Afazer concluído para continuidade preservando o piso já pago e sinalizando
   * que a próxima desmarcação não deve estornar transações anteriores caso não haja novo delta pago.
   */
  public void markReopened() {
    changeStatus(TaskStatus.PENDING);
    this.lastCompletionGrantedReward = false;
  }

  /**
   * Atualiza monotonicamente o piso cumulativo já pago para este Afazer, garantindo
   * que reaberturas incrementais nunca paguem novamente o esforço já entregue.
   */
  public void recordClaimedReward(
      int totalClaimedXp,
      BigDecimal totalClaimedCoins,
      int totalClaimedEffortUnits,
      TaskDifficulty highestClaimedDifficulty) {
    int safeXp = Math.max(0, totalClaimedXp);
    BigDecimal safeCoins = totalClaimedCoins != null && totalClaimedCoins.compareTo(BigDecimal.ZERO) > 0
        ? totalClaimedCoins.setScale(2, java.math.RoundingMode.HALF_UP)
        : BigDecimal.ZERO;
    int safeUnits = Math.max(1, totalClaimedEffortUnits);

    this.claimedXp = Math.max(this.claimedXp, safeXp);
    this.claimedCoins = this.claimedCoins != null ? this.claimedCoins.max(safeCoins) : safeCoins;
    this.claimedEffortUnits = Math.max(this.claimedEffortUnits, safeUnits);
    if (highestClaimedDifficulty != null
        && (this.claimedDifficulty == null
            || highestClaimedDifficulty.ordinal() > this.claimedDifficulty.ordinal())) {
      this.claimedDifficulty = highestClaimedDifficulty;
    }
  }

  /**
   * Reverte apenas a parcela de uma conclusão incremental estornada integralmente,
   * preservando o piso pago pelas conclusões anteriores deste mesmo Afazer.
   */
  public void revertIncrementalClaim(
      int xpReverted,
      BigDecimal coinsReverted,
      int unitsReverted,
      TaskDifficulty previousDifficulty,
      LocalDateTime previousCompletedAt) {
    this.claimedXp = Math.max(0, this.claimedXp - Math.max(0, xpReverted));
    BigDecimal safeCoins = coinsReverted != null ? coinsReverted.max(BigDecimal.ZERO) : BigDecimal.ZERO;
    this.claimedCoins = (this.claimedCoins != null ? this.claimedCoins : BigDecimal.ZERO)
        .subtract(safeCoins)
        .max(BigDecimal.ZERO)
        .setScale(2, java.math.RoundingMode.HALF_UP);
    this.claimedEffortUnits = Math.max(1, this.claimedEffortUnits - Math.max(0, unitsReverted));
    if (previousDifficulty != null) {
      this.claimedDifficulty = previousDifficulty;
    }
    this.completedAt = previousCompletedAt;
    this.lastCompletionGrantedReward = false;
  }

  public void clearCompletion() {
    this.completedAt = null;
    this.claimedXp = 0;
    this.claimedCoins = BigDecimal.ZERO;
    this.claimedEffortUnits = 0;
    this.claimedDifficulty = null;
    this.lastCompletionGrantedReward = false;
  }

  public void markPenaltyApplied() {
    this.isPenaltyApplied = true;
  }

  public boolean isPenaltyApplied() {
    return isPenaltyApplied;
  }

  public boolean isSendEmailReminder() {
    return sendEmailReminder;
  }

  public boolean isEmailReminderSent() {
    return emailReminderSent;
  }

  public void markEmailReminderSent() {
    this.emailReminderSent = true;
  }

  public int getReminderAttempts() {
    return reminderAttempts;
  }

  public void restoreReminderAttempts(int persistedAttempts) {
    this.reminderAttempts = Math.max(0, persistedAttempts);
  }

  public int incrementReminderAttempts() {
    this.reminderAttempts += 1;
    if (this.reminderAttempts >= MAX_REMINDER_ATTEMPTS) {
      this.emailReminderSent = true;
    }
    return this.reminderAttempts;
  }

  /**
   * Define (ou remove, se nulo) o horário de término do evento.
   * Regra: exige um horário de início (startTime ou dueTime) e deve ser posterior a ele no mesmo dia.
   */
  public void defineDueEndTime(LocalTime newDueEndTime) {
    if (newDueEndTime == null) {
      this.dueEndTime = null;
      return;
    }
    LocalTime effectiveStart = this.startTime != null ? this.startTime : this.dueTime;
    if (effectiveStart == null) {
      throw new DomainValidationException("O horário de término exige um horário de início.");
    }
    if (!newDueEndTime.isAfter(effectiveStart)) {
      throw new DomainValidationException("O horário de término deve ser posterior ao horário de início.");
    }
    this.dueEndTime = newDueEndTime;
  }

  /**
   * Define (ou remove) a programação de Evento (Start/End time ou Dia Inteiro).
   * Mutuamente exclusiva com a Hora Pontual (dueTime).
   */
  public void defineEventSchedule(LocalTime newStartTime, LocalTime newEndTime, Boolean allDay) {
    defineEventSchedule(newStartTime, newEndTime, allDay, LocalDate.now());
  }

  public void defineEventSchedule(LocalTime newStartTime, LocalTime newEndTime, Boolean allDay, LocalDate referenceDate) {
    LocalDate effectiveReferenceDate = referenceDate != null ? referenceDate : LocalDate.now();
    boolean wantsEvent = Boolean.TRUE.equals(allDay) || newStartTime != null || newEndTime != null;
    LocalDate resolvedDueDate = (this.dueDate == null && wantsEvent) ? effectiveReferenceDate : this.dueDate;

    if (resolvedDueDate == null) {
      this.isAllDay = false;
      this.startTime = null;
      this.dueEndTime = null;
      return;
    }

    if (Boolean.TRUE.equals(allDay)) {
      this.dueDate = resolvedDueDate;
      this.isAllDay = true;
      this.dueTime = null;
      this.startTime = null;
      this.dueEndTime = null;
      return;
    }

    if (newStartTime == null && newEndTime == null) {
      this.dueDate = resolvedDueDate;
      this.isAllDay = false;
      this.startTime = null;
      this.dueEndTime = null;
      return;
    }

    // Valida TODAS as invariantes antes de mutar qualquer estado (atomicidade em caso de erro)
    if (newStartTime == null) {
      throw new DomainValidationException("O horário de término exige um horário de início.");
    }
    if (newEndTime != null && !newEndTime.isAfter(newStartTime)) {
      throw new DomainValidationException("O horário de término deve ser posterior ao horário de início.");
    }

    this.dueDate = resolvedDueDate;
    this.isAllDay = false;
    this.dueTime = null;
    this.startTime = newStartTime;
    this.dueEndTime = newEndTime;
  }

  /**
   * Reidrata o horário de término vindo da persistência, descartando valores inconsistentes
   * em vez de lançar exceção (dados legados).
   */
  public void restoreDueEndTime(LocalTime persistedDueEndTime) {
    LocalTime effectiveStart = this.startTime != null ? this.startTime : this.dueTime;
    this.dueEndTime = (persistedDueEndTime != null && effectiveStart != null
        && persistedDueEndTime.isAfter(effectiveStart)) ? persistedDueEndTime : null;
  }

  /**
   * Reidrata os campos de Evento (startTime, dueEndTime e isAllDay) vindos da persistência.
   */
  public void restoreEventSchedule(LocalTime persistedStartTime, LocalTime persistedEndTime, boolean persistedAllDay) {
    if (this.dueDate == null) {
      this.isAllDay = false;
      this.startTime = null;
      this.dueEndTime = null;
      return;
    }
    if (persistedAllDay) {
      this.isAllDay = true;
      this.dueTime = null;
      this.startTime = null;
      this.dueEndTime = null;
      return;
    }
    this.isAllDay = false;
    if (persistedStartTime != null) {
      this.dueTime = null;
      this.startTime = persistedStartTime;
      this.dueEndTime = (persistedEndTime != null && persistedEndTime.isAfter(persistedStartTime))
          ? persistedEndTime
          : null;
    } else {
      restoreDueEndTime(persistedEndTime);
    }
  }

  // Apenas Getters (Sem Setters!)
  public Optional<LocalTime> getDueTime() {
    return Optional.ofNullable(dueTime);
  }

  public Optional<LocalTime> getStartTime() {
    return Optional.ofNullable(startTime);
  }

  public Optional<LocalTime> getDueEndTime() {
    return Optional.ofNullable(dueEndTime);
  }

  public boolean isAllDay() {
    return isAllDay;
  }

  public TodoReminderType getReminderType() {
    return reminderType;
  }

  public Optional<LocalDateTime> getReminderAt() {
    return Optional.ofNullable(reminderAt);
  }

  public LocalDateTime getCompletedAt() {
    return completedAt;
  }

  public int getClaimedXp() {
    return claimedXp;
  }

  public BigDecimal getClaimedCoins() {
    return claimedCoins != null ? claimedCoins : BigDecimal.ZERO;
  }

  public int getClaimedEffortUnits() {
    return claimedEffortUnits;
  }

  public Optional<TaskDifficulty> getClaimedDifficulty() {
    return Optional.ofNullable(claimedDifficulty);
  }
}