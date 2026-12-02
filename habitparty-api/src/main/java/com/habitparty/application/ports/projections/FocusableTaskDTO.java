package com.habitparty.application.ports.projections;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Projeção enxuta de tarefas pendentes elegíveis para vinculação ao Modo Foco (Diárias e Afazeres),
 * evitando carregar boards completos, checklists, descrições e tarefas concluídas na página /focus.
 */
public record FocusableTaskDTO(
    UUID id,
    String title,
    String type,
    String columnTitle,
    String workspaceName,
    int totalFocusMinutes,
    int focusCyclesCount,
    boolean completed,
    UUID columnId,
    UUID workspaceId,
    UUID linkedFocusActivityId,
    LocalDate dueDate,
    boolean dueToday,
    boolean overdue,
    LocalDateTime lastFocusedAt,
    UUID lastFocusActivityId,
    Map<UUID, LocalDateTime> recentFocusedAtByActivityId
) {
  public FocusableTaskDTO(
      UUID id,
      String title,
      String type,
      String columnTitle,
      String workspaceName,
      int totalFocusMinutes,
      int focusCyclesCount,
      boolean completed) {
    this(id, title, type, columnTitle, workspaceName, totalFocusMinutes, focusCyclesCount, completed,
        null, null, null, null, false, false, null, null, null);
  }

  public FocusableTaskDTO(
      UUID id,
      String title,
      String type,
      String columnTitle,
      String workspaceName,
      int totalFocusMinutes,
      int focusCyclesCount,
      boolean completed,
      UUID columnId,
      UUID workspaceId,
      UUID linkedFocusActivityId,
      LocalDate dueDate,
      boolean dueToday,
      boolean overdue,
      LocalDateTime lastFocusedAt,
      UUID lastFocusActivityId) {
    this(id, title, type, columnTitle, workspaceName, totalFocusMinutes, focusCyclesCount, completed,
        columnId, workspaceId, linkedFocusActivityId, dueDate, dueToday, overdue,
        lastFocusedAt, lastFocusActivityId, null);
  }
}
