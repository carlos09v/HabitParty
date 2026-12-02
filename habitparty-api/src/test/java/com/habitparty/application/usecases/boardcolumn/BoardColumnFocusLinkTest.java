package com.habitparty.application.usecases.boardcolumn;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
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
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;
import com.habitparty.core.exceptions.UnauthorizedException;

@ExtendWith(MockitoExtension.class)
class BoardColumnFocusLinkTest {

  @Mock
  private BoardColumnRepository boardColumnPort;

  @Mock
  private FocusActivityRepository focusActivityPort;

  @Mock
  private UserRepository userPort;

  private UpdateBoardColumnUseCase updateUseCase;
  private UUID userId;
  private UUID workspaceId;
  private UUID columnId;
  private UUID activityId;

  @BeforeEach
  void setUp() {
    updateUseCase = new UpdateBoardColumnUseCase(boardColumnPort);
    updateUseCase.setFocusActivityPort(focusActivityPort);
    userId = UUID.randomUUID();
    workspaceId = UUID.randomUUID();
    columnId = UUID.randomUUID();
    activityId = UUID.randomUUID();
  }

  @Test
  @DisplayName("Domínio BoardColumn: desabilitar includeInFocus remove automaticamente linkedFocusActivityId e vincular reativa includeInFocus")
  void domainUpdateFocusSettingsMaintainsInvariants() {
    BoardColumn column = new BoardColumn(columnId, userId, workspaceId, "Estudos", 0, "book", true);
    assertTrue(column.isIncludeInFocus());
    assertNull(column.getLinkedFocusActivityId());

    column.updateFocusSettings(null, activityId, false);
    assertTrue(column.isIncludeInFocus());
    assertEquals(activityId, column.getLinkedFocusActivityId());

    column.updateFocusSettings(false, null, false);
    assertFalse(column.isIncludeInFocus());
    assertNull(column.getLinkedFocusActivityId());

    column.linkFocusActivity(activityId);
    assertTrue(column.isIncludeInFocus());
    assertEquals(activityId, column.getLinkedFocusActivityId());

    column.updateFocusSettings(true, null, true);
    assertTrue(column.isIncludeInFocus());
    assertNull(column.getLinkedFocusActivityId());
  }

  @Test
  @DisplayName("UpdateBoardColumnUseCase vincula atividade do próprio usuário e limpa vínculo quando solicitado")
  void updateUseCaseLinksOwnActivityAndClearsOnRequest() {
    BoardColumn column = new BoardColumn(columnId, userId, workspaceId, "Trabalho", 0, "briefcase", true);
    FocusActivity ownActivity = new FocusActivity(
        activityId, userId, "Deep Work", "code", 0, FocusRecordType.POMO, 45, LocalDateTime.now());

    when(boardColumnPort.findById(columnId)).thenReturn(Optional.of(column));
    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(ownActivity));
    when(boardColumnPort.save(any(BoardColumn.class))).thenAnswer(inv -> inv.getArgument(0));

    BoardColumn linked = updateUseCase.execute(
        columnId,
        new UpdateBoardColumnCommand("Trabalho", "briefcase", true, activityId, false),
        userId);

    assertTrue(linked.isIncludeInFocus());
    assertEquals(activityId, linked.getLinkedFocusActivityId());

    BoardColumn unlinked = updateUseCase.execute(
        columnId,
        new UpdateBoardColumnCommand(null, null, false, null, true),
        userId);

    assertFalse(unlinked.isIncludeInFocus());
    assertNull(unlinked.getLinkedFocusActivityId());
  }

  @Test
  @DisplayName("UpdateBoardColumnUseCase rejeita atividade inexistente ou de outro usuário")
  void updateUseCaseRejectsForeignOrMissingFocusActivity() {
    BoardColumn column = new BoardColumn(columnId, userId, workspaceId, "Trabalho", 0, "briefcase", true);
    UUID otherUserId = UUID.randomUUID();
    FocusActivity foreignActivity = new FocusActivity(
        activityId, otherUserId, "Alheia", "book", 0, FocusRecordType.POMO, 25, LocalDateTime.now());

    when(boardColumnPort.findById(columnId)).thenReturn(Optional.of(column));
    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(foreignActivity));

    assertThrows(UnauthorizedException.class, () -> updateUseCase.execute(
        columnId,
        new UpdateBoardColumnCommand(null, null, true, activityId, false),
        userId));

    UUID missingId = UUID.randomUUID();
    when(focusActivityPort.findById(missingId)).thenReturn(Optional.empty());
    assertThrows(ResourceNotFoundException.class, () -> updateUseCase.execute(
        columnId,
        new UpdateBoardColumnCommand(null, null, true, missingId, false),
        userId));
  }

  @Test
  @DisplayName("UpdateBoardColumnUseCase impede usuário Free de vincular atividade pausada além do limite de 4")
  void updateUseCaseRejectsPausedFreePlanFocusActivity() {
    updateUseCase.setUserPort(userPort);
    BoardColumn column = new BoardColumn(columnId, userId, workspaceId, "Trabalho", 0, "briefcase", true);
    User freeUser = new User(
        userId, UserRole.USER, false, "Free", "freeuser", "free@hp.com", "pwd",
        BigDecimal.ZERO, BigDecimal.ZERO, LocalDate.of(1998, 1, 1), null,
        UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());

    FocusActivity a1 = new FocusActivity(UUID.randomUUID(), userId, "A1", "book", 0, FocusRecordType.POMO, 25, LocalDateTime.now());
    FocusActivity a2 = new FocusActivity(UUID.randomUUID(), userId, "A2", "book", 1, FocusRecordType.POMO, 25, LocalDateTime.now());
    FocusActivity a3 = new FocusActivity(UUID.randomUUID(), userId, "A3", "book", 2, FocusRecordType.POMO, 25, LocalDateTime.now());
    FocusActivity a4 = new FocusActivity(UUID.randomUUID(), userId, "A4", "book", 3, FocusRecordType.POMO, 25, LocalDateTime.now());
    FocusActivity lockedActivity = new FocusActivity(activityId, userId, "Pausada", "code", 4, FocusRecordType.POMO, 45, LocalDateTime.now());

    when(boardColumnPort.findById(columnId)).thenReturn(Optional.of(column));
    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(lockedActivity));
    when(userPort.findById(userId)).thenReturn(Optional.of(freeUser));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(a1, a2, a3, a4, lockedActivity));

    assertThrows(LimitExceededException.class, () -> updateUseCase.execute(
        columnId,
        new UpdateBoardColumnCommand(null, null, true, activityId, false),
        userId));
  }
}
