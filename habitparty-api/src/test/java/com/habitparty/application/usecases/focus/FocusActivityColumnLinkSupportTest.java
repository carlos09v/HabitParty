package com.habitparty.application.usecases.focus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.exceptions.UnauthorizedException;

@ExtendWith(MockitoExtension.class)
class FocusActivityColumnLinkSupportTest {

  @Mock
  private BoardColumnRepository boardColumnPort;

  @Test
  @DisplayName("Quando requestedColumnIds é null, preserva vínculos existentes sem consultar o repositório")
  void shouldNoOpWhenRequestedColumnIdsIsNull() {
    FocusActivityColumnLinkSupport.syncLinkedColumns(
        UUID.randomUUID(), UUID.randomUUID(), null, boardColumnPort, null);

    verifyNoInteractions(boardColumnPort);
  }

  @Test
  @DisplayName("Sincroniza vínculos: desvincula removidas, vincula novas e reativa includeInFocus em coluna oculta")
  void shouldSyncLinkedAndUnlinkedColumnsAndEnableIncludeInFocus() {
    UUID userId = UUID.randomUUID();
    UUID workspaceId = UUID.randomUUID();
    UUID activityId = UUID.randomUUID();
    UUID oldColId = UUID.randomUUID();
    UUID keepColId = UUID.randomUUID();
    UUID newColId = UUID.randomUUID();

    BoardColumn oldCol = new BoardColumn(oldColId, userId, workspaceId, "Antiga", 0, "sun", true, true, activityId);
    BoardColumn keepCol = new BoardColumn(keepColId, userId, workspaceId, "Mantida", 1, "star", true, true, activityId);
    BoardColumn newCol = new BoardColumn(newColId, userId, workspaceId, "Nova", 2, "book", true, false, null);

    when(boardColumnPort.findAllByLinkedFocusActivityId(activityId)).thenReturn(List.of(oldCol, keepCol));
    when(boardColumnPort.findAllByIds(List.of(newColId))).thenReturn(Optional.of(List.of(newCol)));

    WorkspaceWriteGuard guard = mock(WorkspaceWriteGuard.class);
    List<UUID> linkedIds = FocusActivityColumnLinkSupport.syncLinkedColumns(
        userId, activityId, List.of(keepColId, newColId), boardColumnPort, guard);

    assertNull(oldCol.getLinkedFocusActivityId());
    assertEquals(activityId, keepCol.getLinkedFocusActivityId());
    assertEquals(activityId, newCol.getLinkedFocusActivityId());
    assertTrue(newCol.isIncludeInFocus());
    assertEquals(List.of(keepColId, newColId), linkedIds);

    verify(guard, times(1)).assertWorkspacesWritable(eq(userId), eq(Set.of(workspaceId)), anyString());
    verify(boardColumnPort).saveAll(List.of(oldCol, newCol));
  }

  @Test
  @DisplayName("Preserva colunas ocultas na mochila (isVisible = false) ao sincronizar listas visíveis")
  void shouldPreserveHiddenColumnsWhenSyncingVisibleColumns() {
    UUID userId = UUID.randomUUID();
    UUID workspaceId = UUID.randomUUID();
    UUID activityId = UUID.randomUUID();
    UUID hiddenColId = UUID.randomUUID();
    UUID visibleColId = UUID.randomUUID();

    BoardColumn hiddenCol = new BoardColumn(hiddenColId, userId, workspaceId, "Mochila", 4, "sun", false, true, activityId);
    BoardColumn visibleCol = new BoardColumn(visibleColId, userId, workspaceId, "Visível", 0, "book", true, true, activityId);

    when(boardColumnPort.findAllByLinkedFocusActivityId(activityId)).thenReturn(List.of(hiddenCol, visibleCol));

    List<UUID> linkedIds = FocusActivityColumnLinkSupport.syncLinkedColumns(
        userId, activityId, List.of(), boardColumnPort, null);

    assertEquals(activityId, hiddenCol.getLinkedFocusActivityId());
    assertNull(visibleCol.getLinkedFocusActivityId());
    assertEquals(List.of(), linkedIds);
    verify(boardColumnPort).saveAll(List.of(visibleCol));
  }

  @Test
  @DisplayName("Rejeita tentativa de vincular coluna pertencente a outro usuário")
  void shouldRejectForeignColumnOwnership() {
    UUID userId = UUID.randomUUID();
    UUID otherUserId = UUID.randomUUID();
    UUID activityId = UUID.randomUUID();
    UUID foreignColId = UUID.randomUUID();

    BoardColumn foreignCol = new BoardColumn(foreignColId, otherUserId, UUID.randomUUID(), "Alheia", 0, "sun", true);
    when(boardColumnPort.findAllByLinkedFocusActivityId(activityId)).thenReturn(List.of());
    when(boardColumnPort.findAllByIds(List.of(foreignColId))).thenReturn(Optional.of(List.of(foreignCol)));

    assertThrows(UnauthorizedException.class, () -> FocusActivityColumnLinkSupport.syncLinkedColumns(
        userId, activityId, List.of(foreignColId), boardColumnPort, null));

    verify(boardColumnPort, never()).saveAll(anyList());
  }
}
