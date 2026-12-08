package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;

@ExtendWith(MockitoExtension.class)
class TaskFocusSnapshotResolverTest {

  private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
  private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-05T21:00:00Z"), ZONE);
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 5);

  @Mock
  private FocusRecordRepository focusRecordRepository;
  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  private TaskFocusSnapshotResolver resolver;

  @BeforeEach
  void setUp() {
    resolver = new TaskFocusSnapshotResolver(
        focusRecordRepository, transactionHistoryRepository, FIXED_CLOCK);
  }

  @Test
  @DisplayName("Resolve todayFocusMinutes em lote e só sugere elevação em Diária baseada no foco de HOJE (não no acumulado histórico)")
  void resolvesTodayMinutesAndOnlySuggestsBasedOnTodayFocusForDaily() {
    UUID userId = UUID.randomUUID();
    UUID heavyDailyId = UUID.randomUUID();
    UUID normalDailyId = UUID.randomUUID();

    Daily heavyTodayDaily = new Daily(
        heavyDailyId,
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
        TODAY.minusDays(10).atStartOfDay(),
        List.of(),
        5,
        TODAY.minusDays(10),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(17, 0));
    heavyTodayDaily.restoreFocusMetrics(600, 12);

    Daily lightTodayDaily = new Daily(
        normalDailyId,
        UUID.randomUUID(),
        userId,
        "Leitura Diária",
        null,
        1,
        TaskPriority.Low,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        TODAY,
        TODAY.minusDays(10).atStartOfDay(),
        List.of(),
        5,
        TODAY.minusDays(10),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(16, 0));
    // Mesmo com 500 min históricos, hoje só focou 30 min → não deve sugerir upgrade!
    lightTodayDaily.restoreFocusMetrics(500, 10);

    when(focusRecordRepository.sumProductiveFocusMinutesByTaskOnDate(userId, TODAY, ZONE))
        .thenReturn(Map.of(heavyDailyId, 159, normalDailyId, 30));

    TransactionHistory heavyTx = new TransactionHistory(
        UUID.randomUUID(),
        userId,
        heavyDailyId,
        new BigDecimal("2.50"),
        15,
        null,
        TransactionType.DAILY_COMPLETED,
        "Music Theory/Practice",
        null,
        null,
        TaskDifficulty.MEDIUM,
        List.of(),
        "Rotinas",
        null,
        false,
        1,
        TODAY.atTime(17, 0));

    when(transactionHistoryRepository.findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
        eq(userId), any(), eq(Set.of(heavyDailyId, normalDailyId)), any()))
        .thenReturn(List.of(heavyTx));

    var snapshots = resolver.resolveForTasks(
        userId, List.of(heavyTodayDaily, lightTodayDaily), TODAY, ZONE);

    var heavySnap = snapshots.get(heavyDailyId);
    assertNotNull(heavySnap);
    assertEquals(159, heavySnap.todayFocusMinutes());
    assertNotNull(heavySnap.effortSuggestion());
    assertEquals(TaskDifficulty.HARD, heavySnap.effortSuggestion().suggestedDifficulty());
    assertEquals(2, heavySnap.effortSuggestion().suggestedEffortUnits());
    assertEquals(45, heavySnap.effortSuggestion().deltaXp());
    assertEquals(new BigDecimal("7.50"), heavySnap.effortSuggestion().deltaCoins());

    var lightSnap = snapshots.get(normalDailyId);
    assertNotNull(lightSnap);
    assertEquals(30, lightSnap.todayFocusMinutes());
    assertNull(lightSnap.effortSuggestion());
    verify(transactionHistoryRepository, times(1))
        .findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(eq(userId), any(), any(), any());
    verify(transactionHistoryRepository, never()).findTop2ByUserIdAndReferenceIdAndType(any(), any(), any());
  }

  @Test
  @DisplayName("Ignora To-Do histórico (> 2 dias) sem consultar TransactionHistory")
  void skipsHistoricalCompletedTodoWithoutQueryingTransactionHistory() {
    UUID userId = UUID.randomUUID();
    UUID oldTodoId = UUID.randomUUID();

    Todo oldTodo = new Todo(
        oldTodoId,
        UUID.randomUUID(),
        userId,
        "Projeto Antigo",
        null,
        0,
        TaskPriority.HIGH,
        List.of(),
        TaskDifficulty.EASY,
        TaskStatus.COMPLETED,
        TaskType.TODO,
        false,
        TODAY.minusDays(10),
        TODAY.minusDays(20).atStartOfDay(),
        List.of(),
        TodoReminderType.NONE,
        null,
        TODAY.minusDays(5).atTime(12, 0),
        false);
    oldTodo.restoreFocusMetrics(180, 4);

    when(focusRecordRepository.sumProductiveFocusMinutesByTaskIdOnDate(userId, oldTodoId, TODAY, ZONE))
        .thenReturn(0);

    var snapshots = resolver.resolveForTasks(userId, List.of(oldTodo), TODAY, ZONE);

    assertNotNull(snapshots.get(oldTodoId));
    assertNull(snapshots.get(oldTodoId).effortSuggestion());
    verify(focusRecordRepository, never()).sumProductiveFocusMinutesByTaskOnDate(any(), any(), any());
    verifyNoInteractions(transactionHistoryRepository);
  }

  @Test
  @DisplayName("To-Do reaberto no Dia 2 (concluído ontem -> Tx1 ontem, reconcluído hoje sem delta) avalia sugestão pelo piso do To-Do")
  void evaluatesDay2ReopenedTodoZeroDeltaCompletionAgainstTodoBaselineInsteadOfYesterdayTx() {
    UUID userId = UUID.randomUUID();
    UUID todoId = UUID.randomUUID();

    // Concluído ontem como HARD 1x (Tx1 ontem), reaberto hoje, reconcluído hoje sem novas etapas (lastCompletionGrantedReward=false)
    // e agora acumula 160m de foco (HARD 2x)
    Todo reopenedDay2Todo = new Todo(
        todoId, UUID.randomUUID(), userId, "Arquitetura Dia 2", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.minusDays(2).atStartOfDay(), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(15, 0), false);
    reopenedDay2Todo.restoreFocusMetrics(160, 4);
    reopenedDay2Todo.recordClaimedReward(30, new BigDecimal("5.00"), 1, TaskDifficulty.HARD);
    reopenedDay2Todo.markLastCompletionGrantedReward(false);

    TransactionHistory yesterdayTx = new TransactionHistory(
        UUID.randomUUID(), userId, todoId, new BigDecimal("5.00"), 30, null,
        TransactionType.TODO_COMPLETED, "Arquitetura Dia 2", null, null, TaskDifficulty.HARD, List.of(),
        "Dev", null, false, 1, TODAY.minusDays(1).atTime(18, 0));

    when(focusRecordRepository.sumProductiveFocusMinutesByTaskIdOnDate(userId, todoId, TODAY, ZONE))
        .thenReturn(100);
    when(transactionHistoryRepository.findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
        eq(userId), any(), eq(Set.of(todoId)), any()))
        .thenReturn(List.of(yesterdayTx));

    var snapshots = resolver.resolveForTasks(userId, List.of(reopenedDay2Todo), TODAY, ZONE);

    var snapshot = snapshots.get(todoId);
    assertNotNull(snapshot);
    assertEquals(100, snapshot.todayFocusMinutes());
    assertNotNull(snapshot.effortSuggestion());
    assertEquals(TaskDifficulty.HARD, snapshot.effortSuggestion().suggestedDifficulty());
    assertEquals(2, snapshot.effortSuggestion().suggestedEffortUnits());
  }

  @Test
  @DisplayName("Resolve sugestão em lote com base no difficultySnapshot da transação mesmo se a tarefa foi editada após concluída")
  void resolvesBatchSuggestionsUsingTransactionDifficultySnapshotEvenIfTaskEditedAfterCompletion() {
    UUID userId = UUID.randomUUID();
    UUID dailyId = UUID.randomUUID();
    UUID editedTodoId = UUID.randomUUID();

    Daily daily = new Daily(
        dailyId, UUID.randomUUID(), userId, "Estudo", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED,
        TaskType.DAILY, false, TODAY, TODAY.minusDays(3).atStartOfDay(), List.of(),
        2, TODAY.minusDays(3), DailyRepeatType.DAILY, 1, null, null, TODAY.atTime(14, 0));

    // To-Do concluído como EASY, depois usuário mudou dificuldade no card para HARD manualmente:
    // A transação original continua registrada como EASY e deve ainda receber sugestão!
    Todo editedTodo = new Todo(
        editedTodoId, UUID.randomUUID(), userId, "Refatoração", null, 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, TODAY, TODAY.atTime(9, 0), List.of(),
        TodoReminderType.NONE, null, TODAY.atTime(16, 0), false);
    editedTodo.restoreFocusMetrics(90, 3);

    when(focusRecordRepository.sumProductiveFocusMinutesByTaskOnDate(userId, TODAY, ZONE))
        .thenReturn(Map.of(dailyId, 90, editedTodoId, 90));

    TransactionHistory dailyTx = new TransactionHistory(
        UUID.randomUUID(), userId, dailyId, new BigDecimal("1.00"), 10, null,
        TransactionType.DAILY_COMPLETED, "Estudo", null, null, TaskDifficulty.EASY, List.of(),
        "Rotinas", null, false, 1, TODAY.atTime(14, 0));
    TransactionHistory todoTx = new TransactionHistory(
        UUID.randomUUID(), userId, editedTodoId, new BigDecimal("1.00"), 10, null,
        TransactionType.TODO_COMPLETED, "Refatoração", null, null, TaskDifficulty.EASY, List.of(),
        "Dev", null, false, 1, TODAY.atTime(16, 0));

    when(transactionHistoryRepository.findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
        eq(userId), any(), eq(Set.of(dailyId, editedTodoId)), any()))
        .thenReturn(List.of(dailyTx, todoTx));

    var snapshots = resolver.resolveForTasks(userId, List.of(daily, editedTodo), TODAY, ZONE);

    assertNotNull(snapshots.get(dailyId).effortSuggestion());
    assertEquals(TaskDifficulty.HARD, snapshots.get(dailyId).effortSuggestion().suggestedDifficulty());
    assertNotNull(snapshots.get(editedTodoId).effortSuggestion());
    assertEquals(TaskDifficulty.EASY, snapshots.get(editedTodoId).effortSuggestion().currentDifficulty());
    assertEquals(TaskDifficulty.HARD, snapshots.get(editedTodoId).effortSuggestion().suggestedDifficulty());
    assertEquals(20, snapshots.get(editedTodoId).effortSuggestion().deltaXp());
    assertEquals(new BigDecimal("4.00"), snapshots.get(editedTodoId).effortSuggestion().deltaCoins());
    verify(transactionHistoryRepository, times(1))
        .findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(eq(userId), any(), any(), any());
  }
}
