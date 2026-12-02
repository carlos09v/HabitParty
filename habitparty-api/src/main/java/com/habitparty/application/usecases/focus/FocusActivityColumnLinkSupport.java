package com.habitparty.application.usecases.focus;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.exceptions.ResourceNotFoundException;

/**
 * Sincroniza de forma atômica quais listas (colunas do Kanban) estão vinculadas a uma atividade de foco.
 * Quando {@code requestedColumnIds} é {@code null}, preserva os vínculos existentes sem modificá-los.
 */
final class FocusActivityColumnLinkSupport {
  private static final String READ_ONLY_WORKSPACE_MESSAGE =
      "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). "
          + "Faça upgrade para Premium para alterar vínculos nele!";

  private FocusActivityColumnLinkSupport() {}

  static List<UUID> resolveActiveLinkedColumnIds(
      UUID userId,
      UUID activityId,
      BoardColumnRepository boardColumnPort) {
    if (userId == null || activityId == null || boardColumnPort == null) {
      return List.of();
    }
    return boardColumnPort.findAllByLinkedFocusActivityId(activityId).stream()
        .filter(col -> userId.equals(col.getUserId()) && col.isVisible() && col.isIncludeInFocus())
        .map(BoardColumn::getId)
        .filter(Objects::nonNull)
        .toList();
  }

  static List<UUID> syncLinkedColumns(
      UUID userId,
      UUID activityId,
      List<UUID> requestedColumnIds,
      BoardColumnRepository boardColumnPort,
      WorkspaceWriteGuard workspaceWriteGuard) {
    if (requestedColumnIds == null || boardColumnPort == null) {
      return List.of();
    }

    Set<UUID> targetIds = requestedColumnIds.stream()
        .filter(Objects::nonNull)
        .collect(Collectors.toCollection(LinkedHashSet::new));

    List<BoardColumn> currentlyLinked = boardColumnPort.findAllByLinkedFocusActivityId(activityId);
    Map<UUID, BoardColumn> currentlyLinkedById = currentlyLinked.stream()
        .collect(Collectors.toMap(BoardColumn::getId, Function.identity(), (a, b) -> a));

    List<BoardColumn> columnsToUnlink = new ArrayList<>();
    List<BoardColumn> columnsToKeep = new ArrayList<>();
    for (BoardColumn existing : currentlyLinked) {
      if (!userId.equals(existing.getUserId())) {
        continue;
      }
      // Preserva colunas guardadas na mochila (isVisible = false) para não desfazer vínculos silenciosamente
      if (!existing.isVisible()) {
        continue;
      }
      if (!targetIds.contains(existing.getId())) {
        columnsToUnlink.add(existing);
      } else {
        columnsToKeep.add(existing);
      }
    }

    List<UUID> idsToLoad = targetIds.stream()
        .filter(id -> !currentlyLinkedById.containsKey(id))
        .toList();

    List<BoardColumn> columnsToLink = new ArrayList<>();
    if (!idsToLoad.isEmpty()) {
      Map<UUID, BoardColumn> loadedById = boardColumnPort.findAllByIds(idsToLoad)
          .orElseGet(() -> idsToLoad.stream()
              .map(boardColumnPort::findById)
              .flatMap(java.util.Optional::stream)
              .toList())
          .stream()
          .collect(Collectors.toMap(BoardColumn::getId, Function.identity(), (a, b) -> a));

      for (UUID colId : idsToLoad) {
        BoardColumn col = loadedById.get(colId);
        if (col == null) {
          throw new ResourceNotFoundException("Coluna não encontrada!");
        }
        col.validateOwnership(userId);
        columnsToLink.add(col);
      }
    }

    // Validação em lote de workspaces graváveis (evita N+1 no WorkspaceWriteGuard)
    if (workspaceWriteGuard != null && (!columnsToUnlink.isEmpty() || !columnsToLink.isEmpty())) {
      Set<UUID> affectedWorkspaceIds = new LinkedHashSet<>();
      for (BoardColumn col : columnsToUnlink) {
        if (col.getWorkspaceId() != null) {
          affectedWorkspaceIds.add(col.getWorkspaceId());
        }
      }
      for (BoardColumn col : columnsToLink) {
        if (col.getWorkspaceId() != null) {
          affectedWorkspaceIds.add(col.getWorkspaceId());
        }
      }
      workspaceWriteGuard.assertWorkspacesWritable(userId, affectedWorkspaceIds, READ_ONLY_WORKSPACE_MESSAGE);
    }

    List<BoardColumn> changedColumns = new ArrayList<>(columnsToUnlink.size() + columnsToLink.size());
    for (BoardColumn existing : columnsToUnlink) {
      existing.unlinkFocusActivity();
      changedColumns.add(existing);
    }
    for (BoardColumn col : columnsToLink) {
      col.linkFocusActivity(activityId);
      changedColumns.add(col);
    }

    if (!changedColumns.isEmpty()) {
      boardColumnPort.saveAll(changedColumns);
    }

    List<UUID> finalLinkedIds = new ArrayList<>(columnsToKeep.size() + columnsToLink.size());
    for (BoardColumn kept : columnsToKeep) {
      if (kept.isVisible() && kept.isIncludeInFocus() && kept.getId() != null) {
        finalLinkedIds.add(kept.getId());
      }
    }
    for (BoardColumn linked : columnsToLink) {
      if (linked.isVisible() && linked.isIncludeInFocus() && linked.getId() != null) {
        finalLinkedIds.add(linked.getId());
      }
    }
    return List.copyOf(finalLinkedIds);
  }
}
