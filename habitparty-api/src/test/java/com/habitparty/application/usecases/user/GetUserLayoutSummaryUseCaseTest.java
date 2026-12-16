package com.habitparty.application.usecases.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;

@ExtendWith(MockitoExtension.class)
class GetUserLayoutSummaryUseCaseTest {

  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  @Mock
  private FocusRecordRepository focusRecordRepository;

  @Mock
  private TaskRepository taskRepository;

  @Mock
  private UserTimeResolver userTimeResolver;

  @Test
  @DisplayName("Deve converter a última conclusão de tarefa para o fuso do usuário e retornar minutos de foco de hoje")
  void shouldConvertLatestCompletionToUserZone() {
    UUID userId = UUID.randomUUID();
    ZoneId spZone = ZoneId.of("America/Sao_Paulo");
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-18T17:30:00Z"), spZone);
    LocalDateTime stored = LocalDateTime.of(2026, 11, 18, 14, 30, 0);

    when(userTimeResolver.resolveZone(userId)).thenReturn(spZone);
    when(transactionHistoryRepository.findLatestTaskCompletionCreatedAtByUserId(userId))
        .thenReturn(Optional.of(stored));
    when(focusRecordRepository.sumProductiveFocusMinutesOnDate(userId, LocalDate.of(2026, 11, 18), spZone))
        .thenReturn(45);

    GetUserLayoutSummaryUseCase useCase =
        new GetUserLayoutSummaryUseCase(transactionHistoryRepository, userTimeResolver, focusRecordRepository, fixedClock);
    var summary = useCase.execute(userId);

    OffsetDateTime expected = stored.atZone(ZoneId.systemDefault())
        .withZoneSameInstant(spZone)
        .toOffsetDateTime();
    assertEquals(expected, summary.lastTaskCompletionAt());
    assertEquals(45, summary.todayFocusMinutes());
  }

  @Test
  @DisplayName("Deve retornar null quando usuário nunca concluiu tarefas")
  void shouldReturnNullWhenNoTaskCompletionExists() {
    UUID userId = UUID.randomUUID();
    when(userTimeResolver.resolveZone(userId)).thenReturn(ZoneId.of("UTC"));
    when(transactionHistoryRepository.findLatestTaskCompletionCreatedAtByUserId(userId))
        .thenReturn(Optional.empty());

    GetUserLayoutSummaryUseCase useCase =
        new GetUserLayoutSummaryUseCase(transactionHistoryRepository, userTimeResolver);
    var summary = useCase.execute(userId);
    assertNull(summary.lastTaskCompletionAt());
    assertEquals(0, summary.todayFocusMinutes());
    assertEquals(0, summary.todayTasksCompleted());
    assertEquals(0, summary.todayTasksTotal());
  }

  @Test
  @DisplayName("Deve retornar progresso de tarefas do dia (Diárias + Afazeres) vindo do TaskRepository")
  void shouldReturnTodayTasksProgressFromTaskRepository() {
    UUID userId = UUID.randomUUID();
    ZoneId spZone = ZoneId.of("America/Sao_Paulo");
    LocalDate today = LocalDate.of(2026, 12, 15);
    Clock fixedClock = Clock.fixed(Instant.parse("2026-12-15T18:00:00Z"), spZone);

    when(userTimeResolver.resolveZone(userId)).thenReturn(spZone);
    when(transactionHistoryRepository.findLatestTaskCompletionCreatedAtByUserId(userId))
        .thenReturn(Optional.empty());
    when(focusRecordRepository.sumProductiveFocusMinutesOnDate(userId, today, spZone))
        .thenReturn(25);
    when(taskRepository.countTodayTasksProgress(userId, today, spZone))
        .thenReturn(new TaskRepository.TodayTasksProgress(1, 2));

    GetUserLayoutSummaryUseCase useCase = new GetUserLayoutSummaryUseCase(
        transactionHistoryRepository, userTimeResolver, focusRecordRepository, taskRepository, fixedClock);
    var summary = useCase.execute(userId);

    assertEquals(25, summary.todayFocusMinutes());
    assertEquals(1, summary.todayTasksCompleted());
    assertEquals(2, summary.todayTasksTotal());
  }
}
