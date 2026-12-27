package com.habitparty.core.domain.entities.task;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.UnauthorizedException;

class DailyDomainTest {

  private UUID userId;
  private UUID columnId;
  private Daily daily;

  @BeforeEach
  void setUp() {
    userId = UUID.randomUUID();
    columnId = UUID.randomUUID();
    daily = new Daily(
        UUID.randomUUID(),
        columnId,
        userId,
        "Beber 2L de água",
        "Manter-se hidratado",
        1,
        TaskPriority.HIGH,
        List.of("saude"),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        true, // isHardcoreModeEnabled
        LocalDate.now(),
        LocalDateTime.now(),
        List.of(),
        0, // currentStreak
        LocalDate.now(),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        null
    );
  }

  @Test
  @DisplayName("Calcula recompensa padrão para Daily MEDIUM com streak 0")
  void testCalculateRewardInitial() {
    Task.TaskReward reward = daily.calculateReward();
    assertEquals(15, reward.xp());
    assertEquals(new BigDecimal("2.50"), reward.coins());
  }

  @Test
  @DisplayName("Registra conclusão e incrementa streak")
  void testRegisterCompletion() {
    assertEquals(0, daily.getCurrentStreak());
    assertNull(daily.getLastCompletedAt());

    daily.registerCompletion();

    assertEquals(1, daily.getCurrentStreak());
    assertNotNull(daily.getLastCompletedAt());
  }

  @Test
  @DisplayName("Daily não sofre decaimento antes de atingir 14 conclusões em sequência")
  void testDailyDoesNotDecayBeforeBonusThreshold() {
    for (int i = 0; i < 13; i++) {
      daily.registerCompletion();
    }
    assertEquals(13, daily.getCurrentStreak());

    Task.TaskReward reward = daily.calculateReward();
    assertEquals(15, reward.xp());
    assertEquals(new BigDecimal("2.50"), reward.coins());
  }

  @Test
  @DisplayName("Calcula recompensa com bônus de +10% quando atinge 14 conclusões em sequência")
  void testCalculateRewardWithConsistencyBonus() {
    for (int i = 0; i < 14; i++) {
      daily.registerCompletion();
    }
    assertEquals(14, daily.getCurrentStreak());

    Task.TaskReward mediumReward = daily.calculateReward();
    // MEDIUM: 15 * 1.10 = 16.5 -> 17 XP; 2.50 * 1.10 = 2.75 coins
    assertEquals(17, mediumReward.xp());
    assertEquals(new BigDecimal("2.75"), mediumReward.coins());

    Daily easyDaily = new Daily(
        UUID.randomUUID(), columnId, userId, "Ler 5 páginas", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.now(), LocalDateTime.now(), List.of(),
        14, LocalDate.now(), DailyRepeatType.DAILY, 1, null, null, LocalDateTime.now());
    Task.TaskReward easyReward = easyDaily.calculateReward();
    // EASY: 5 * 1.10 = 5.5 -> 6 XP; 0.75 * 1.10 = 0.825 -> 0.83 coins
    assertEquals(6, easyReward.xp());
    assertEquals(new BigDecimal("0.83"), easyReward.coins());

    Daily hardDaily = new Daily(
        UUID.randomUUID(), columnId, userId, "Treino pesado", null, 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.now(), LocalDateTime.now(), List.of(),
        21, LocalDate.now(), DailyRepeatType.DAILY, 1, null, null, LocalDateTime.now());
    Task.TaskReward hardReward = hardDaily.calculateReward();
    // HARD: 30 * 1.10 = 33 XP; 5.00 * 1.10 = 5.50 coins (flat cap, não acumula além de 10%)
    assertEquals(33, hardReward.xp());
    assertEquals(new BigDecimal("5.50"), hardReward.coins());
  }

  @Test
  @DisplayName("Quebra de sequência (breakStreak) reseta o streak para zero")
  void testBreakStreak() {
    daily.registerCompletion();
    daily.registerCompletion();
    assertEquals(2, daily.getCurrentStreak());

    daily.breakStreak();
    assertEquals(0, daily.getCurrentStreak());
  }

  @Test
  @DisplayName("Calcula penalidade no modo hardcore (50% da recompensa)")
  void testCalculatePenalty() {
    Task.TaskReward penalty = daily.calculatePenalty();
    // 15 XP * 0.5 = 7
    assertEquals(7, penalty.xp());
    // 2.50 * 0.5 = 1.25 coins
    assertEquals(new BigDecimal("1.25"), penalty.coins());
  }

