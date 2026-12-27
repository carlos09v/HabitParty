package com.habitparty.adapters.in.web.dtos.response;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.application.ports.projections.TaskFocusSnapshot;
import com.habitparty.application.usecases.task.TaskEconomyContextResolver.EconomyContext;
import com.habitparty.core.domain.entities.KanbanBoard;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.domain.entities.task.Task;

public record WorkspaceResponseDTO(
    UUID id,
    UUID userId,
    String name,
    List<BoardColumnResponseDTO> columns,
    @JsonInclude(JsonInclude.Include.NON_NULL) Integer hardcoreBonusQuotaUsedToday,
    @JsonInclude(JsonInclude.Include.NON_NULL) Integer hardcoreBonusQuotaLimit
) {
  public WorkspaceResponseDTO(
      UUID id,
      UUID userId,
      String name,
      List<BoardColumnResponseDTO> columns) {
    this(id, userId, name, columns, null, null);
  }

  // 1. Usado para o Menu Lateral (Sidebar) - Devolve as colunas vazias
  public static WorkspaceResponseDTO fromDomain(Workspace workspace) {
    return new WorkspaceResponseDTO(
        workspace.getId(),
        workspace.getUserId(),
        workspace.getName(),
        List.of(),
        null,
        null
    );
  }

  // 2. Usado no GET Grandão - Recebe as colunas já processadas!
  public static WorkspaceResponseDTO fromDomain(Workspace workspace, List<BoardColumnResponseDTO> columns) {
    return new WorkspaceResponseDTO(
        workspace.getId(),
        workspace.getUserId(),
        workspace.getName(),
        columns,
        null,
        null);
  }

  // 3. Mapeia a partir do Aggregate/Record KanbanBoard puro de domínio
  public static WorkspaceResponseDTO fromKanbanBoard(KanbanBoard board) {
    return fromKanbanBoard(board, LocalDate.now(), ZoneId.systemDefault());
  }

  public static WorkspaceResponseDTO fromKanbanBoard(KanbanBoard board, LocalDate referenceDate) {
    return fromKanbanBoard(board, referenceDate, ZoneId.systemDefault());
  }

  public static WorkspaceResponseDTO fromKanbanBoard(KanbanBoard board, LocalDate referenceDate, ZoneId zoneId) {
    return fromKanbanBoard(board, referenceDate, zoneId, Map.of());
  }

  public static WorkspaceResponseDTO fromKanbanBoard(
      KanbanBoard board,
      LocalDate referenceDate,
      ZoneId zoneId,
      Map<UUID, List<LocalDate>> recentCompletedDatesByTaskId) {
    return fromKanbanBoard(board, referenceDate, zoneId, recentCompletedDatesByTaskId, Map.of());
  }

  public static WorkspaceResponseDTO fromKanbanBoard(
      KanbanBoard board,
      LocalDate referenceDate,
      ZoneId zoneId,
      Map<UUID, List<LocalDate>> recentCompletedDatesByTaskId,
      Map<UUID, TaskFocusSnapshot> focusSnapshotsByTaskId) {
    return fromKanbanBoard(
        board, referenceDate, zoneId, recentCompletedDatesByTaskId, focusSnapshotsByTaskId, EconomyContext.EMPTY);
  }

  public static WorkspaceResponseDTO fromKanbanBoard(
      KanbanBoard board,
      LocalDate referenceDate,
      ZoneId zoneId,
      Map<UUID, List<LocalDate>> recentCompletedDatesByTaskId,
      Map<UUID, TaskFocusSnapshot> focusSnapshotsByTaskId,
      EconomyContext economyContext) {
    LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
    ZoneId effectiveZone = zoneId != null ? zoneId : ZoneId.systemDefault();
    Map<UUID, List<LocalDate>> safeMap = recentCompletedDatesByTaskId != null ? recentCompletedDatesByTaskId : Map.of();
    Map<UUID, TaskFocusSnapshot> safeFocusMap = focusSnapshotsByTaskId != null ? focusSnapshotsByTaskId : Map.of();
    EconomyContext safeEconomy = economyContext != null ? economyContext : EconomyContext.EMPTY;
    Map<UUID, Integer> habitCounts = safeEconomy.habitRewardedTodayByTaskId() != null
        ? safeEconomy.habitRewardedTodayByTaskId()
        : Map.of();
    Integer quotaUsed = safeEconomy.hardcoreQuotaResolved() ? safeEconomy.hardcoreBonusQuotaUsedToday() : null;
    Integer quotaLimit = safeEconomy.hardcoreQuotaResolved() ? Task.MAX_DAILY_HARDCORE_BONUSES : null;
    List<BoardColumnResponseDTO> columnDTOs = board.columns().stream()
        .map(col -> BoardColumnResponseDTO.fromDomain(
            col.column(),
            col.tasks().stream()
                .map(t -> {
                  TaskFocusSnapshot snapshot = safeFocusMap.get(t.getId());
                  return TaskResponseDTO.fromDomain(
                      t,
                      effectiveDate,
                      effectiveZone,
                      TaskResponseDTO.Enrichment.builder()
                          .recentCompletedDates(safeMap.get(t.getId()))
                          .focus(
                              snapshot != null ? snapshot.todayFocusMinutes() : null,
                              snapshot != null ? snapshot.effortSuggestion() : null)
                          .todayRewardedCount(habitCounts.getOrDefault(t.getId(), 0))
                          .build());
                })
                .toList(),
            col.totalTasks(),
            col.completedTasks()
        ))
        .toList();

    return new WorkspaceResponseDTO(
        board.workspace().getId(),
        board.workspace().getUserId(),
        board.workspace().getName(),
        columnDTOs,
        quotaUsed,
        quotaLimit
    );
  }
}