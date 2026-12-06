package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TaskEffortSuggestionResponseDTO(
    int focusedMinutes,
    TaskDifficulty currentDifficulty,
    int currentEffortUnits,
    TaskDifficulty suggestedDifficulty,
    int suggestedEffortUnits,
    int deltaXp,
    BigDecimal deltaCoins) {

  public static TaskEffortSuggestionResponseDTO fromEvaluation(EffortUpgradeEvaluation evaluation) {
    if (evaluation == null) {
      return null;
    }
    return new TaskEffortSuggestionResponseDTO(
        evaluation.focusedMinutes(),
        evaluation.currentDifficulty(),
        evaluation.currentEffortUnits(),
        evaluation.suggestedDifficulty(),
        evaluation.suggestedEffortUnits(),
        evaluation.deltaXp(),
        evaluation.deltaCoins());
  }
}
