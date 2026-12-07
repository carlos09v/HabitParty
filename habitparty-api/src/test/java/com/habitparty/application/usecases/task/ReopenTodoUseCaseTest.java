package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class ReopenTodoUseCaseTest {

  private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
  private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZONE);
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 7);

  @Mock
  private TaskRepository taskPort;
  @Mock
  private TransactionHistoryRepository transactionPort;
  @Mock
  private UserRepository userPort;

  private ReopenTodoUseCase useCase;
  private UUID userId;
  private UUID taskId;
  private User user;

  @BeforeEach
  void setUp() {
    useCase = new ReopenTodoUseCase(taskPort, transactionPort, userPort, FIXED_CLOCK);
    userId = UUID.randomUUID();
    taskId = UUID.randomUUID();
    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero",
        "hero",
        "hero@habitparty.com",
        "hash",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1996, 3, 10),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        TODAY.minusDays(5).atStartOfDay());
    user.setTimezone("America/Sao_Paulo");
  }

  @Test
  @DisplayName("Deve reabrir To-Do concluído sem estornar moedas/XP e preservando o piso já pago (HARD 3x = 15 moedas)")
  void reopensCompletedTodoKeepingClaimedBaselineWithoutRefunding() {
    List<ChecklistItem> checklist = List.of(
        new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 1", true, true, 0, false),
        new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 2", true, true, 1, false));
    Todo todo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Projeto grande",
        null,
        0,
        TaskPriority.HIGH,
        List.of("dev"),
        TaskDifficulty.HARD,
        TaskStatus.COMPLETED,
        TaskType.TODO,
        false,
        TODAY,
        TODAY.minusDays(2).atStartOfDay(),
        checklist,
        TodoReminderType.NONE,
        null,
        TODAY.atTime(10, 0));
    todo.recordClaimedReward(90, new BigDecimal("15.00"), 3, TaskDifficulty.HARD);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    Todo saved = assertInstanceOf(Todo.class, result.task());
    assertEquals(TaskStatus.PENDING, saved.getStatus());
    assertTrue(saved.isRewardAlreadyClaimed());
    assertTrue(saved.hasIncrementalClaimBaseline());
    assertFalse(saved.isLastCompletionGrantedReward());
    assertTrue(saved.hasMetOriginalDeadline());
    assertEquals(90, saved.getClaimedXp());
    assertEquals(0, new BigDecimal("15.00").compareTo(saved.getClaimedCoins()));
    assertEquals(3, saved.getClaimedEffortUnits());
    assertEquals(Optional.of(TaskDifficulty.HARD), saved.getClaimedDifficulty());
    // Subtarefas concluídas anteriormente permanecem marcadas
    assertTrue(saved.getChecklist().stream().allMatch(ChecklistItem::isCompleted));
    // Nenhuma transação deletada nem saldo tocado
    verify(transactionPort, never()).deleteById(any());
    verify(userPort, never()).save(any());
  }

  @Test
  @DisplayName("Deve preencher o piso a partir da transação TODO_COMPLETED em dados legados sem backfill")
  void initializesBaselineFromLatestTransactionForLegacyCompletedTodo() {
    Todo legacyTodo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Tarefa legada",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.HARD,
        TaskStatus.COMPLETED,
        TaskType.TODO,
        false,
        TODAY,
        TODAY.minusDays(3).atStartOfDay(),
        List.of(),
        TodoReminderType.NONE,
        null,
        TODAY.minusDays(1).atTime(18, 0));

    TransactionHistory tx = new TransactionHistory(
        UUID.randomUUID(),
        userId,
        taskId,
        new BigDecimal("15.00"),
        90,
        null,
        TransactionType.TODO_COMPLETED,
        "Tarefa legada",
        null,
        null,
        TaskDifficulty.HARD,
        List.of(),
        "Backlog",
        null,
        true,
        3,
        LocalDateTime.of(2026, 12, 6, 21, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(legacyTodo));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(tx));
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    Todo saved = assertInstanceOf(Todo.class, result.task());
    assertEquals(TaskStatus.PENDING, saved.getStatus());
    assertEquals(90, saved.getClaimedXp());
    assertEquals(0, new BigDecimal("15.00").compareTo(saved.getClaimedCoins()));
    assertEquals(3, saved.getClaimedEffortUnits());
    assertEquals(Optional.of(TaskDifficulty.HARD), saved.getClaimedDifficulty());
  }

  @Test
  @DisplayName("Deve rejeitar reabertura para Diárias ou Afazeres já pendentes")
  void rejectsDailyOrPendingTodo() {
    Daily daily = new Daily(
        taskId,
        UUID.randomUUID(),
        userId,
        "Ler 20 min",
        null,
        0,
        TaskPriority.Low,
        List.of(),
        TaskDifficulty.EASY,
        TaskStatus.COMPLETED,
        TaskType.DAILY,
        false,
        TODAY,
        TODAY.minusDays(5).atStartOfDay(),
        List.of(),
        2,
        TODAY.minusDays(5),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        TODAY.atTime(9, 0));

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));

    Todo pendingTodo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Ainda pendente",
        null,
        0,
        TaskPriority.Low,
        List.of(),
        TaskDifficulty.EASY,
        TaskStatus.PENDING,
        TaskType.TODO,
        false,
        TODAY,
        TODAY.atStartOfDay(),
        List.of(),
        TodoReminderType.NONE,
        null,
        null);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(pendingTodo));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
  }
}
