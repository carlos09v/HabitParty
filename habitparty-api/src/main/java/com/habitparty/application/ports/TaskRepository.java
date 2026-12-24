package com.habitparty.application.ports;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.habitparty.application.ports.projections.DashboardTaskDTO;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.application.ports.projections.TaskSearchWorkspaceCountDTO;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Task;

public interface TaskRepository {
  // Salva ou atualiza uma Task (seja Habit, Daily ou Todo)
  // O Checklist interno é salvo automaticamente por cascata!
  Task save(Task task);

  // O MOTOR DO DRAG-AND-DROP: Salva várias tarefas de uma vez
  void saveAll(List<Task> tasks);

  Optional<Task> findById(UUID id);

  default Optional<List<Task>> findAllByIds(Collection<UUID> ids) {
    return Optional.empty();
  }

  // Busca todas as tarefas de uma coluna do Kanban, já ordenadas para a tela!
  List<Task> findByBoardColumnIdOrderByOrderIndexAsc(UUID boardColumnId);

  // Busca em lote todas as tarefas de múltiplas colunas (elimina N+1)
  List<Task> findByBoardColumnIdInOrderByOrderIndexAsc(List<UUID> boardColumnIds);

  // Busca em lote para o Dashboard excluindo TODOs concluídos fora da janela recente
  default List<Task> findDashboardActiveByBoardColumnIds(
      List<UUID> boardColumnIds,
      LocalDate minDueDate,
      LocalDateTime minCompletedAt) {
    return findByBoardColumnIdInOrderByOrderIndexAsc(boardColumnIds);
  }

  // Busca sob demanda apenas os TODOs concluídos arquivados (fora da janela recente) de uma coluna
  default List<Task> findArchivedCompletedTodosByBoardColumnId(
      UUID boardColumnId,
      LocalDate minDueDate,
      LocalDateTime minCompletedAt) {
    return List.of();
  }

  default List<Task> findRecurringTasksByUserIds(Collection<UUID> userIds) {
    return List.of();
  }

  default Optional<List<Task>> findRecurringTasksLightweightByUserIds(Collection<UUID> userIds) {
    return Optional.empty();
  }

  default List<Task> findOverdueHardcoreTodosByUserIds(Collection<UUID> userIds, LocalDate maxDueDate) {
    return List.of();
  }

  List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today);

  default List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today, int limit) {
    return findPendingEmailReminders(now, today, 0, limit);
  }

  default List<Task> findPendingEmailReminders(LocalDateTime now, LocalDate today, int page, int size) {
    List<Task> all = findPendingEmailReminders(now, today);
    if (all == null || size <= 0 || page < 0) {
      return List.of();
    }
    int fromIndex = page * size;
    if (fromIndex >= all.size()) {
      return List.of();
    }
    return all.subList(fromIndex, Math.min(all.size(), fromIndex + size));
  }

  long countActiveEmailRemindersByUserId(UUID userId);

  Map<UUID, Long> countActiveEmailRemindersByUserIds(Collection<UUID> userIds);

  // Para quando a coluna estiver vazia e a primeira task precisar do index 0
  int findMaxOrderIndexByBoardColumnId(UUID boardColumnId);

  default Optional<UUID> findBoardColumnIdById(UUID taskId) {
    return findById(taskId).map(Task::getBoardColumnId);
  }

  default Optional<Integer> findOrderIndexByIdAndBoardColumnIdAndUserId(
      UUID taskId,
      UUID boardColumnId,
      UUID userId) {
    return findById(taskId)
        .filter(t -> t.getUserId().equals(userId) && t.getBoardColumnId().equals(boardColumnId))
        .map(Task::getOrderIndex);
  }

  default void shiftOrderIndexUpAfter(UUID boardColumnId, int afterOrderIndex) {
    List<Task> columnTasks = findByBoardColumnIdOrderByOrderIndexAsc(boardColumnId);
    List<Task> shiftedTasks = new java.util.ArrayList<>();
    for (Task colTask : columnTasks) {
      if (colTask.getOrderIndex() > afterOrderIndex) {
        colTask.moveTo(boardColumnId, colTask.getOrderIndex() + 1);
        shiftedTasks.add(colTask);
      }
    }
    if (!shiftedTasks.isEmpty()) {
      saveAll(shiftedTasks);
    }
  }

  void deleteById(UUID id);

  default List<UUID> findIdsByBoardColumnIds(Collection<UUID> boardColumnIds) {
    return List.of();
  }

  // Cascata do boardColumn
  void deleteAllByBoardColumnId(UUID boardColumnId);

  void deleteAllByBoardColumnIds(List<UUID> boardColumnIds);

  void deleteAllByUserId(UUID userId);

  void resetMetricsByUserId(UUID userId);

  Page<DashboardTaskDTO> findDashboardTasks(UUID workspaceId, String filter, LocalDate today, Pageable pageable);

  // Busca textual (nome/descrição) agregada por workspace, em todos os workspaces do usuário
  List<TaskSearchWorkspaceCountDTO> countMatchingTasksByWorkspace(UUID userId, String query);

  // Busca enxuta para o seletor de vínculo no Palco de Foco (/focus)
  default List<FocusableTaskDTO> findFocusableTasksByWorkspaceIds(UUID userId, Collection<UUID> workspaceIds) {
    return List.of();
  }

  default List<FocusableTaskDTO> findFocusableTasksByWorkspaceIds(
      UUID userId,
      Collection<UUID> workspaceIds,
      LocalDate referenceDate) {
    return findFocusableTasksByWorkspaceIds(userId, workspaceIds);
  }

  record TodayTasksProgress(int completed, int total) {}

  default TodayTasksProgress countTodayTasksProgress(UUID userId, LocalDate today, java.time.ZoneId userZone) {
    return new TodayTasksProgress(0, 0);
  }

  default TodayTasksProgress countTodayTasksProgress(
      UUID userId,
      LocalDate today,
      java.time.ZoneId userZone,
      Collection<UUID> allowedWorkspaceIds) {
    if (allowedWorkspaceIds != null && allowedWorkspaceIds.isEmpty()) {
      return new TodayTasksProgress(0, 0);
    }
    return countTodayTasksProgress(userId, today, userZone);
  }

  // ChecklistItem
  Optional<ChecklistItem> findChecklistItemByIdAndUserId(UUID itemId, UUID userId);
  ChecklistItem saveChecklistItem(ChecklistItem item);
  default List<ChecklistItem> saveChecklistItems(List<ChecklistItem> items) {
    if (items == null || items.isEmpty()) {
      return List.of();
    }
    return items.stream().map(this::saveChecklistItem).toList();
  }
  default void resetChecklistCompletionByTaskIds(Collection<UUID> taskIds) {
  }
  void deleteChecklistItemById(UUID itemId);
}
