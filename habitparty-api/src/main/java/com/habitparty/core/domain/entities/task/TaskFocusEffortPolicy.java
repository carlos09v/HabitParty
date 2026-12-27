package com.habitparty.core.domain.entities.task;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Optional;

import com.habitparty.core.domain.entities.task.Task.TaskReward;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskType;

/**
 * Política de domínio pura que compara o tempo real focado em uma tarefa (Diária ou Afazer)
 * com a dificuldade/esforço registrados, sugerindo elevação proporcional de recompensa apenas
 * quando o esforço supera claramente a faixa do guia oficial (margem de tolerância de +15 min).
 *
 * <p>A escala de unidades Difíceis usa passos plenos de 90 min (1h30) — mantendo taxa constante
 * de 20 XP/h e 3,33 🪙/h na tarefa, em sintonia exata com EASY/MEDIUM e com a proporção 3:1–4:1
 * somada ao ganho do Focus (~1 🪙/h).</p>
 *
 * <p>Faixas de sugestão:</p>
 * <ul>
 *   <li>15–34 min → EASY (1x)</li>
 *   <li>35–74 min → MEDIUM (1x)</li>
 *   <li>75–134 min (1h15–2h14) → HARD (1x)</li>
 *   <li>135–224 min (2h15–3h44) → HARD (2x)</li>
 *   <li>225–314 min (3h45–5h14) → HARD (3x)</li>
 *   <li>315–404 min (5h15–6h44) → HARD (4x)</li>
 *   <li>405–494 min (6h45–8h14) → HARD (5x) — teto de Diárias (e de etapas manuais no checklist)</li>
 *   <li>495–674 min (8h15–11h14) → HARD (6x) — teto pleno 100% de Afazeres (1 expediente de ~8h–9h)</li>
 *   <li>675–854 min (11h15–14h14) → HARD (7x) — Soft Cap 50% (+3h) em Afazeres</li>
 *   <li>855+ min (14h15+) → HARD (8x) — Soft Cap 50% / teto absoluto em Afazeres</li>
 * </ul>
 */
public final class TaskFocusEffortPolicy {

  public static final int MIN_EASY_MINUTES = 15;
  public static final int MIN_MEDIUM_MINUTES = 35;
  public static final int MIN_HARD_MINUTES = 75;
  public static final int MIN_HARD_2X_MINUTES = 135;
  public static final int EXTRA_HARD_UNIT_STEP_MINUTES = 90;
  public static final int SOFT_CAP_HARD_UNIT_STEP_MINUTES = 180;
  public static final int MAX_DAILY_EFFORT_UNITS = 5;
  public static final int TODO_FULL_EFFORT_UNITS = 6;
  public static final int MAX_TODO_EFFORT_UNITS = 8;

  private TaskFocusEffortPolicy() {
  }

  public record SuggestedTier(TaskDifficulty difficulty, int effortUnits) {
  }

  public record EffortUpgradeEvaluation(
      int focusedMinutes,
      TaskDifficulty currentDifficulty,
      int currentEffortUnits,
      TaskDifficulty suggestedDifficulty,
      int suggestedEffortUnits,
      int targetXp,
      BigDecimal targetCoins,
      int deltaXp,
      BigDecimal deltaCoins) {
  }

  public static int maxEffortUnitsFor(TaskType taskType) {
    if (taskType == TaskType.HABIT) {
      return 1;
    }
    if (taskType == TaskType.TODO) {
      return MAX_TODO_EFFORT_UNITS;
    }
    return MAX_DAILY_EFFORT_UNITS;
  }

  public static int maxEffortUnitsFor(Task task) {
    if (task == null) {
      return MAX_DAILY_EFFORT_UNITS;
    }
    if (task instanceof Todo) {
      return MAX_TODO_EFFORT_UNITS;
    }
    if (task instanceof Daily) {
      return MAX_DAILY_EFFORT_UNITS;
    }
    return maxEffortUnitsFor(task.getTaskType());
  }

  public static Optional<SuggestedTier> resolveSuggestedTier(int focusedMinutes) {
    return resolveSuggestedTier(focusedMinutes, TaskType.DAILY);
  }

