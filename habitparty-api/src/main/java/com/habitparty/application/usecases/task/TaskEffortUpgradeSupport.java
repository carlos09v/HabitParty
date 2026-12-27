package com.habitparty.application.usecases.task;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;

import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Task.TaskReward;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

/**
 * Helper interno compartilhado entre {@link TaskFocusSnapshotResolver} e
 * {@link UpgradeTaskCompletionEffortUseCase} para manter fonte única de verdade
 * nas regras de janela de elegibilidade, bônus de consistência e data de referência.
 */
final class TaskEffortUpgradeSupport {

  private TaskEffortUpgradeSupport() {
  }

  static TransactionType completionTransactionType(Task task) {
    return task instanceof Daily
        ? TransactionType.DAILY_COMPLETED
        : TransactionType.TODO_COMPLETED;
  }

  static LocalDate resolveTransactionDate(
      TransactionHistory tx,
      ZoneId storageZone,
      ZoneId userZone) {
    if (tx == null || tx.getCreatedAt() == null) {
      return null;
    }
    return tx.getCreatedAt()
        .atZone(storageZone)
        .withZoneSameInstant(userZone)
        .toLocalDate();
  }

  static boolean isWithinUpgradeWindow(Task task, LocalDate txDate, LocalDate effectiveToday) {
    if (task == null || txDate == null || effectiveToday == null) {
      return false;
    }
    if (task instanceof Daily) {
      return txDate.equals(effectiveToday);
    }
    if (task instanceof Todo) {
      return !txDate.isBefore(effectiveToday.minusDays(1));
    }
    return false;
  }

  static LocalDate resolveTodoRewardReferenceDate(Todo todo, LocalDate fallbackDate) {
    if (todo != null && todo.getCompletedAt() != null) {
      return todo.getCompletedAt().toLocalDate();
    }
    return fallbackDate;
  }

  static Optional<EffortUpgradeEvaluation> evaluateFromTodoBaseline(
      Todo todo,
      int relevantMinutes,
      LocalDate fallbackDate) {
    if (todo == null || !todo.hasIncrementalClaimBaseline()) {
      return Optional.empty();
    }
    TaskDifficulty recordedDifficulty = todo.getClaimedDifficulty().orElse(todo.getDifficulty());
    int recordedUnits = Math.max(1, todo.getClaimedEffortUnits());
    int recordedXp = Math.max(0, todo.getClaimedXp());
    BigDecimal recordedCoins = todo.getClaimedCoins();
    LocalDate rewardReferenceDate = resolveTodoRewardReferenceDate(todo, fallbackDate);

    return TaskFocusEffortPolicy.evaluate(
        todo,
        relevantMinutes,
        recordedDifficulty,
        recordedUnits,
        recordedXp,
        recordedCoins,
        false,
        rewardReferenceDate);
  }

  static Optional<EffortUpgradeEvaluation> evaluateFromTransaction(
      Task task,
      TransactionHistory latestTx,
      int relevantMinutes,
      LocalDate txDate) {
    if (task == null || latestTx == null || txDate == null) {
      return Optional.empty();
    }

    TaskDifficulty recordedDifficulty = latestTx.getDifficultySnapshot().orElse(task.getDifficulty());
    int recordedUnits = Math.max(1, latestTx.getEffortUnitsSnapshot().orElse(1));
    int recordedXp = Math.max(0, latestTx.getXpAmount());
    BigDecimal recordedCoins = latestTx.getGoldAmount().orElse(BigDecimal.ZERO);

    // Em Afazeres com conclusões incrementais (reabertos sem estorno), considera o piso cumulativo total já pago
    if (task instanceof Todo todo && todo.hasIncrementalClaimBaseline()) {
      recordedXp = Math.max(recordedXp, todo.getClaimedXp());
      recordedCoins = recordedCoins.max(todo.getClaimedCoins());
      recordedUnits = Math.max(recordedUnits, todo.getClaimedEffortUnits());
      TaskDifficulty claimedDiff = todo.getClaimedDifficulty().orElse(null);
      if (claimedDiff != null
          && (recordedDifficulty == null || claimedDiff.ordinal() > recordedDifficulty.ordinal())) {
        recordedDifficulty = claimedDiff;
      }
    }

    // Usa o snapshot imutável do bônus Hardcore gravado na conclusão (fallback apenas para
    // registros antigos sem snapshot explícito), evitando falso positivo após mudança de dificuldade.
    int comparableXp = recordedXp;
    BigDecimal comparableCoins = recordedCoins;
    if (latestTx.isHardcoreBonusApplied()) {
      TaskReward hardcoreBonus = resolvePreservedHardcoreBonus(task, latestTx);
      comparableXp = Math.max(0, comparableXp - hardcoreBonus.xp());
      comparableCoins = comparableCoins.subtract(hardcoreBonus.coins()).max(BigDecimal.ZERO);
    }

    // Deriva o bônus de consistência (+10%) diretamente do snapshot imutável da conclusão,
    // evitando falso positivo quando a streak é restaurada retroativamente após concluir hoje.
    TaskReward baseAtRecorded = Task.calculateDifficultyBaseReward(recordedDifficulty, recordedUnits);
    boolean hadDailyConsistencyBonus = task instanceof Daily
        && comparableCoins.compareTo(baseAtRecorded.coins()) > 0;

    // Para To-Do concluído ontem e elevado hoje, avalia isOverdue na data real de conclusão
    // para não aplicar corte indevido de penalidade a um Afazer Hardcore concluído no prazo.
    LocalDate rewardReferenceDate = (task instanceof Todo todo)
        ? resolveTodoRewardReferenceDate(todo, txDate)
        : txDate;

    return TaskFocusEffortPolicy.evaluate(
        task,
        relevantMinutes,
        recordedDifficulty,
        recordedUnits,
        comparableXp,
        comparableCoins,
        hadDailyConsistencyBonus,
        rewardReferenceDate);
  }

  static TaskReward resolvePreservedHardcoreBonus(Task task, TransactionHistory latestTx) {
    if (latestTx == null || !latestTx.isHardcoreBonusApplied()) {
      return new TaskReward(0, BigDecimal.ZERO);
    }
    int snapshotXp = Math.max(0, latestTx.getHardcoreBonusXp());
    BigDecimal snapshotCoins = latestTx.getHardcoreBonusCoins().max(BigDecimal.ZERO);
    if (snapshotXp > 0 || snapshotCoins.compareTo(BigDecimal.ZERO) > 0) {
      return new TaskReward(snapshotXp, snapshotCoins);
    }
    return task != null ? task.calculateHardcoreBonus() : new TaskReward(0, BigDecimal.ZERO);
  }
}
