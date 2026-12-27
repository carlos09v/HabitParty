package com.habitparty.core.domain.entities.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;

class HabitDomainTest {

  private Habit habit;

  @BeforeEach
  void setUp() {
    habit = new Habit(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        "Beber Água",
        "Meta diária de 2L",
        1,
        TaskPriority.HIGH,
        List.of("Saúde"),
        TaskDifficulty.EASY,
        TaskStatus.PENDING,
        TaskType.HABIT,
        false,
        null,
        LocalDateTime.now(),
        List.of(),
        0, // currentStreak
        HabitType.POSITIVE,
        HabitResetCounter.DAILY,
        HabitImportanceType.NORMAL,
        null // lastCompletedAt
    );
  }

  @Test
  @DisplayName("Primeira conclusão deve iniciar streak com 1 e positiveCount com 1")
  void testFirstCompletionStartsStreak() {
    assertEquals(0, habit.getCurrentStreak());
    assertEquals(0, habit.getPositiveCount());
    assertNull(habit.getLastCompletedAt());

    LocalDateTime now = LocalDateTime.of(2026, 10, 17, 10, 0);
    habit.registerCompletion(now);

    assertEquals(1, habit.getCurrentStreak());
    assertEquals(1, habit.getPositiveCount());
    assertEquals(now, habit.getLastCompletedAt());
  }

  @Test
  @DisplayName("Múltiplas conclusões no mesmo dia devem incrementar repetições mas NÃO duplicar streak")
  void testMultipleCompletionsSameDayDoNotIncrementStreakMultipleTimes() {
    LocalDateTime firstClick = LocalDateTime.of(2026, 10, 17, 9, 0);
    LocalDateTime secondClick = LocalDateTime.of(2026, 10, 17, 13, 0);
    LocalDateTime thirdClick = LocalDateTime.of(2026, 10, 17, 18, 0);

    habit.registerCompletion(firstClick);
    assertEquals(1, habit.getCurrentStreak());
    assertEquals(1, habit.getPositiveCount());

    habit.registerCompletion(secondClick);
    assertEquals(1, habit.getCurrentStreak(), "Streak deve permanecer 1 no mesmo dia");
    assertEquals(2, habit.getPositiveCount(), "Positive count deve subir para 2");

    habit.registerCompletion(thirdClick);
    assertEquals(1, habit.getCurrentStreak(), "Streak deve continuar 1 no mesmo dia");
    assertEquals(3, habit.getPositiveCount(), "Positive count deve subir para 3");
  }

  @Test
  @DisplayName("Conclusão no dia consecutivo deve incrementar streak")
  void testConsecutiveDayIncrementsStreak() {
    LocalDateTime day1 = LocalDateTime.of(2026, 10, 17, 10, 0);
    LocalDateTime day2 = LocalDateTime.of(2026, 10, 18, 11, 0);

    habit.registerCompletion(day1);
    assertEquals(1, habit.getCurrentStreak());

    habit.registerCompletion(day2);
    assertEquals(2, habit.getCurrentStreak());
    assertEquals(2, habit.getPositiveCount());
  }

  @Test
  @DisplayName("Conclusão com quebra de mais de um dia deve reiniciar streak em 1")
  void testMissedDayResetsStreakToOne() {
    LocalDateTime day1 = LocalDateTime.of(2026, 10, 10, 10, 0);
    LocalDateTime day4 = LocalDateTime.of(2026, 10, 14, 10, 0); // 4 dias depois

    habit.registerCompletion(day1);
    assertEquals(1, habit.getCurrentStreak());

    habit.registerCompletion(day4);
    assertEquals(1, habit.getCurrentStreak(), "Pulou dias, streak deve recomeçar em 1");
  }

  @Test
  @DisplayName("breakStreak deve zerar o streak")
  void testBreakStreak() {
    habit.registerCompletion(LocalDateTime.of(2026, 10, 17, 10, 0));
    assertEquals(1, habit.getCurrentStreak());

    habit.breakStreak();
    assertEquals(0, habit.getCurrentStreak());
  }

  @Test
  @DisplayName("resetCycleCounts deve zerar repetições mantendo streak")
  void testResetCycleCounts() {
    LocalDateTime now = LocalDateTime.of(2026, 10, 17, 10, 0);
    habit.registerCompletion(now);
    habit.registerCompletion(now.plusHours(2));

    assertEquals(1, habit.getCurrentStreak());
    assertEquals(2, habit.getPositiveCount());

    habit.resetCycleCounts();
    assertEquals(1, habit.getCurrentStreak(), "Streak deve ser preservado ao virar o dia");
    assertEquals(0, habit.getPositiveCount(), "Repetições devem zerar para o novo dia");
  }

