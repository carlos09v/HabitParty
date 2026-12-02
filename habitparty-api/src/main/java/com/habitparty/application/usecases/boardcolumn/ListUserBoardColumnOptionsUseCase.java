package com.habitparty.application.usecases.boardcolumn;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ListUserBoardColumnOptionsUseCase {
  public record ColumnOption(
      UUID id,
      UUID workspaceId,
      String workspaceName,
      String name,
      String icon,
      int orderIndex,
      boolean isVisible,
      boolean includeInFocus,
      UUID linkedFocusActivityId,
      boolean isReadOnly
  ) {}

  private final UserRepository userRepository;
  private final WorkspaceRepository workspaceRepository;
  private final BoardColumnRepository boardColumnRepository;

  public ListUserBoardColumnOptionsUseCase(
      UserRepository userRepository,
      WorkspaceRepository workspaceRepository,
      BoardColumnRepository boardColumnRepository) {
    this.userRepository = userRepository;
    this.workspaceRepository = workspaceRepository;
    this.boardColumnRepository = boardColumnRepository;
  }

  @Transactional(readOnly = true)
  public List<ColumnOption> execute(UUID userId) {
    User user = userRepository.findById(userId)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));
    List<Workspace> workspaces = workspaceRepository.findAllByUserId(userId);
    if (workspaces == null || workspaces.isEmpty()) {
      return List.of();
    }

    Set<UUID> writableWorkspaceIds = (user.isPremium()
        ? workspaces.stream()
        : workspaces.stream().limit(WorkspaceWriteGuard.FREE_ACTIVE_WORKSPACE_LIMIT))
        .map(Workspace::getId)
        .filter(id -> id != null)
        .collect(Collectors.toSet());

    List<UUID> workspaceIds = workspaces.stream()
        .map(Workspace::getId)
        .filter(id -> id != null)
        .toList();

    List<BoardColumn> allColumns = boardColumnRepository.findAllByWorkspaceIds(workspaceIds);
    Map<UUID, List<BoardColumn>> columnsByWorkspace = allColumns.stream()
        .collect(Collectors.groupingBy(BoardColumn::getWorkspaceId));

    List<ColumnOption> options = new ArrayList<>();
    for (Workspace workspace : workspaces) {
      boolean isReadOnly = !writableWorkspaceIds.contains(workspace.getId());
      List<BoardColumn> workspaceColumns = columnsByWorkspace.getOrDefault(workspace.getId(), List.of());
      for (BoardColumn col : workspaceColumns) {
        options.add(new ColumnOption(
            col.getId(),
            workspace.getId(),
            workspace.getName(),
            col.getName(),
            col.getIcon().orElse(null),
            col.getOrderIndex(),
            col.isVisible(),
            col.isIncludeInFocus(),
            col.getLinkedFocusActivityId(),
            isReadOnly
        ));
      }
    }

    return options;
  }
}