  public static Optional<SuggestedTier> resolveSuggestedTier(int focusedMinutes, TaskType taskType) {
    if (taskType == TaskType.HABIT || focusedMinutes < MIN_EASY_MINUTES) {
      return Optional.empty();
    }
    if (focusedMinutes < MIN_MEDIUM_MINUTES) {
      return Optional.of(new SuggestedTier(TaskDifficulty.EASY, 1));
    }
    if (focusedMinutes < MIN_HARD_MINUTES) {
      return Optional.of(new SuggestedTier(TaskDifficulty.MEDIUM, 1));
    }
    if (focusedMinutes < MIN_HARD_2X_MINUTES) {
      return Optional.of(new SuggestedTier(TaskDifficulty.HARD, 1));
    }

    boolean isTodo = taskType == TaskType.TODO;
    int maxUnits = isTodo ? MAX_TODO_EFFORT_UNITS : MAX_DAILY_EFFORT_UNITS;
    int fullCapUnits = isTodo ? TODO_FULL_EFFORT_UNITS : MAX_DAILY_EFFORT_UNITS;
    int fullCapStartMinutes = MIN_HARD_2X_MINUTES + (fullCapUnits - 2) * EXTRA_HARD_UNIT_STEP_MINUTES;

    if (focusedMinutes < fullCapStartMinutes) {
      int extraFullUnits = (focusedMinutes - MIN_HARD_2X_MINUTES) / EXTRA_HARD_UNIT_STEP_MINUTES;
      int totalUnits = Math.min(fullCapUnits, 2 + Math.max(0, extraFullUnits));
      return Optional.of(new SuggestedTier(TaskDifficulty.HARD, totalUnits));
    }

    if (maxUnits <= fullCapUnits) {
      return Optional.of(new SuggestedTier(TaskDifficulty.HARD, maxUnits));
    }

    int extraSoftCapUnits = (focusedMinutes - fullCapStartMinutes) / SOFT_CAP_HARD_UNIT_STEP_MINUTES;
    int totalUnits = Math.min(maxUnits, fullCapUnits + Math.max(0, extraSoftCapUnits));
    return Optional.of(new SuggestedTier(TaskDifficulty.HARD, totalUnits));
  }

  public static boolean isUpgradeAbove(
      TaskDifficulty currentDifficulty,
      int currentEffortUnits,
      SuggestedTier candidate) {
    if (candidate == null) {
      return false;
    }
    TaskDifficulty safeCurrentDiff = currentDifficulty != null ? currentDifficulty : TaskDifficulty.MEDIUM;
    int safeCurrentUnits = Math.max(1, currentEffortUnits);
    if (candidate.difficulty().ordinal() > safeCurrentDiff.ordinal()) {
      return true;
    }
    return candidate.difficulty() == TaskDifficulty.HARD
        && safeCurrentDiff == TaskDifficulty.HARD
        && candidate.effortUnits() > safeCurrentUnits;
  }

  /**
   * Filtro rápido sem consulta ao histórico para saber se o tempo focado já supera a configuração base da tarefa.
   */
  public static boolean mightSuggestUpgrade(Task task, int focusedMinutes) {
    if (task == null || task.getTaskType() == TaskType.HABIT) {
      return false;
    }
    Optional<SuggestedTier> tierOpt = resolveSuggestedTier(focusedMinutes, resolveEffectiveTaskType(task));
    if (tierOpt.isEmpty()) {
      return false;
    }
    return isUpgradeAbove(task.getDifficulty(), 1, tierOpt.get());
  }

  private static TaskType resolveEffectiveTaskType(Task task) {
    if (task instanceof Todo) {
      return TaskType.TODO;
    }
    if (task instanceof Daily) {
      return TaskType.DAILY;
    }
    return task != null ? task.getTaskType() : TaskType.DAILY;
  }

