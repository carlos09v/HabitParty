package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;

class UpdateTaskUseCaseTest {

  private User buildUser(UUID userId, String timezone) {
    User user = new User(
        userId, UserRole.USER, false, "Tester", "tester", "tester@habitparty.com", "pwd",
        BigDecimal.ZERO, BigDecimal.ZERO, LocalDate.of(1995, 1, 1), null,
        UserGender.MALE, 0, 1, 0, LocalDateTime.of(2026, 1, 1, 12, 0));
    user.setTimezone(timezone);
    return user;
  }

  private Todo buildHardcoreTodo(UUID taskId, UUID userId, LocalDate dueDate) {
    return new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Entregar relatório",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.TODO,
        true,
        dueDate,
        LocalDateTime.of(2026, 11, 13, 10, 0),
        List.of(),
        TodoReminderType.NONE,
        null,
        null);
  }

  @Test
  @DisplayName("updateBaseDetails usa a data local do usuário para permitir ou bloquear desativação de Hardcore na virada de fuso")
  void respectsUserTimezoneWhenDisablingHardcoreOnUpdate() {
    // 2026-11-14T02:00:00Z = 2026-11-13 23:00 em São Paulo / 2026-11-14 11:00 em Tóquio
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-14T02:00:00Z"), ZoneId.of("UTC"));
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);

    UUID userId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    LocalDate dueDate = LocalDate.of(2026, 11, 13);

    UpdateTaskCommand disableHardcoreCommand = new UpdateTaskCommand(
        "Entregar relatório", null, TaskPriority.MEDIUM, List.of(),
        TaskDifficulty.MEDIUM, false, dueDate,
        null, null, null, null, null, null, null, null,
        TodoReminderType.NONE, null, false, null, null);

    // 1. Em São Paulo ainda é 2026-11-13 -> prazo hoje não está vencido -> pode desativar Hardcore
    User spUser = buildUser(userId, "America/Sao_Paulo");
    Todo spTodo = buildHardcoreTodo(taskId, userId, dueDate);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(spTodo));
    when(userPort.findById(userId)).thenReturn(Optional.of(spUser));
    when(taskPort.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

    Task updated = useCase.execute(taskId, userId, disableHardcoreCommand);
    assertFalse(updated.isHardcoreModeEnabled());

    // 2. Em Tóquio já é 2026-11-14 -> prazo de 2026-11-13 está vencido -> bloqueia desativar Hardcore
    User tokyoUser = buildUser(userId, "Asia/Tokyo");
    Todo tokyoTodo = buildHardcoreTodo(taskId, userId, dueDate);
    when(taskPort.findById(taskId)).thenReturn(Optional.of(tokyoTodo));
    when(userPort.findById(userId)).thenReturn(Optional.of(tokyoUser));

    assertThrows(DomainValidationException.class,
        () -> useCase.execute(taskId, userId, disableHardcoreCommand));
  }

  @Test
  @DisplayName("Bloqueia edição de tarefa pertencente ao 3º ambiente em modo somente-leitura no plano Free")
  void blocksUpdatingTaskInReadOnlyFreeWorkspace() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-14T12:00:00Z"), ZoneId.of("UTC"));
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    WorkspaceRepository workspacePort = mock(WorkspaceRepository.class);
    BoardColumnRepository columnPort = mock(BoardColumnRepository.class);

    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);
    useCase.setWorkspaceWriteGuard(new WorkspaceWriteGuard(workspacePort, userPort, columnPort));

    UUID userId = UUID.randomUUID();
    UUID ws1Id = UUID.randomUUID();
    UUID ws2Id = UUID.randomUUID();
    UUID ws3Id = UUID.randomUUID();
    UUID lockedColId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();

    User freeUser = buildUser(userId, "America/Sao_Paulo");
    Todo lockedTodo = new Todo(
        taskId, lockedColId, userId, "Tarefa Bloqueada", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.of(2026, 11, 20), LocalDateTime.of(2026, 11, 13, 10, 0),
        List.of(), TodoReminderType.NONE, null, null);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(lockedTodo));
    when(userPort.findById(userId)).thenReturn(Optional.of(freeUser));
    when(columnPort.findById(lockedColId)).thenReturn(Optional.of(
        new BoardColumn(lockedColId, userId, ws3Id, "Bloqueada", 0, "lock", true)));
    when(workspacePort.findAllByUserId(userId)).thenReturn(List.of(
        new Workspace(ws1Id, userId, "W1"),
        new Workspace(ws2Id, userId, "W2"),
        new Workspace(ws3Id, userId, "W3")));

    UpdateTaskCommand command = new UpdateTaskCommand(
        "Novo título", null, TaskPriority.MEDIUM, List.of(),
        TaskDifficulty.MEDIUM, false, LocalDate.of(2026, 11, 20),
        null, null, null, null, null, null, null, null,
        TodoReminderType.NONE, null, false, null, null);

    assertThrows(LimitExceededException.class, () -> useCase.execute(taskId, userId, command));
  }

  @Test
  @DisplayName("Rebaixar tarefa Difícil para Média mantém todos os itens no checklist intactos")
  void downgradeFromHardKeepsChecklistItemsIntact() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-14T12:00:00Z"), ZoneId.of("UTC"));
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);

    UUID userId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    ChecklistItem step1 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Etapa 1", false);
    ChecklistItem step2 = new ChecklistItem(UUID.randomUUID(), taskId, userId, "Padrão", false);

    Todo hardTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Card Difícil", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING,
        TaskType.TODO, false, LocalDate.of(2026, 11, 20), LocalDateTime.of(2026, 11, 13, 10, 0),
        List.of(step1, step2), TodoReminderType.NONE, null, null);

    User user = buildUser(userId, "America/Sao_Paulo");
    when(taskPort.findById(taskId)).thenReturn(Optional.of(hardTodo));
    when(userPort.findById(userId)).thenReturn(Optional.of(user));
    when(taskPort.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

    UpdateTaskCommand downgradeCommand = new UpdateTaskCommand(
        "Card Agora Médio", null, TaskPriority.MEDIUM, List.of(),
        TaskDifficulty.MEDIUM, false, LocalDate.of(2026, 11, 20),
        null, null, null, null, null, null, null, null,
        TodoReminderType.NONE, null, false, null, null);

    Task updated = useCase.execute(taskId, userId, downgradeCommand);
    assertTrue(updated.getChecklist().size() == 2);
  }

  @Test
  @DisplayName("Remover dueDate de um To-Do com lembrete por e-mail limpa reminderAt e sendEmailReminder sem acionar erro de cota")
  void clearingDueDateClearsStaleReminderAndSkipsEmailQuotaCheck() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-14T12:00:00Z"), ZoneId.of("UTC"));
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);

    UUID userId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    LocalDate dueDate = LocalDate.of(2026, 11, 20);
    LocalDateTime reminderAt = LocalDateTime.of(2026, 11, 19, 9, 0);

    Todo todoWithReminder = new Todo(
        taskId, UUID.randomUUID(), userId, "Pagar boleto", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING,
        TaskType.TODO, false, dueDate, LocalDateTime.of(2026, 11, 13, 10, 0),
        List.of(), TodoReminderType.ONE_DAY_EARLY, reminderAt, null, false, true, false);

    User user = buildUser(userId, "America/Sao_Paulo");
    when(taskPort.findById(taskId)).thenReturn(Optional.of(todoWithReminder));
    when(userPort.findById(userId)).thenReturn(Optional.of(user));
    when(taskPort.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

    // Mesmo se o cliente ainda enviar reminderType antigo e sendEmailReminder=true ao limpar dueDate
    UpdateTaskCommand clearDueDateCommand = new UpdateTaskCommand(
        "Pagar boleto", null, TaskPriority.MEDIUM, List.of(),
        TaskDifficulty.EASY, false, null,
        null, null, null, null, null, null, null, null,
        TodoReminderType.ONE_DAY_EARLY, null, true, null, null);

    Todo updated = (Todo) useCase.execute(taskId, userId, clearDueDateCommand);
    assertTrue(updated.getDueDate().isEmpty());
    assertTrue(updated.getReminderAt().isEmpty());
    assertFalse(updated.isSendEmailReminder());
    assertTrue(updated.getReminderType() == TodoReminderType.NONE);
  }

  @Test
  @DisplayName("Bloqueia alternar modo Hardcore em tarefa já concluída para preservar integridade de estorno")
  void blocksTogglingHardcoreModeOnCompletedTask() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-14T12:00:00Z"), ZoneId.of("UTC"));
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);

    UUID userId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    LocalDate dueDate = LocalDate.of(2026, 11, 20);

    Todo completedTodo = new Todo(
        taskId, UUID.randomUUID(), userId, "Entrega Concluída", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.HARD, TaskStatus.COMPLETED,
        TaskType.TODO, false, dueDate, LocalDateTime.of(2026, 11, 13, 10, 0),
        List.of(), TodoReminderType.NONE, null, LocalDateTime.of(2026, 11, 14, 11, 0), false);

    User user = buildUser(userId, "America/Sao_Paulo");
    when(taskPort.findById(taskId)).thenReturn(Optional.of(completedTodo));
    when(userPort.findById(userId)).thenReturn(Optional.of(user));

    UpdateTaskCommand enableHardcoreOnCompleted = new UpdateTaskCommand(
        "Entrega Concluída", null, TaskPriority.HIGH, List.of(),
        TaskDifficulty.HARD, true, dueDate,
        null, null, null, null, null, null, null, null,
        TodoReminderType.NONE, null, false, null, null);

    assertThrows(DomainValidationException.class,
        () -> useCase.execute(taskId, userId, enableHardcoreOnCompleted));
    verify(taskPort, never()).save(any());
  }

  @Test
  @DisplayName("Ao ativar Hardcore em Daily junto com alteração de agenda, elegibilidade usa a nova agenda")
  void computesHardcoreEligibilityFromUpdatedDailyScheduleWhenEnablingHardcore() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneId.of("UTC")); // Monday
    TaskRepository taskPort = mock(TaskRepository.class);
    UserRepository userPort = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);
    UpdateTaskUseCase useCase = new UpdateTaskUseCase(taskPort, userPort, emailLogPort, fixedClock);

    UUID userId = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    LocalDate today = LocalDate.of(2026, 11, 16); // Monday

    com.habitparty.core.domain.entities.task.Daily daily = new com.habitparty.core.domain.entities.task.Daily(
        taskId, UUID.randomUUID(), userId, "Treino", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING,
        TaskType.DAILY, false, today, today.minusDays(10).atStartOfDay(), List.of(),
        0, today.minusDays(10), com.habitparty.core.domain.enums.task.DailyRepeatType.DAILY,
        1, null, null, null);

    User user = buildUser(userId, "UTC");
    when(taskPort.findById(taskId)).thenReturn(Optional.of(daily));
    when(userPort.findById(userId)).thenReturn(Optional.of(user));
    when(taskPort.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

    // Muda agenda de DAILY para WEEKLY apenas às sextas-feiras enquanto ativa Hardcore
    LocalDate expectedFriday = LocalDate.of(2026, 11, 20);
    UpdateTaskCommand command = new UpdateTaskCommand(
        "Treino", null, TaskPriority.MEDIUM, List.of(),
        TaskDifficulty.MEDIUM, true, today,
        null, null, null,
        today.minusDays(10),
        com.habitparty.core.domain.enums.task.DailyRepeatType.WEEKLY,
        1,
        List.of(com.habitparty.core.domain.enums.task.DailyDaysOfWeek.FRIDAY),
        null,
        null, null, false, null, null);

    com.habitparty.core.domain.entities.task.Daily updated =
        (com.habitparty.core.domain.entities.task.Daily) useCase.execute(taskId, userId, command);

    assertTrue(updated.isHardcoreModeEnabled());
    assertTrue(updated.getHardcoreBonusEligibleFrom().isPresent());
    org.junit.jupiter.api.Assertions.assertEquals(expectedFriday, updated.getHardcoreBonusEligibleFrom().get());
  }
}
