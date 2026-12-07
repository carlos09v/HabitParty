package com.habitparty.adapters.in.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

import com.habitparty.adapters.in.web.dtos.request.UpdateTaskDTO;
import com.habitparty.adapters.in.web.dtos.response.TaskResponseDTO;
import com.habitparty.application.ports.projections.TaskFocusSnapshot;
import com.habitparty.application.usecases.task.ChangeTaskStatusUseCase;
import com.habitparty.application.usecases.task.CheckTaskHasHistoryUseCase;
import com.habitparty.application.usecases.task.CompleteDailyYesterdayUseCase;
import com.habitparty.application.usecases.task.CreateTaskUseCase;
import com.habitparty.application.usecases.task.DailyCompletionHistoryResolver;
import com.habitparty.application.usecases.task.DeleteTaskUseCase;
import com.habitparty.application.usecases.task.ListDashboardTasksUseCase;
import com.habitparty.application.usecases.task.ListFocusableTasksUseCase;
import com.habitparty.application.usecases.task.ListTasksByColumnUseCase;
import com.habitparty.application.usecases.task.MoveTaskUseCase;
import com.habitparty.application.usecases.task.RecordHabitScoreUseCase;
import com.habitparty.application.usecases.task.ReopenTodoUseCase;
import com.habitparty.application.usecases.task.SearchTasksAcrossWorkspacesUseCase;
import com.habitparty.application.usecases.task.TaskFocusSnapshotResolver;
import com.habitparty.application.usecases.task.UpdateTaskUseCase;
import com.habitparty.application.usecases.task.UpgradeTaskCompletionEffortUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.infrastructure.security.AuthenticatedUser;

class TaskControllerTest {

