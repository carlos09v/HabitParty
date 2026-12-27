package com.habitparty.core.domain.entities.task;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.domain.entities.OwnedByUser;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;

public abstract sealed class Task implements OwnedByUser permits Habit, Daily, Todo {
  private UUID id;
  private UUID boardColumnId; // FK (Soft-link)
  private UUID userId; // FK (Soft-link)

  private String name;
  private String description;
  private int orderIndex;

  private TaskPriority priority;
  private List<String> tags;
  private TaskDifficulty difficulty;
  private TaskStatus status;
  private TaskType taskType;

  private boolean isHardcoreModeEnabled = false;
  private LocalDate hardcoreBonusEligibleFrom;
  protected LocalDate dueDate;
  private int totalFocusMinutes = 0;
  private int focusCyclesCount = 0;
  private LocalDateTime createdAt;

  // Hard-link (Composição real do Aggregate Root)
  private List<ChecklistItem> checklist = new ArrayList<>();

  public record TaskReward(int xp, BigDecimal coins) {
  };

  public Task(UUID id, UUID boardColumnId, UUID userId, String name, String description, int orderIndex,
      TaskPriority priority, List<String> tags, TaskDifficulty difficulty, TaskStatus status, TaskType taskType,
      boolean isHardcoreModeEnabled,
      LocalDate dueDate, LocalDateTime createdAt, List<ChecklistItem> checklist) {
    this.id = id;
    this.boardColumnId = boardColumnId;
    this.userId = userId;
    this.name = name;
    this.description = description;
    this.orderIndex = orderIndex;
    this.priority = priority;
    this.tags = validateAndSanitizeTags(tags);
    this.difficulty = difficulty;
    this.status = status;
    this.taskType = taskType;
    this.isHardcoreModeEnabled = isHardcoreModeEnabled;
    this.dueDate = dueDate;
    this.createdAt = createdAt;
    this.checklist = checklist != null ? checklist : new ArrayList<>();
  }

  // Métodos Abstratos (Os filhos são obrigados a implementar!)
  public abstract TaskReward calculateReward();

  public TaskReward calculateReward(LocalDate referenceDate) {
    return calculateReward();
  }

  public abstract void registerCompletion();

  public void registerCompletion(LocalDateTime completionTime) {
    registerCompletion();
  }

  /**
   * Indica se a recompensa de conclusão já foi resgatada (para evitar ganho infinito ao marcar e desmarcar).
   */
  public boolean isRewardAlreadyClaimed() {
    return false;
  }

  public boolean isRewardAlreadyClaimed(LocalDate referenceDate) {
    return isRewardAlreadyClaimed();
  }

  public void moveTo(UUID newBoardColumnId, int newOrderIndex) {
    this.boardColumnId = newBoardColumnId;
    this.orderIndex = newOrderIndex;
  }

  public void changeStatus(TaskStatus newStatus) {
    this.status = newStatus;
  }

  protected static final BigDecimal HALF_RATE = new BigDecimal("0.50");
  protected static final BigDecimal ADAPTATION_RATE = new BigDecimal("0.75");
  protected static final BigDecimal QUARTER_RATE = new BigDecimal("0.25");
  protected static final BigDecimal DAILY_CONSISTENCY_BONUS_RATE = new BigDecimal("1.10");
  public static final BigDecimal HARDCORE_BONUS_XP_RATE = new BigDecimal("0.25");
  public static final BigDecimal HARDCORE_BONUS_COINS_RATE = new BigDecimal("0.15");
  public static final BigDecimal LATE_HARDCORE_DELIVERY_RATE = new BigDecimal("0.75");
  public static final int MAX_DAILY_HARDCORE_BONUSES = 3;
  protected static final BigDecimal MIN_COINS = new BigDecimal("0.01");

