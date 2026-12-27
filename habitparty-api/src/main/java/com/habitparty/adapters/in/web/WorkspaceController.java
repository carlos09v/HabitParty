package com.habitparty.adapters.in.web;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.WorkspaceApi;
import com.habitparty.adapters.in.web.dtos.request.CreateWorkspaceDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateWorkspaceDTO;
import com.habitparty.adapters.in.web.dtos.response.WorkspaceResponseDTO;
import com.habitparty.application.ports.projections.TaskFocusSnapshot;
import com.habitparty.application.usecases.task.DailyCompletionHistoryResolver;
import com.habitparty.application.usecases.task.DailyResetUseCase;
import com.habitparty.application.usecases.task.TaskEconomyContextResolver;
import com.habitparty.application.usecases.task.TaskEconomyContextResolver.EconomyContext;
import com.habitparty.application.usecases.task.TaskFocusSnapshotResolver;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.application.usecases.workspace.CreateWorkspaceUseCase;
import com.habitparty.application.usecases.workspace.DeleteWorkspaceUseCase;
import com.habitparty.application.usecases.workspace.GetAllWorkspacesBoardsUseCase;
import com.habitparty.application.usecases.workspace.GetFullKanbanBoardUseCase;
import com.habitparty.application.usecases.workspace.ListUserWorkspacesUseCase;
import com.habitparty.application.usecases.workspace.UpdateWorkspaceUseCase;
import com.habitparty.core.domain.entities.Workspace;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class WorkspaceController implements WorkspaceApi {
  private final CreateWorkspaceUseCase createWorkspaceUseCase;
  private final DeleteWorkspaceUseCase deleteWorkspaceUseCase;
  private final ListUserWorkspacesUseCase listUserWorkspacesUseCase;
  private final UpdateWorkspaceUseCase updateWorkspaceUseCase;
  private final GetFullKanbanBoardUseCase getFullKanbanBoardUseCase;
  private final GetAllWorkspacesBoardsUseCase getAllWorkspacesBoardsUseCase;
  private final UserTimeResolver userTimeResolver;
  private DailyResetUseCase dailyResetUseCase;
  private DailyCompletionHistoryResolver dailyCompletionHistoryResolver;
  private TaskFocusSnapshotResolver taskFocusSnapshotResolver;
  private TaskEconomyContextResolver taskEconomyContextResolver;

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  public void setDailyResetUseCase(DailyResetUseCase dailyResetUseCase) {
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

  @Override
  public ResponseEntity<WorkspaceResponseDTO> createWorkspace(
      CreateWorkspaceDTO requestDTO,
      UUID userId) {
    var command = new com.habitparty.application.usecases.workspace.CreateWorkspaceCommand(requestDTO.name());
    Workspace createdWorkspace = createWorkspaceUseCase.execute(command, userId);

    return ResponseEntity.status(HttpStatus.CREATED).body(WorkspaceResponseDTO.fromDomain(createdWorkspace));
  }

  @Override
  public ResponseEntity<Void> deleteWorkspace(
      UUID id,
      UUID userId) {
    deleteWorkspaceUseCase.execute(id, userId);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<List<WorkspaceResponseDTO>> getWorkspaceListByUserId(
      UUID userId) {
    List<Workspace> workspaces = listUserWorkspacesUseCase.execute(userId);

    List<WorkspaceResponseDTO> responseList = workspaces.stream()
        .map(WorkspaceResponseDTO::fromDomain)
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<WorkspaceResponseDTO> update(
      UUID workspaceId,
      UpdateWorkspaceDTO dto,
      UUID userId) {
    var command = new com.habitparty.application.usecases.workspace.UpdateWorkspaceCommand(dto.name());
    Workspace updatedWorkspace = updateWorkspaceUseCase.execute(workspaceId, command, userId);

    return ResponseEntity.ok(WorkspaceResponseDTO.fromDomain(updatedWorkspace));
  }

  @Override
  public ResponseEntity<WorkspaceResponseDTO> getFullKanbanBoard(
      UUID workspaceId,
      boolean excludeArchivedCompleted,
      boolean includeHidden,
      UUID userId) {
    resetUserIfDue(userId);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate today = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    var kanbanBoard = getFullKanbanBoardUseCase.execute(
        workspaceId, userId, excludeArchivedCompleted, includeHidden, today);
    Map<UUID, List<LocalDate>> recentDailyDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForBoard(userId, kanbanBoard, today, userZone)
        : Map.of();
    Map<UUID, TaskFocusSnapshot> focusSnapshots = taskFocusSnapshotResolver != null
        ? taskFocusSnapshotResolver.resolveForBoard(userId, kanbanBoard, today, userZone)
        : Map.of();
    EconomyContext economyContext = taskEconomyContextResolver != null
        ? taskEconomyContextResolver.resolveForBoard(userId, kanbanBoard, today, userZone)
        : EconomyContext.EMPTY;
    return ResponseEntity.ok(WorkspaceResponseDTO.fromKanbanBoard(
        kanbanBoard, today, userZone, recentDailyDates, focusSnapshots, economyContext));
  }

  @Override
  public ResponseEntity<List<WorkspaceResponseDTO>> getAllWorkspacesBoards(
      boolean excludeArchivedCompleted,
      UUID userId) {
    resetUserIfDue(userId);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate today = LocalDate.now(userTimeResolver.clock().withZone(userZone));
    var boards = getAllWorkspacesBoardsUseCase.execute(userId, excludeArchivedCompleted, today);
    Map<UUID, List<LocalDate>> recentDailyDates = dailyCompletionHistoryResolver != null
        ? dailyCompletionHistoryResolver.resolveForBoards(userId, boards, today, userZone)
        : Map.of();
    Map<UUID, TaskFocusSnapshot> focusSnapshots = taskFocusSnapshotResolver != null
        ? taskFocusSnapshotResolver.resolveForBoards(userId, boards, today, userZone)
        : Map.of();
    EconomyContext economyContext = taskEconomyContextResolver != null
        ? taskEconomyContextResolver.resolveForBoards(userId, boards, today, userZone)
        : EconomyContext.EMPTY;
    return ResponseEntity.ok(boards.stream()
        .map(board -> WorkspaceResponseDTO.fromKanbanBoard(
            board, today, userZone, recentDailyDates, focusSnapshots, economyContext))
        .toList());
  }

  private void resetUserIfDue(UUID userId) {
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }
  }
}
