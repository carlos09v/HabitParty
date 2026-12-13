package com.habitparty.application.usecases.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.FocusRecordRepository.TaskRecentFocusMeta;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

@ExtendWith(MockitoExtension.class)
class ListFocusableTasksUseCaseTest {

  @Mock
  private UserRepository userRepository;

  @Mock
  private WorkspaceRepository workspaceRepository;

  @Mock
  private TaskRepository taskRepository;

  @Mock
  private FocusRecordRepository focusRecordRepository;

  private User createUser(UUID id, boolean isPremium) {
    return new User(
        id, UserRole.USER, isPremium, "User", "user", "user@hp.com", "pwd",
        BigDecimal.ZERO, BigDecimal.ZERO, LocalDate.of(1995, 1, 1), null,
        UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
  }

  @Test
  @DisplayName("Plano Free deve consultar tarefas focáveis apenas dos 2 primeiros workspaces ativos")
  void shouldLimitWorkspacesForFreeUsers() {
    UUID userId = UUID.randomUUID();
    UUID ws1 = UUID.randomUUID();
    UUID ws2 = UUID.randomUUID();
    UUID ws3 = UUID.randomUUID();

    when(userRepository.findById(userId)).thenReturn(Optional.of(createUser(userId, false)));
    when(workspaceRepository.findAllByUserId(userId)).thenReturn(List.of(
        new Workspace(ws1, userId, "W1"),
        new Workspace(ws2, userId, "W2"),
        new Workspace(ws3, userId, "W3")
    ));
    List<FocusableTaskDTO> expected = List.of(
        new FocusableTaskDTO(UUID.randomUUID(), "Estudar", "daily", "Hoje", "W1", 25, 1, false)
    );
    when(taskRepository.findFocusableTasksByWorkspaceIds(eq(userId), eq(List.of(ws1, ws2)), any(LocalDate.class)))
        .thenReturn(expected);

    ListFocusableTasksUseCase useCase = new ListFocusableTasksUseCase(userRepository, workspaceRepository, taskRepository);
    var actual = useCase.execute(userId);

    assertEquals(expected, actual);
    verify(taskRepository).findFocusableTasksByWorkspaceIds(eq(userId), eq(List.of(ws1, ws2)), any(LocalDate.class));
  }

  @Test
  @DisplayName("Plano Premium deve incluir todos os workspaces e retornar vazio sem consultar tasks se não houver workspaces")
  void shouldIncludeAllWorkspacesForPremiumAndReturnEmptyWhenNoneExist() {
    UUID userId = UUID.randomUUID();
    UUID ws1 = UUID.randomUUID();
    UUID ws2 = UUID.randomUUID();
    UUID ws3 = UUID.randomUUID();

    when(userRepository.findById(userId)).thenReturn(Optional.of(createUser(userId, true)));
    when(workspaceRepository.findAllByUserId(userId)).thenReturn(List.of(
        new Workspace(ws1, userId, "W1"),
        new Workspace(ws2, userId, "W2"),
        new Workspace(ws3, userId, "W3")
    ));

    ListFocusableTasksUseCase useCase = new ListFocusableTasksUseCase(userRepository, workspaceRepository, taskRepository);
    useCase.execute(userId);
    verify(taskRepository).findFocusableTasksByWorkspaceIds(eq(userId), eq(List.of(ws1, ws2, ws3)), any(LocalDate.class));

    UUID userWithoutWs = UUID.randomUUID();
    when(userRepository.findById(userWithoutWs)).thenReturn(Optional.of(createUser(userWithoutWs, false)));
    when(workspaceRepository.findAllByUserId(userWithoutWs)).thenReturn(List.of());
    assertTrue(useCase.execute(userWithoutWs).isEmpty());
    verifyNoMoreInteractions(taskRepository);
  }

  @Test
  @DisplayName("Enriquece tarefas focáveis com dueToday, overdue e último foco recente por atividade")
  void shouldEnrichFocusableTasksWithDueFlagsAndRecentFocusMeta() {
    UUID userId = UUID.randomUUID();
    UUID wsId = UUID.randomUUID();
    UUID colId = UUID.randomUUID();
    UUID activityId = UUID.randomUUID();
    UUID secondActivityId = UUID.randomUUID();
    UUID overdueTaskId = UUID.randomUUID();
    UUID todayTaskId = UUID.randomUUID();

    User user = createUser(userId, true);
    user.setTimezone("America/Sao_Paulo");

    Clock fixedClock = Clock.fixed(
        Instant.parse("2026-12-02T15:00:00Z"),
        ZoneId.of("UTC"));

    FocusableTaskDTO overdueRaw = new FocusableTaskDTO(
        overdueTaskId, "Entregar relatório", "todo", "Trabalho", "W1",
        30, 1, false, colId, wsId, activityId,
        LocalDate.of(2026, 12, 1), false, false, null, null, null, 0, "HARD", 4);
    FocusableTaskDTO todayRaw = new FocusableTaskDTO(
        todayTaskId, "Praticar inglês", "daily", "Estudos", "W1",
        15, 1, false, colId, wsId, null,
        LocalDate.of(2026, 12, 2), false, false, null, null, null, 0, "MEDIUM", 1);

    LocalDateTime recentEnd = LocalDateTime.of(2026, 12, 2, 11, 30);
    LocalDateTime earlierEnd = LocalDateTime.of(2026, 12, 1, 18, 0);

    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(workspaceRepository.findAllByUserId(userId)).thenReturn(List.of(new Workspace(wsId, userId, "W1")));
    when(taskRepository.findFocusableTasksByWorkspaceIds(userId, List.of(wsId), LocalDate.of(2026, 12, 2)))
        .thenReturn(List.of(overdueRaw, todayRaw));
    when(focusRecordRepository.sumProductiveFocusMinutesByTaskOnDate(
        userId, LocalDate.of(2026, 12, 2), ZoneId.of("America/Sao_Paulo")))
        .thenReturn(Map.of(todayTaskId, 45, overdueTaskId, 30));
    when(focusRecordRepository.findRecentFocusMetaByUserIdAndTaskIds(userId, List.of(overdueTaskId, todayTaskId)))
        .thenReturn(List.of(
            new TaskRecentFocusMeta(overdueTaskId, secondActivityId, earlierEnd),
            new TaskRecentFocusMeta(overdueTaskId, activityId, recentEnd)));

    ListFocusableTasksUseCase useCase = new ListFocusableTasksUseCase(userRepository, workspaceRepository, taskRepository);
    useCase.setFocusRecordRepository(focusRecordRepository);
    useCase.setClock(fixedClock);

    List<FocusableTaskDTO> result = useCase.execute(userId);

    assertEquals(2, result.size());
    FocusableTaskDTO first = result.get(0);
    assertTrue(first.overdue());
    assertFalse(first.dueToday());
    assertEquals(30, first.todayFocusMinutes());
    assertEquals(recentEnd, first.lastFocusedAt());
    assertEquals(activityId, first.lastFocusActivityId());
    assertEquals(activityId, first.linkedFocusActivityId());
    assertEquals(recentEnd, first.recentFocusedAtByActivityId().get(activityId));
    assertEquals(earlierEnd, first.recentFocusedAtByActivityId().get(secondActivityId));
    assertEquals("HARD", first.difficulty());
    assertEquals(4, first.effortUnits());

    FocusableTaskDTO second = result.get(1);
    assertFalse(second.overdue());
    assertTrue(second.dueToday());
    assertEquals(45, second.todayFocusMinutes());
    assertEquals("MEDIUM", second.difficulty());
    assertEquals(1, second.effortUnits());
  }
}
