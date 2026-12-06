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
 * <p>Faixas de sugestão (baseadas no guia oficial: Trivial &lt;5m, Fácil 5-20m, Médio 30-60m,
 * Difícil 1h+, etapas recompensadas a cada +1h acima de 2h, teto de 5 unidades):</p>
 * <ul>
 *   <li>15–34 min → EASY (1x)</li>
 *   <li>35–74 min → MEDIUM (1x)</li>
 *   <li>75–134 min (1h15–2h14) → HARD (1x)</li>
 *   <li>135–194 min (2h15–3h14) → HARD (2x)</li>
 *   <li>195–254 min (3h15–4h14) → HARD (3x)</li>
 *   <li>255–314 min (4h15–5h14) → HARD (4x)</li>
 *   <li>315+ min (5h15+) → HARD (5x)</li>
 * </ul>
 */
public final class TaskFocusEffortPolicy {

  public static final int MIN_EASY_MINUTES = 15;
  public static final int MIN_MEDIUM_MINUTES = 35;
  public static final int MIN_HARD_MINUTES = 75;
  public static final int EXTRA_HARD_UNIT_STEP_MINUTES = 60;
  public static final int MAX_EFFORT_UNITS = 1 + ChecklistItem.MAX_REWARDED_ITEMS_PER_TASK;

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

  public static Optional<SuggestedTier> resolveSuggestedTier(int focusedMinutes) {
    if (focusedMinutes < MIN_EASY_MINUTES) {
      return Optional.empty();
    }
    if (focusedMinutes < MIN_MEDIUM_MINUTES) {
      return Optional.of(new SuggestedTier(TaskDifficulty.EASY, 1));
    }
    if (focusedMinutes < MIN_HARD_MINUTES) {
      return Optional.of(new SuggestedTier(TaskDifficulty.MEDIUM, 1));
    }
    int extraUnits = (focusedMinutes - MIN_HARD_MINUTES) / EXTRA_HARD_UNIT_STEP_MINUTES;
    int totalUnits = Math.min(MAX_EFFORT_UNITS, 1 + Math.max(0, extraUnits));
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
    Optional<SuggestedTier> tierOpt = resolveSuggestedTier(focusedMinutes);
    if (tierOpt.isEmpty()) {
      return false;
    }
    return isUpgradeAbove(task.getDifficulty(), task.getRewardMultiplierUnits(), tierOpt.get());
  }

  public static TaskReward calculateRewardForTier(
      Task task,
      TaskDifficulty difficulty,
      int effortUnits,
      boolean applyDailyConsistencyBonus,
      LocalDate referenceDate) {
    int safeUnits = difficulty == TaskDifficulty.HARD
        ? Math.max(1, Math.min(MAX_EFFORT_UNITS, effortUnits))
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
      if (todo.isPenaltyApplied() || (todo.isHardcoreModeEnabled() && todo.isOverdue(effectiveDate))) {
        int reducedXp = Math.max(1, BigDecimal.valueOf(base.xp()).multiply(Task.HALF_RATE).intValue());
        BigDecimal reducedCoins = base.coins()
            .multiply(Task.HALF_RATE)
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

    Optional<SuggestedTier> tierOpt = resolveSuggestedTier(focusedMinutes);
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
