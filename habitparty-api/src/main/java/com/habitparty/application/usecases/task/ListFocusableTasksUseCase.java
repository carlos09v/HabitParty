package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.FocusRecordRepository.TaskRecentFocusMeta;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ListFocusableTasksUseCase {
  private final UserRepository userRepository;
  private final WorkspaceRepository workspaceRepository;
  private final TaskRepository taskRepository;
  private FocusRecordRepository focusRecordRepository;
  private Clock clock = Clock.systemUTC();

  public ListFocusableTasksUseCase(
      UserRepository userRepository,
      WorkspaceRepository workspaceRepository,
      TaskRepository taskRepository) {
    this.userRepository = userRepository;
    this.workspaceRepository = workspaceRepository;
    this.taskRepository = taskRepository;
  }

  @Autowired(required = false)
  public void setFocusRecordRepository(FocusRecordRepository focusRecordRepository) {
    this.focusRecordRepository = focusRecordRepository;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  @Transactional(readOnly = true)
  public List<FocusableTaskDTO> execute(UUID userId) {
    User user = userRepository.findById(userId)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));
    List<Workspace> workspaces = workspaceRepository.findAllByUserId(userId);
    if (workspaces == null || workspaces.isEmpty()) {
      return List.of();
    }

    List<UUID> allowedWorkspaceIds = (user.isPremium()
        ? workspaces.stream()
        : workspaces.stream().limit(WorkspaceWriteGuard.FREE_ACTIVE_WORKSPACE_LIMIT))
        .map(Workspace::getId)
        .filter(id -> id != null)
        .toList();

    if (allowedWorkspaceIds.isEmpty()) {
      return List.of();
    }

    ZoneId userZone = user.resolveZoneId(clock.getZone());
    LocalDate userToday = LocalDate.now(clock.withZone(userZone));

    List<FocusableTaskDTO> rawTasks = taskRepository.findFocusableTasksByWorkspaceIds(
        userId, allowedWorkspaceIds, userToday);
    if (rawTasks == null || rawTasks.isEmpty()) {
      return List.of();
    }

    Map<UUID, TaskRecentFocusMeta> latestByTaskId = new HashMap<>();
    Map<UUID, Map<UUID, java.time.LocalDateTime>> recentByTaskAndActivity = new HashMap<>();
    Map<UUID, Integer> todayMinutesByTaskId = Map.of();
    if (focusRecordRepository != null) {
      todayMinutesByTaskId = focusRecordRepository.sumProductiveFocusMinutesByTaskOnDate(userId, userToday, userZone);
      if (todayMinutesByTaskId == null) {
        todayMinutesByTaskId = Map.of();
      }
      List<UUID> taskIds = rawTasks.stream()
          .map(FocusableTaskDTO::id)
          .filter(id -> id != null)
          .toList();
      if (!taskIds.isEmpty()) {
        for (TaskRecentFocusMeta meta : focusRecordRepository.findRecentFocusMetaByUserIdAndTaskIds(userId, taskIds)) {
          if (meta.taskId() == null || meta.lastEndTime() == null) {
            continue;
          }
          latestByTaskId.merge(meta.taskId(), meta, (existing, candidate) ->
              candidate.lastEndTime().isAfter(existing.lastEndTime()) ? candidate : existing);
          if (meta.focusActivityId() != null) {
            recentByTaskAndActivity
                .computeIfAbsent(meta.taskId(), k -> new HashMap<>())
                .merge(meta.focusActivityId(), meta.lastEndTime(), (existing, candidate) ->
                    candidate.isAfter(existing) ? candidate : existing);
          }
        }
      }
    }

    final Map<UUID, Integer> resolvedTodayMinutesByTaskId = todayMinutesByTaskId;
    return rawTasks.stream()
        .map(task -> {
          LocalDate dueDate = task.dueDate();
          boolean dueToday = dueDate != null && dueDate.equals(userToday);
          boolean overdue = dueDate != null && dueDate.isBefore(userToday);
          TaskRecentFocusMeta recent = latestByTaskId.get(task.id());
          Map<UUID, java.time.LocalDateTime> perActivityRecent = recentByTaskAndActivity.get(task.id());
          int todayMinutes = Math.max(0, resolvedTodayMinutesByTaskId.getOrDefault(task.id(), 0));
          if (dueToday == task.dueToday()
              && overdue == task.overdue()
              && todayMinutes == task.todayFocusMinutes()
              && recent == null
              && perActivityRecent == null) {
            return task;
          }
          return new FocusableTaskDTO(
              task.id(),
              task.title(),
              task.type(),
              task.columnTitle(),
              task.workspaceName(),
              task.totalFocusMinutes(),
              task.focusCyclesCount(),
              task.completed(),
              task.columnId(),
              task.workspaceId(),
              task.linkedFocusActivityId(),
              dueDate,
              dueToday,
              overdue,
              recent != null ? recent.lastEndTime() : task.lastFocusedAt(),
              recent != null ? recent.focusActivityId() : task.lastFocusActivityId(),
              perActivityRecent != null ? Map.copyOf(perActivityRecent) : task.recentFocusedAtByActivityId(),
              todayMinutes,
              task.difficulty(),
              Math.max(1, task.effortUnits()),
              task.scheduledToday());
        })
        .toList();
  }
}
