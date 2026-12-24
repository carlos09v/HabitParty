package com.habitparty.adapters.out.persistence;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.out.persistence.entities.ChecklistItemJpaEntity;
import com.habitparty.adapters.out.persistence.entities.TaskJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.ChecklistItemMapper;
import com.habitparty.adapters.out.persistence.mappers.TaskMapper;
import com.habitparty.adapters.out.persistence.repository.ChecklistItemJpaRepository;
import com.habitparty.adapters.out.persistence.repository.TaskJpaRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.projections.DashboardTaskDTO;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.application.ports.projections.TaskSearchWorkspaceCountDTO;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy;
import com.habitparty.core.domain.enums.task.DailyRepeatMonthlyOption;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;

@Component
public class TaskAdapter implements TaskRepository {
  private final TaskJpaRepository port;
  private final ChecklistItemJpaRepository checklistRepository;
  private final TaskMapper taskMapper;
  private final ChecklistItemMapper checklistMapper;

  public TaskAdapter(TaskJpaRepository port,
      ChecklistItemJpaRepository checklistRepository,
      TaskMapper taskMapper,
      ChecklistItemMapper checklistMapper) {
    this.port = port;
    this.checklistRepository = checklistRepository;
    this.taskMapper = taskMapper;
    this.checklistMapper = checklistMapper;
  }

  // ---------------------------------------------------------------------------
  // Helpers: carregamento em lote do checklist (1 query por listagem, sem N+1)
  // ---------------------------------------------------------------------------

  private Map<UUID, List<ChecklistItem>> loadChecklistsByTaskIds(Collection<UUID> taskIds) {
    if (taskIds == null || taskIds.isEmpty()) {
      return Map.of();
    }
    return checklistRepository.findAllByTaskIds(taskIds).stream()
        .map(checklistMapper::toDomain)
        .collect(Collectors.groupingBy(ChecklistItem::getTaskId));
  }

  private List<Task> toDomainList(List<? extends TaskJpaEntity> entities) {
    if (entities == null || entities.isEmpty()) {
      return List.of();
    }
    List<UUID> checklistTaskIds = entities.stream()
        .filter(e -> e.getTaskType() != TaskType.HABIT)
        .map(TaskJpaEntity::getId)
        .toList();
    Map<UUID, List<ChecklistItem>> checklists = loadChecklistsByTaskIds(checklistTaskIds);
    return entities.stream()
        .map(e -> taskMapper.toDomain(e, checklists.getOrDefault(e.getId(), List.of())))
        .toList();
  }

  private List<Task> toDomainListWithoutChecklist(List<? extends TaskJpaEntity> entities) {
    return entities.stream()
        .map(e -> taskMapper.toDomain(e, List.of()))
        .toList();
  }

  // ---------------------------------------------------------------------------

  @Override
  public Task save(Task task) {
    TaskJpaEntity entity = port.findById(task.getId())
        .map(existing -> {
          taskMapper.updateEntityFromDomain(existing, task);
          return existing;
        })
        .orElseGet(() -> taskMapper.toEntity(task));
    TaskJpaEntity savedEntity = port.save(entity);
    // O checklist é persistido de forma independente (saveChecklistItem); preserva o estado em memória
    return taskMapper.toDomain(savedEntity, task.getChecklist());
  }

  @Override
  public void saveAll(List<Task> tasks) {
    if (tasks == null || tasks.isEmpty()) {
      return;
    }
    List<UUID> ids = tasks.stream()
        .map(Task::getId)
        .filter(Objects::nonNull)
        .toList();
    Map<UUID, TaskJpaEntity> existingById = port.findAllById(ids).stream()
        .collect(Collectors.toMap(TaskJpaEntity::getId, Function.identity(), (a, b) -> a));

    List<TaskJpaEntity> entities = new ArrayList<>(tasks.size());
    for (Task task : tasks) {
      TaskJpaEntity entity = existingById.get(task.getId());
      if (entity != null) {
        taskMapper.updateEntityFromDomain(entity, task);
      } else {
        entity = taskMapper.toEntity(task);
      }
      entities.add(entity);
    }
    port.saveAll(entities);
  }

