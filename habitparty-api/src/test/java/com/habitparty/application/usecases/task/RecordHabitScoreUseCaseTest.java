package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@ExtendWith(MockitoExtension.class)
class RecordHabitScoreUseCaseTest {

  @Mock
  private TaskRepository taskPort;

  @Mock
  private TransactionHistoryRepository transactionPort;

  @Mock
  private UserRepository userPort;

  @Mock
  private FocusRecordRepository focusRecordPort;

  @InjectMocks
  private RecordHabitScoreUseCase recordHabitScoreUseCase;

  private UUID userId;
  private UUID taskId;
  private User user;
  private Habit habit;

  @BeforeEach
  void setUp() {
    recordHabitScoreUseCase.setFocusRecordPort(focusRecordPort);
    userId = UUID.randomUUID();
    taskId = UUID.randomUUID();

    user = new User(
        userId, UserRole.USER, false, null, null, null, null,
        "Carlos", "carlos", "carlos@test.com", "pass",
        new BigDecimal("10.00"), new BigDecimal("10.00"),
        null, null, UserGender.MALE, 100, 0, 0, LocalDateTime.now());

    habit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber Água", "2L por dia",
        0, TaskPriority.HIGH, List.of("Saúde"), TaskDifficulty.EASY,
        TaskStatus.PENDING, TaskType.HABIT, false, null,
        LocalDateTime.now(), List.of(), 0, HabitType.BOTH,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL, null, 0, 0);
  }

  @Test
  @DisplayName("Deve registrar pontuação positiva: adiciona XP, Moedas, incrementa repetições e incrementa ofensiva global quando foco < 30m")
  void testPositiveDeltaIncrementsScoreAndRewardsUser() {
    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    Task result = recordHabitScoreUseCase.execute(taskId, userId, 1);

    assertTrue(result instanceof Habit);
    Habit updated = (Habit) result;
    assertEquals(1, updated.getPositiveCount());
    assertEquals(0, updated.getNegativeCount());
    assertEquals(1, updated.getCurrentStreak());
    assertEquals(1, user.getCurrentStreak());

    assertTrue(user.getCurrentCoins().compareTo(new BigDecimal("10.00")) > 0);
    assertTrue(user.getTotalXp() > 100);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    assertEquals(TransactionType.HABIT_COMPLETED, txCaptor.getValue().getTransactionType());
  }

  @Test
  @DisplayName("Deve registrar pontuação negativa: aplica penalidade, incrementa negativeCount e gera BAD_HABIT_PENALTY")
  void testNegativeDeltaDecrementsScoreAndPenalizesUser() {
    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    Task result = recordHabitScoreUseCase.execute(taskId, userId, -1);

    assertTrue(result instanceof Habit);
    Habit updated = (Habit) result;
    assertEquals(0, updated.getPositiveCount());
    assertEquals(1, updated.getNegativeCount());

    assertTrue(user.getCurrentCoins().compareTo(new BigDecimal("10.00")) < 0);

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(TransactionType.BAD_HABIT_PENALTY, tx.getTransactionType());
    assertTrue(tx.getGoldAmount().isPresent() && tx.getGoldAmount().get().compareTo(BigDecimal.ZERO) < 0);
  }

  @Test
  @DisplayName("Deve falhar ao tentar registrar pontuação positiva em hábito exclusivamente negativo")
  void testNegativeHabitRejectsPositiveScore() {
    Habit negativeHabit = new Habit(
        taskId, UUID.randomUUID(), userId, "Fumar", "Não fumar",
        0, TaskPriority.HIGH, List.of("Saúde"), TaskDifficulty.EASY,
        TaskStatus.PENDING, TaskType.HABIT, false, null,
        LocalDateTime.now(), List.of(), 0, HabitType.NEGATIVE,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL, null, 0, 0);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(negativeHabit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    assertThrows(DomainValidationException.class, () ->
        recordHabitScoreUseCase.execute(taskId, userId, 1));
  }

  @Test
  @DisplayName("Deve falhar ao tentar registrar pontuação negativa em hábito exclusivamente positivo")
  void testPositiveHabitRejectsNegativeScore() {
    Habit positiveHabit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber Água", "2L por dia",
        0, TaskPriority.HIGH, List.of("Saúde"), TaskDifficulty.EASY,
        TaskStatus.PENDING, TaskType.HABIT, false, null,
        LocalDateTime.now(), List.of(), 0, HabitType.POSITIVE,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL, null, 0, 0);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(positiveHabit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    assertThrows(DomainValidationException.class, () ->
        recordHabitScoreUseCase.execute(taskId, userId, -1));
  }

  @Test
  @DisplayName("Deve falhar se a tarefa não for encontrada")
  void testNotFoundThrowsException() {
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.empty());

    assertThrows(ResourceNotFoundException.class, () ->
        recordHabitScoreUseCase.execute(taskId, userId, 1));
  }

  @Test
  @DisplayName("Hábito com streak obsoleto (>= 2 dias sem concluir) deve reiniciar em 1 sem aplicar decaimento na recompensa")
  void testStaleHabitStreakResetsBeforeRewardAndBecomesOne() {
    Habit staleHabit = new Habit(
        taskId, UUID.randomUUID(), userId, "Meditar", "10 min",
        0, TaskPriority.HIGH, List.of(), TaskDifficulty.EASY,
        TaskStatus.PENDING, TaskType.HABIT, false, null,
        LocalDateTime.now().minusDays(10), List.of(),
        10, // streak >= adaptation threshold (7), porém obsoleto
        HabitType.POSITIVE,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL,
        LocalDateTime.now().minusDays(3), 0, 0);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(staleHabit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    Task result = recordHabitScoreUseCase.execute(taskId, userId, 1);

    Habit updated = (Habit) result;
    assertEquals(1, updated.getCurrentStreak());
    // Recompensa integral NORMAL (10 XP, 1.75 coins), sem decaimento de adaptação do streak obsoleto
    assertEquals(110, user.getTotalXp());
    assertEquals(new BigDecimal("11.75"), user.getCurrentCoins());
  }

  @Test
  @DisplayName("Deve conceder recompensa normalmente enquanto registros positivos de hoje estiverem abaixo do teto diário")
  void testHabitGrantsRewardWhenBelowDailyCap() {
    Habit habit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber Água", "200ml",
        0, TaskPriority.MEDIUM, List.of("Saúde"), TaskDifficulty.EASY,
        TaskStatus.COMPLETED, TaskType.HABIT, false, null,
        LocalDateTime.now().minusDays(2), List.of(), 1, HabitType.POSITIVE,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL, LocalDateTime.now(), 7, 0);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countByUserIdAndReferenceIdAndTypeOnDate(
        eq(userId), eq(taskId), eq(TransactionType.HABIT_COMPLETED), any(), any()))
        .thenReturn((long) (Habit.MAX_DAILY_REWARDED_SCORES - 1));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(7);
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    var result = recordHabitScoreUseCase.executeWithResult(taskId, userId, 1);

    Habit updated = (Habit) result.task();
    assertTrue(result.rewardGranted());
    assertNotNull(result.earnedXp());
    assertTrue(result.earnedXp() > 0);
    assertNotNull(result.earnedCoins());
    assertTrue(result.earnedCoins().compareTo(BigDecimal.ZERO) > 0);
    assertNull(result.penaltyAppliedXp());
    assertNull(result.penaltyAppliedCoins());
    assertEquals(8, updated.getPositiveCount());
    assertEquals(8, result.todayRewardedCount());
    // 8º clique do dia (index 7): 25% da base NORMAL (10 XP / 1.75) -> 3 XP / 0.44
    assertEquals(3, result.earnedXp());
    assertEquals(0, new BigDecimal("0.44").compareTo(result.earnedCoins()));
    verify(userPort).save(user);
    verify(transactionPort).save(any(TransactionHistory.class));
  }

  @Test
  @DisplayName("Deve incrementar o hábito sem conceder XP/moedas quando atingir o teto diário de recompensas")
  void testHabitSkipsRewardWhenDailyCapReached() {
    Habit habit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber Água", "200ml",
        0, TaskPriority.MEDIUM, List.of("Saúde"), TaskDifficulty.EASY,
        TaskStatus.COMPLETED, TaskType.HABIT, false, null,
        LocalDateTime.now().minusDays(2), List.of(), 1, HabitType.POSITIVE,
        HabitResetCounter.DAILY, HabitImportanceType.NORMAL, LocalDateTime.now(), 8, 0);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countByUserIdAndReferenceIdAndTypeOnDate(
        eq(userId), eq(taskId), eq(TransactionType.HABIT_COMPLETED), any(), any()))
        .thenReturn((long) Habit.MAX_DAILY_REWARDED_SCORES);
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    var result = recordHabitScoreUseCase.executeWithResult(taskId, userId, 1);

    Habit updated = (Habit) result.task();
    assertFalse(result.rewardGranted());
    assertNull(result.earnedXp());
    assertNull(result.earnedCoins());
    assertEquals(9, updated.getPositiveCount());
    assertEquals(100, user.getTotalXp());
    assertEquals(new BigDecimal("10.00"), user.getCurrentCoins());
    verify(userPort, never()).save(any());
    verify(transactionPort, never()).save(any());
  }

  @Test
  @DisplayName("Deve retornar penaltyAppliedXp e penaltyAppliedCoins exatos em pontuação negativa")
  void testNegativeDeltaReturnsExactPenaltyAmounts() {
    when(taskPort.findById(taskId)).thenReturn(Optional.of(habit));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

    var result = recordHabitScoreUseCase.executeWithResult(taskId, userId, -1);

    assertFalse(result.rewardGranted());
    assertNull(result.earnedXp());
    assertNull(result.earnedCoins());
    assertEquals(5, result.penaltyAppliedXp());
    assertNotNull(result.penaltyAppliedCoins());
    assertEquals(0, new BigDecimal("0.88").compareTo(result.penaltyAppliedCoins()));
  }
}
