package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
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
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.PartialReversalConfirmationRequiredException;
import com.habitparty.core.exceptions.ResourceNotFoundException;
import com.habitparty.core.exceptions.UnauthorizedException;

@ExtendWith(MockitoExtension.class)
class ChangeTaskStatusUseCaseTest {

  @Mock
  private TaskRepository taskPort;

  @Mock
  private TransactionHistoryRepository transactionPort;

  @Mock
  private UserRepository userPort;

  @Mock
  private FocusRecordRepository focusRecordPort;

  @InjectMocks
  private ChangeTaskStatusUseCase changeTaskStatusUseCase;

  private UUID userId;
  private UUID taskId;
  private User user;
  private Todo todoTask;

  @BeforeEach
  void setUp() {
    changeTaskStatusUseCase.setFocusRecordPort(focusRecordPort);
    userId = UUID.randomUUID();
    taskId = UUID.randomUUID();

    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "hashed_pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0, // streak
        0, // level
        0, // currentXp
        LocalDateTime.now()
    );

    todoTask = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Estudar Spring Boot",
        "Praticar arquitetura hexagonal",
        1,
        TaskPriority.HIGH,
        List.of("estudo"),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.TODO,
        false,
        LocalDate.now(),
        LocalDateTime.now(),
        List.of(),
        TodoReminderType.NONE,
        null,
        null
    );
  }

  @Test
  @DisplayName("Deve completar tarefa pela 1ª vez no dia e incrementar o streak quando foco ainda não atingiu 30m")
  void testCompleteTaskFirstTimeTodayIncrementsStreak() {
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var updated = changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, updated.getStatus());
    assertEquals(1, user.getCurrentStreak());
    assertTrue(user.getTotalXp() > 0);
    assertTrue(user.getCurrentCoins().compareTo(BigDecimal.ZERO) > 0);

    verify(userPort).save(user);

    ArgumentCaptor<TransactionHistory> captor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(captor.capture());
    assertEquals(TransactionType.TODO_COMPLETED, captor.getValue().getTransactionType());
    assertEquals(taskId, captor.getValue().getReferenceId().orElse(null));
  }

  @Test
  @DisplayName("Não deve incrementar ofensiva global duas vezes no dia se 30m de foco já garantiram hoje")
  void testCompleteTaskAfter30MinutesFocusTodayDoesNotIncrementStreakTwice() {
    user.incrementStreak(); // Já havia garantido +1 hoje via 30m de foco
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(30);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var updated = changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, updated.getStatus());
    assertEquals(1, user.getCurrentStreak());
    verify(userPort).save(user);
    verify(transactionPort).save(any(TransactionHistory.class));
  }

  @Test
  @DisplayName("Deve completar tarefa no mesmo dia mantendo o streak já incrementado anteriormente")
  void testCompleteTaskSubsequentTimeTodayDoesNotIncrementStreakTwice() {
    user.incrementStreak(); // Já estava streak = 1
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(1);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var updated = changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, updated.getStatus());
    assertEquals(1, user.getCurrentStreak()); // Streak continua 1, não incrementa novamente
    verify(userPort).save(user);
    verify(transactionPort).save(any(TransactionHistory.class));
  }

  @Test
  @DisplayName("Não deve conceder recompensas duplicadas se a tarefa já estava COMPLETED e deve sinalizar statusChanged=false")
  void testCompleteAlreadyCompletedTaskIsIdempotent() {
    todoTask.changeStatus(TaskStatus.COMPLETED);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, result.task().getStatus());
    assertFalse(result.statusChanged());
    assertFalse(result.rewardGranted());
    verify(userPort, never()).save(any());
    verifyNoInteractions(transactionPort);
  }

  @Test
  @DisplayName("Deve lançar UnauthorizedException se usuário não for o proprietário da tarefa")
  void testThrowsUnauthorizedExceptionWhenUserIsNotOwner() {
    UUID otherUserId = UUID.randomUUID();
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));

    assertThrows(UnauthorizedException.class, () ->
        changeTaskStatusUseCase.execute(taskId, otherUserId, TaskStatus.COMPLETED)
    );

    verify(userPort, never()).save(any());
    verifyNoInteractions(transactionPort);
  }

  @Test
  @DisplayName("Deve lançar ResourceNotFoundException se a tarefa não for encontrada")
  void testThrowsResourceNotFoundWhenTaskDoesNotExist() {
    when(taskPort.findById(taskId)).thenReturn(Optional.empty());

    assertThrows(ResourceNotFoundException.class, () ->
        changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED)
    );
  }

  @Test
  @DisplayName("Deve conceder 50% de recompensa ao completar To-do Hardcore atrasado que já tinha penalidade aplicada")
  void testCompleteOverdueHardcoreTodoWithPenaltyAlreadyApplied() {
    Todo overdueTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Todo Atrasado", "Hardcore", 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, true, LocalDate.now().minusDays(1), LocalDateTime.now(), List.of(),
        TodoReminderType.NONE, null, null, true
    );

    when(taskPort.findById(taskId)).thenReturn(Optional.of(overdueTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var updated = changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, updated.getStatus());
    // Dificuldade MEDIUM com 75% (entrega tardia): 11 XP e $1.88
    assertEquals(11, user.getTotalXp());
    assertEquals(new BigDecimal("1.88"), user.getCurrentCoins());
    verify(transactionPort, times(1)).save(any(TransactionHistory.class));
  }

  @Test
  @DisplayName("Deve aplicar penalidade pendente e conceder 50% ao completar To-do Hardcore atrasado sem penalidade prévia")
  void testCompleteOverdueHardcoreTodoWithoutPriorPenaltyAppliesPenaltyAndAwardsHalf() {
    user.addCoins(new BigDecimal("10.00"));
    user.addXp(50);

    Todo overdueTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Todo Atrasado Não Penalizado", "Hardcore", 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, true, LocalDate.now().minusDays(1), LocalDateTime.now(), List.of(),
        TodoReminderType.NONE, null, null, false
    );

    when(taskPort.findById(taskId)).thenReturn(Optional.of(overdueTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var updated = changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(TaskStatus.COMPLETED, updated.getStatus());
    assertTrue(overdueTodo.isPenaltyApplied());
    // 2 transações: 1 de penalidade (TASK_FAILED) e 1 de conclusão tardia (TASK_COMPLETED)
    verify(transactionPort, times(2)).save(any(TransactionHistory.class));
    // Saldo: 10.00 - 1.25 (multa de 50% de 2.50) + 1.88 (ganho tardio de 75%) = 10.63
    assertEquals(new BigDecimal("10.63"), user.getCurrentCoins());
  }

  private List<TransactionHistory> wireTransactionStore() {
    List<TransactionHistory> store = new ArrayList<>();
    doAnswer(invocation -> {
      TransactionHistory tx = invocation.getArgument(0);
      TransactionHistory persisted = new TransactionHistory(
          UUID.randomUUID(),
          tx.getUserId(),
          tx.getReferenceId().orElse(null),
          tx.getGoldAmount().orElse(null),
          tx.getXpAmount(),
          null,
          tx.getTransactionType(),
          tx.getNameSnapshot(),
          null,
          null,
          tx.getDifficultySnapshot().orElse(null),
          tx.getTagsSnapshot().orElse(null),
          tx.getColumnNameSnapshot().orElse(null),
          tx.getDescriptionSnapshot().orElse(null),
          tx.getChecklistCompletedSnapshot().orElse(null),
          tx.getEffortUnitsSnapshot().orElse(null),
          tx.getCreatedAt() != null ? tx.getCreatedAt() : LocalDateTime.now());
      store.add(0, persisted);
      return null;
    }).when(transactionPort).save(any(TransactionHistory.class));

    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(eq(userId), any(), any()))
        .thenAnswer(invocation -> {
          UUID refId = invocation.getArgument(1);
          TransactionType type = invocation.getArgument(2);
          return store.stream()
              .filter(tx -> tx.getReferenceId().filter(refId::equals).isPresent()
                  && type == tx.getTransactionType())
              .limit(2)
              .toList();
        });

    lenient().doAnswer(invocation -> {
      UUID id = invocation.getArgument(0);
      store.removeIf(tx -> id.equals(tx.getId()));
      return null;
    }).when(transactionPort).deleteById(any(UUID.class));

    return store;
  }

  @Test
  @DisplayName("Deve reverter integralmente XP, moedas, contadores, streak e histórico ao desmarcar Todo e permitir nova conclusão limpa")
  void testTodoUncheckedRevertsFullRewardAndAllowsCleanRecompletion() {
    List<TransactionHistory> store = wireTransactionStore();
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    // 1ª conclusão: concede recompensa (MEDIUM: 15 XP, 2.50 moedas)
    var firstResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertTrue(firstResult.rewardGranted());
    assertEquals(15, user.getTotalXp());
    assertEquals(new BigDecimal("2.50"), user.getCurrentCoins());
    assertEquals(1, user.getCurrentStreak());
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, user.getStats().getTotalOnTimeTodosCompleted());
    assertEquals(1, store.size());
    assertTrue(todoTask.isRewardAlreadyClaimed());

    // Desmarca para PENDING: estorna tudo e remove o registro do histórico
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertEquals(TaskStatus.PENDING, uncheckResult.task().getStatus());
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(15, uncheckResult.revertedXp());
    assertEquals(new BigDecimal("2.50"), uncheckResult.revertedCoins());
    assertTrue(uncheckResult.streakReverted());
    assertEquals(0, user.getTotalXp());
    assertEquals(0, user.getCurrentCoins().compareTo(BigDecimal.ZERO));
    assertEquals(0, user.getStats().getTotalGoldEarned().compareTo(BigDecimal.ZERO));
    assertEquals(0, user.getCurrentStreak());
    assertEquals(0, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalOnTimeTodosCompleted());
    assertEquals(0, store.size());
    assertFalse(todoTask.isRewardAlreadyClaimed());
    verify(focusRecordPort).updateTaskLinkLockedForTask(userId, taskId, false);

    // Conclui novamente: como o estorno foi integral, ganha 1x de forma limpa
    var secondResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(TaskStatus.COMPLETED, secondResult.task().getStatus());
    assertTrue(secondResult.rewardGranted());
    assertEquals(15, user.getTotalXp());
    assertEquals(new BigDecimal("2.50"), user.getCurrentCoins());
    assertEquals(1, user.getCurrentStreak());
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, store.size());
  }

  @Test
  @DisplayName("Deve exigir confirmação (409) ao desmarcar após gastar moedas e só aplicar estorno parcial com trava antifraude quando confirmado")
  void testTodoUncheckedAfterSpendingCoinsKeepsRewardLockedAndPreventsDoubleReversal() {
    List<TransactionHistory> store = wireTransactionStore();
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    // Completa (15 XP, 2.50 moedas) e gasta 1.00 moeda na loja
    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    user.spendMoney(new BigDecimal("1.00"));
    assertEquals(new BigDecimal("1.50"), user.getCurrentCoins());

    // 1ª tentativa sem confirmação: bloqueia sem mutar tarefa, saldo, XP nem histórico
    PartialReversalConfirmationRequiredException conflict = assertThrows(
        PartialReversalConfirmationRequiredException.class,
        () -> changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING));
    assertTrue(conflict.isInsufficientCoins());
    assertFalse(conflict.isInsufficientXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(conflict.getRequiredCoins()));
    assertEquals(0, new BigDecimal("1.50").compareTo(conflict.getAvailableCoins()));
    assertEquals(0, new BigDecimal("1.00").compareTo(conflict.getMissingCoins()));
    assertEquals(15, conflict.getRequiredXp());
    assertEquals(15, conflict.getAvailableXp());
    assertEquals(0, conflict.getMissingXp());
    assertEquals(TaskStatus.COMPLETED, todoTask.getStatus());
    assertEquals(15, user.getTotalXp());
    assertEquals(new BigDecimal("1.50"), user.getCurrentCoins());
    assertEquals(1, store.size());
    verify(transactionPort, never()).deleteById(any());

    // Confirma desmarque (confirmPartialReversal=true): estorna 15 XP e os 1.50 disponíveis; mantém isRewardAlreadyClaimed travado
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING, true);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(15, uncheckResult.revertedXp());
    assertEquals(0, new BigDecimal("1.50").compareTo(uncheckResult.revertedCoins()));
    assertEquals(0, user.getTotalXp());
    assertEquals(0, user.getCurrentCoins().compareTo(BigDecimal.ZERO));
    assertEquals(0, user.getStats().getTotalGoldEarned().compareTo(BigDecimal.ZERO));
    assertEquals(0, store.size());
    assertTrue(todoTask.isRewardAlreadyClaimed());
    verify(focusRecordPort, never()).updateTaskLinkLockedForTask(any(), any(), eq(false));

    // Recompleta: bloqueado pelo antifraude (não gera XP/Ouro novamente)
    var recompletion = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertFalse(recompletion.rewardGranted());
    assertEquals(0, user.getTotalXp());
    assertEquals(0, user.getCurrentCoins().compareTo(BigDecimal.ZERO));

    // Dá nova moeda ao usuário e desmarca pela 2ª vez: como tx já foi apagada, não pede confirmação nem deduz em dobro
    user.addCoins(new BigDecimal("5.00"));
    var secondUncheck = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertFalse(secondUncheck.rewardReverted());
    assertEquals(new BigDecimal("5.00"), user.getCurrentCoins());
  }

  @Test
  @DisplayName("Deve exigir confirmação quando XP atingiria o piso do nível e aplicar estorno parcial com trava ao confirmar")
  void testTodoUncheckedAtXpLevelFloorClampsXpAndKeepsRewardLocked() {
    List<TransactionHistory> store = wireTransactionStore();
    // 90 XP -> completa Todo (+15 XP) -> sobe para APPRENTICE (min 100 XP, total 105 XP)
    user.addXp(90);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(UserLevel.APPRENTICE, user.getCurrentLevel());
    assertEquals(105, user.getTotalXp());

    // Sem confirmação: sinaliza déficit de XP (precisa 15, só há 5 acima do piso 100) sem alterar estado
    PartialReversalConfirmationRequiredException conflict = assertThrows(
        PartialReversalConfirmationRequiredException.class,
        () -> changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING));
    assertTrue(conflict.isInsufficientXp());
    assertFalse(conflict.isInsufficientCoins());
    assertEquals(15, conflict.getRequiredXp());
    assertEquals(5, conflict.getAvailableXp());
    assertEquals(10, conflict.getMissingXp());
    assertEquals(TaskStatus.COMPLETED, todoTask.getStatus());
    assertEquals(105, user.getTotalXp());
    assertEquals(1, store.size());

    // Com confirmação: estorna apenas 5 XP até o piso de 100 XP de APPRENTICE -> estorno parcial mantém trava
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING, true);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(5, uncheckResult.revertedXp());
    assertEquals(UserLevel.APPRENTICE.getMinXpRequired(), user.getTotalXp());
    assertTrue(todoTask.isRewardAlreadyClaimed());

    var recompletion = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertFalse(recompletion.rewardGranted());
    assertEquals(100, user.getTotalXp());
  }

  @Test
  @DisplayName("Deve sinalizar déficit simultâneo de moedas e XP preservando checklist auto-concluído até confirmação")
  void testUncheckWithBothInsufficientCoinsAndXpPreservesChecklistUntilConfirmed() {
    List<TransactionHistory> store = wireTransactionStore();
    user.addXp(90); // +15 XP -> 105 XP (APPRENTICE, apenas 5 XP disponíveis)

    ChecklistItem autoStep = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Passo 1", false);
    Todo todoWithChecklist = new Todo(
        taskId, UUID.randomUUID(), userId, "Com Checklist", "", 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.now(), LocalDateTime.now(), List.of(autoStep),
        TodoReminderType.NONE, null, null);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoWithChecklist));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertTrue(autoStep.isCompleted());
    user.spendMoney(new BigDecimal("2.00")); // sobram 0.50 de 2.50

    PartialReversalConfirmationRequiredException conflict = assertThrows(
        PartialReversalConfirmationRequiredException.class,
        () -> changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING));
    assertTrue(conflict.isInsufficientCoins());
    assertTrue(conflict.isInsufficientXp());
    assertEquals(10, conflict.getMissingXp());
    assertEquals(0, new BigDecimal("2.00").compareTo(conflict.getMissingCoins()));
    assertEquals(TaskStatus.COMPLETED, todoWithChecklist.getStatus());
    assertTrue(autoStep.isCompleted());

    var confirmed = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING, true);
    assertTrue(confirmed.rewardReverted());
    assertEquals(5, confirmed.revertedXp());
    assertEquals(0, new BigDecimal("0.50").compareTo(confirmed.revertedCoins()));
    assertEquals(TaskStatus.PENDING, todoWithChecklist.getStatus());
    assertFalse(autoStep.isCompleted());
    assertTrue(todoWithChecklist.isRewardAlreadyClaimed());
  }

  @Test
  @DisplayName("Deve reverter Daily para PENDING restaurando lastCompletedAt anterior, streak da Daily e contadores Hard/Hardcore/Checklist")
  void testDailyUncheckedRestoresPreviousCompletionAndStreakAndStats() {
    List<TransactionHistory> store = wireTransactionStore();
    LocalDate yesterday = LocalDate.now().minusDays(1);
    LocalDateTime yesterdayAt9 = yesterday.atTime(9, 0);
    store.add(new TransactionHistory(
        UUID.randomUUID(), userId, taskId, new BigDecimal("5.00"), 30, null,
        TransactionType.DAILY_COMPLETED, "Treino", null, null, TaskDifficulty.HARD, List.of(), null, yesterdayAt9));

    ChecklistItem item1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Aquecer", true);
    ChecklistItem item2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Series", true);
    Daily dailyTask = new Daily(
        taskId, UUID.randomUUID(), userId, "Treino", "Pesado", 1,
        TaskPriority.HIGH, List.of("saude"), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.DAILY, true, LocalDate.now(), LocalDateTime.now().minusDays(3), List.of(item1, item2),
        1, LocalDate.now().minusDays(3), DailyRepeatType.DAILY, 1, null, null, yesterdayAt9);
    dailyTask.restoreHighestStreak(1);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(dailyTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv ->
        (int) store.stream().filter(t -> !t.getCreatedAt().toLocalDate().isBefore(LocalDate.now())).count());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    // Completa hoje: streak 1 -> 2, HARD (30 XP, 5.00 moedas) + HARDCORE + checklist
    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(2, dailyTask.getCurrentStreak());
    assertEquals(2, dailyTask.getHighestStreak());
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardcoreTasksCompleted());
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());

    // Desmarca hoje: volta para 1/1, restaura lastCompletedAt para ontem, zera contadores de hoje e permite nova conclusão
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(30, uncheckResult.revertedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(uncheckResult.revertedCoins()));
    assertEquals(1, dailyTask.getCurrentStreak());
    assertEquals(1, dailyTask.getHighestStreak());
    assertEquals(yesterday, dailyTask.getLastCompletedAt().toLocalDate());
    assertFalse(dailyTask.isRewardAlreadyClaimed(LocalDate.now()));
    assertEquals(0, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardcoreTasksCompleted());
    assertEquals(0, user.getStats().getTotalChecklistTasksCompleted());

    // Re-conclui hoje: concede exatamente 1x de volta e restaura streak 2
    var recompletion = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertTrue(recompletion.rewardGranted());
    assertEquals(2, dailyTask.getCurrentStreak());
    assertEquals(2, dailyTask.getHighestStreak());
  }

  @Test
  @DisplayName("Não deve reverter streak global ao desmarcar se ainda houver outra tarefa ou >= 30m de foco no dia")
  void testUncheckDoesNotRevertGlobalStreakWhenOtherTaskOrQualifiedFocusExistsToday() {
    List<TransactionHistory> store = wireTransactionStore();
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    // Para a conclusão contar o streak inicialmente precisamos de focus < 30; ajustamos dinamicamente:
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0, 30);
    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(1, user.getCurrentStreak());

    var uncheckWithFocus = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckWithFocus.rewardReverted());
    assertFalse(uncheckWithFocus.streakReverted());
    assertEquals(1, user.getCurrentStreak());
    assertEquals(0, store.size());

    // Agora testa com outra tarefa concluída restante hoje (foco = 0)
    UUID secondTaskId = UUID.randomUUID();
    Todo secondTodo = new Todo(
        secondTaskId, UUID.randomUUID(), userId, "Segunda", "", 2,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.now(), LocalDateTime.now(), List.of(),
        TodoReminderType.NONE, null, null);
    when(taskPort.findById(secondTaskId)).thenReturn(Optional.of(secondTodo));
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0, 1);

    changeTaskStatusUseCase.execute(secondTaskId, userId, TaskStatus.COMPLETED);
    var uncheckWithAnotherTask = changeTaskStatusUseCase.executeWithResult(secondTaskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckWithAnotherTask.rewardReverted());
    assertFalse(uncheckWithAnotherTask.streakReverted());
    assertEquals(1, user.getCurrentStreak());
  }

  @Test
  @DisplayName("Deve ignorar estorno com segurança quando histórico foi apagado manualmente no /history (mantém trava)")
  void testUncheckAfterManualHistoryDeletionDoesNothingAndKeepsLock() {
    List<TransactionHistory> store = wireTransactionStore();
    Daily dailyTask = new Daily(
        taskId, UUID.randomUUID(), userId, "Leitura", "", 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.now(), LocalDateTime.now().minusDays(1), List.of(),
        0, LocalDate.now().minusDays(1), DailyRepeatType.DAILY, 1, null, null, null);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(dailyTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    int xpAfter = user.getTotalXp();
    BigDecimal coinsAfter = user.getCurrentCoins();

    // Usuário apaga o registro diretamente no /history antes de desmarcar
    store.clear();

    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertFalse(uncheckResult.rewardReverted());
    assertEquals(xpAfter, user.getTotalXp());
    assertEquals(coinsAfter, user.getCurrentCoins());
    assertTrue(dailyTask.isRewardAlreadyClaimed(LocalDate.now()));
    verify(transactionPort, never()).deleteById(any());
  }

  @Test
  @DisplayName("Deve estornar recompensa tardia de 50% de Todo Hardcore atrasado sem decrementar contador de pontualidade")
  void testOverdueHardcoreTodoUncheckedRevertsHalfRewardWithoutOnTimeDecrement() {
    List<TransactionHistory> store = wireTransactionStore();
    Todo overdueTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Todo Atrasado", "Hardcore", 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, true, LocalDate.now().minusDays(1), LocalDateTime.now(), List.of(),
        TodoReminderType.NONE, null, null, true);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(overdueTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(11, user.getTotalXp());
    assertEquals(new BigDecimal("1.88"), user.getCurrentCoins());
    assertEquals(0, user.getStats().getTotalOnTimeTodosCompleted());

    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(11, uncheckResult.revertedXp());
    assertEquals(new BigDecimal("1.88"), uncheckResult.revertedCoins());
    assertEquals(0, user.getTotalXp());
    assertEquals(0, user.getCurrentCoins().compareTo(BigDecimal.ZERO));
    assertEquals(0, user.getStats().getTotalOnTimeTodosCompleted());
    assertFalse(overdueTodo.isRewardAlreadyClaimed());
  }

  @Test
  @DisplayName("Concluir To-Do Difícil marca checklist pendente automaticamente e estorna restaurando itens auto-marcados")
  void completingHardTodoAutoChecksChecklistAndRevertsCleanly() {
    user.addXp(100);
    List<TransactionHistory> store = wireTransactionStore();
    ChecklistItem checked = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 1", true);
    ChecklistItem pending1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 2", false);
    ChecklistItem pending2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 3", false);
    ChecklistItem pendingStandard = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Notas", false);

    Todo hardTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Projeto 4h", "Bloco grande", 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.now().plusDays(2), LocalDateTime.now(),
        List.of(checked, pending1, pending2, pendingStandard),
        TodoReminderType.NONE, null, null, false);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(hardTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(checked.isCompleted());
    assertTrue(pending1.isCompleted());
    assertTrue(pending2.isCompleted());
    assertTrue(pendingStandard.isCompleted());
    verify(taskPort).saveChecklistItems(List.of(pending1, pending2, pendingStandard));
    assertEquals(130, user.getTotalXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(user.getCurrentCoins()));
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardcoreTasksCompleted());
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());
    assertEquals(1, user.getStats().getTotalOnTimeTodosCompleted());
    assertEquals(1, store.get(0).getEffortUnitsSnapshot().orElse(null));

    // Desfazer conclusão estorna os 30 XP / 5.00 moedas, o contador de checklist impecável
    // e restaura apenas os itens auto-marcados (mantendo etapa concluída previamente intacta)
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(30, uncheckResult.revertedXp());
    assertEquals(0, new BigDecimal("5.00").compareTo(uncheckResult.revertedCoins()));
    assertEquals(100, user.getTotalXp());
    assertEquals(0, user.getCurrentCoins().compareTo(BigDecimal.ZERO));
    assertEquals(0, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardTasksCompleted());
    assertEquals(0, user.getStats().getTotalChecklistTasksCompleted());
    assertEquals(0, user.getStats().getTotalOnTimeTodosCompleted());
    assertTrue(checked.isCompleted());
    assertFalse(pending1.isCompleted());
    assertFalse(pending2.isCompleted());
    assertFalse(pendingStandard.isCompleted());
    verify(taskPort, times(2)).saveChecklistItems(List.of(pending1, pending2, pendingStandard));
  }

  @Test
  @DisplayName("Diária Difícil Hardcore com checklist conclui e estorna stats simetricamente em 1 unidade")
  void hardHardcoreDailyWithChecklistCompletesAndRevertsSymmetrically() {
    List<TransactionHistory> store = wireTransactionStore();
    ChecklistItem step1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Parte 1", false);
    ChecklistItem step2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Parte 2", false);
    ChecklistItem freeNote = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Subtarefa grátis", false);

    Daily hardcoreHardDaily = new Daily(
        taskId, UUID.randomUUID(), userId, "Bloco Hardcore 3h", "", 1,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.DAILY, true, LocalDate.now(), LocalDateTime.now().minusDays(1),
        List.of(step1, step2, freeNote),
        0, LocalDate.now().minusDays(1), DailyRepeatType.DAILY, 1, null, null, null);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(hardcoreHardDaily));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);

    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardcoreTasksCompleted());
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());
    assertEquals(1, store.get(0).getEffortUnitsSnapshot().orElse(null));

    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(0, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardcoreTasksCompleted());
    assertEquals(0, user.getStats().getTotalChecklistTasksCompleted());
  }

  @Test
  @DisplayName("Estornar transação legada sem effortUnitsSnapshot reverte exatamente 1 unidade sem subfluxo")
  void revertingLegacyTransactionWithoutEffortSnapshotDefaultsToOneUnit() {
    user.addXp(130);
    user.getStats().recordTaskCompleted(true, false, 1);

    ChecklistItem item = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa", true);
    Todo legacyCompletedTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Legado", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, LocalDate.now(), LocalDateTime.now().minusDays(1),
        List.of(item),
        TodoReminderType.NONE, null, LocalDateTime.now(), false);

    TransactionHistory legacyTx = new TransactionHistory(
        UUID.randomUUID(), userId, taskId, new BigDecimal("5.00"), 30, null,
        TransactionType.TODO_COMPLETED, "Legado", null, null, TaskDifficulty.HARD, List.of(),
        null, null, Boolean.TRUE, null, LocalDateTime.now());

    when(taskPort.findById(taskId)).thenReturn(Optional.of(legacyCompletedTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(userId, taskId, TransactionType.TODO_COMPLETED))
        .thenReturn(List.of(legacyTx));
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    user.addCoins(new BigDecimal("5.00"));
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);

    assertTrue(uncheckResult.rewardReverted());
    assertEquals(0, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardTasksCompleted());
  }

  @Test
  @DisplayName("Estornar tarefa após desmarcar subitem do checklist ainda reverte Checklist Impecável (bloqueia exploit)")
  void uncheckingTaskAfterMutatingChecklistStillRevertsChecklistPerfectionistCounter() {
    List<TransactionHistory> store = wireTransactionStore();
    ChecklistItem step1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Passo 1", false);
    ChecklistItem step2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Passo 2", false);

    Todo checklistTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Estudo", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.now().plusDays(1), LocalDateTime.now(),
        List.of(step1, step2),
        TodoReminderType.NONE, null, null, false);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(checklistTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenAnswer(inv -> store.size());
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    changeTaskStatusUseCase.execute(taskId, userId, TaskStatus.COMPLETED);
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());

    // Simula usuário desmarcando um subitem depois da tarefa concluída
    step1.toggle();
    assertFalse(step1.isCompleted());

    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertEquals(0, user.getStats().getTotalChecklistTasksCompleted());
    assertFalse(step2.isCompleted());
  }

  @Test
  @DisplayName("To-Do Difícil Hardcore atrasado aplica penalidade Hardcore sobre unidade base 1x e conclui subtarefas automaticamente")
  void overdueHardcoreHardTodoPenalizesBaseUnitAndAutoChecksPendingChecklist() {
    user.addXp(200);
    user.addCoins(new BigDecimal("50.00"));

    ChecklistItem completedBeforeDeadline = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Feita", true);
    ChecklistItem pending1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Pendente 1", false);
    ChecklistItem pending2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Pendente 2", false);

    Todo overdueHardTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Card Atrasado", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.TODO, true, LocalDate.now().minusDays(1), LocalDateTime.now().minusDays(2),
        List.of(completedBeforeDeadline, pending1, pending2),
        TodoReminderType.NONE, null, null, false);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(overdueHardTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    // Penalidade Hardcore: 50% de 1 unidade HARD = -15 XP, -2.50 coins
    // Recompensa tardia: 75% de 1 unidade HARD = +23 XP (22.5 HALF_UP), +3.75 coins
    // Líquido: 200 - 15 + 23 = 208 XP; 50.00 - 2.50 + 3.75 = 51.25 coins
    assertEquals(15, result.penaltyAppliedXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(result.penaltyAppliedCoins()));
    assertEquals(208, user.getTotalXp());
    assertEquals(0, new BigDecimal("51.25").compareTo(user.getCurrentCoins()));
    assertTrue(pending1.isCompleted());
    assertTrue(pending2.isCompleted());
    verify(taskPort).saveChecklistItems(List.of(pending1, pending2));
  }

  @Test
  @DisplayName("To-Do reaberto sem elevação de esforço não paga novamente e desmarcar não estorna transação antiga")
  void reopenedTodoWithoutNewScopeDoesNotDoublePay() {
    Todo reopenedTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Entrega sem escopo extra", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.now(), LocalDateTime.now().minusDays(2),
        List.of(new ChecklistItem(UUID.randomUUID(), taskId, userId, "Ajuste simples", false, 0, false)),
        TodoReminderType.NONE, null, LocalDateTime.now().minusDays(1));
    reopenedTodo.recordClaimedReward(90, new BigDecimal("15.00"), 3, TaskDifficulty.HARD);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(reopenedTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertFalse(result.rewardGranted());
    assertNull(result.earnedXp());
    assertNull(result.earnedCoins());
    assertFalse(reopenedTodo.isLastCompletionGrantedReward());
    assertEquals(0, user.getTotalXp());
    assertEquals(0, BigDecimal.ZERO.compareTo(user.getCurrentCoins()));
    verify(transactionPort, never()).save(any());

    // Desmarcar após reconclusão sem delta NÃO pode estornar a transação original!
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertFalse(uncheckResult.rewardReverted());
    assertEquals(90, reopenedTodo.getClaimedXp());
    assertEquals(0, new BigDecimal("15.00").compareTo(reopenedTodo.getClaimedCoins()));
    verify(transactionPort, never()).deleteById(any());
  }

  @Test
  @DisplayName("To-Do reaberto com elevação de dificuldade (MEDIUM -> HARD 1x) cria tx de delta hoje (0 unidades) e estorno mantém simetria de stats")
  void reopenedTodoDifficultyUpgradeCreatesTodayDeltaTxAndRevertsSymmetrically() {
    List<TransactionHistory> txStore = new ArrayList<>();
    doAnswer(inv -> {
      TransactionHistory raw = inv.getArgument(0);
      TransactionHistory persisted = new TransactionHistory(
          UUID.randomUUID(), raw.getUserId(), raw.getReferenceId().orElse(null),
          raw.getGoldAmount().orElse(BigDecimal.ZERO), raw.getXpAmount(),
          null, raw.getTransactionType(), raw.getNameSnapshot(),
          null, null, raw.getDifficultySnapshot().orElse(null), raw.getTagsSnapshot().orElse(List.of()),
          raw.getColumnNameSnapshot().orElse(null), null,
          raw.getChecklistCompletedSnapshot().orElse(null),
          raw.getEffortUnitsSnapshot().orElse(null),
          LocalDateTime.now());
      txStore.add(0, persisted);
      return null;
    }).when(transactionPort).save(any());
    when(transactionPort.findTop2ByUserIdAndReferenceIdAndType(eq(userId), eq(taskId), eq(TransactionType.TODO_COMPLETED)))
        .thenAnswer(inv -> txStore.stream().limit(2).toList());
    doAnswer(inv -> {
      UUID idToDelete = inv.getArgument(0);
      txStore.removeIf(tx -> idToDelete.equals(tx.getId()));
      return null;
    }).when(transactionPort).deleteById(any());

    TransactionHistory oldTx = new TransactionHistory(
        UUID.randomUUID(), userId, taskId, new BigDecimal("2.50"), 15,
        null, TransactionType.TODO_COMPLETED, "Refatoração",
        null, null, TaskDifficulty.MEDIUM, List.of(), "Dev", null, true, 1,
        LocalDateTime.now().minusDays(5));
    txStore.add(oldTx);
    user.addXp(50);
    user.getStats().recordTaskCompleted(false, false, 1);
    user.getStats().recordChecklistTaskCompleted();
    user.getStats().recordOnTimeTodoCompleted();

    Todo reopenedTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Refatoração", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.TODO, true, LocalDate.now().minusDays(2), LocalDateTime.now().minusDays(6),
        List.of(new ChecklistItem(UUID.randomUUID(), taskId, userId, "Sub 1", true, 0, false)),
        TodoReminderType.NONE, null, LocalDateTime.now().minusDays(5));
    reopenedTodo.recordClaimedReward(15, new BigDecimal("2.50"), 1, TaskDifficulty.MEDIUM);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(reopenedTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(0);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    // Mesmo Hardcore e com dueDate no passado, entregou no prazo original -> ganha 100% do delta (+15 XP / +2.50 moedas)
    var completeResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);
    assertTrue(completeResult.rewardGranted());
    assertEquals(15, completeResult.earnedXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(completeResult.earnedCoins()));
    assertEquals(2, txStore.size());
    assertEquals(Optional.of(0), txStore.get(0).getEffortUnitsSnapshot());
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(1, user.getStats().getTotalHardTasksCompleted());
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());
    assertEquals(1, user.getStats().getTotalOnTimeTodosCompleted());

    // Desmarcar estorna apenas a tx de hoje, preserva contadores de checklist/onTime da entrega original e zera Hard!
    var uncheckResult = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.PENDING);
    assertTrue(uncheckResult.rewardReverted());
    assertFalse(uncheckResult.partialReversal());
    assertEquals(15, uncheckResult.revertedXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(uncheckResult.revertedCoins()));
    assertEquals(1, txStore.size());
    assertEquals(oldTx.getId(), txStore.get(0).getId());
    assertEquals(1, user.getStats().getTotalTasksCompleted());
    assertEquals(0, user.getStats().getTotalHardTasksCompleted());
    assertEquals(1, user.getStats().getTotalChecklistTasksCompleted());
    assertEquals(1, user.getStats().getTotalOnTimeTodosCompleted());
    assertEquals(15, reopenedTodo.getClaimedXp());
    assertEquals(Optional.of(TaskDifficulty.MEDIUM), reopenedTodo.getClaimedDifficulty());
  }

  @Test
  @DisplayName("Reconcluir Diária que já recebeu recompensa hoje ainda retorna todayFocusMinutes no resultado")
  void recompletingDailyWithRewardAlreadyClaimedStillReturnsTodayFocusMinutes() {
    Daily alreadyClaimedDaily = new Daily(
        taskId, UUID.randomUUID(), userId, "Leitura Diária", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.now(), LocalDateTime.now().minusDays(3), List.of(),
        2, LocalDate.now().minusDays(3), DailyRepeatType.DAILY, 1, null, null, LocalDate.now().atStartOfDay().plusMinutes(5));

    when(taskPort.findById(taskId)).thenReturn(Optional.of(alreadyClaimedDaily));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(45);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertFalse(result.rewardGranted());
    assertEquals(45, result.todayFocusMinutes());
    assertEquals(TaskStatus.COMPLETED, result.task().getStatus());
  }

  @Test
  @DisplayName("Deve elevar esforço automaticamente ao concluir To-Do com foco acima da dificuldade quando preferência está ativada")
  void testAutoUpgradeEffortOnTodoCompletionWhenEnabled() {
    user.setAutoUpgradeEffortOnComplete(true);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(150);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(result.rewardGranted());
    assertNull(result.effortSuggestion());
    assertNotNull(result.autoUpgradedEffort());
    assertEquals(TaskDifficulty.HARD, result.autoUpgradedEffort().suggestedDifficulty());
    assertEquals(2, result.autoUpgradedEffort().suggestedEffortUnits());
    assertEquals(60, result.earnedXp());
    assertEquals(0, new BigDecimal("10.00").compareTo(result.earnedCoins()));
    assertEquals(TaskDifficulty.HARD, result.task().getDifficulty());
    assertEquals(2, user.getStats().getTotalTasksCompleted());
    assertEquals(2, user.getStats().getTotalHardTasksCompleted());

    Todo savedTodo = (Todo) result.task();
    assertEquals(60, savedTodo.getClaimedXp());
    assertEquals(2, savedTodo.getClaimedEffortUnits());
    assertEquals(Optional.of(TaskDifficulty.HARD), savedTodo.getClaimedDifficulty());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    assertEquals(60, txCaptor.getValue().getXpAmount());
    assertEquals(0, new BigDecimal("10.00").compareTo(txCaptor.getValue().getGoldAmount().orElse(BigDecimal.ZERO)));
    assertEquals(Optional.of(TaskDifficulty.HARD), txCaptor.getValue().getDifficultySnapshot());
    assertEquals(Optional.of(2), txCaptor.getValue().getEffortUnitsSnapshot());

    verify(focusRecordPort).updateTaskLinkLockedForTask(userId, taskId, true);
  }

  @Test
  @DisplayName("Deve elevar recompensa automaticamente ao concluir Diária sem alterar a dificuldade configurada da rotina")
  void testAutoUpgradeEffortOnDailyCompletionPreservesConfiguredDifficulty() {
    user.setAutoUpgradeEffortOnComplete(true);
    Daily daily = new Daily(
        taskId, UUID.randomUUID(), userId, "Estudo de Inglês", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, LocalDate.now(), LocalDateTime.now().minusDays(3), List.of(),
        0, LocalDate.now().minusDays(3), DailyRepeatType.DAILY, 1, null, null, null);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(150);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(result.rewardGranted());
    assertNull(result.effortSuggestion());
    assertNotNull(result.autoUpgradedEffort());
    assertEquals(TaskDifficulty.HARD, result.autoUpgradedEffort().suggestedDifficulty());
    assertEquals(2, result.autoUpgradedEffort().suggestedEffortUnits());
    assertEquals(TaskDifficulty.MEDIUM, result.task().getDifficulty());
    assertEquals(60, result.earnedXp());
    assertEquals(0, new BigDecimal("10.00").compareTo(result.earnedCoins()));
    verify(focusRecordPort).updateTaskLinkLockedForTaskOnDate(eq(userId), eq(taskId), any(), any(), eq(true));
  }

  @Test
  @DisplayName("Quando autoUpgradeEffortOnComplete está desativado, mantém sugestão manual e não trava foco")
  void testManualEffortSuggestionPreservedWhenAutoUpgradeDisabled() {
    user.setAutoUpgradeEffortOnComplete(false);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoTask));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(150);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(result.rewardGranted());
    assertNull(result.autoUpgradedEffort());
    assertNotNull(result.effortSuggestion());
    assertEquals(TaskDifficulty.HARD, result.effortSuggestion().suggestedDifficulty());
    assertEquals(2, result.effortSuggestion().suggestedEffortUnits());
    assertEquals(15, result.earnedXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(result.earnedCoins()));
    assertEquals(TaskDifficulty.MEDIUM, result.task().getDifficulty());
    verify(focusRecordPort, never()).updateTaskLinkLockedForTask(eq(userId), eq(taskId), eq(true));
  }

  @Test
  @DisplayName("Daily Hardcore elegível com consistência (+10%) e esforço elevado (2x) soma bônus 1x aditivamente")
  void testHardcoreBonusIsAdditiveAndCappedAtBaseUnitOnEffortUpgrade() {
    LocalDate today = LocalDate.now();
    Daily hardcoreDaily = new Daily(
        taskId,
        UUID.randomUUID(),
        userId,
        "Estudar Música",
        null,
        0,
        TaskPriority.HIGH,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        true,
        today,
        LocalDateTime.now().minusDays(20),
        List.of(),
        14,
        today.minusDays(20),
        DailyRepeatType.DAILY,
        1,
        null,
        null,
        null);
    hardcoreDaily.restoreHardcoreBonusEligibleFrom(today.minusDays(1));

    when(taskPort.findById(taskId)).thenReturn(Optional.of(hardcoreDaily));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(transactionPort.countHardcoreBonusesOnDate(eq(userId), any(), any())).thenReturn(0L);
    when(focusRecordPort.sumProductiveFocusMinutesOnDate(eq(userId), any(), any())).thenReturn(0);
    when(focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(eq(userId), eq(taskId), any(), any())).thenReturn(150);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(result.rewardGranted());
    assertTrue(result.hardcoreBonusApplied());
    // HARD 2x com +10% consistência = 66 XP / 11.00; bônus Hardcore 1x sobre MEDIUM = +4 XP / +0.38 -> 70 XP / 11.38
    assertEquals(70, result.earnedXp());
    assertEquals(0, new BigDecimal("11.38").compareTo(result.earnedCoins()));
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    assertTrue(txCaptor.getValue().isHardcoreBonusApplied());
  }

  @Test
  @DisplayName("Hardcore respeita cota diária máxima de 3 tarefas bonificadas")
  void testHardcoreBonusRespectsDailyQuotaOfThree() {
    LocalDate today = LocalDate.now();
    Todo eligibleHardcoreTodo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Entrega Crítica",
        null,
        0,
        TaskPriority.HIGH,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.TODO,
        true,
        today.plusDays(1),
        LocalDateTime.now().minusDays(2),
        List.of(),
        TodoReminderType.NONE,
        null,
        null);
    eligibleHardcoreTodo.restoreHardcoreBonusEligibleFrom(today.minusDays(1));

    when(taskPort.findById(taskId)).thenReturn(Optional.of(eligibleHardcoreTodo));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(transactionPort.countCompletedTasksToday(eq(userId), any())).thenReturn(3);
    when(transactionPort.countHardcoreBonusesOnDate(eq(userId), any(), any()))
        .thenReturn((long) Task.MAX_DAILY_HARDCORE_BONUSES);
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED);

    assertTrue(result.rewardGranted());
    assertFalse(result.hardcoreBonusApplied());
    assertEquals(15, result.earnedXp());
    assertEquals(0, new BigDecimal("2.50").compareTo(result.earnedCoins()));
  }
}
