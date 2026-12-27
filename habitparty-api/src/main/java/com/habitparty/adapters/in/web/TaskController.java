package com.habitparty.adapters.in.web;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.TaskApi;
import com.habitparty.adapters.in.web.dtos.request.CreateTaskDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateTaskDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateTaskOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.DashboardTaskResponseDTO;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.application.ports.projections.TaskFocusSnapshot;
import com.habitparty.application.ports.projections.TaskSearchWorkspaceCountDTO;
import com.habitparty.adapters.in.web.dtos.response.TaskHistoryStatusResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.TaskResponseDTO;
import com.habitparty.application.usecases.task.ChangeTaskStatusUseCase;
import com.habitparty.application.usecases.task.CheckTaskHasHistoryUseCase;
import com.habitparty.application.usecases.task.CompleteDailyYesterdayUseCase;
import com.habitparty.application.usecases.task.CreateTaskCommand;
import com.habitparty.application.usecases.task.CreateTaskUseCase;
import com.habitparty.application.usecases.task.DailyCompletionHistoryResolver;
import com.habitparty.application.usecases.task.DeleteTaskUseCase;
import com.habitparty.application.usecases.task.ListDashboardTasksUseCase;
import com.habitparty.application.usecases.task.ListFocusableTasksUseCase;
import com.habitparty.application.usecases.task.ListTasksByColumnUseCase;
import com.habitparty.application.usecases.task.MoveTaskCommand;
import com.habitparty.application.usecases.task.MoveTaskUseCase;
import com.habitparty.application.usecases.task.UpdateTaskCommand;
import com.habitparty.application.usecases.task.RecordHabitScoreUseCase;
import com.habitparty.application.usecases.task.ReopenTodoUseCase;
import com.habitparty.application.usecases.task.SearchTasksAcrossWorkspacesUseCase;
import com.habitparty.application.usecases.task.TaskEconomyContextResolver;
import com.habitparty.application.usecases.task.TaskEconomyContextResolver.EconomyContext;
import com.habitparty.application.usecases.task.TaskFocusSnapshotResolver;
import com.habitparty.application.usecases.task.UpdateTaskUseCase;
import com.habitparty.application.usecases.task.UpgradeTaskCompletionEffortUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.task.TaskStatus;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class TaskController implements TaskApi {
  private final CreateTaskUseCase createTaskUseCase;
  private final UpdateTaskUseCase updateTaskUseCase;
  private final DeleteTaskUseCase deleteTaskUseCase;
  private final CheckTaskHasHistoryUseCase checkTaskHasHistoryUseCase;
  private final MoveTaskUseCase moveTaskUseCase;
  private final ChangeTaskStatusUseCase changeTaskStatusUseCase;
  private final CompleteDailyYesterdayUseCase completeDailyYesterdayUseCase;
  private final UpgradeTaskCompletionEffortUseCase upgradeTaskCompletionEffortUseCase;
  private final ReopenTodoUseCase reopenTodoUseCase;
  private final RecordHabitScoreUseCase recordHabitScoreUseCase;
  private final ListTasksByColumnUseCase listTasksByColumnUseCase;
  private final ListDashboardTasksUseCase listDashboardTasksUseCase;
  private final SearchTasksAcrossWorkspacesUseCase searchTasksAcrossWorkspacesUseCase;
  private final ListFocusableTasksUseCase listFocusableTasksUseCase;
  private final UserTimeResolver userTimeResolver;
  private com.habitparty.application.usecases.task.DailyResetUseCase dailyResetUseCase;
  private DailyCompletionHistoryResolver dailyCompletionHistoryResolver;
  private TaskFocusSnapshotResolver taskFocusSnapshotResolver;
  private TaskEconomyContextResolver taskEconomyContextResolver;

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  public void setDailyResetUseCase(com.habitparty.application.usecases.task.DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  public void setDailyCompletionHistoryResolver(DailyCompletionHistoryResolver dailyCompletionHistoryResolver) {
    this.dailyCompletionHistoryResolver = dailyCompletionHistoryResolver;
  }

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  public void setTaskFocusSnapshotResolver(TaskFocusSnapshotResolver taskFocusSnapshotResolver) {
    this.taskFocusSnapshotResolver = taskFocusSnapshotResolver;
  }

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  public void setTaskEconomyContextResolver(TaskEconomyContextResolver taskEconomyContextResolver) {
    this.taskEconomyContextResolver = taskEconomyContextResolver;
  }

  private TaskResponseDTO toDto(Task task, UUID userId) {
    return toDto(task, userId, null);
  }

  private TaskResponseDTO toDto(Task task, UUID userId, Boolean rewardGranted) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    return TaskResponseDTO.fromDomain(
        task,
        userToday,
        userZone,
        TaskResponseDTO.Enrichment.builder().rewardGranted(rewardGranted).build());
  }

  @Override
  public ResponseEntity<List<TaskSearchWorkspaceCountDTO>> searchTasksAcrossWorkspaces(
      String query,
      UUID userId) {
    return ResponseEntity.ok(searchTasksAcrossWorkspacesUseCase.execute(userId, query));
  }

  @Override
  public ResponseEntity<List<FocusableTaskDTO>> getFocusableTasks(UUID userId) {
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }
    return ResponseEntity.ok(listFocusableTasksUseCase.execute(userId));
  }

  @Override
  public ResponseEntity<List<TaskResponseDTO>> getTaskListByColumnId(
      UUID userId,
      UUID boardColumnId,
      boolean excludeArchivedCompleted) {
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate referenceDate = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    List<Task> tasks = listTasksByColumnUseCase.execute(
        boardColumnId,
        userId,
        excludeArchivedCompleted,
        referenceDate);
    Map<UUID, List<LocalDate>> recentDailyDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForTasks(userId, tasks, referenceDate, userZone)
        : Map.of();
    Map<UUID, TaskFocusSnapshot> focusSnapshots = taskFocusSnapshotResolver != null
        ? taskFocusSnapshotResolver.resolveForTasks(userId, tasks, referenceDate, userZone)
        : Map.of();
    EconomyContext economyContext = taskEconomyContextResolver != null
        ? taskEconomyContextResolver.resolveForTasks(userId, tasks, referenceDate, userZone)
        : EconomyContext.EMPTY;
    Integer listQuotaUsed = economyContext.hardcoreQuotaResolved()
        ? economyContext.hardcoreBonusQuotaUsedToday()
        : null;
    Integer listQuotaLimit = economyContext.hardcoreQuotaResolved()
        ? Task.MAX_DAILY_HARDCORE_BONUSES
        : null;
    List<TaskResponseDTO> responseList = tasks.stream()
        .map(t -> {
          TaskFocusSnapshot snapshot = focusSnapshots.get(t.getId());
          return TaskResponseDTO.fromDomain(
              t,
              referenceDate,
              userZone,
              TaskResponseDTO.Enrichment.builder()
                  .recentCompletedDates(recentDailyDates.get(t.getId()))
                  .focus(
                      snapshot != null ? snapshot.todayFocusMinutes() : null,
                      snapshot != null ? snapshot.effortSuggestion() : null)
                  .todayRewardedCount(economyContext.habitRewardedTodayByTaskId().getOrDefault(t.getId(), 0))
                  .hardcoreBonusQuota(listQuotaUsed, listQuotaLimit)
                  .build());
        })
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<List<TaskResponseDTO>> getArchivedCompletedTasksByColumnId(
      UUID userId,
      UUID boardColumnId) {
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate referenceDate = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    List<Task> tasks = listTasksByColumnUseCase.executeArchivedCompleted(boardColumnId, userId, referenceDate);
    List<TaskResponseDTO> responseList = tasks.stream()
        .map(t -> TaskResponseDTO.fromDomain(t, referenceDate, userZone))
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<Page<DashboardTaskResponseDTO>> getDashboardTasks(
      UUID workspaceId,
      String filter,
      int page,
      int size,
      UUID userId) {
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }
    int safePage = Math.max(page, 0);
    int safeSize = Math.min(Math.max(size, 1), 100);
    Pageable pageable = PageRequest.of(safePage, safeSize);

    Page<DashboardTaskResponseDTO> responsePage = listDashboardTasksUseCase.execute(
            workspaceId,
            userId,
            filter,
            pageable)
        .map(DashboardTaskResponseDTO::fromProjection);

    return ResponseEntity.ok(responsePage);
  }

  @Override
  public ResponseEntity<TaskResponseDTO> createTask(
      UUID userId,
      CreateTaskDTO dto,
      UUID boardColumnId) {
    List<CreateTaskCommand.ChecklistItemInput> checklistItems = dto.checklistItems() != null
        ? dto.checklistItems().stream()
            .filter(item -> item != null)
            .map(item -> new CreateTaskCommand.ChecklistItemInput(item.name()))
            .toList()
        : null;
    var command = new CreateTaskCommand(
        dto.name(), dto.description(), dto.priority(), dto.tags(),
        dto.difficulty(), dto.taskType(), dto.isHardcoreModeEnabled(),
        dto.dueDate(), dto.habitType(), dto.resetCounter(), dto.importanceType(),
        dto.startDate(), dto.repeatType(), dto.repeatEvery(), dto.daysOfWeek(),
        dto.monthlyOption(), dto.reminderType(), dto.customReminderAt(),
        dto.sendEmailReminder(), dto.dueTime(), dto.startTime(), dto.dueEndTime(), dto.isAllDay(),
        dto.afterTaskId(),
        checklistItems
    );
    Task createdTask = createTaskUseCase.execute(userId, boardColumnId, command);
    if (taskEconomyContextResolver != null
        && !(createdTask instanceof com.habitparty.core.domain.entities.task.Habit)
        && createdTask.isHardcoreModeEnabled()) {
      ZoneId userZone = userTimeResolver.resolveZone(userId);
      LocalDate userToday = LocalDate.now(userTimeResolver.clock().withZone(userZone));
      int quotaUsed = taskEconomyContextResolver.resolveHardcoreBonusQuotaUsedToday(userId, userToday, userZone);
      return ResponseEntity.status(HttpStatus.CREATED).body(
          TaskResponseDTO.fromDomain(
              createdTask,
              userToday,
              userZone,
              TaskResponseDTO.Enrichment.builder()
                  .hardcoreBonusQuota(quotaUsed, Task.MAX_DAILY_HARDCORE_BONUSES)
                  .build()));
    }
    return ResponseEntity.status(HttpStatus.CREATED).body(toDto(createdTask, userId));
  }

  @Override
  public ResponseEntity<TaskResponseDTO> updateTask(
      UUID taskId,
      UUID userId,
      UpdateTaskDTO dto) {
    var command = new UpdateTaskCommand(
        dto.name(), dto.description(), dto.priority(), dto.tags(),
        dto.difficulty(), dto.isHardcoreModeEnabled(), dto.dueDate(),
        dto.habitType(), dto.resetCounter(), dto.importanceType(),
        dto.startDate(), dto.repeatType(), dto.repeatEvery(), dto.daysOfWeek(),
        dto.monthlyOption(), dto.reminderType(), dto.customReminderAt(),
        dto.sendEmailReminder(), dto.dueTime(), dto.startTime(), dto.dueEndTime(), dto.isAllDay()
    );
    Task updatedTask = updateTaskUseCase.execute(taskId, userId, command);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    Map<UUID, List<LocalDate>> recentDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(updatedTask), userToday, userZone)
        : Map.of();
    Map<UUID, TaskFocusSnapshot> focusSnapshots = taskFocusSnapshotResolver != null
        ? taskFocusSnapshotResolver.resolveForTasks(userId, List.of(updatedTask), userToday, userZone)
        : Map.of();
    EconomyContext economyContext = taskEconomyContextResolver != null
        ? taskEconomyContextResolver.resolveForTasks(userId, List.of(updatedTask), userToday, userZone)
        : EconomyContext.EMPTY;
    TaskFocusSnapshot snapshot = focusSnapshots.get(updatedTask.getId());
    Integer updatedQuotaUsed = economyContext.hardcoreQuotaResolved()
        ? economyContext.hardcoreBonusQuotaUsedToday()
        : null;
    Integer updatedQuotaLimit = economyContext.hardcoreQuotaResolved()
        ? Task.MAX_DAILY_HARDCORE_BONUSES
        : null;
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            updatedTask,
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .recentCompletedDates(recentDates.get(updatedTask.getId()))
                .focus(
                    snapshot != null ? snapshot.todayFocusMinutes() : null,
                    snapshot != null ? snapshot.effortSuggestion() : null)
                .todayRewardedCount(economyContext.habitRewardedTodayByTaskId().getOrDefault(updatedTask.getId(), 0))
                .hardcoreBonusQuota(updatedQuotaUsed, updatedQuotaLimit)
                .build()));
  }

  @Override
  public ResponseEntity<TaskHistoryStatusResponseDTO> checkTaskHasHistory(
      UUID taskId,
      UUID userId) {
    boolean hasHistory = checkTaskHasHistoryUseCase.execute(taskId, userId);
    return ResponseEntity.ok(new TaskHistoryStatusResponseDTO(hasHistory));
  }

  @Override
  public ResponseEntity<Void> deleteTask(
      UUID taskId,
      boolean deleteHistory,
      UUID userId) {

    deleteTaskUseCase.execute(taskId, userId, deleteHistory);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> moveTasks(
      UUID userId,
      List<UpdateTaskOrderDTO> itemsToMove) {
    List<MoveTaskCommand> commands = itemsToMove.stream()
        .map(item -> new MoveTaskCommand(item.taskId(), item.boardColumnId(), item.newOrderIndex()))
        .toList();
    moveTaskUseCase.execute(userId, commands);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<TaskResponseDTO> changeStatus(
      UUID taskId,
      UUID userId,
      TaskStatus newStatus,
      boolean confirmPartialReversal) {
    var result = changeTaskStatusUseCase.executeWithResult(taskId, userId, newStatus, confirmPartialReversal);
    Boolean rewardGranted = newStatus == TaskStatus.COMPLETED ? result.rewardGranted() : null;
    Boolean rewardReverted = newStatus == TaskStatus.PENDING ? result.rewardReverted() : null;
    Boolean partialReversal = result.rewardReverted() ? result.partialReversal() : null;
    Integer revertedXp = result.rewardReverted() ? result.revertedXp() : null;
    java.math.BigDecimal revertedCoins = result.rewardReverted() ? result.revertedCoins() : null;
    Boolean streakReverted = result.rewardReverted() ? result.streakReverted() : null;
    ZoneId userZone = result.userZone() != null ? result.userZone() : userTimeResolver.resolveZone(userId);
    LocalDate userToday = result.userToday() != null
        ? result.userToday()
        : LocalDate.now(userTimeResolver.clock().withZone(userZone));
    Map<UUID, List<LocalDate>> recentDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(result.task()), userToday, userZone)
        : Map.of();
    Integer quotaUsedToday = result.hardcoreBonusQuotaUsedToday();
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            result.task(),
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .statusChanged(result.statusChanged())
                .rewardGranted(rewardGranted)
                .earned(result.earnedXp(), result.earnedCoins())
                .reversal(rewardReverted, partialReversal, revertedXp, revertedCoins, streakReverted)
                .penalty(result.penaltyAppliedXp(), result.penaltyAppliedCoins())
                .recentCompletedDates(recentDates.get(result.task().getId()))
                .focus(result.todayFocusMinutes(), result.effortSuggestion())
                .autoUpgradedEffort(result.autoUpgradedEffort())
                .hardcoreBonusApplied(newStatus == TaskStatus.COMPLETED ? result.hardcoreBonusApplied() : null)
                .hardcoreBonusQuota(quotaUsedToday, quotaUsedToday != null ? Task.MAX_DAILY_HARDCORE_BONUSES : null)
                .build()));
  }

  @Override
  public ResponseEntity<TaskResponseDTO> completeDailyYesterday(
      UUID taskId,
      UUID userId) {
    var result = completeDailyYesterdayUseCase.execute(taskId, userId);
    ZoneId userZone = result.userZone();
    LocalDate userToday = result.userToday();
    Map<UUID, List<LocalDate>> recentDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(result.task()), userToday, userZone)
        : Map.of();
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            result.task(),
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .rewardGranted(true)
                .earned(result.earnedXp(), result.earnedCoins())
                .recentCompletedDates(recentDates.get(result.task().getId()))
                .build()));
  }

  @Override
  public ResponseEntity<TaskResponseDTO> upgradeCompletionEffort(
      UUID taskId,
      UUID userId) {
    var result = upgradeTaskCompletionEffortUseCase.execute(taskId, userId);
    ZoneId userZone = result.userZone();
    LocalDate userToday = result.userToday();
    Map<UUID, List<LocalDate>> recentDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForTasks(userId, List.of(result.task()), userToday, userZone)
        : Map.of();
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            result.task(),
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .rewardGranted(true)
                .earned(result.earnedXp(), result.earnedCoins())
                .recentCompletedDates(recentDates.get(result.task().getId()))
                .focus(result.todayFocusMinutes(), null)
                .build()));
  }

  @Override
  public ResponseEntity<TaskResponseDTO> reopenTodo(
      UUID taskId,
      UUID userId) {
    var result = reopenTodoUseCase.execute(taskId, userId);
    ZoneId userZone = result.userZone();
    LocalDate userToday = result.userToday();
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            result.task(),
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .focus(result.todayFocusMinutes(), null)
                .build()));
  }

  @Override
  public ResponseEntity<TaskResponseDTO> recordHabitScore(
      UUID taskId,
      UUID userId,
      int delta) {
    var result = recordHabitScoreUseCase.executeWithResult(taskId, userId, delta);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    return ResponseEntity.ok(
        TaskResponseDTO.fromDomain(
            result.task(),
            userToday,
            userZone,
            TaskResponseDTO.Enrichment.builder()
                .rewardGranted(delta > 0 ? result.rewardGranted() : null)
                .earned(result.earnedXp(), result.earnedCoins())
                .penalty(result.penaltyAppliedXp(), result.penaltyAppliedCoins())
                .todayRewardedCount(result.todayRewardedCount())
                .build()));
  }
}
