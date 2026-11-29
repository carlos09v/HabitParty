package com.habitparty.application.usecases.boardcolumn;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

@ExtendWith(MockitoExtension.class)
class CreateBoardColumnUseCaseTest {

  @Mock
  private WorkspaceRepository workspacePort;

  @Mock
  private BoardColumnRepository port;

  @Mock
  private UserRepository userPort;

  private CreateBoardColumnUseCase useCase;

  private UUID userId;
  private UUID workspaceId;
  private Workspace workspace;
  private User freeUser;

  @BeforeEach
  void setUp() {
    useCase = new CreateBoardColumnUseCase(workspacePort, port, userPort);
    useCase.setWorkspaceWriteGuard(new WorkspaceWriteGuard(workspacePort, userPort, port));

    userId = UUID.randomUUID();
    workspaceId = UUID.randomUUID();
    workspace = new Workspace(workspaceId, userId, "Principal");
    freeUser = new User(
        userId,
        UserRole.USER,
        false,
        "Free",
        "free",
        "free@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        1,
        0,
        LocalDateTime.now());
  }

  private void stubCommonWorkspace(int currentCount, int maxOrderIndex) {
    when(workspacePort.findById(workspaceId)).thenReturn(Optional.of(workspace));
    when(userPort.findById(userId)).thenReturn(Optional.of(freeUser));
    when(workspacePort.findAllByUserId(userId)).thenReturn(List.of(workspace));
    when(port.countByWorkspaceId(workspaceId)).thenReturn(currentCount);
    when(port.getMaxOrderIndex(workspaceId)).thenReturn(maxOrderIndex);
    when(port.save(any(BoardColumn.class))).thenAnswer(inv -> inv.getArgument(0));
  }

  @Test
  @DisplayName("Insere coluna na posição intermediária deslocando colunas seguintes")
  void insertsColumnAtMiddlePositionAndShiftsFollowingColumns() {
    BoardColumn col0 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "A", 0, "sun", true);
    BoardColumn col1 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "B", 1, "moon", true);

    stubCommonWorkspace(2, 1);
    when(port.findAllByWorkspaceId(workspaceId)).thenReturn(List.of(col0, col1));

    BoardColumn created = useCase.execute(
        new CreateBoardColumnCommand(workspaceId, "Nova", "star", 1),
        userId);

    assertEquals(1, created.getOrderIndex());
    assertTrue(created.isVisible());
    assertEquals(0, col0.getOrderIndex());
    assertEquals(2, col1.getOrderIndex());
    verify(port).reorderAll(List.of(col0, col1));
    verify(port).save(any(BoardColumn.class));
  }

  @Test
  @DisplayName("Inserir à direita da última coluna com gaps no banco coloca no fim sem inverter ordem")
  void insertsAfterLastColumnEvenWhenDatabaseHasOrderIndexGaps() {
    BoardColumn col0 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "A", 0, "sun", true);
    BoardColumn col1 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "B", 5, "moon", true);

    stubCommonWorkspace(2, 5);
    when(port.findAllByWorkspaceId(workspaceId)).thenReturn(List.of(col0, col1));

    BoardColumn created = useCase.execute(
        new CreateBoardColumnCommand(workspaceId, "Direita", "star", 2),
        userId);

    assertEquals(6, created.getOrderIndex());
    assertEquals(0, col0.getOrderIndex());
    assertEquals(5, col1.getOrderIndex());
    verify(port, never()).reorderAll(any());
    verify(port).save(any(BoardColumn.class));
  }

  @Test
  @DisplayName("Inserir no meio quando há gaps no banco normaliza índices existentes ao redor da nova coluna")
  void normalizesExistingIndicesWhenInsertingInMiddleWithGaps() {
    BoardColumn col0 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "A", 0, "sun", true);
    BoardColumn col1 = new BoardColumn(UUID.randomUUID(), userId, workspaceId, "B", 5, "moon", true);

    stubCommonWorkspace(2, 5);
    when(port.findAllByWorkspaceId(workspaceId)).thenReturn(List.of(col0, col1));

    BoardColumn created = useCase.execute(
        new CreateBoardColumnCommand(workspaceId, "Meio", "star", 1),
        userId);

    assertEquals(1, created.getOrderIndex());
    assertEquals(0, col0.getOrderIndex());
    assertEquals(2, col1.getOrderIndex());
    verify(port).reorderAll(List.of(col0, col1));
    verify(port).save(any(BoardColumn.class));
  }
}
