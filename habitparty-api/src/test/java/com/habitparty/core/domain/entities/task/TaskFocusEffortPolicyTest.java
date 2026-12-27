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
  @DisplayName("To-Do Hardcore atrasado aplica taxa de entrega tardia de 75% ao calcular recompensa elevada")
  void overdueHardcoreTodoKeepsLateDeliveryRateCap() {
    Todo todo = buildTodo(TaskDifficulty.MEDIUM, true, true, true);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        todo,
        90,
        TaskDifficulty.MEDIUM,
        1,
        11,
        new BigDecimal("1.88"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    EffortUpgradeEvaluation eval = evalOpt.get();
    assertEquals(TaskDifficulty.HARD, eval.suggestedDifficulty());
    assertEquals(23, eval.targetXp());
    assertEquals(new BigDecimal("3.75"), eval.targetCoins());
    assertEquals(12, eval.deltaXp());
    assertEquals(new BigDecimal("1.87"), eval.deltaCoins());
  }

  @Test
  @DisplayName("Daily respeita curva de 90 min (2x=2h15, 3x=3h45, 4x=5h15, 5x=6h45) e teto máximo de 5x")
  void dailyEffortUnitsFollowCalibratedCurveAndCapAtFive() {
    Daily daily = buildDaily(TaskDifficulty.MEDIUM, 0);

    // 3h44 (224m) ainda é HARD 2x
    assertEquals(2, TaskFocusEffortPolicy.resolveSuggestedTier(224, TaskType.DAILY).orElseThrow().effortUnits());
    // 3h45 (225m) sobe para HARD 3x
    assertEquals(3, TaskFocusEffortPolicy.resolveSuggestedTier(225, TaskType.DAILY).orElseThrow().effortUnits());
    // 5h15 (315m) sobe para HARD 4x
    assertEquals(4, TaskFocusEffortPolicy.resolveSuggestedTier(315, TaskType.DAILY).orElseThrow().effortUnits());
    // 6h45 (405m) sobe para HARD 5x
    assertEquals(5, TaskFocusEffortPolicy.resolveSuggestedTier(405, TaskType.DAILY).orElseThrow().effortUnits());
    // 10h (600m) em Daily continua travada em 5x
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

  @Test
  @DisplayName("To-Do escala até 6x pleno (8h15–11h14, incluindo 8h30) e entra em Soft Cap 50% (+3h) em 7x e 8x")
  void todoScalesFullToSixAndSoftCapsAtSevenAndEight() {
    Todo todo = buildTodo(TaskDifficulty.HARD, false, false, false);

    // 8h14 (494m) -> 5x
    assertEquals(5, TaskFocusEffortPolicy.resolveSuggestedTier(494, TaskType.TODO).orElseThrow().effortUnits());
    // 8h15 (495m) e 8h30 (510m) -> 6x pleno (180 XP / 30.00 moedas)
    assertEquals(6, TaskFocusEffortPolicy.resolveSuggestedTier(495, TaskType.TODO).orElseThrow().effortUnits());
    Optional<EffortUpgradeEvaluation> evalAt8h30 = TaskFocusEffortPolicy.evaluate(
        todo,
        510,
        TaskDifficulty.HARD,
        1,
        30,
        new BigDecimal("5.00"),
        false,
        TODAY);
    assertTrue(evalAt8h30.isPresent());
    assertEquals(6, evalAt8h30.get().suggestedEffortUnits());
    assertEquals(180, evalAt8h30.get().targetXp());
    assertEquals(new BigDecimal("30.00"), evalAt8h30.get().targetCoins());
    assertEquals(150, evalAt8h30.get().deltaXp());
    assertEquals(new BigDecimal("25.00"), evalAt8h30.get().deltaCoins());

    // 11h14 (674m) continua em 6x; 11h15 (675m) sobe para 7x (Soft Cap +3h)
    assertEquals(6, TaskFocusEffortPolicy.resolveSuggestedTier(674, TaskType.TODO).orElseThrow().effortUnits());
    assertEquals(7, TaskFocusEffortPolicy.resolveSuggestedTier(675, TaskType.TODO).orElseThrow().effortUnits());

    // 14h14 (854m) continua em 7x; 14h15 (855m) e 20h (1200m) travam no teto absoluto 8x (240 XP / 40.00 moedas)
    assertEquals(7, TaskFocusEffortPolicy.resolveSuggestedTier(854, TaskType.TODO).orElseThrow().effortUnits());
    Optional<EffortUpgradeEvaluation> evalAt14h15 = TaskFocusEffortPolicy.evaluate(
        todo,
        855,
        TaskDifficulty.HARD,
        6,
        180,
        new BigDecimal("30.00"),
        false,
        TODAY);
    assertTrue(evalAt14h15.isPresent());
    assertEquals(8, evalAt14h15.get().suggestedEffortUnits());
    assertEquals(240, evalAt14h15.get().targetXp());
    assertEquals(new BigDecimal("40.00"), evalAt14h15.get().targetCoins());
    assertEquals(60, evalAt14h15.get().deltaXp());
    assertEquals(new BigDecimal("10.00"), evalAt14h15.get().deltaCoins());

    assertEquals(8, TaskFocusEffortPolicy.resolveSuggestedTier(1200, TaskType.TODO).orElseThrow().effortUnits());
  }

  @Test
  @DisplayName("To-Do Hardcore atrasado em 8h30 (6x) aplica taxa de entrega tardia de 75% sobre o novo teto")
  void overdueHardcoreTodoAtSixUnitsKeepsLateDeliveryRate() {
    Todo todo = buildTodo(TaskDifficulty.HARD, true, true, true);

    Optional<EffortUpgradeEvaluation> evalOpt = TaskFocusEffortPolicy.evaluate(
        todo,
        510,
        TaskDifficulty.HARD,
        1,
        23,
        new BigDecimal("3.75"),
        false,
        TODAY);

    assertTrue(evalOpt.isPresent());
    assertEquals(6, evalOpt.get().suggestedEffortUnits());
    assertEquals(135, evalOpt.get().targetXp());
    assertEquals(new BigDecimal("22.50"), evalOpt.get().targetCoins());
    assertEquals(112, evalOpt.get().deltaXp());
    assertEquals(new BigDecimal("18.75"), evalOpt.get().deltaCoins());
  }
}