  /**
   * Calcula o bônus assimétrico do Modo Hardcore (+25% XP / +15% moedas) estritamente sobre a base 1x,
   * evitando empilhamento multiplicativo com bônus de consistência ou elevação por Foco (2x–8x).
   */
  public TaskReward calculateHardcoreBonus() {
    if (this.taskType == TaskType.HABIT || !this.isHardcoreModeEnabled) {
      return new TaskReward(0, BigDecimal.ZERO);
    }
    TaskReward base = calculateDifficultyBaseReward(1);
    int bonusXp = Math.max(
        1,
        BigDecimal.valueOf(base.xp())
            .multiply(HARDCORE_BONUS_XP_RATE)
            .setScale(0, java.math.RoundingMode.HALF_UP)
            .intValue());
    BigDecimal bonusCoins = base.coins()
        .multiply(HARDCORE_BONUS_COINS_RATE)
        .setScale(2, java.math.RoundingMode.HALF_UP);
    if (bonusCoins.compareTo(MIN_COINS) < 0) {
      bonusCoins = MIN_COINS;
    }
    return new TaskReward(bonusXp, bonusCoins);
  }

  public void initializeHardcoreBonusEligibility(LocalDate referenceDate) {
    // Hábitos não recebem bônus Hardcore
    this.hardcoreBonusEligibleFrom = null;
  }

  public void restoreHardcoreBonusEligibleFrom(LocalDate eligibleFrom) {
    this.hardcoreBonusEligibleFrom = eligibleFrom;
  }

  public Optional<LocalDate> getHardcoreBonusEligibleFrom() {
    return Optional.ofNullable(hardcoreBonusEligibleFrom);
  }

  public boolean isHardcoreBonusEligible(LocalDate referenceDate) {
    return false;
  }

  // Calcula a penalidade do modo Hardcore
  public TaskReward calculatePenalty() {
    return calculatePenalty(LocalDate.now());
  }

  public TaskReward calculatePenalty(LocalDate referenceDate) {
    // 1. Descobre quanto essa tarefa pagaria hoje (O filho responde isso!)
    TaskReward fullReward = this.calculateReward(referenceDate);
    return calculateHalfPenalty(fullReward);
  }

  protected TaskReward calculateHalfPenalty(TaskReward fullReward) {
    // 2. Aplica a taxa de penalidade (Ex: 50% de multa)
    int penaltyXp = (int) (fullReward.xp() * 0.5);
    BigDecimal penaltyCoins = fullReward.coins()
            .multiply(HALF_RATE)
            .setScale(2, java.math.RoundingMode.HALF_UP);

    // 4. compareTo garante que a multa mínima seja $ 0,01 
    // para que o usuário não saia impune nas tarefas Triviais
    if (penaltyCoins.compareTo(MIN_COINS) < 0) {
        penaltyCoins = MIN_COINS;
    }

    return new TaskReward(penaltyXp, penaltyCoins);
  }

  public static TaskReward calculateDifficultyBaseReward(TaskDifficulty difficulty, int effortUnits) {
    TaskDifficulty effectiveDifficulty = difficulty != null ? difficulty : TaskDifficulty.MEDIUM;
    int safeUnits = Math.max(1, effortUnits);
    int unitXp = switch (effectiveDifficulty) {
      case TRIVIAL -> 2;
      case EASY -> 5;
      case MEDIUM -> 15;
      case HARD -> 30;
    };

    BigDecimal unitCoins = switch (effectiveDifficulty) {
      case TRIVIAL -> new BigDecimal("0.25");
      case EASY -> new BigDecimal("0.75");
      case MEDIUM -> new BigDecimal("2.50");
      case HARD -> new BigDecimal("5.00");
    };

    return new TaskReward(unitXp * safeUnits, unitCoins.multiply(BigDecimal.valueOf(safeUnits)));
  }

  protected TaskReward calculateDifficultyBaseReward(int effortUnits) {
    return calculateDifficultyBaseReward(this.difficulty, effortUnits);
  }

  /**
   * Eleva a dificuldade da tarefa (apenas para cima, sem rebaixar) para refletir esforço real superior.
   */
  public void upgradeDifficulty(TaskDifficulty newDifficulty) {
    if (this.taskType == TaskType.HABIT || newDifficulty == null) {
      return;
    }
    if (this.difficulty == null || newDifficulty.ordinal() > this.difficulty.ordinal()) {
      this.difficulty = newDifficulty;
    }
  }

