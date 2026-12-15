package com.habitparty.application.usecases.focus;

import java.time.Duration;
import java.util.List;

import org.springframework.lang.Nullable;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.usecases.task.TaskGamificationHelper;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

/**
 * Helper compartilhado para montar os metadados de snapshot (nome, ícone, duração real,
 * tags/dificuldade/lista da tarefa vinculada e notas) das transações {@code FOCUS_COMPLETED}.
 */
final class FocusRecordTransactionSupport {

  record FocusTransactionSnapshot(
      String nameSnapshot,
      String iconSnapshot,
      Integer durationMinutesSnapshot,
      List<String> tagsSnapshot,
      TaskDifficulty difficultySnapshot,
      String columnNameSnapshot,
      String descriptionSnapshot) {}

  private FocusRecordTransactionSupport() {}

  static FocusTransactionSnapshot buildSnapshot(
      FocusRecord record,
      @Nullable FocusActivity activity,
      @Nullable Task task) {
    return buildSnapshot(record, activity, task, null);
  }

  static FocusTransactionSnapshot buildSnapshot(
      FocusRecord record,
      @Nullable FocusActivity activity,
      @Nullable Task task,
      @Nullable BoardColumnRepository boardColumnPort) {
    String activityName = "Sessão de Foco Livre";
    String activityIcon = "timer";
    String effectiveTaskName = task != null
        ? task.getName()
        : record.getTaskNameSnapshot().orElse(null);

    if (activity != null) {
      activityName = activity.getName();
      if (activity.getIcon() != null && !activity.getIcon().isBlank()) {
        activityIcon = activity.getIcon();
      }
      if (effectiveTaskName != null) {
        String combined = activityName + " • " + effectiveTaskName;
        activityName = combined.length() > 250 ? combined.substring(0, 250) : combined;
      }
    } else if (effectiveTaskName != null) {
      activityName = effectiveTaskName;
    }

    long totalSeconds = Duration.between(record.getStartTime(), record.getEndTime()).toSeconds();
    Integer durationMinutesSnapshot = totalSeconds > 0
        ? Math.max(1, (int) Math.round(totalSeconds / 60.0))
        : null;

    List<String> tagsSnapshot = (task != null && task.getTags() != null && !task.getTags().isEmpty())
        ? List.copyOf(task.getTags())
        : List.of();
    TaskDifficulty difficultySnapshot = task != null ? task.getDifficulty() : null;
    String columnNameSnapshot = task != null
        ? TaskGamificationHelper.resolveColumnName(boardColumnPort, task)
        : null;

    String descriptionSnapshot = record.getNotes()
        .map(String::trim)
        .filter(note -> !note.isEmpty())
        .orElse(null);

    return new FocusTransactionSnapshot(
        activityName,
        activityIcon,
        durationMinutesSnapshot,
        tagsSnapshot,
        difficultySnapshot,
        columnNameSnapshot,
        descriptionSnapshot);
  }
}
