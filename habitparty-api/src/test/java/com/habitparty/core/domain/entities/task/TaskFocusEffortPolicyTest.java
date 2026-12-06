package com.habitparty.core.domain.entities.task;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;

class TaskFocusEffortPolicyTest {

  private static final LocalDate TODAY = LocalDate.of(2026, 12, 5);

  private Daily buildDaily(TaskDifficulty difficulty, int currentStreak) {
    return new Daily(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        "Music Theory/Practice",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of("Music"),
        difficulty,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        TODAY,
        LocalDateTime.now(),
        List.of(),
        currentStreak,
        TODAY.minusDays(30),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(18, 0));
  }

  private Todo buildTodo(TaskDifficulty difficulty, boolean hardcore, boolean overdue, boolean penaltyApplied) {
    return new Todo(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        "Study Harmony",
        null,
        0,
        TaskPriority.HIGH,
        List.of(),
        difficulty,
        TaskStatus.COMPLETED,
        TaskType.TODO,
        hardcore,
        overdue ? TODAY.minusDays(2) : TODAY.plusDays(1),
        LocalDateTime.now(),
        List.of(),
        TodoReminderType.NONE,
        null,
        TODAY.atTime(18, 0),
        penaltyApplied);
  }

  @Test
  @DisplayName("Daily Média com 2h39m (159 min) sugere Difícil 2x (+45 XP e +7,50 moedas)")
  void mediumDailyWith2h39mSuggestsHard2x() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 3);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        159,
        TaskDifficulty.MEDIUM,
        1,
        15,
        new BigDecimal("2.50"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    EffortUpgradeEvaluation eval = evalOpt.get();
    assertEquals(TaskDifficulty.HARD, eval.suggestedDifficulty());
    assertEquals(2, eval.suggestedEffortUnits());
    assertEquals(60, eval.targetXp());
    assertEquals(new BigDecimal("10.00"), eval.targetCoins());
    assertEquals(45, eval.deltaXp());
    assertEquals(new BigDecimal("7.50"), eval.deltaCoins());
  }

  @Test
  @DisplayName("Daily Média com bônus de consistência (+10%) preserva multiplicador no delta")
  void mediumDailyWithConsistencyBonusPreservesTenPercentMultiplier() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 15);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        159,
        TaskDifficulty.MEDIUM,
        1,
        17,
        new BigDecimal("2.75"),
        true,
        TODAY);

    assertTrue(evalOpt.isPresent());
    EffortUpgradeEvaluation eval = evalOpt.get();
    assertEquals(TaskDifficulty.HARD, eval.suggestedDifficulty());
    assertEquals(2, eval.suggestedEffortUnits());
    assertEquals(66, eval.targetXp());
    assertEquals(new BigDecimal("11.00"), eval.targetCoins());
    assertEquals(49, eval.deltaXp());
    assertEquals(new BigDecimal("8.25"), eval.deltaCoins());
  }

  @Test
  @DisplayName("Daily Média com 70 min fica dentro da tolerância (+15 min) e não dispara spam")
  void mediumDailyWithinToleranceReturnsEmpty() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 2);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        70,
        TaskDifficulty.MEDIUM,
        1,
        15,
        new BigDecimal("2.50"),
        false,
        TODAY);

    assertTrue(evalOpt.isEmpty());
  }

  @Test
  @DisplayName("Daily Média com 75 min (1h15m) sugere Difícil 1x (+15 XP e +2,50 moedas)")
  void mediumDailyAt75MinutesSuggestsHard1x() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 2);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        75,
        TaskDifficulty.MEDIUM,
        1,
        15,
        new BigDecimal("2.50"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    EffortUpgradeEvaluation eval = evalOpt.get();
    assertEquals(TaskDifficulty.HARD, eval.suggestedDifficulty());
    assertEquals(1, eval.suggestedEffortUnits());
    assertEquals(15, eval.deltaXp());
    assertEquals(new BigDecimal("2.50"), eval.deltaCoins());
  }

  @Test
  @DisplayName("Tarefa já elevada para HARD 2x com 159 min não sugere novo upgrade")
  void alreadyUpgradedHard2xReturnsEmpty() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 2);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        159,
        TaskDifficulty.HARD,
        2,
        60,
        new BigDecimal("10.00"),
        false,
        TODAY);

    assertTrue(evalOpt.isEmpty());
  }

  @Test
  @DisplayName("To-Do Hardcore atrasado mantém teto de 50% ao calcular recompensa elevada")
  void overdueHardcoreTodoKeepsHalfRateCap() {
    Todo todo = buildTodo(TaskDifficulty.MEDIUM, true, true, true);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        todo,
        90,
        TaskDifficulty.MEDIUM,
        1,
        7,
        new BigDecimal("1.25"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    EffortUpgradeEvaluation eval = evalOpt.get();
    assertEquals(TaskDifficulty.HARD, eval.suggestedDifficulty());
    assertEquals(15, eval.targetXp());
    assertEquals(new BigDecimal("2.50"), eval.targetCoins());
    assertEquals(8, eval.deltaXp());
    assertEquals(new BigDecimal("1.25"), eval.deltaCoins());
  }

  @Test
  @DisplayName("Unidades de esforço respeitam o teto máximo de 5 (base + 4 etapas)")
  void effortUnitsCapAtFive() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 0);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        daily,
        600,
        TaskDifficulty.MEDIUM,
        1,
        15,
        new BigDecimal("2.50"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    assertEquals(5, evalOpt.get().suggestedEffortUnits());
    assertEquals(150, evalOpt.get().targetXp());
    assertEquals(new BigDecimal("25.00"), evalOpt.get().targetCoins());
  }
}