  @Test
  @DisplayName("Validação de posse lança UnauthorizedException se usuário não for o dono")
  void testValidateOwnership() {
    UUID otherUserId = UUID.randomUUID();
    assertThrows(UnauthorizedException.class, () -> daily.validateOwnership(otherUserId));
    assertDoesNotThrow(() -> daily.validateOwnership(userId));
  }

  @Test
  @DisplayName("Concluir Daily atrasada sem rollover anterior deve reiniciar streak em 1 em vez de incrementar")
  void testRegisterCompletionAfterMissedDayResetsStreakToOne() {
    LocalDate twoDaysAgo = LocalDate.now().minusDays(2);
    Daily overdueDaily = new Daily(
        UUID.randomUUID(),
        columnId,
        userId,
        "Alongar",
        null,
        1,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        false,
        twoDaysAgo,
        LocalDateTime.now().minusDays(5),
        List.of(),
        6, // streak antigo antes da falha
        twoDaysAgo,
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        LocalDateTime.now().minusDays(3)
    );

    assertEquals(0, overdueDaily.getEffectiveStreak(LocalDate.now()));
    overdueDaily.registerCompletion(LocalDateTime.now());
    assertEquals(1, overdueDaily.getCurrentStreak());
  }

  @Test
  @DisplayName("Daily WEEKLY com múltiplos dias avança para o próximo dia da mesma semana antes de pular semanas")
  void testWeeklyMultipleDaysAdvancesWithinSameWeekAndPreservesStreak() {
    LocalDate monday = LocalDate.of(2026, 3, 2); // Segunda-feira
    LocalDate wednesday = LocalDate.of(2026, 3, 4); // Quarta-feira
    LocalDate friday = LocalDate.of(2026, 3, 6); // Sexta-feira
    LocalDate nextCycleMonday = LocalDate.of(2026, 3, 16); // +2 semanas

    Daily biweeklyMultiDay = new Daily(
        UUID.randomUUID(),
        columnId,
        userId,
        "Academia",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        monday,
        monday.atStartOfDay(),
        List.of(),
        3,
        monday,
        DailyRepeatType.WEEKLY,
        2,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY, DailyDaysOfWeek.FRIDAY),
        null,
        monday.atTime(19, 0)
    );

    assertEquals(wednesday, biweeklyMultiDay.calculateNextOccurrence(monday, false));
    assertEquals(friday, biweeklyMultiDay.calculateNextOccurrence(wednesday, false));
    assertEquals(nextCycleMonday, biweeklyMultiDay.calculateNextOccurrence(friday, false));

