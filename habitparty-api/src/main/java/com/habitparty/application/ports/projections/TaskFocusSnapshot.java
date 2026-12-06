package com.habitparty.application.ports.projections;

import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;

/**
 * Snapshot somente-leitura das métricas de foco de hoje e eventual sugestão de elevação de esforço de uma tarefa.
 */
public record TaskFocusSnapshot(
    int todayFocusMinutes,
    EffortUpgradeEvaluation effortSuggestion) {
  public static final TaskFocusSnapshot EMPTY = new TaskFocusSnapshot(0, null);
}
