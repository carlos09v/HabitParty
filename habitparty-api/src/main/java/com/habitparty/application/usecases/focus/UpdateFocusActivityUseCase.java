package com.habitparty.application.usecases.focus;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class UpdateFocusActivityUseCase {
  private final FocusActivityRepository port;
  private BoardColumnRepository boardColumnPort;
  private WorkspaceWriteGuard workspaceWriteGuard;

  public UpdateFocusActivityUseCase(FocusActivityRepository port) {
    this.port = port;
  }

  @Autowired(required = false)
  public void setBoardColumnPort(BoardColumnRepository boardColumnPort) {
    this.boardColumnPort = boardColumnPort;
  }

  @Autowired(required = false)
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  public FocusActivity execute(UUID userIdLogado, UUID activityId, UpdateFocusActivityCommand command) {
    return executeWithLinks(userIdLogado, activityId, command).activity();
  }

  public FocusActivityWithLinks executeWithLinks(
      UUID userIdLogado,
      UUID activityId,
      UpdateFocusActivityCommand command) {
    FocusActivity activity = port.findById(activityId)
        .orElseThrow(() -> new ResourceNotFoundException("Atividade de foco não encontrada."));
    activity.validateOwnership(userIdLogado);

    activity.updateDetails(command.name(), command.icon(), command.recordType(), command.pomoTimeMinutes());

    FocusActivity saved = port.save(activity);
    java.util.List<UUID> linkedColumnIds = command.linkedColumnIds() != null
        ? FocusActivityColumnLinkSupport.syncLinkedColumns(
            userIdLogado,
            saved.getId(),
            command.linkedColumnIds(),
            boardColumnPort,
            workspaceWriteGuard)
        : FocusActivityColumnLinkSupport.resolveActiveLinkedColumnIds(
            userIdLogado,
            saved.getId(),
            boardColumnPort);
    return new FocusActivityWithLinks(saved, linkedColumnIds);
  }
}