    // Na terça após concluir segunda, próxima esperada é quarta: streak permanece ativo
    assertTrue(biweeklyMultiDay.isStreakStillActive(LocalDate.of(2026, 3, 3)));
    // Na quinta após NÃO concluir quarta (última conclusão segunda), nextExpected (quarta) < quinta -> streak quebra
    assertFalse(biweeklyMultiDay.isStreakStillActive(LocalDate.of(2026, 3, 5)));
  }

  @Test
  @DisplayName("Daily WEEKLY 3x/semana (Seg/Qua/Sex) incrementa streak por execuções agendadas até alcançar bônus de 14")
  void testWeeklyThreeTimesPerWeekReachesFourteenExecutionsBonus() {
    LocalDate currentDue = LocalDate.of(2026, 3, 2); // Segunda
    Daily gymDaily = new Daily(
        UUID.randomUUID(),
        columnId,
        userId,
        "Academia Seg/Qua/Sex",
        null,
        0,
        TaskPriority.HIGH,
        List.of("saude"),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        false,
        currentDue,
        currentDue.atStartOfDay(),
        List.of(),
        0,
        currentDue,
        DailyRepeatType.WEEKLY,
        1,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY, DailyDaysOfWeek.FRIDAY),
        null,
        null
    );

    for (int i = 0; i < 14; i++) {
      LocalDate scheduledDay = gymDaily.getDueDate().orElseThrow();
      gymDaily.refreshStreakForDate(scheduledDay);
      gymDaily.registerCompletion(scheduledDay.atTime(18, 0));
      gymDaily.changeStatus(TaskStatus.COMPLETED);

      // Simula virada do dia seguinte até a próxima ocorrência agendada
      LocalDate nextDay = scheduledDay.plusDays(1);
      assertTrue(gymDaily.isStreakStillActive(nextDay));
      gymDaily.changeStatus(TaskStatus.PENDING);
      gymDaily.advanceDueDateToAtLeast(nextDay);
    }

    assertEquals(14, gymDaily.getCurrentStreak());
    LocalDate fifteenthScheduledDay = gymDaily.getDueDate().orElseThrow();
    assertTrue(gymDaily.isStreakStillActive(fifteenthScheduledDay));
    Task.TaskReward bonusReward = gymDaily.calculateReward(fifteenthScheduledDay);
    assertEquals(17, bonusReward.xp());
    assertEquals(new BigDecimal("2.75"), bonusReward.coins());
  }

  @Test
  @DisplayName("Daily concluída antecipadamente e rolada para a próxima ocorrência preserva streak até a nova data")
  void testEarlyCompletionRolloverPreservesStreak() {
    LocalDate wednesday = LocalDate.of(2026, 3, 4);
    LocalDate friday = LocalDate.of(2026, 3, 6);

    Daily earlyCompleted = new Daily(
        UUID.randomUUID(),
        columnId,
        userId,
        "Academia",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        false,
        friday, // dueDate já rolada para sexta após concluir quarta antecipadamente na terça
        LocalDateTime.of(2026, 3, 1, 8, 0),
        List.of(),
        2,
        LocalDate.of(2026, 3, 2),
        DailyRepeatType.WEEKLY,
        1,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY, DailyDaysOfWeek.FRIDAY),
        null,
        LocalDateTime.of(2026, 3, 3, 19, 0) // concluída antecipadamente na terça
    );

    assertTrue(earlyCompleted.isStreakStillActive(wednesday));
    assertTrue(earlyCompleted.isStreakStillActive(friday));
    assertFalse(earlyCompleted.isStreakStillActive(friday.plusDays(1)));
  }

  @Test
  @DisplayName("Daily preserva highestStreak histórico quando streak atual quebra e só atualiza ao superar recorde")
  void testHighestStreakPreservedAcrossBreak() {
    LocalDate day1 = LocalDate.of(2026, 5, 1);
    daily.registerCompletion(day1.atTime(9, 0));
    daily.registerCompletion(day1.plusDays(1).atTime(9, 0));
    daily.registerCompletion(day1.plusDays(2).atTime(9, 0));

    assertEquals(3, daily.getCurrentStreak());
    assertEquals(3, daily.getHighestStreak());

    daily.breakStreak();
    assertEquals(0, daily.getCurrentStreak());
    assertEquals(3, daily.getHighestStreak());

    daily.registerCompletion(day1.plusDays(4).atTime(9, 0));
    assertEquals(1, daily.getCurrentStreak());
    assertEquals(3, daily.getHighestStreak());

    for (int offset = 5; offset <= 7; offset++) {
      daily.registerCompletion(day1.plusDays(offset).atTime(9, 0));
    }
    assertEquals(4, daily.getCurrentStreak());
    assertEquals(4, daily.getHighestStreak());
  }

  @Test
  @DisplayName("Daily Difícil aplica +10% de streak 14 e calcula penalidade Hardcore sobre unidade base 1x")
  void hardDailyWithChecklistAppliesStreakBonusAndBaseHardcorePenalty() {
    UUID taskId = UUID.randomUUID();
    List<ChecklistItem> steps = List.of(
        new ChecklistItem(UUID.randomUUID(), taskId, userId, "Parte 1", true),
        new ChecklistItem(UUID.randomUUID(), taskId, userId, "Parte 2", false));

    Daily hardDailyStreak0 = new Daily(
        taskId, columnId, userId, "Bloco Deep Work", null, 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.DAILY, true, LocalDate.now(), LocalDateTime.now(),
        steps, 0, LocalDate.now(), DailyRepeatType.DAILY, 1, null, null, null);

    // Base HARD 1x = 30 XP / $5.00
    Task.TaskReward streak0Reward = hardDailyStreak0.calculateReward(LocalDate.now());
    assertEquals(30, streak0Reward.xp());
    assertEquals(0, new BigDecimal("5.00").compareTo(streak0Reward.coins()));

    // Penalidade de falha Hardcore: 50% de 30 XP / $5.00 = 15 XP / $2.50
    Task.TaskReward penalty = hardDailyStreak0.calculatePenalty(LocalDate.now());
    assertEquals(15, penalty.xp());
    assertEquals(0, new BigDecimal("2.50").compareTo(penalty.coins()));

    Daily hardDailyStreak14 = new Daily(
        taskId, columnId, userId, "Bloco Deep Work", null, 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.DAILY, true, LocalDate.now(), LocalDateTime.now(),
        steps, 14, LocalDate.now(), DailyRepeatType.DAILY, 1, null, null, null);

    // 14+ dias de consistência (+10%) sobre 30 XP / $5.00 -> 33 XP / $5.50
    Task.TaskReward streak14Reward = hardDailyStreak14.calculateReward(LocalDate.now());
    assertEquals(33, streak14Reward.xp());
    assertEquals(0, new BigDecimal("5.50").compareTo(streak14Reward.coins()));

    // Penalidade com streak 14+ não é amplificada pelo bônus de consistência (mantém 15 XP / $2.50)
    Task.TaskReward streak14Penalty = hardDailyStreak14.calculatePenalty(LocalDate.now());
    assertEquals(15, streak14Penalty.xp());
    assertEquals(0, new BigDecimal("2.50").compareTo(streak14Penalty.coins()));
  }

  @Test
  @DisplayName("isScheduledOn valida recorrência DAILY, WEEKLY e startDate corretamente")
  void testIsScheduledOn() {
    LocalDate start = LocalDate.of(2026, 6, 1); // Segunda-feira
    Daily every2Days = new Daily(
        UUID.randomUUID(), columnId, userId, "A cada 2 dias", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.DAILY, false, start, LocalDateTime.now(), List.of(),
        0, start, DailyRepeatType.DAILY, 2, null, null, null);

    assertFalse(every2Days.isScheduledOn(start.minusDays(1)));
    assertTrue(every2Days.isScheduledOn(start));
    assertFalse(every2Days.isScheduledOn(start.plusDays(1)));
    assertTrue(every2Days.isScheduledOn(start.plusDays(2)));

    Daily monWed = new Daily(
        UUID.randomUUID(), columnId, userId, "Seg e Qua", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.DAILY, false, start, LocalDateTime.now(), List.of(),
        0, start, DailyRepeatType.WEEKLY, 1,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY), null, null);

    assertTrue(monWed.isScheduledOn(LocalDate.of(2026, 6, 1))); // Segunda
    assertFalse(monWed.isScheduledOn(LocalDate.of(2026, 6, 2))); // Terça
    assertTrue(monWed.isScheduledOn(LocalDate.of(2026, 6, 3))); // Quarta
  }

  @Test
  @DisplayName("Bônus de consistência da Daily escala por repeatType (14 diária, 8 semanal, 3 mensal, 2 anual)")
  void consistencyBonusThresholdScalesByRepeatType() {
    assertEquals(14, Daily.consistencyBonusThresholdFor(DailyRepeatType.DAILY));
    assertEquals(8, Daily.consistencyBonusThresholdFor(DailyRepeatType.WEEKLY));
    assertEquals(3, Daily.consistencyBonusThresholdFor(DailyRepeatType.MONTHLY));
    assertEquals(2, Daily.consistencyBonusThresholdFor(DailyRepeatType.YEARLY));

    LocalDate today = LocalDate.of(2026, 6, 10);
    Daily weeklyStreak8 = new Daily(
        UUID.randomUUID(), columnId, userId, "Academia Semanal", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, today, LocalDateTime.now(), List.of(),
        8, today.minusWeeks(8), DailyRepeatType.WEEKLY, 1,
        List.of(DailyDaysOfWeek.WEDNESDAY), null, null);
    Task.TaskReward reward = weeklyStreak8.calculateReward(today);
    // MEDIUM 15 XP * 1.10 = 17 XP (16.5 HALF_UP), 2.50 * 1.10 = 2.75
    assertEquals(17, reward.xp());
    assertEquals(0, new BigDecimal("2.75").compareTo(reward.coins()));
  }

  @Test
  @DisplayName("Daily Hardcore exige próxima ocorrência agendada para elegibilidade do bônus")
  void hardcoreDailyBonusEligibleFromNextOccurrence() {
    LocalDate monday = LocalDate.of(2026, 6, 1);
    Daily monWed = new Daily(
        UUID.randomUUID(), columnId, userId, "Praticar Música", null, 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, true, monday, LocalDateTime.now(), List.of(),
        0, monday, DailyRepeatType.WEEKLY, 1,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY), null, null);

    monWed.initializeHardcoreBonusEligibility(monday);
    assertEquals(LocalDate.of(2026, 6, 3), monWed.getHardcoreBonusEligibleFrom().orElse(null));
    assertFalse(monWed.isHardcoreBonusEligible(monday));
    assertFalse(monWed.isHardcoreBonusEligible(LocalDate.of(2026, 6, 2)));
    assertTrue(monWed.isHardcoreBonusEligible(LocalDate.of(2026, 6, 3)));
    assertEquals(new Task.TaskReward(4, new BigDecimal("0.38")), monWed.calculateHardcoreBonus());
  }

  @Test
  @DisplayName("registerYesterdayCompletion restaura streak quebrado no rollover de hoje e preserva status de hoje")
  void testRegisterYesterdayCompletionRestoresBrokenStreakForPendingAndCompletedToday() {
    LocalDate today = LocalDate.of(2026, 6, 10);
    LocalDate yesterday = today.minusDays(1);
    LocalDate twoDaysAgo = today.minusDays(2);

    Daily missedDaily = new Daily(
        UUID.randomUUID(), columnId, userId, "Meditar", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, today, LocalDateTime.now(), List.of(),
        14, twoDaysAgo.minusDays(20), DailyRepeatType.DAILY, 1, null, null, twoDaysAgo.atTime(9, 0));

    // Rollover da meia-noite de hoje quebra o streak e guarda metadados
    missedDaily.breakStreak(today);
    assertEquals(0, missedDaily.getCurrentStreak());
    assertEquals(14, missedDaily.getPreviousStreakBeforeBreak());
    assertEquals(today, missedDaily.getStreakBrokenOnDate());

    // Recompensa de ontem considera o streak anterior (14 -> bônus +10%)
    Task.TaskReward yesterdayReward = missedDaily.calculateYesterdayReward(yesterday, today);
    assertEquals(17, yesterdayReward.xp());
    assertEquals(new BigDecimal("2.75"), yesterdayReward.coins());

    // 1) Cenário PENDING hoje: streak restaurado para 15, status permanece PENDING, lastCompletedAt = ontem 23:59
    missedDaily.registerYesterdayCompletion(yesterday, today);
    assertEquals(15, missedDaily.getCurrentStreak());
    assertEquals(15, missedDaily.getHighestStreak());
    assertEquals(TaskStatus.PENDING, missedDaily.getStatus());
    assertEquals(yesterday.atTime(23, 59), missedDaily.getLastCompletedAt());
    assertEquals(0, missedDaily.getPreviousStreakBeforeBreak());
    assertNull(missedDaily.getStreakBrokenOnDate());

    // 2) Cenário onde o usuário já concluiu HOJE (streak reiniciado para 1) antes de resgatar ontem
    Daily completedTodayDaily = new Daily(
        UUID.randomUUID(), columnId, userId, "Alongamento", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, today, LocalDateTime.now(), List.of(),
        6, twoDaysAgo.minusDays(10), DailyRepeatType.DAILY, 1, null, null, twoDaysAgo.atTime(9, 0));
    completedTodayDaily.breakStreak(today);
    completedTodayDaily.registerCompletion(today.atTime(8, 30));
    completedTodayDaily.changeStatus(TaskStatus.COMPLETED);

    assertEquals(1, completedTodayDaily.getCurrentStreak());
    assertEquals(6, completedTodayDaily.getPreviousStreakBeforeBreak());

    completedTodayDaily.registerYesterdayCompletion(yesterday, today);
    // 6 (antes da quebra) + 1 (ontem) + 1 (hoje) = 8
    assertEquals(8, completedTodayDaily.getCurrentStreak());
    assertEquals(8, completedTodayDaily.getHighestStreak());
    assertEquals(TaskStatus.COMPLETED, completedTodayDaily.getStatus());
    assertEquals(today.atTime(8, 30), completedTodayDaily.getLastCompletedAt());
  }

  @Test
  @DisplayName("Quebra após múltiplos dias perdidos não deve preservar previousStreakBeforeBreak para restauração via D-1")
  void testMultiDayGapDoesNotPreserveOrRestoreStreakViaYesterday() {
    LocalDate today = LocalDate.of(2026, 6, 10);
    LocalDate yesterday = today.minusDays(1);
    LocalDate fourDaysAgo = today.minusDays(4);

    // 1) Rollover após 3 dias ausente (última conclusão em 06/06, perdeu 07, 08 e 09)
    Daily multiDayMissed = new Daily(
        UUID.randomUUID(), columnId, userId, "Meditar", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, fourDaysAgo.plusDays(1), LocalDateTime.now(), List.of(),
        15, fourDaysAgo.minusDays(20), DailyRepeatType.DAILY, 1, null, null, fourDaysAgo.atTime(9, 0));

    multiDayMissed.breakStreak(today);
    assertEquals(0, multiDayMissed.getCurrentStreak());
    assertEquals(0, multiDayMissed.getPreviousStreakBeforeBreak());
    assertNull(multiDayMissed.getStreakBrokenOnDate());

    // Recompensa de ontem NÃO aplica bônus +10% (streak anterior não é restaurável)
    Task.TaskReward reward = multiDayMissed.calculateYesterdayReward(yesterday, today);
    assertEquals(15, reward.xp());
    assertEquals(new BigDecimal("2.50"), reward.coins());

    multiDayMissed.registerYesterdayCompletion(yesterday, today);
    assertEquals(1, multiDayMissed.getCurrentStreak());

    // 2) registerCompletion de hoje sem rollover anterior também não preserva streak após hiato > 1 dia
    Daily multiDayDirectCompletion = new Daily(
        UUID.randomUUID(), columnId, userId, "Correr", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, fourDaysAgo.plusDays(1), LocalDateTime.now(), List.of(),
        15, fourDaysAgo.minusDays(20), DailyRepeatType.DAILY, 1, null, null, fourDaysAgo.atTime(9, 0));
    multiDayDirectCompletion.registerCompletion(today.atTime(8, 0));
    multiDayDirectCompletion.changeStatus(TaskStatus.COMPLETED);
    assertEquals(1, multiDayDirectCompletion.getCurrentStreak());
    assertEquals(0, multiDayDirectCompletion.getPreviousStreakBeforeBreak());
    assertNull(multiDayDirectCompletion.getStreakBrokenOnDate());

    multiDayDirectCompletion.registerYesterdayCompletion(yesterday, today);
    assertEquals(2, multiDayDirectCompletion.getCurrentStreak());

    // 3) Mesmo com dueDate já em hoje e status PENDING, lastCompletedAt antigo não permite continuidade em ontem
    Daily staleLastCompleted = new Daily(
        UUID.randomUUID(), columnId, userId, "Estudar", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, today, LocalDateTime.now(), List.of(),
        15, fourDaysAgo.minusDays(20), DailyRepeatType.DAILY, 1, null, null, fourDaysAgo.atTime(9, 0));
    assertEquals(15, staleLastCompleted.calculateYesterdayReward(yesterday, today).xp());
    staleLastCompleted.registerYesterdayCompletion(yesterday, today);
    assertEquals(1, staleLastCompleted.getCurrentStreak());
  }

  @Test
  @DisplayName("isScheduledOn WEEKLY com repeatEvery > 1 alinha fase na primeira ocorrência válida igual a calculateNextOccurrence")
  void testIsScheduledOnWeeklyRepeatEveryPhaseAlignment() {
    // startDate = Quarta-feira 2026-04-08, daysOfWeek = [MONDAY], repeatEvery = 2
    // Primeira ocorrência real: Segunda 2026-04-13; próxima: Segunda 2026-04-27
    LocalDate wednesdayStart = LocalDate.of(2026, 4, 8);
    Daily biweeklyMonday = new Daily(
        UUID.randomUUID(), columnId, userId, "Revisão quinzenal", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.of(2026, 4, 13), LocalDateTime.now(), List.of(),
        0, wednesdayStart, DailyRepeatType.WEEKLY, 2,
        List.of(DailyDaysOfWeek.MONDAY), null, null);

    LocalDate first = biweeklyMonday.calculateNextOccurrence(wednesdayStart, true);
    LocalDate second = biweeklyMonday.calculateNextOccurrence(first, false);
    assertEquals(LocalDate.of(2026, 4, 13), first);
    assertEquals(LocalDate.of(2026, 4, 27), second);

    assertTrue(biweeklyMonday.isScheduledOn(first));
    assertFalse(biweeklyMonday.isScheduledOn(LocalDate.of(2026, 4, 20)));
    assertTrue(biweeklyMonday.isScheduledOn(second));
  }
}
