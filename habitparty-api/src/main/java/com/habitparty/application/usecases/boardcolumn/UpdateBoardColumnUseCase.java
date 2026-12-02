package com.habitparty.application.usecases.boardcolumn;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.focus.FocusRecordSupport;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class UpdateBoardColumnUseCase {
  private final BoardColumnRepository port;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private FocusActivityRepository focusActivityPort;
  private UserRepository userPort;

  public UpdateBoardColumnUseCase(BoardColumnRepository port) {
    this.port = port;
  }

  @Autowired
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  @Autowired(required = false)
  public void setFocusActivityPort(FocusActivityRepository focusActivityPort) {
    this.focusActivityPort = focusActivityPort;
  }

  @Autowired(required = false)
  public void setUserPort(UserRepository userPort) {
    this.userPort = userPort;
  }

  public BoardColumn execute(UUID boardColumnId, UpdateBoardColumnCommand command, UUID userIdLogado) {
    BoardColumn boardColumn = port.findById(boardColumnId)
      .orElseThrow(() -> new ResourceNotFoundException("Coluna não encontrada!"));

    boardColumn.validateOwnership(userIdLogado);
    if (workspaceWriteGuard != null) {
      workspaceWriteGuard.assertWorkspaceWritable(
          boardColumn.getWorkspaceId(),
          userIdLogado,
          "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para editar listas nele!");
    }

    if (command.linkedFocusActivityId() != null
        && !Boolean.TRUE.equals(command.clearLinkedFocusActivity())
        && !Boolean.FALSE.equals(command.includeInFocus())
        && focusActivityPort != null) {
      FocusActivity activity = focusActivityPort.findById(command.linkedFocusActivityId())
          .orElseThrow(() -> new ResourceNotFoundException("Atividade de foco não encontrada."));
      activity.validateOwnership(userIdLogado);
      if (userPort != null
          && !command.linkedFocusActivityId().equals(boardColumn.getLinkedFocusActivityId())) {
        User user = userPort.findById(userIdLogado)
            .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));
        FocusRecordSupport.validateFreePlanActivityAccess(
            userIdLogado,
            command.linkedFocusActivityId(),
            user,
            focusActivityPort);
      }
    }

    boardColumn.updateDetails(command.name(), command.icon());
    boardColumn.updateFocusSettings(
        command.includeInFocus(),
        command.linkedFocusActivityId(),
        Boolean.TRUE.equals(command.clearLinkedFocusActivity()));

    return port.save(boardColumn);
  }

  public BoardColumn execute(UUID boardColumnId, UUID userIdLogado, String name, String icon) {
    return execute(boardColumnId, new UpdateBoardColumnCommand(name, icon), userIdLogado);
  }
}