  @Override
  public List<Task> findRecurringTasksByUserIds(Collection<UUID> userIds) {
    if (userIds == null || userIds.isEmpty()) {
      return List.of();
    }
    return toDomainList(port.findRecurringTasksByUserIds(userIds));
  }

  @Override
  public Optional<List<Task>> findRecurringTasksLightweightByUserIds(Collection<UUID> userIds) {
    if (userIds == null || userIds.isEmpty()) {
      return Optional.of(List.of());
    }
    return Optional.of(toDomainListWithoutChecklist(port.findRecurringTasksByUserIds(userIds)));
  }

  @Override
  public Optional<List<Task>> findAllByIds(Collection<UUID> ids) {
    if (ids == null || ids.isEmpty()) {
      return Optional.of(List.of());
    }
    return Optional.of(toDomainListWithoutChecklist(port.findAllById(ids)));
  }

  @Override
  public List<Task> findOverdueHardcoreTodosByUserIds(Collection<UUID> userIds, LocalDate maxDueDate) {
    if (userIds == null || userIds.isEmpty()) {
      return List.of();
    }
    return toDomainList(port.findOverdueHardcoreTodosByUserIds(userIds, maxDueDate));
  }

  @Override
  public List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today) {
    return toDomainListWithoutChecklist(port.findPendingEmailReminders(now, today));
  }

  @Override
  public List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today, int limit) {
    return findPendingEmailReminders(now, today, 0, limit);
  }

  @Override
  public List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today, int page, int size) {
    if (size <= 0 || page < 0) {
      return List.of();
    }
    return toDomainListWithoutChecklist(
        port.findPendingEmailReminders(now, today, org.springframework.data.domain.PageRequest.of(page, size)));
  }

  @Override
  public long countActiveEmailRemindersByUserId(UUID userId) {
    return port.countActiveEmailRemindersByUserId(userId);
  }

  @Override
  public Map<UUID, Long> countActiveEmailRemindersByUserIds(Collection<UUID> userIds) {
    if (userIds == null || userIds.isEmpty()) {
      return Map.of();
    }
    List<Object[]> rows = port.countActiveEmailRemindersByUserIds(userIds);
    Map<UUID, Long> result = new HashMap<>(rows.size());
    for (Object[] row : rows) {
      result.put((UUID) row[0], ((Number) row[1]).longValue());
    }
    return result;
  }

  @Override
  public Page<DashboardTaskDTO> findDashboardTasks(UUID workspaceId, String filter, LocalDate today,
      Pageable pageable) {
    Page<Object[]> results = port.findDashboardTasks(workspaceId, filter, today, pageable);

    return results.map(row -> new DashboardTaskDTO(
        (UUID) row[0],
        (String) row[1],
        (TaskType) row[2],
        (LocalDate) row[3],
        (String) row[4],
        Boolean.TRUE.equals(row[5]),
        toDaysOfWeek(row[6])));
  }

  @Override
  public List<TaskSearchWorkspaceCountDTO> countMatchingTasksByWorkspace(UUID userId, String query) {
    String escaped = query.toLowerCase(Locale.ROOT)
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_");
    String pattern = "%" + escaped + "%";

    return port.countMatchingTasksByWorkspace(userId, pattern).stream()
        .map(row -> new TaskSearchWorkspaceCountDTO(
            (UUID) row[0],
            (String) row[1],
            ((Number) row[2]).longValue()))
        .toList();
  }

  @Override
  public List<FocusableTaskDTO> findFocusableTasksByWorkspaceIds(UUID userId, Collection<UUID> workspaceIds) {
    return findFocusableTasksByWorkspaceIds(userId, workspaceIds, LocalDate.now());
  }

  @Override
  public List<FocusableTaskDTO> findFocusableTasksByWorkspaceIds(
      UUID userId,
      Collection<UUID> workspaceIds,
      LocalDate referenceDate) {
    if (userId == null || workspaceIds == null || workspaceIds.isEmpty()) {
      return List.of();
    }
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    return port.findFocusableTaskProjections(userId, workspaceIds).stream()
        .map(row -> {
          String taskType = row[2] != null ? row[2].toString().toLowerCase(Locale.ROOT) : "daily";
          TaskDifficulty configuredDifficulty = parseDifficulty(row.length > 11 ? row[11] : null);
          int configuredUnits = 1;

          TaskDifficulty effectiveDifficulty = configuredDifficulty;
          int effectiveUnits = configuredUnits;
          if ("todo".equals(taskType)) {
            int claimedUnits = row.length > 12 && row[12] instanceof Number n ? Math.max(0, n.intValue()) : 0;
            TaskDifficulty claimedDifficulty = parseDifficulty(row.length > 13 ? row[13] : null);
            if (claimedUnits > 0) {
              TaskDifficulty resolvedClaimedDiff = claimedDifficulty != null
                  ? claimedDifficulty
                  : (effectiveDifficulty != null ? effectiveDifficulty : TaskDifficulty.MEDIUM);
              int safeClaimedUnits = Math.max(1, Math.min(TaskFocusEffortPolicy.MAX_TODO_EFFORT_UNITS, claimedUnits));
              if (TaskFocusEffortPolicy.isUpgradeAbove(
                  effectiveDifficulty,
                  effectiveUnits,
                  new TaskFocusEffortPolicy.SuggestedTier(resolvedClaimedDiff, safeClaimedUnits))) {
                effectiveDifficulty = resolvedClaimedDiff;
                effectiveUnits = safeClaimedUnits;
              }
            }
          }

          boolean scheduledToday = true;
          if ("daily".equals(taskType) && row.length > 15 && row[15] != null) {
            LocalDate dailyStart = row.length > 14 && row[14] instanceof LocalDate ld ? ld : null;
            DailyRepeatType repeatType = parseRepeatType(row[15]);
            int repeatEvery = row.length > 16 && row[16] instanceof Number n ? n.intValue() : 1;
            EnumSet<DayOfWeek> allowedDays = toAllowedDayOfWeekSet(row.length > 17 ? row[17] : null);
            DailyRepeatMonthlyOption monthlyOpt = parseMonthlyOption(row.length > 18 ? row[18] : null);
            scheduledToday = Daily.isScheduledOn(
                effectiveDate, dailyStart, repeatType, repeatEvery, allowedDays, monthlyOpt);
          }

          return new FocusableTaskDTO(
              (UUID) row[0],
              row[1] != null ? row[1].toString() : "",
              taskType,
              row[3] != null ? row[3].toString() : "",
              row[4] != null ? row[4].toString() : "",
              row[5] instanceof Number n ? n.intValue() : 0,
              row[6] instanceof Number n ? n.intValue() : 0,
              false,
              row.length > 7 && row[7] instanceof UUID colId ? colId : null,
              row.length > 8 && row[8] instanceof UUID wsId ? wsId : null,
              row.length > 9 && row[9] instanceof UUID actId ? actId : null,
              row.length > 10 && row[10] instanceof LocalDate due ? due : null,
              false,
              false,
              null,
              null,
              null,
              0,
              effectiveDifficulty != null ? effectiveDifficulty.name() : null,
              effectiveUnits,
              scheduledToday);
        })
        .toList();
  }

  @Override
  public TodayTasksProgress countTodayTasksProgress(UUID userId, LocalDate today, java.time.ZoneId userZone) {
    return countTodayTasksProgress(userId, today, userZone, null);
  }

  @Override
  public TodayTasksProgress countTodayTasksProgress(
      UUID userId,
      LocalDate today,
      java.time.ZoneId userZone,
      Collection<UUID> allowedWorkspaceIds) {
    if (userId == null || today == null) {
      return new TodayTasksProgress(0, 0);
    }
    if (allowedWorkspaceIds != null && allowedWorkspaceIds.isEmpty()) {
      return new TodayTasksProgress(0, 0);
    }
    List<Object[]> rows = allowedWorkspaceIds == null
        ? port.findTodayTaskProgressProjections(userId, today)
        : port.findTodayTaskProgressProjectionsByWorkspaceIds(userId, today, allowedWorkspaceIds);
    return computeTodayTasksProgress(rows, today, userZone);
  }

  private TodayTasksProgress computeTodayTasksProgress(
      List<Object[]> rows,
      LocalDate today,
      java.time.ZoneId userZone) {
    if (rows == null || rows.isEmpty()) {
      return new TodayTasksProgress(0, 0);
    }
    int total = 0;
    int completed = 0;
    for (Object[] row : rows) {
      if (row == null || row.length < 2) {
        continue;
      }
      TaskType taskType = row[0] instanceof TaskType tt ? tt : null;
      TaskStatus status = row[1] instanceof TaskStatus ts ? ts : null;
      LocalDate dueDate = row.length > 2 && row[2] instanceof LocalDate ld ? ld : null;
      if (taskType == TaskType.TODO) {
        if (!today.equals(dueDate)) {
          continue;
        }
        total += 1;
        if (status == TaskStatus.COMPLETED) {
          completed += 1;
        }
      } else if (taskType == TaskType.DAILY) {
        LocalDate startDate = row.length > 3 && row[3] instanceof LocalDate ld ? ld : null;
        if (startDate != null && today.isBefore(startDate)) {
          continue;
        }
        DailyRepeatType repeatType = row.length > 4 ? parseRepeatType(row[4]) : null;
        int repeatEvery = row.length > 5 && row[5] instanceof Number n ? n.intValue() : 1;
        EnumSet<DayOfWeek> allowedDays = row.length > 6 ? toAllowedDayOfWeekSet(row[6]) : EnumSet.noneOf(DayOfWeek.class);
        DailyRepeatMonthlyOption monthlyOption = row.length > 7 ? parseMonthlyOption(row[7]) : null;
        boolean scheduledToday = today.equals(dueDate) || Daily.isScheduledOn(
            today, startDate, repeatType, repeatEvery, allowedDays, monthlyOption);
        if (!scheduledToday) {
          continue;
        }
        total += 1;
        if (status == TaskStatus.COMPLETED) {
          LocalDateTime lastCompletedAt = row.length > 8 && row[8] instanceof LocalDateTime ldt ? ldt : null;
          if (lastCompletedAt == null) {
            completed += 1;
          } else {
            LocalDate completedLocalDate = UtcDateTimeMapper
                .toUserOffsetDateTime(lastCompletedAt, userZone)
                .toLocalDate();
            if (today.equals(completedLocalDate)) {
              completed += 1;
            }
          }
        }
      }
    }
    return new TodayTasksProgress(completed, total);
  }

  private static DailyRepeatType parseRepeatType(Object raw) {
    if (raw instanceof DailyRepeatType rt) {
      return rt;
    }
    if (raw == null) {
      return null;
    }
    try {
      return DailyRepeatType.valueOf(raw.toString().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }

  private static DailyRepeatMonthlyOption parseMonthlyOption(Object raw) {
    if (raw instanceof DailyRepeatMonthlyOption mo) {
      return mo;
    }
    if (raw == null) {
      return null;
    }
    try {
      return DailyRepeatMonthlyOption.valueOf(raw.toString().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }

  private EnumSet<DayOfWeek> toAllowedDayOfWeekSet(Object raw) {
    List<DayOfWeek> list = toDaysOfWeek(raw);
    return (list == null || list.isEmpty())
        ? EnumSet.noneOf(DayOfWeek.class)
        : EnumSet.copyOf(list);
  }

  private static TaskDifficulty parseDifficulty(Object raw) {
    if (raw instanceof TaskDifficulty diff) {
      return diff;
    }
    if (raw == null) {
      return null;
    }
    try {
      return TaskDifficulty.valueOf(raw.toString().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }

  private List<DayOfWeek> toDaysOfWeek(Object raw) {
    if (raw == null) {
      return null;
    }
    Collection<?> values;
    if (raw instanceof Collection<?> c) {
      values = c;
    } else if (raw instanceof Object[] arr) {
      values = List.of(arr);
    } else {
      return null;
    }
    return values.stream()
        .filter(Objects::nonNull)
        .map(v -> DayOfWeek.valueOf(v instanceof Enum<?> e ? e.name() : v.toString()))
        .toList();
  }

  @Override
  public Optional<Task> findById(UUID id) {
    return port.findById(id)
        .map(entity -> {
          List<ChecklistItem> checklist = entity.getTaskType() == TaskType.HABIT
              ? List.of()
              : loadChecklistsByTaskIds(List.of(entity.getId())).getOrDefault(entity.getId(), List.of());
          return taskMapper.toDomain(entity, checklist);
        });
  }

  @Override
  public List<Task> findByBoardColumnIdOrderByOrderIndexAsc(UUID boardColumnId) {
    return toDomainList(port.findByBoardColumnIdOrderByOrderIndexAsc(boardColumnId));
  }

  @Override
  public List<Task> findByBoardColumnIdInOrderByOrderIndexAsc(List<UUID> boardColumnIds) {
    if (boardColumnIds == null || boardColumnIds.isEmpty()) {
      return List.of();
    }
    return toDomainList(port.findByBoardColumnIdInOrderByOrderIndexAsc(boardColumnIds));
  }

  @Override
  public List<Task> findDashboardActiveByBoardColumnIds(
      List<UUID> boardColumnIds,
      LocalDate minDueDate,
      LocalDateTime minCompletedAt) {
    if (boardColumnIds == null || boardColumnIds.isEmpty()) {
      return List.of();
    }
    return toDomainList(port.findDashboardActiveByBoardColumnIdInOrderByOrderIndexAsc(
        boardColumnIds,
        minDueDate,
        minCompletedAt));
  }

  @Override
  public List<Task> findArchivedCompletedTodosByBoardColumnId(
      UUID boardColumnId,
      LocalDate minDueDate,
      LocalDateTime minCompletedAt) {
    if (boardColumnId == null) {
      return List.of();
    }
    return toDomainList(port.findArchivedCompletedTodosByBoardColumnId(
        boardColumnId,
        minDueDate,
        minCompletedAt));
  }

  @Override
  public List<UUID> findIdsByBoardColumnIds(Collection<UUID> boardColumnIds) {
    if (boardColumnIds == null || boardColumnIds.isEmpty()) {
      return List.of();
    }
    return port.findIdsByBoardColumnIdIn(boardColumnIds);
  }

  @Override
  public int findMaxOrderIndexByBoardColumnId(UUID boardColumnId) {
    Integer maxIndex = port.findMaxOrderIndexByBoardColumnId(boardColumnId);
    return maxIndex != null ? maxIndex : -1;
  }

  @Override
  public Optional<UUID> findBoardColumnIdById(UUID id) {
    if (id == null) {
      return Optional.empty();
    }
    return port.findBoardColumnIdById(id);
  }

  @Override
  public Optional<Integer> findOrderIndexByIdAndBoardColumnIdAndUserId(
      UUID taskId,
      UUID boardColumnId,
      UUID userId) {
    if (taskId == null || boardColumnId == null || userId == null) {
      return Optional.empty();
    }
    return port.findOrderIndexByIdAndBoardColumnIdAndUserId(taskId, boardColumnId, userId);
  }

  @Override
  public void shiftOrderIndexUpAfter(UUID boardColumnId, int afterOrderIndex) {
    if (boardColumnId == null) {
      return;
    }
    port.shiftOrderIndexUpAfter(boardColumnId, afterOrderIndex);
  }

  @Override
  public void deleteById(UUID id) {
    port.deleteById(id);
  }

  @Override
  public Optional<ChecklistItem> findChecklistItemByIdAndUserId(UUID itemId, UUID userId) {
    return checklistRepository.findByIdAndUserId(itemId, userId)
        .map(checklistMapper::toDomain);
  }

  @Override
  public ChecklistItem saveChecklistItem(ChecklistItem item) {
    int updated = checklistRepository.updateItemFields(
        item.getId(),
        item.getUserId(),
        item.getName(),
        item.isCompleted(),
        item.getOrderIndex(),
        item.isAutoCompleted());
    if (updated > 0) {
      return item;
    }

    // Inserção de novo item: usa getReferenceById para referenciar a Task sem carregá-la inteira
    TaskJpaEntity dummyTask = port.getReferenceById(item.getTaskId());
    ChecklistItemJpaEntity entity = checklistMapper.toEntity(item, dummyTask);
    ChecklistItemJpaEntity savedEntity = checklistRepository.save(entity);

    return checklistMapper.toDomain(savedEntity);
  }

  @Override
  @Transactional
  public List<ChecklistItem> saveChecklistItems(List<ChecklistItem> items) {
    if (items == null || items.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = items.stream()
        .map(ChecklistItem::getId)
        .filter(Objects::nonNull)
        .toList();
    Map<UUID, ChecklistItemJpaEntity> existingById = checklistRepository.findAllById(ids).stream()
        .collect(Collectors.toMap(ChecklistItemJpaEntity::getId, Function.identity(), (a, b) -> a));

    List<ChecklistItemJpaEntity> entities = new ArrayList<>(items.size());
    for (ChecklistItem item : items) {
      ChecklistItemJpaEntity entity = existingById.get(item.getId());
      if (entity != null) {
        checklistMapper.updateEntityFromDomain(entity, item);
      } else {
        entity = checklistMapper.toEntity(item, port.getReferenceById(item.getTaskId()));
      }
      entities.add(entity);
    }

    return checklistRepository.saveAll(entities).stream()
        .map(checklistMapper::toDomain)
        .toList();
  }

  @Override
  public void resetChecklistCompletionByTaskIds(Collection<UUID> taskIds) {
    if (taskIds == null || taskIds.isEmpty()) {
      return;
    }
    checklistRepository.resetCompletedByTaskIds(taskIds);
  }

  @Override
  public void deleteChecklistItemById(UUID itemId) {
    checklistRepository.deleteById(itemId);
  }

  @Override
  @Transactional
  public void deleteAllByBoardColumnId(UUID boardColumnId) {
    checklistRepository.deleteAllByBoardColumnId(boardColumnId);
    port.deleteAllByBoardColumnId(boardColumnId);
  }

  @Override
  @Transactional
  public void deleteAllByBoardColumnIds(List<UUID> boardColumnIds) {
    if (boardColumnIds == null || boardColumnIds.isEmpty()) {
      return;
    }
    checklistRepository.deleteAllByBoardColumnIds(boardColumnIds);
    port.deleteAllByBoardColumnIds(boardColumnIds);
  }

  @Override
  @Transactional
  public void deleteAllByUserId(UUID userId) {
    checklistRepository.deleteAllByUserId(userId);
    port.deleteAllByUserId(userId);
  }

  @Override
  @Transactional
  public void resetMetricsByUserId(UUID userId) {
    port.resetHabitMetricsByUserId(userId);
    port.resetDailyMetricsByUserId(userId);
    port.resetTaskFocusMetricsByUserId(userId);
  }
}
