package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReferenceTimestamp;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;

@ExtendWith(MockitoExtension.class)
class DailyCompletionHistoryResolverTest {

  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  private DailyCompletionHistoryResolver resolver;
  private UUID userId;
  private UUID columnId;

  @BeforeEach
  void setUp() {
    resolver = new DailyCompletionHistoryResolver(transactionHistoryRepository);
    resolver.setClock(Clock.systemUTC());
    userId = UUID.randomUUID();
    columnId = UUID.randomUUID();
  }

  private Daily createDaily(UUID id, TaskStatus status, LocalDateTime lastCompletedAt) {
    return new Daily(
        id,
        columnId,
        userId,
        "Ler 20 páginas",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.EASY,
        status,
        TaskType.DAILY,
        false,
        LocalDate.of(2026, 12, 2),
        LocalDateTime.of(2026, 11, 1, 9, 0),
        List.of(),
        2,
        LocalDate.of(2026, 11, 1),
        DailyRepeatType.WEEKLY,
        1,
        List.of(DailyDaysOfWeek.MONDAY, DailyDaysOfWeek.WEDNESDAY, DailyDaysOfWeek.FRIDAY),
        null,
        lastCompletedAt);
  }

  @Test
  @DisplayName("Quando não há Diárias na lista, não consulta TransactionHistoryRepository")
  void shouldShortCircuitWhenNoDailiesPresent() {
    Todo todo = new Todo(
        UUID.randomUUID(), columnId, userId, "Comprar café", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.TRIVIAL, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.of(2026, 12, 2), LocalDateTime.now(),
        List.of(), TodoReminderType.NONE, null, null);

    Map<UUID, List<LocalDate>> result = resolver.resolveForTasks(
        userId, List.of(todo), LocalDate.of(2026, 12, 2), ZoneId.of("America/Sao_Paulo"));

    assertTrue(result.isEmpty());
    verifyNoInteractions(transactionHistoryRepository);
  }

  @Test
  @DisplayName("Converte timestamps de conclusão para o fuso do usuário, reconcilia status de hoje e inclui fallback de lastCompletedAt")
  void shouldConvertTimezonesReconcileTodayStatusAndIncludeLastCompletedFallback() {
    ZoneId userZone = ZoneId.of("America/Sao_Paulo");
    ZoneId storageZone = ZoneOffset.UTC;
    LocalDate userToday = LocalDate.of(2026, 12, 2);

    UUID completedDailyId = UUID.randomUUID();
    UUID uncheckedDailyId = UUID.randomUUID();

    // 23:30 do dia 01/12 em São Paulo convertido para o fuso do servidor (simula armazenamento do banco)
    LocalDateTime yesterdayLateInStorage = LocalDateTime.of(2026, 12, 1, 23, 30)
        .atZone(userZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();
    // Conclusão antiga de hoje que depois foi desmarcada (status PENDING)
    LocalDateTime todayMorningInStorage = LocalDateTime.of(2026, 12, 2, 10, 0)
        .atZone(userZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();

    Daily completedDaily = createDaily(completedDailyId, TaskStatus.COMPLETED, LocalDateTime.of(2026, 11, 30, 18, 0));
    Daily uncheckedDaily = createDaily(uncheckedDailyId, TaskStatus.PENDING, null);

    when(transactionHistoryRepository.findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
        eq(userId), eq(TransactionType.DAILY_COMPLETED), any(), any()))
        .thenReturn(List.of(
            new ReferenceTimestamp(completedDailyId, yesterdayLateInStorage),
            new ReferenceTimestamp(uncheckedDailyId, todayMorningInStorage),
            new ReferenceTimestamp(uncheckedDailyId, yesterdayLateInStorage)));

    Map<UUID, List<LocalDate>> resolved = resolver.resolveForTasks(
        userId,
        List.of(completedDaily, uncheckedDaily),
        userToday,
        userZone);

    // completedDaily: 30/11 (via lastCompletedAt), 01/12 (via tx convertida), 02/12 (status COMPLETED hoje)
    assertEquals(
        List.of(LocalDate.of(2026, 11, 30), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 2)),
        resolved.get(completedDailyId));

    // uncheckedDaily: 01/12 (via tx), mas 02/12 removido pois status atual é PENDING
    assertEquals(
        List.of(LocalDate.of(2026, 12, 1)),
        resolved.get(uncheckedDailyId));

    verify(transactionHistoryRepository).findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
        eq(userId),
        eq(TransactionType.DAILY_COMPLETED),
        eq(List.of(completedDailyId, uncheckedDailyId)),
        any(LocalDateTime.class));
  }
}