  private static final ZoneId USER_ZONE = ZoneId.of("America/Sao_Paulo");
  private static final LocalDate USER_TODAY = LocalDate.of(2026, 12, 7);
  private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneId.of("UTC"));

  private UpdateTaskUseCase updateTaskUseCase;
  private ChangeTaskStatusUseCase changeTaskStatusUseCase;
  private RecordHabitScoreUseCase recordHabitScoreUseCase;
  private UserTimeResolver userTimeResolver;
  private DailyCompletionHistoryResolver dailyCompletionHistoryResolver;
  private TaskFocusSnapshotResolver taskFocusSnapshotResolver;
  private TaskController controller;

  private UUID userId;
  private AuthenticatedUser authUser;

  @BeforeEach
  void setUp() {
    updateTaskUseCase = mock(UpdateTaskUseCase.class);
    changeTaskStatusUseCase = mock(ChangeTaskStatusUseCase.class);
    recordHabitScoreUseCase = mock(RecordHabitScoreUseCase.class);
    userTimeResolver = mock(UserTimeResolver.class);
    dailyCompletionHistoryResolver = mock(DailyCompletionHistoryResolver.class);
    taskFocusSnapshotResolver = mock(TaskFocusSnapshotResolver.class);

    controller = new TaskController(
        mock(CreateTaskUseCase.class),
        updateTaskUseCase,
        mock(DeleteTaskUseCase.class),
        mock(CheckTaskHasHistoryUseCase.class),
        mock(MoveTaskUseCase.class),
        changeTaskStatusUseCase,
        mock(CompleteDailyYesterdayUseCase.class),
        mock(UpgradeTaskCompletionEffortUseCase.class),
        mock(ReopenTodoUseCase.class),
        recordHabitScoreUseCase,
        mock(ListTasksByColumnUseCase.class),
        mock(ListDashboardTasksUseCase.class),
        mock(SearchTasksAcrossWorkspacesUseCase.class),
        mock(ListFocusableTasksUseCase.class),
        userTimeResolver);
    controller.setDailyCompletionHistoryResolver(dailyCompletionHistoryResolver);
    controller.setTaskFocusSnapshotResolver(taskFocusSnapshotResolver);

    userId = UUID.randomUUID();
    authUser = new AuthenticatedUser(userId, "USER");

    when(userTimeResolver.resolveZone(userId)).thenReturn(USER_ZONE);
    when(userTimeResolver.clock()).thenReturn(FIXED_CLOCK);
  }

  private Daily buildDaily(UUID taskId, TaskStatus status) {
    return new Daily(
        taskId,
        UUID.randomUUID(),
        userId,
        "Ler 20 páginas",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of("Leitura"),
        TaskDifficulty.MEDIUM,
        status,
        TaskType.DAILY,
        false,
        null,
        LocalDateTime.of(2026, 12, 1, 9, 0),
        List.of(),
        3,
        LocalDate.of(2026, 12, 1),
        DailyRepeatType.DAILY,
        1,
        List.of(),
        null,
        LocalDateTime.of(2026, 12, 6, 20, 0));
  }

  @Test
  @DisplayName("updateTask preserva recentCompletedDates e todayFocusMinutes no TaskResponseDTO")
  void updateTaskIncludesRecentCompletedDatesAndFocusSnapshot() {
    UUID taskId = UUID.randomUUID();
    Daily daily = buildDaily(taskId, TaskStatus.PENDING);
    List<LocalDate> recentDates = List.of(LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 6));

    when(updateTaskUseCase.execute(eq(taskId), eq(userId), any())).thenReturn(daily);
    when(dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(daily), USER_TODAY, USER_ZONE))
        .thenReturn(Map.of(taskId, recentDates));
    when(taskFocusSnapshotResolver.resolveForTasks(userId, List.of(daily), USER_TODAY, USER_ZONE))
        .thenReturn(Map.of(taskId, new TaskFocusSnapshot(25, null)));

    UpdateTaskDTO dto = new UpdateTaskDTO(
        "Ler 20 páginas", null, TaskPriority.MEDIUM, List.of("Leitura"),
        TaskDifficulty.MEDIUM, false, null,
        null, null, null,
        LocalDate.of(2026, 12, 1), DailyRepeatType.DAILY, 1, List.of(), null,
        null, null, null, null, null, null, null);

    ResponseEntity<TaskResponseDTO> response = controller.updateTask(taskId, authUser, dto);
    assertNotNull(response.getBody());
    assertEquals(recentDates, response.getBody().recentCompletedDates());
    assertEquals(25, response.getBody().todayFocusMinutes());
  }

  @Test
  @DisplayName("changeStatus preserva recentCompletedDates ao concluir ou desmarcar uma Diária")
  void changeStatusIncludesRecentCompletedDates() {
    UUID taskId = UUID.randomUUID();
    Daily daily = buildDaily(taskId, TaskStatus.COMPLETED);
    List<LocalDate> recentDates = List.of(LocalDate.of(2026, 12, 6), USER_TODAY);

    var execResult = new ChangeTaskStatusUseCase.ExecutionResult(
        daily, true, 15, new BigDecimal("2.50"),
        false, false, 0, BigDecimal.ZERO, false,
        null, null, 30, null, USER_ZONE, USER_TODAY);

    when(changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED, false))
        .thenReturn(execResult);
    when(dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(daily), USER_TODAY, USER_ZONE))
        .thenReturn(Map.of(taskId, recentDates));

    ResponseEntity<TaskResponseDTO> response =
        controller.changeStatus(taskId, authUser, TaskStatus.COMPLETED, false);
    assertNotNull(response.getBody());
    assertEquals(Boolean.TRUE, response.getBody().statusChanged());
    assertEquals(recentDates, response.getBody().recentCompletedDates());
    assertEquals(15, response.getBody().earnedXp());
    assertEquals(new BigDecimal("2.50"), response.getBody().earnedCoins());
  }

  @Test
  @DisplayName("changeStatus expõe statusChanged=false quando tarefa já estava concluída (no-op idempotente)")
  void changeStatusExposesStatusChangedFalseOnIdempotentNoOp() {
    UUID taskId = UUID.randomUUID();
    Daily daily = buildDaily(taskId, TaskStatus.COMPLETED);

    var noOpResult = new ChangeTaskStatusUseCase.ExecutionResult(
        daily, false, null, null,
        false, false, 0, BigDecimal.ZERO, false,
        null, null, null, null, USER_ZONE, USER_TODAY, false);

    when(changeTaskStatusUseCase.executeWithResult(taskId, userId, TaskStatus.COMPLETED, false))
        .thenReturn(noOpResult);
    when(dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(daily), USER_TODAY, USER_ZONE))
        .thenReturn(Map.of());

    ResponseEntity<TaskResponseDTO> response =
        controller.changeStatus(taskId, authUser, TaskStatus.COMPLETED, false);
    assertNotNull(response.getBody());
    assertEquals(Boolean.FALSE, response.getBody().statusChanged());
    assertEquals(Boolean.FALSE, response.getBody().rewardGranted());
  }

  @Test
  @DisplayName("recordHabitScore expõe earnedXp/earnedCoins no positivo e penaltyAppliedXp/penaltyAppliedCoins no negativo")
  void recordHabitScoreReturnsExactRewardAndPenaltyFields() {
    UUID taskId = UUID.randomUUID();
    Habit habit = new Habit(
        taskId, UUID.randomUUID(), userId, "Beber água", null,
        0, TaskPriority.NONE, List.of(), TaskDifficulty.EASY,
        TaskStatus.COMPLETED, TaskType.HABIT, false, null,
        LocalDateTime.of(2026, 12, 1, 8, 0), List.of(), 2,
        HabitType.BOTH, HabitResetCounter.DAILY, HabitImportanceType.NORMAL,
        LocalDateTime.of(2026, 12, 7, 10, 0), 1, 0);

    when(recordHabitScoreUseCase.executeWithResult(taskId, userId, 1))
        .thenReturn(new RecordHabitScoreUseCase.HabitScoreResult(
            habit, true, 10, new BigDecimal("1.75"), null, null));

    ResponseEntity<TaskResponseDTO> posResponse = controller.recordHabitScore(taskId, authUser, 1);
    assertNotNull(posResponse.getBody());
    assertEquals(true, posResponse.getBody().rewardGranted());
    assertEquals(10, posResponse.getBody().earnedXp());
    assertEquals(new BigDecimal("1.75"), posResponse.getBody().earnedCoins());
    assertNull(posResponse.getBody().penaltyAppliedXp());

    when(recordHabitScoreUseCase.executeWithResult(taskId, userId, -1))
        .thenReturn(new RecordHabitScoreUseCase.HabitScoreResult(
            habit, false, null, null, 5, new BigDecimal("0.88")));

    ResponseEntity<TaskResponseDTO> negResponse = controller.recordHabitScore(taskId, authUser, -1);
    assertNotNull(negResponse.getBody());
    assertNull(negResponse.getBody().rewardGranted());
    assertNull(negResponse.getBody().earnedXp());
    assertEquals(5, negResponse.getBody().penaltyAppliedXp());
    assertEquals(new BigDecimal("0.88"), negResponse.getBody().penaltyAppliedCoins());
  }
}