  @Test
  @DisplayName("Sem decaimento por streak de dias: 1º registro do dia paga 100% mesmo com ofensiva longa")
  void testRewardDoesNotDecayAcrossDaysStreak() {
    // NORMAL importance: baseXp = 10, baseCoins = 1.75
    Task.TaskReward initialReward = habit.calculateReward();
    assertEquals(10, initialReward.xp());
    assertEquals(new BigDecimal("1.75"), initialReward.coins());

    // Simulando streak de 25 dias
    for (int day = 1; day <= 25; day++) {
      habit.registerCompletion(LocalDateTime.of(2026, 10, day, 10, 0));
    }
    assertEquals(25, habit.getCurrentStreak());

    Task.TaskReward streak25Reward = habit.calculateReward(LocalDate.of(2026, 10, 26));
    assertEquals(10, streak25Reward.xp());
    assertEquals(new BigDecimal("1.75"), streak25Reward.coins());
  }

  @Test
  @DisplayName("Aplica decaimento intradiário por repetições no mesmo dia até o teto de 8 registros")
  void testIntradayRewardDecay() {
    // NORMAL importance: baseXp = 10, baseCoins = 1.75
    // 1º clique (index 0): 100%
    Task.TaskReward click1 = habit.calculateRewardForToday(0);
    assertEquals(10, click1.xp());
    assertEquals(new BigDecimal("1.75"), click1.coins());

    // 2º e 3º cliques (index 1, 2): 75% -> 8 XP (7.5 HALF_UP), 1.31 (1.3125 HALF_UP)
    Task.TaskReward click2 = habit.calculateRewardForToday(1);
    assertEquals(8, click2.xp());
    assertEquals(new BigDecimal("1.31"), click2.coins());
    assertEquals(click2, habit.calculateRewardForToday(2));

    // 4º e 5º cliques (index 3, 4): 50% -> 5 XP, 0.88 (0.875 HALF_UP)
    Task.TaskReward click4 = habit.calculateRewardForToday(3);
    assertEquals(5, click4.xp());
    assertEquals(new BigDecimal("0.88"), click4.coins());
    assertEquals(click4, habit.calculateRewardForToday(4));

    // 6º a 8º cliques (index 5, 6, 7): 25% -> 3 XP (2.5 HALF_UP), 0.44 (0.4375 HALF_UP)
    Task.TaskReward click6 = habit.calculateRewardForToday(5);
    assertEquals(3, click6.xp());
    assertEquals(new BigDecimal("0.44"), click6.coins());
    assertEquals(click6, habit.calculateRewardForToday(7));

    // 9º+ clique (index 8): 0%
    Task.TaskReward click9 = habit.calculateRewardForToday(8);
    assertEquals(0, click9.xp());
    assertEquals(BigDecimal.ZERO, click9.coins());
  }

  @Test
  @DisplayName("getEffectiveStreak mantém streak no mesmo dia e no dia seguinte, mas zera após 2 dias")
  void testEffectiveStreakWindow() {
    habit.registerCompletion(LocalDateTime.of(2026, 10, 17, 10, 0));
    assertEquals(1, habit.getEffectiveStreak(LocalDate.of(2026, 10, 17)));
    assertEquals(1, habit.getEffectiveStreak(LocalDate.of(2026, 10, 18)));
    assertEquals(0, habit.getEffectiveStreak(LocalDate.of(2026, 10, 19)));
  }

  @Test
  @DisplayName("Habit preserva highestStreak histórico após breakStreak e ao superar recorde anterior")
  void testHighestStreakPreservedAcrossBreak() {
    habit.registerCompletion(LocalDateTime.of(2026, 10, 1, 10, 0));
    habit.registerCompletion(LocalDateTime.of(2026, 10, 2, 10, 0));
    assertEquals(2, habit.getCurrentStreak());
    assertEquals(2, habit.getHighestStreak());

    habit.breakStreak();
    assertEquals(0, habit.getCurrentStreak());
    assertEquals(2, habit.getHighestStreak());

    habit.registerCompletion(LocalDateTime.of(2026, 10, 5, 10, 0));
    assertEquals(1, habit.getCurrentStreak());
    assertEquals(2, habit.getHighestStreak());

    habit.registerCompletion(LocalDateTime.of(2026, 10, 6, 10, 0));
    habit.registerCompletion(LocalDateTime.of(2026, 10, 7, 10, 0));
    assertEquals(3, habit.getCurrentStreak());
    assertEquals(3, habit.getHighestStreak());
  }
}
