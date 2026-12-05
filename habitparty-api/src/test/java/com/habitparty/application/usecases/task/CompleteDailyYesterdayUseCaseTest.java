package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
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

import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReferenceTimestamp;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class CompleteDailyYesterdayUseCaseTest {

  private static final Clock FIXED_UTC_CLOCK = Clock.fixed(
      Instant.parse("2026-06-10T12:00:00Z"),
      ZoneOffset.UTC);
  private static final LocalDate TODAY = LocalDate.of(2026, 6, 10);
  private static final LocalDate YESTERDAY = LocalDate.of(2026, 6, 9);

  @Mock
  private TaskRepository taskPort;
  @Mock
  private TransactionHistoryRepository transactionPort;
  @Mock
  private UserRepository userPort;

  private CompleteDailyYesterdayUseCase useCase;
  private UUID userId;
  private UUID columnId;
  private UUID taskId;
  private User user;

  @BeforeEach
  void setUp() {
    useCase = new CompleteDailyYesterdayUseCase(taskPort, transactionPort, userPort, FIXED_UTC_CLOCK);
    userId = UUID.randomUUID();
    columnId = UUID.randomUUID();
    taskId = UUID.randomUUID();

    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero",
        "hero",
        "hero@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        100,
        0,
        0,
        LocalDateTime.of(2026, 1, 1, 10, 0));
  }

  private Daily createDaily(boolean hardcore, DailyRepeatType repeatType, List<DailyDaysOfWeek> daysOfWeek,
      LocalDate startDate, int streak, LocalDateTime lastCompletedAt) {
    return new Daily(
        taskId,
        columnId,
        userId,
        "Ler 20 páginas",
        null,
        1,
        TaskPriority.MEDIUM,
        List.of("leitura"),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.DAILY,
        hardcore,
        TODAY,
        LocalDateTime.of(2026, 5, 1, 10, 0),
        List.of(),
        streak,
        startDate,
        repeatType,
        1,
        daysOfWeek,
        null,
        lastCompletedAt);
  }

  @Test
  @DisplayName("Deve concluir retroativamente Diária agendada ontem, restaurar streak quebrado, creditar XP/moedas e gravar transação em ontem 23:59")
  void shouldCompleteYesterdayRestoreBrokenStreakAndLogTransactionAtYesterday2359() {
    Daily daily = createDaily(
        false, DailyRepeatType.DAILY, null, LocalDate.of(2026, 5, 1), 14, LocalDateTime.of(2026, 6, 8, 21, 0));
    daily.breakStreak(TODAY);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
        eq(userId), eq(TransactionType.DAILY_COMPLETED), eq(List.of(taskId)), any()))
        .thenReturn(List.of());
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    verify(userPort).findByIdForUpdate(userId);
    // Streak 14 antes da quebra -> bônus de consistência +10% (MEDIUM: 17 XP / 2.75 moedas)
    assertEquals(17, result.earnedXp());
    assertEquals(new BigDecimal("2.75"), result.earnedCoins());
    assertEquals(java.time.ZoneId.of(User.DEFAULT_TIMEZONE), result.userZone());
    assertEquals(TODAY, result.userToday());
    assertEquals(117, user.getTotalXp());
    assertEquals(new BigDecimal("2.75"), user.getCurrentCoins());
    assertEquals(1, user.getStats().getTotalTasksCompleted());

    Daily savedDaily = (Daily) result.task();
    assertEquals(15, savedDaily.getCurrentStreak());
    assertEquals(15, savedDaily.getHighestStreak());
    assertEquals(TaskStatus.PENDING, savedDaily.getStatus());
    assertEquals(YESTERDAY.atTime(23, 59), savedDaily.getLastCompletedAt());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionPort).save(txCaptor.capture());
    TransactionHistory savedTx = txCaptor.getValue();
    assertEquals(TransactionType.DAILY_COMPLETED, savedTx.getTransactionType());
    assertEquals(taskId, savedTx.getReferenceId().orElse(null));
    assertEquals(17, savedTx.getXpAmount());
    assertEquals(new BigDecimal("2.75"), savedTx.getGoldAmount().orElse(BigDecimal.ZERO));
    // Usuário no fuso padrão America/Sao_Paulo (-03:00): ontem 23:59 local = hoje 02:59 em UTC
    assertEquals(TODAY.atTime(2, 59), savedTx.getCreatedAt());
  }

  @Test
  @DisplayName("Deve preservar status COMPLETED de hoje e somar +1 de ontem ao streak restaurado")
  void shouldPreserveTodayCompletedStatusAndRestoreCombinedStreak() {
    Daily daily = createDaily(
        false, DailyRepeatType.DAILY, null, LocalDate.of(2026, 5, 1), 5, LocalDateTime.of(2026, 6, 8, 21, 0));
    daily.breakStreak(TODAY);
    daily.registerCompletion(TODAY.atTime(8, 0));
    daily.changeStatus(TaskStatus.COMPLETED);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
        eq(userId), eq(TransactionType.DAILY_COMPLETED), eq(List.of(taskId)), any()))
        .thenReturn(List.of(new ReferenceTimestamp(taskId, TODAY.atTime(8, 0))));
    when(taskPort.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.execute(taskId, userId);

    Daily savedDaily = (Daily) result.task();
    assertEquals(7, savedDaily.getCurrentStreak());
    assertEquals(TaskStatus.COMPLETED, savedDaily.getStatus());
    assertEquals(TODAY.atTime(8, 0), savedDaily.getLastCompletedAt());
  }

  @Test
  @DisplayName("Deve bloquear conclusão retroativa para Diária no Modo Hardcore")
  void shouldRejectHardcoreDaily() {
    Daily hardcoreDaily = createDaily(
        true, DailyRepeatType.DAILY, null, LocalDate.of(2026, 5, 1), 0, null);
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(hardcoreDaily));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
    verify(transactionPort, never()).save(any());
  }

  @Test
  @DisplayName("Deve bloquear conclusão retroativa para tarefa que não é Diária")
  void shouldRejectNonDailyTask() {
    Todo todo = new Todo(
        taskId, columnId, userId, "Comprar café", null, 1,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.TODO, false, TODAY, LocalDateTime.now(), List.of(),
        com.habitparty.core.domain.enums.task.TodoReminderType.NONE, null, null);
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
  }

  @Test
  @DisplayName("Deve bloquear conclusão retroativa se Diária não estava agendada para ontem")
  void shouldRejectUnscheduledYesterday() {
    // 2026-06-09 é terça-feira; Diária agendada apenas às segundas
    Daily mondayOnly = createDaily(
        false, DailyRepeatType.WEEKLY, List.of(DailyDaysOfWeek.MONDAY), LocalDate.of(2026, 5, 1), 0, null);
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(mondayOnly));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
    verify(transactionPort, never()).save(any());
  }

  @Test
  @DisplayName("Deve bloquear conclusão retroativa duplicada se já foi concluída ontem no histórico")
  void shouldRejectAlreadyCompletedYesterday() {
    Daily daily = createDaily(
        false, DailyRepeatType.DAILY, null, LocalDate.of(2026, 5, 1), 1, TODAY.atTime(9, 0));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(transactionPort.findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
        eq(userId), eq(TransactionType.DAILY_COMPLETED), eq(List.of(taskId)), any()))
        .thenReturn(List.of(new ReferenceTimestamp(taskId, YESTERDAY.atTime(20, 15))));

    assertThrows(DomainValidationException.class, () -> useCase.execute(taskId, userId));
    verify(transactionPort, never()).save(any());
  }
}