  public static TaskReward calculateRewardForTier(
      Task task,
      TaskDifficulty difficulty,
      int effortUnits,
      boolean applyDailyConsistencyBonus,
      LocalDate referenceDate) {
    int maxUnits = maxEffortUnitsFor(task);
    int safeUnits = difficulty == TaskDifficulty.HARD
        ? Math.max(1, Math.min(maxUnits, effortUnits))
        : 1;
    TaskReward base = Task.calculateDifficultyBaseReward(difficulty, safeUnits);

    if (task instanceof Daily) {
      BigDecimal multiplier = applyDailyConsistencyBonus ? Task.DAILY_CONSISTENCY_BONUS_RATE : BigDecimal.ONE;
      int finalXp = Math.max(
          1,
          BigDecimal.valueOf(base.xp())
              .multiply(multiplier)
              .setScale(0, RoundingMode.HALF_UP)
              .intValue());
      BigDecimal finalCoins = base.coins()
          .multiply(multiplier)
          .setScale(2, RoundingMode.HALF_UP);
      if (finalCoins.compareTo(Task.MIN_COINS) < 0) {
        finalCoins = Task.MIN_COINS;
      }
      return new TaskReward(finalXp, finalCoins);
    }

    if (task instanceof Todo todo) {
      LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
      if (todo.isPenaltyApplied() || todo.isHardcoreOverdueLocked(effectiveDate)) {
        int reducedXp = Math.max(
            1,
            BigDecimal.valueOf(base.xp())
                .multiply(Task.LATE_HARDCORE_DELIVERY_RATE)
                .setScale(0, RoundingMode.HALF_UP)
                .intValue());
        BigDecimal reducedCoins = base.coins()
            .multiply(Task.LATE_HARDCORE_DELIVERY_RATE)
            .setScale(2, RoundingMode.HALF_UP);
        if (reducedCoins.compareTo(Task.MIN_COINS) < 0) {
          reducedCoins = Task.MIN_COINS;
        }
        return new TaskReward(reducedXp, reducedCoins);
      }
    }

    return base;
  }

  public static Optional<EffortUpgradeEvaluation> evaluate(
      Task task,
      int focusedMinutes,
      TaskDifficulty currentDifficulty,
      int currentEffortUnits,
      int currentXp,
      BigDecimal currentCoins,
      boolean applyDailyConsistencyBonus,
      LocalDate referenceDate) {
    if (task == null || task.getTaskType() == TaskType.HABIT) {
      return Optional.empty();
    }

    Optional<SuggestedTier> tierOpt = resolveSuggestedTier(focusedMinutes, resolveEffectiveTaskType(task));
    if (tierOpt.isEmpty()) {
      return Optional.empty();
    }

    TaskDifficulty safeCurrentDiff = currentDifficulty != null
        ? currentDifficulty
        : (task.getDifficulty() != null ? task.getDifficulty() : TaskDifficulty.MEDIUM);
    int safeCurrentUnits = Math.max(1, currentEffortUnits);
    SuggestedTier suggested = tierOpt.get();

    if (!isUpgradeAbove(safeCurrentDiff, safeCurrentUnits, suggested)) {
      return Optional.empty();
    }

    TaskReward targetReward = calculateRewardForTier(
        task,
        suggested.difficulty(),
        suggested.effortUnits(),
        applyDailyConsistencyBonus,
        referenceDate);

    int safeCurrentXp = Math.max(0, currentXp);
    BigDecimal safeCurrentCoins = currentCoins != null
        ? currentCoins.max(BigDecimal.ZERO)
        : BigDecimal.ZERO;

    int deltaXp = Math.max(0, targetReward.xp() - safeCurrentXp);
    BigDecimal deltaCoins = targetReward.coins()
        .subtract(safeCurrentCoins)
        .max(BigDecimal.ZERO)
        .setScale(2, RoundingMode.HALF_UP);

    if (deltaXp <= 0 && deltaCoins.compareTo(BigDecimal.ZERO) <= 0) {
      return Optional.empty();
    }

    return Optional.of(new EffortUpgradeEvaluation(
        focusedMinutes,
        safeCurrentDiff,
        safeCurrentUnits,
        suggested.difficulty(),
        suggested.effortUnits(),
        targetReward.xp(),
        targetReward.coins(),
        deltaXp,
        deltaCoins));
  }
}
