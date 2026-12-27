package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.UnauthorizedException;

@ExtendWith(MockitoExtension.class)
class UpgradeTaskCompletionEffortUseCaseTest {

  private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
  private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-05T21:00:00Z"), ZONE);
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 5);

  @Mock
  private TaskRepository taskPort;
  @Mock
  private TransactionHistoryRepository transactionPort;
  @Mock
  private UserRepository userPort;
  @Mock
  private FocusRecordRepository focusRecordPort;

  private UpgradeTaskCompletionEffortUseCase useCase;
  private UUID userId;
  private UUID taskId;
  private UUID txId;
  private User user;

  @BeforeEach
  void setUp() {
    useCase = new UpgradeTaskCompletionEffortUseCase(
        taskPort, transactionPort, userPort, focusRecordPort, FIXED_CLOCK);
    userId = UUID.randomUUID();
    taskId = UUID.randomUUID();
    txId = UUID.randomUUID();
    user = new User(
        userId,
        UserRole.USER,
        false,
        "Musician",
        "musician",
        "music@habitparty.com",
        "hash",
        new BigDecimal("2.50"),
        BigDecimal.ZERO,
        LocalDate.of(1998, 5, 10),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        TODAY.minusDays(10).atStartOfDay());
    user.addXp(15);
    user.setTimezone("America/Sao_Paulo");
    user.getStats().recordTaskCompleted(false, false, 1);
  }

  @Test
  @DisplayName("Daily Média concluída com 2h39m hoje credita delta (+45 XP / +7,50 moedas) sem alterar a dificuldade fixa da Daily")
  void upgradesDailyTodayEffortWithoutMutatingDailyDifficulty() {
    Daily daily = new Daily(
        taskId,
        UUID.randomUUID(),
        userId,
        "Music Theory/Practice",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of("Music"),
        TaskDifficulty.MEDIUM,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        TODAY,
        TODAY.minusDays(5).atStartOfDay(),
        List.of(),
        3,
        TODAY.minusDays(5),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(17, 30));

    TransactionHistory latestTx = new TransactionHistory(
        txId,
        userId,
        taskId,
        new BigDecimal("2.50"),
        15,
        null,
        TransactionType.DAILY_COMPLETED,
        "Music Theory/Practice",
        null,
        null,
        TaskDifficulty.MEDIUM,
        List.of("Music"),
        "Rotinas",
        null,
        false,
        1,
        TODAY.atTime(17, 30));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.DAILY_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(159);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 60, new BigDecimal("10.00"), TaskDifficulty.HARD, 2))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    assertEquals(45, result.earnedXp());
    assertEquals(new BigDecimal("7.50"), result.earnedCoins());
    assertEquals(TaskDifficulty.HARD, result.upgradedDifficulty());
    assertEquals(2, result.upgradedEffortUnits());
    // A dificuldade fixa da Daily continua MEDIUM para o próximo dia!
    assertEquals(TaskDifficulty.MEDIUM, daily.getDifficulty());
    // Saldo e stats atualizados com simetria
    assertEquals(60, user.getStats().getTotalXp());
    assertEquals(new BigDecimal("10.00"), user.getStats().getCurrentCoins());
    assertEquals(2, user.getStats().getTotalTasksCompleted());
    assertEquals(2, user.getStats().getTotalHardTasksCompleted());

    verify(transactionPort).updateTaskCompletionEffortSnapshot(
        txId, userId, 60, new BigDecimal("10.00"), TaskDifficulty.HARD, 2);
    verify(focusRecordPort).updateTaskLinkLockedForTaskOnDate(userId, taskId, TODAY, ZONE, true);
    verify(taskPort, never()).save(any());
  }

  @Test
  @DisplayName("To-Do Médio concluído com 90 min atualiza também a dificuldade do próprio To-Do para HARD")
  void upgradesTodoDifficultyAndCreditsDelta() {
    Todo todo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Configurar Teclado",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.COMPLETED,
        TaskType.TODO,
        false,
        TODAY,
        TODAY.atTime(10, 0),
        List.of(),
        TodoReminderType.NONE,
        null,
        TODAY.atTime(17, 30),
        false);
    todo.restoreFocusMetrics(90, 3);

    TransactionHistory latestTx = new TransactionHistory(
        txId,
        userId,
        taskId,
        new BigDecimal("2.50"),
        15,
        null,
        TransactionType.TODO_COMPLETED,
        "Configurar Teclado",
        null,
        null,
        TaskDifficulty.MEDIUM,
        List.of(),
        "Estudos",
        null,
        false,
        1,
        TODAY.atTime(17, 30));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(90);
    when(taskPort.save(todo)).thenReturn(todo);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        eq(txId), eq(userId), eq(30), eq(new BigDecimal("5.00")), eq(TaskDifficulty.HARD), eq(1)))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    assertEquals(15, result.earnedXp());
    assertEquals(new BigDecimal("2.50"), result.earnedCoins());
    assertEquals(TaskDifficulty.HARD, todo.getDifficulty());
    verify(taskPort).save(todo);
    verify(transactionPort).updateTaskCompletionEffortSnapshot(
        eq(txId), eq(userId), eq(30), eq(new BigDecimal("5.00")), eq(TaskDifficulty.HARD), eq(1));
    verify(focusRecordPort).updateTaskLinkLockedForTask(userId, taskId, true);
  }

  @Test
  @DisplayName("Bloqueia tentativa repetida (anti-exploit) quando transação já está no patamar compatível")
  void rejectsDuplicateUpgradeWhenAlreadyAtSuggestedTier() {
    Daily daily = new Daily(
        taskId,
        UUID.randomUUID(),
        userId,
        "Music Theory/Practice",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        TODAY,
        TODAY.minusDays(2).atStartOfDay(),
        List.of(),
        2,
        TODAY.minusDays(2),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(17, 30));

    TransactionHistory alreadyUpgradedTx = new TransactionHistory(
        txId,
        userId,
        taskId,
        new BigDecimal("10.00"),
        60,
        null,
        TransactionType.DAILY_COMPLETED,
        "Music Theory/Practice",
        null,
        null,
        TaskDifficulty.HARD,
        List.of(),
        "Rotinas",
        null,
        false,
        2,
        TODAY.atTime(17, 30));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.DAILY_COMPLETED))
        .thenReturn(List.of(alreadyUpgradedTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(159);

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
    verify(userPort, never()).save(any());
    verify(transactionPort, never()).updateTaskCompletionEffortSnapshot(any(), any(), anyInt(), any(), any(), anyInt());
  }

  @Test
  @DisplayName("To-Do Hardcore concluído no prazo ontem e elevado hoje não sofre penalidade tardia de 50%")
  void doesNotPenalizeOnTimeHardcoreTodoCompletedYesterdayAndUpgradedToday() {
    LocalDate yesterday = TODAY.minusDays(1);
    Todo onTimeTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Entrega Hardcore", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.COMPLETED,
        TaskType.TODO, true, yesterday, yesterday.atTime(10, 0), List.of(),
        TodoReminderType.NONE, null, yesterday.atTime(23, 0), false);
    onTimeTodo.restoreFocusMetrics(90, 3);

    TransactionHistory latestTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("2.50"), 15, null,
        TransactionType.TODO_COMPLETED, "Entrega Hardcore", null, null, TaskDifficulty.MEDIUM, List.of(),
        "Dev", null, false, 1, yesterday.atTime(23, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(onTimeTodo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(taskPort.save(onTimeTodo)).thenReturn(onTimeTodo);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 30, new BigDecimal("5.00"), TaskDifficulty.HARD, 1))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    // Sem penalidade de 50%: delta completo (15 -> 30 XP; 2.50 -> 5.00 moedas)
    assertEquals(15, result.earnedXp());
    assertEquals(new BigDecimal("2.50"), result.earnedCoins());
  }

  @Test
  @DisplayName("Daily concluída sem bônus +10% (mesmo que streak suba depois para >= 15) não aplica bônus indevidamente no upgrade")
  void doesNotApplyConsistencyBonusIfOriginalCompletionDidNotHaveIt() {
    Daily daily = new Daily(
        taskId, UUID.randomUUID(), userId, "Meditação", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.COMPLETED,
        TaskType.DAILY, false, TODAY, TODAY.minusDays(20).atStartOfDay(), List.of(),
        16, // Streak retroativamente >= 15
        TODAY.minusDays(20), DailyRepeatType.DAILY, 1, null, null, TODAY.atTime(10, 0));

    // Transação original teve moedas base 2.50 (sem +10%, que seria 2.75)
    TransactionHistory latestTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("2.50"), 15, null,
        TransactionType.DAILY_COMPLETED, "Meditação", null, null, TaskDifficulty.MEDIUM, List.of(),
        "Rotinas", null, false, 1, TODAY.atTime(10, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.DAILY_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(90);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 30, new BigDecimal("5.00"), TaskDifficulty.HARD, 1))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    assertEquals(15, result.earnedXp());
    // Sem bônus +10%: 5.00 - 2.50 = 2.50 (não 5.50 - 2.50 = 3.00)
    assertEquals(new BigDecimal("2.50"), result.earnedCoins());
  }

  @Test
  @DisplayName("Aborta transação quando updateTaskCompletionEffortSnapshot retorna 0 linhas afetadas")
  void abortsWhenSnapshotUpdateAffectsZeroRows() {
    Daily daily = new Daily(
        taskId, UUID.randomUUID(), userId, "Music", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.COMPLETED,
        TaskType.DAILY, false, TODAY, TODAY.minusDays(2).atStartOfDay(), List.of(),
        2, TODAY.minusDays(2), DailyRepeatType.DAILY, 1, null, null, TODAY.atTime(17, 0));

    TransactionHistory latestTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("2.50"), 15, null,
        TransactionType.DAILY_COMPLETED, "Music", null, null, TaskDifficulty.MEDIUM, List.of(),
        "Rotinas", null, false, 1, TODAY.atTime(17, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.DAILY_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(90);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 30, new BigDecimal("5.00"), TaskDifficulty.HARD, 1))
        .thenReturn(0);

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
    verify(focusRecordPort, never()).updateTaskLinkLockedForTaskOnDate(any(), any(), any(), any(), anyBoolean());
  }

  @Test
  @DisplayName("Rejeita Habit, To-Do fora da janela (> ontem) e usuário não proprietário")
  void rejectsHabitExpiredTodoAndNonOwner() {
    Habit habit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber Água", null, 0,
        TaskPriority.Low, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.HABIT, false, null, TODAY.atStartOfDay(), List.of(),
        0, HabitType.POSITIVE, HabitResetCounter.DAILY, HabitImportanceType.NORMAL, null);
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));

    UUID otherUserId = UUID.randomUUID();
    Todo otherTodo = new Todo(
        taskId, UUID.randomUUID(), otherUserId, "Outro", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(12, 0), false);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(otherTodo));
    assertThrows(UnauthorizedException.class, () -> useCase.execute(taskId, userId));

    Todo expiredTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Antigo", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY.minusDays(5), TODAY.minusDays(5).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.minusDays(2).atTime(10, 0), false);
    expiredTodo.restoreFocusMetrics(90, 3);
    TransactionHistory oldTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("1.00"), 10, null,
        TransactionType.TODO_COMPLETED, "Antigo", null, null, TaskDifficulty.EASY, List.of(),
        "Dev", null, false, 1, TODAY.minusDays(2).atTime(10, 0));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(expiredTodo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(oldTx));
    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
  }

  @Test
  @DisplayName("To-Do com conclusão incremental (HARD 4x = tx1 3x + tx2 1x) e foco 7h00m eleva para 5x somando só o delta na tx2")
  void upgradesFocusEffortOnIncrementallyCompletedTodoPreservingTotalAcrossTransactions() {
    Todo todo = new Todo(
        taskId, UUID.randomUUID(), userId, "Feature Complexa", null, 0,
        TaskPriority.HIGH, List.of("dev"), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.minusDays(2).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(17, 0), false);
    todo.restoreFocusMetrics(420, 8);
    todo.recordClaimedReward(120, new BigDecimal("20.00"), 4, TaskDifficulty.HARD);

    // tx2 representa apenas o delta +1x (+30 XP / +5.00 moedas) pago hoje após reabertura
    TransactionHistory tx2 = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("5.00"), 30, null,
        TransactionType.TODO_COMPLETED, "Feature Complexa", null, null, TaskDifficulty.HARD, List.of("dev"),
        "Backlog", null, true, 1, TODAY.atTime(17, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(tx2));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(60);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 60, new BigDecimal("10.00"), TaskDifficulty.HARD, 2))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    // 420m (7h) -> HARD 5x (150 XP / 25.00 coins) menos piso 4x (120 XP / 20.00 coins) = delta +30 XP / +5.00 coins
    assertEquals(30, result.earnedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(result.earnedCoins()));
    assertEquals(5, result.upgradedEffortUnits());
    assertEquals(150, todo.getClaimedXp());
    assertEquals(0, new BigDecimal("25.00").compareTo(todo.getClaimedCoins()));
    assertEquals(5, todo.getClaimedEffortUnits());
    verify(transactionPort).updateTaskCompletionEffortSnapshot(
        txId, userId, 60, new BigDecimal("10.00"), TaskDifficulty.HARD, 2);
  }

  @Test
  @DisplayName("To-Do com 8h30m (510 min) de foco eleva para HARD 6x (180 XP / 30,00 moedas) acima do teto manual 5x")
  void upgradesLongTodoWith8h30mFocusToHard6x() {
    Todo todo = new Todo(
        taskId, UUID.randomUUID(), userId, "Nota de Estudo Longa", null, 0,
        TaskPriority.HIGH, List.of("estudos"), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.minusDays(3).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(17, 0), false);
    todo.restoreFocusMetrics(510, 10);
    todo.recordClaimedReward(150, new BigDecimal("25.00"), 5, TaskDifficulty.HARD);

    TransactionHistory latestTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("25.00"), 150, null,
        TransactionType.TODO_COMPLETED, "Nota de Estudo Longa", null, null, TaskDifficulty.HARD, List.of("estudos"),
        "Estudos", null, true, 5, TODAY.atTime(17, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(120);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        txId, userId, 180, new BigDecimal("30.00"), TaskDifficulty.HARD, 6))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    assertEquals(30, result.earnedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(result.earnedCoins()));
    assertEquals(6, result.upgradedEffortUnits());
    assertEquals(180, todo.getClaimedXp());
    assertEquals(0, new BigDecimal("30.00").compareTo(todo.getClaimedCoins()));
    assertEquals(6, todo.getClaimedEffortUnits());
    verify(transactionPort).updateTaskCompletionEffortSnapshot(
        txId, userId, 180, new BigDecimal("30.00"), TaskDifficulty.HARD, 6);
  }

  @Test
  @DisplayName("To-Do reaberto com tx antiga (>1 dia) e reconcluído hoje sem delta permite elevar esforço por foco criando nova tx de delta")
  void upgradesFocusEffortOnReopenedOldTodoCompletedTodayCreatingTodayDeltaTx() {
    Todo todo = new Todo(
        taskId, UUID.randomUUID(), userId, "Pesquisa Longa", null, 0,
        TaskPriority.HIGH, List.of("dev"), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY.minusDays(5), TODAY.minusDays(7).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(16, 0), false);
    todo.restoreFocusMetrics(160, 4); // HARD 2x (60 XP / 10.00 coins)
    todo.recordClaimedReward(30, new BigDecimal("5.00"), 1, TaskDifficulty.HARD);
    todo.markLastCompletionGrantedReward(false);

    TransactionHistory oldTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("5.00"), 30, null,
        TransactionType.TODO_COMPLETED, "Pesquisa Longa", null, null, TaskDifficulty.HARD, List.of("dev"),
        "Backlog", null, false, 1, TODAY.minusDays(5).atTime(18, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(oldTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(120);
    when(transactionPort.countCompletedTasksToday(eq(userId), eq(ZONE))).thenReturn(1);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    assertEquals(30, result.earnedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(result.earnedCoins()));
    assertEquals(2, result.upgradedEffortUnits());
    assertEquals(60, todo.getClaimedXp());
    assertEquals(2, todo.getClaimedEffortUnits());
    assertTrue(todo.isLastCompletionGrantedReward());
    verify(transactionPort).save(any(TransactionHistory.class));
    verify(transactionPort, never()).updateTaskCompletionEffortSnapshot(any(), any(), anyInt(), any(), any(), anyInt());
  }

  @Test
  @DisplayName("To-Do concluído ontem (Tx1 ontem), reaberto e reconcluído hoje sem delta: upgrade hoje cria nova Tx2 hoje (sem mutar Tx1 de ontem) e atualiza streak de hoje")
  void upgradesDay2ReopenedTodoWithYesterdayTxCreatingNewTodayDeltaTxAndIncrementingStreak() {
    Todo todo = new Todo(
        taskId, UUID.randomUUID(), userId, "Entrega Dia 2", null, 0,
        TaskPriority.HIGH, List.of("dev"), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.minusDays(2).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(16, 0), false);
    todo.restoreFocusMetrics(160, 4); // HARD 2x (60 XP / 10.00 coins)
    todo.recordClaimedReward(30, new BigDecimal("5.00"), 1, TaskDifficulty.HARD);
    todo.markLastCompletionGrantedReward(false);

    // Tx1 foi gravada ONTEM (dentro da janela de 1 dia!), mas hoje houve reabertura + reconclusão sem delta
    TransactionHistory yesterdayTx = new TransactionHistory(
        txId, userId, taskId, new BigDecimal("5.00"), 30, null,
        TransactionType.TODO_COMPLETED, "Entrega Dia 2", null, null, TaskDifficulty.HARD, List.of("dev"),
        "Backlog", null, false, 1, TODAY.minusDays(1).atTime(20, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(yesterdayTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(100);
    when(transactionPort.countCompletedTasksToday(eq(userId), eq(ZONE))).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    assertEquals(30, result.earnedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(result.earnedCoins()));
    assertEquals(2, result.upgradedEffortUnits());
    assertEquals(60, todo.getClaimedXp());
    assertEquals(0, new BigDecimal("10.00").compareTo(todo.getClaimedCoins()));
    assertEquals(2, todo.getClaimedEffortUnits());
    assertTrue(todo.isLastCompletionGrantedReward());
    assertEquals(TODAY, user.getLastStreakDate());
    assertEquals(1, user.getCurrentStreak());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    assertEquals(30, txCaptor.getValue().getXpAmount());
    assertEquals(0, new BigDecimal("5.00").compareTo(txCaptor.getValue().getGoldAmount().orElse(BigDecimal.ZERO)));
    assertEquals(Optional.of(1), txCaptor.getValue().getEffortUnitsSnapshot());
    assertEquals(TODAY, txCaptor.getValue().getCreatedAt().toLocalDate());
    verify(transactionPort, never()).updateTaskCompletionEffortSnapshot(any(), any(), anyInt(), any(), any(), anyInt());
  }

  @Test
  @DisplayName("To-Do Hardcore EASY elevado para HARD preserva o snapshot imutável do bônus EASY e não gera segundo upgrade falso-positivo")
  void preservesEasyHardcoreBonusSnapshotAfterTodoDifficultyUpgrade() {
    Todo todo = new Todo(
        taskId, UUID.randomUUID(), userId, "Tarefa Fácil Hardcore", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED,
        TaskType.TODO, true, TODAY, TODAY.minusDays(2).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(15, 0), false);
    todo.restoreFocusMetrics(90, 3);

    var easyBase = com.habitparty.core.domain.entities.task.Task.calculateDifficultyBaseReward(TaskDifficulty.EASY, 1);
    var easyBonus = todo.calculateHardcoreBonus();
    var hardBase = com.habitparty.core.domain.entities.task.Task.calculateDifficultyBaseReward(TaskDifficulty.HARD, 1);

    TransactionHistory latestTx = TransactionHistory.builder()
        .id(txId)
        .userId(userId)
        .referenceId(taskId)
        .xpAmount(easyBase.xp() + easyBonus.xp())
        .goldAmount(easyBase.coins().add(easyBonus.coins()))
        .transactionType(TransactionType.TODO_COMPLETED)
        .nameSnapshot("Tarefa Fácil Hardcore")
        .difficultySnapshot(TaskDifficulty.EASY)
        .tagsSnapshot(List.of())
        .columnNameSnapshot("Estudos")
        .effortUnitsSnapshot(1)
        .hardcoreBonusApplied(true)
        .hardcoreBonus(easyBonus.xp(), easyBonus.coins())
        .createdAt(TODAY.atTime(15, 0))
        .build();

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(latestTx));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userId, taskId, TODAY, ZONE))
        .thenReturn(90);
    when(taskPort.save(todo)).thenReturn(todo);
    when(transactionPort.updateTaskCompletionEffortSnapshot(
        eq(txId),
        eq(userId),
        eq(hardBase.xp() + easyBonus.xp()),
        eq(hardBase.coins().add(easyBonus.coins())),
        eq(TaskDifficulty.HARD),
        eq(1)))
        .thenReturn(1);

    var result = useCase.execute(taskId, userId);

    assertEquals(hardBase.xp() - easyBase.xp(), result.earnedXp());
    assertEquals(0, hardBase.coins().subtract(easyBase.coins()).compareTo(result.earnedCoins()));
    assertEquals(TaskDifficulty.HARD, todo.getDifficulty());

    // Após upgrade para HARD, evaluateFromTransaction com o snapshot preservado de EASY não sugere 2º upgrade
    TransactionHistory upgradedTx = TransactionHistory.builder()
        .id(txId)
        .userId(userId)
        .referenceId(taskId)
        .xpAmount(hardBase.xp() + easyBonus.xp())
        .goldAmount(hardBase.coins().add(easyBonus.coins()))
        .transactionType(TransactionType.TODO_COMPLETED)
        .nameSnapshot("Tarefa Fácil Hardcore")
        .difficultySnapshot(TaskDifficulty.HARD)
        .tagsSnapshot(List.of())
        .columnNameSnapshot("Estudos")
        .effortUnitsSnapshot(1)
        .hardcoreBonusApplied(true)
        .hardcoreBonus(easyBonus.xp(), easyBonus.coins())
        .createdAt(TODAY.atTime(15, 0))
        .build();
    assertTrue(TaskEffortUpgradeSupport.evaluateFromTransaction(todo, upgradedTx, 90, TODAY).isEmpty());
  }

  @Test
  @DisplayName("Daily Hardcore concluída como EASY e editada para HARD mantém comparableXp/Coins corretos via snapshot imutável")
  void preservesEasyHardcoreBonusSnapshotWhenCompletedDailyIsEditedToHard() {
    Daily editedDaily = new Daily(
        taskId, UUID.randomUUID(), userId, "Leitura Hardcore", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.DAILY, true, TODAY, TODAY.minusDays(5).atStartOfDay(), List.of(),
        3, TODAY.minusDays(5), DailyRepeatType.DAILY, 1, null, null, TODAY.atTime(12, 0));

    Daily easySnapshotDaily = new Daily(
        taskId, UUID.randomUUID(), userId, "Leitura Hardcore", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED,
        TaskType.DAILY, true, TODAY, TODAY.minusDays(5).atStartOfDay(), List.of(),
        3, TODAY.minusDays(5), DailyRepeatType.DAILY, 1, null, null, TODAY.atTime(12, 0));

    var easyBase = com.habitparty.core.domain.entities.task.Task.calculateDifficultyBaseReward(TaskDifficulty.EASY, 1);
    var easyBonus = easySnapshotDaily.calculateHardcoreBonus();

    TransactionHistory latestTx = TransactionHistory.builder()
        .id(txId)
        .userId(userId)
        .referenceId(taskId)
        .xpAmount(easyBase.xp() + easyBonus.xp())
        .goldAmount(easyBase.coins().add(easyBonus.coins()))
        .transactionType(TransactionType.DAILY_COMPLETED)
        .nameSnapshot("Leitura Hardcore")
        .difficultySnapshot(TaskDifficulty.EASY)
        .tagsSnapshot(List.of())
        .columnNameSnapshot("Rotinas")
        .effortUnitsSnapshot(1)
        .hardcoreBonusApplied(true)
        .hardcoreBonus(easyBonus.xp(), easyBonus.coins())
        .createdAt(TODAY.atTime(12, 0))
        .build();

    var preserved = TaskEffortUpgradeSupport.resolvePreservedHardcoreBonus(editedDaily, latestTx);
    assertEquals(easyBonus.xp(), preserved.xp());
    assertEquals(0, easyBonus.coins().compareTo(preserved.coins()));

    // Com apenas 90 min (HARD 1x), a Daily concluída como EASY deve sugerir upgrade usando o delta correto
    var eval = TaskEffortUpgradeSupport.evaluateFromTransaction(editedDaily, latestTx, 90, TODAY);
    assertTrue(eval.isPresent());
    var hardBase = com.habitparty.core.domain.entities.task.Task.calculateDifficultyBaseReward(TaskDifficulty.HARD, 1);
    assertEquals(hardBase.xp() - easyBase.xp(), eval.get().deltaXp());
    assertEquals(0, hardBase.coins().subtract(easyBase.coins()).compareTo(eval.get().deltaCoins()));
  }
}