  public int nextChecklistOrderIndex() {
    if (this.checklist == null || this.checklist.isEmpty()) {
      return 0;
    }
    int max = -1;
    for (ChecklistItem item : this.checklist) {
      if (item != null && item.getOrderIndex() > max) {
        max = item.getOrderIndex();
      }
    }
    return max + 1;
  }

  public List<ChecklistItem> markAllChecklistItemsCompleted() {
    if (this.checklist == null || this.checklist.isEmpty()) {
      return List.of();
    }
    List<ChecklistItem> updated = new ArrayList<>();
    for (ChecklistItem item : this.checklist) {
      if (item != null && !item.isCompleted()) {
        item.markAutoCompleted();
        updated.add(item);
      }
    }
    return updated;
  }

  public List<ChecklistItem> revertAutoCompletedChecklistItems() {
    if (this.checklist == null || this.checklist.isEmpty()) {
      return List.of();
    }
    List<ChecklistItem> updated = new ArrayList<>();
    for (ChecklistItem item : this.checklist) {
      if (item != null && item.isAutoCompleted()) {
        item.revertAutoCompleted();
        updated.add(item);
      }
    }
    return updated;
  }

  public List<ChecklistItem> resetAllChecklistItems() {
    if (this.checklist == null || this.checklist.isEmpty()) {
      return List.of();
    }
    List<ChecklistItem> updated = new ArrayList<>();
    for (ChecklistItem item : this.checklist) {
      if (item != null && item.isCompleted()) {
        item.setCompleted(false);
        updated.add(item);
      }
    }
    return updated;
  }

  public boolean isOverdue() {
    return isOverdue(LocalDate.now());
  }

  public boolean isOverdue(LocalDate referenceDate) {
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    return this.dueDate != null && this.dueDate.isBefore(effectiveDate);
  }

  // Uso de setter semântico e não anêmico (tradicional/burro)
  public void updateBaseDetails(String name, String description, TaskPriority priority,
      TaskDifficulty difficulty, List<String> tags,
      boolean isHardcoreModeEnabled) {
    updateBaseDetails(name, description, priority, difficulty, tags, isHardcoreModeEnabled, LocalDate.now());
  }

  public boolean isHardcoreOverdueLocked(LocalDate referenceDate) {
    return this.isHardcoreModeEnabled && this.isOverdue(referenceDate);
  }

  public void updateBaseDetails(String name, String description, TaskPriority priority,
      TaskDifficulty difficulty, List<String> tags,
      boolean isHardcoreModeEnabled, LocalDate referenceDate) {
    if (this.isHardcoreOverdueLocked(referenceDate)) {
      if (!isHardcoreModeEnabled) {
        throw new DomainValidationException("Não é permitido desativar o modo Hardcore de uma tarefa com prazo vencido.");
      }
      if (difficulty != null && this.difficulty != null && difficulty.ordinal() < this.difficulty.ordinal()) {
        throw new DomainValidationException("Não é permitido reduzir a dificuldade de uma tarefa Hardcore com prazo vencido.");
      }
    }
    boolean wasHardcore = this.isHardcoreModeEnabled;
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    this.name = name;
    this.description = description;
    this.priority = priority;
    this.difficulty = difficulty;
    this.tags = validateAndSanitizeTags(tags);
    this.isHardcoreModeEnabled = isHardcoreModeEnabled;
    if (isHardcoreModeEnabled && !wasHardcore) {
      initializeHardcoreBonusEligibility(effectiveDate);
    } else if (!isHardcoreModeEnabled) {
      this.hardcoreBonusEligibleFrom = null;
    }
  }

  private static final int MAX_TAGS = 5;
  private static final int MAX_TAG_SEGMENT_LENGTH = 25;
  private static final int MAX_TAG_PATH_LENGTH = 80;
  private static final String TAG_HIERARCHY_SEPARATOR = " > ";

