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
    Map<UUID, LocalDateTime> recentFocusedAtByActivityId,
    int todayFocusMinutes,
    String difficulty,
    int effortUnits,
    boolean scheduledToday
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
        null, null, null, null, false, false, null, null, null, 0, null, 1, true);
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
        lastFocusedAt, lastFocusActivityId, null, 0, null, 1, true);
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
      UUID lastFocusActivityId,
      Map<UUID, LocalDateTime> recentFocusedAtByActivityId) {
    this(id, title, type, columnTitle, workspaceName, totalFocusMinutes, focusCyclesCount, completed,
        columnId, workspaceId, linkedFocusActivityId, dueDate, dueToday, overdue,
        lastFocusedAt, lastFocusActivityId, recentFocusedAtByActivityId, 0, null, 1, true);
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
      UUID lastFocusActivityId,
      Map<UUID, LocalDateTime> recentFocusedAtByActivityId,
      int todayFocusMinutes) {
    this(id, title, type, columnTitle, workspaceName, totalFocusMinutes, focusCyclesCount, completed,
        columnId, workspaceId, linkedFocusActivityId, dueDate, dueToday, overdue,
        lastFocusedAt, lastFocusActivityId, recentFocusedAtByActivityId, todayFocusMinutes, null, 1, true);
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
      UUID lastFocusActivityId,
      Map<UUID, LocalDateTime> recentFocusedAtByActivityId,
      int todayFocusMinutes,
      String difficulty,
      int effortUnits) {
    this(id, title, type, columnTitle, workspaceName, totalFocusMinutes, focusCyclesCount, completed,
        columnId, workspaceId, linkedFocusActivityId, dueDate, dueToday, overdue,
        lastFocusedAt, lastFocusActivityId, recentFocusedAtByActivityId, todayFocusMinutes,
        difficulty, effortUnits, true);
  }
}