  private List<String> validateAndSanitizeTags(List<String> tags) {
    if (tags == null) {
      return null;
    }
    if (tags.size() > MAX_TAGS) {
      throw new DomainValidationException("A tarefa não pode ter mais de 5 tags.");
    }
    List<String> sanitized = new ArrayList<>(tags.size());
    for (String tag : tags) {
      if (tag == null) {
        continue;
      }
      String[] rawSegments = tag.split(">", -1);
      List<String> normalizedSegments = new ArrayList<>(rawSegments.length);
      for (String rawSegment : rawSegments) {
        String trimmedSegment = rawSegment.trim();
        if (trimmedSegment.isEmpty()) {
          throw new DomainValidationException(
              rawSegments.length > 1
                  ? "Cada nível da tag hierárquica deve ser preenchido."
                  : "Tags vazias não são permitidas.");
        }
        if (trimmedSegment.length() > MAX_TAG_SEGMENT_LENGTH) {
          throw new DomainValidationException(
              "Cada nível da tag deve ter até " + MAX_TAG_SEGMENT_LENGTH + " caracteres.");
        }
        normalizedSegments.add(trimmedSegment);
      }
      String normalizedPath = String.join(TAG_HIERARCHY_SEPARATOR, normalizedSegments);
      if (normalizedPath.length() > MAX_TAG_PATH_LENGTH) {
        throw new DomainValidationException(
            "Cada tag completa deve ter até " + MAX_TAG_PATH_LENGTH + " caracteres.");
      }
      sanitized.add(normalizedPath);
    }
    return sanitized;
  }

  // --- Getters ---
  public UUID getId() {
    return id;
  }

  public UUID getBoardColumnId() {
    return boardColumnId;
  }

  public UUID getUserId() {
    return userId;
  }

  public String getName() {
    return name;
  }

  public Optional<String> getDescription() {
    return Optional.ofNullable(description);
  }

  public int getOrderIndex() {
    return orderIndex;
  }

  public void setOrderIndex(int orderIndex) {
    this.orderIndex = orderIndex;
  }

  public Optional<TaskPriority> getPriority() {
    return Optional.ofNullable(priority);
  }

  public List<String> getTags() {
    return tags;
  }

  public TaskDifficulty getDifficulty() {
    return difficulty;
  }

  public TaskStatus getStatus() {
    return status;
  }

  public TaskType getTaskType() {
    return taskType;
  }

  public boolean isHardcoreModeEnabled() {
    return isHardcoreModeEnabled;
  }

  public Optional<LocalDate> getDueDate() {
    return Optional.ofNullable(dueDate);
  }

  public LocalDateTime getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(LocalDateTime createdAt) {
    this.createdAt = createdAt;
  }

  public List<ChecklistItem> getChecklist() {
    return checklist;
  }

  public void setChecklist(List<ChecklistItem> checklist) {
    this.checklist = checklist;
  }

  public void restoreFocusMetrics(int totalFocusMinutes, int focusCyclesCount) {
    this.totalFocusMinutes = Math.max(0, totalFocusMinutes);
    this.focusCyclesCount = Math.max(0, focusCyclesCount);
  }

  public void addFocusSession(int durationMinutes, int completedPomos) {
    if (this.taskType == TaskType.HABIT) {
      throw new DomainValidationException("Apenas tarefas Diárias e Afazeres podem ser vinculadas a sessões de foco.");
    }
    this.totalFocusMinutes = Math.max(0, this.totalFocusMinutes + Math.max(0, durationMinutes));
    this.focusCyclesCount = Math.max(0, this.focusCyclesCount + Math.max(0, completedPomos));
  }

  public void removeFocusSession(int durationMinutes, int completedPomos) {
    this.totalFocusMinutes = Math.max(0, this.totalFocusMinutes - Math.max(0, durationMinutes));
    this.focusCyclesCount = Math.max(0, this.focusCyclesCount - Math.max(0, completedPomos));
  }

  public int getTotalFocusMinutes() {
    return totalFocusMinutes;
  }

  public int getFocusCyclesCount() {
    return focusCyclesCount;
  }

}
