package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.projections.TaskFocusSnapshot;
import com.habitparty.core.domain.entities.KanbanBoard;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;

/**
 * Resolve em lote os minutos focados hoje por tarefa (em uma única query agrupada sem cláusula IN)
 * e eventuais sugestões ativas de elevação de esforço para tarefas concluídas recentemente
 * (em no máximo uma única query em lote no histórico de transações, sem N+1).
 */
@Service
public class TaskFocusSnapshotResolver {

  private record TxKey(UUID referenceId, TransactionType type) {
  }

  private final FocusRecordRepository focusRecordRepository;
  private final TransactionHistoryRepository transactionHistoryRepository;
  private final Clock clock;

  @Autowired
  public TaskFocusSnapshotResolver(
      FocusRecordRepository focusRecordRepository,
      TransactionHistoryRepository transactionHistoryRepository,
      Clock clock) {
    this.focusRecordRepository = focusRecordRepository;
    this.transactionHistoryRepository = transactionHistoryRepository;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public TaskFocusSnapshotResolver(
      FocusRecordRepository focusRecordRepository,
      TransactionHistoryRepository transactionHistoryRepository) {
    this(focusRecordRepository, transactionHistoryRepository, Clock.systemUTC());
  }

  @Transactional(readOnly = true)
  public Map<UUID, TaskFocusSnapshot> resolveForBoard(
      UUID userId,
      KanbanBoard board,
      LocalDate userToday,
      ZoneId userZone) {
    if (board == null || board.columns() == null || board.columns().isEmpty()) {
      return Map.of();
    }
    List<Task> allTasks = board.columns().stream()
        .flatMap(col -> col.tasks().stream())
        .toList();
    return resolveForTasks(userId, allTasks, userToday, userZone);
  }

  @Transactional(readOnly = true)
  public Map<UUID, TaskFocusSnapshot> resolveForBoards(
      UUID userId,
      Collection<KanbanBoard> boards,
      LocalDate userToday,
      ZoneId userZone) {
    if (boards == null || boards.isEmpty()) {
      return Map.of();
    }
    List<Task> allTasks = boards.stream()
        .filter(b -> b != null && b.columns() != null)
        .flatMap(b -> b.columns().stream())
        .flatMap(col -> col.tasks().stream())
        .toList();
    return resolveForTasks(userId, allTasks, userToday, userZone);
  }

  @Transactional(readOnly = true)
  public Map<UUID, TaskFocusSnapshot> resolveForTasks(
      UUID userId,
      Collection<Task> tasks,
      LocalDate userToday,
      ZoneId userZone) {
    if (userId == null || tasks == null || tasks.isEmpty() || focusRecordRepository == null) {
      return Map.of();
    }

    List<Task> focusableTasks = tasks.stream()
        .filter(t -> t != null && t.getId() != null && t.getTaskType() != TaskType.HABIT)
        .toList();
    if (focusableTasks.isEmpty()) {
      return Map.of();
    }

    ZoneId storageZone = clock.getZone();
    ZoneId effectiveZone = userZone != null ? userZone : storageZone;
    LocalDate effectiveToday = userToday != null ? userToday : LocalDate.now(clock.withZone(effectiveZone));

    Map<UUID, Integer> todayMinutesByTaskId;
    if (focusableTasks.size() == 1) {
      UUID singleTaskId = focusableTasks.get(0).getId();
      int singleTaskTodayMinutes = focusRecordRepository.sumProductiveFocusMinutesByTaskIdOnDate(
          userId, singleTaskId, effectiveToday, effectiveZone);
      todayMinutesByTaskId = singleTaskTodayMinutes > 0
          ? Map.of(singleTaskId, singleTaskTodayMinutes)
          : Map.of();
    } else {
      todayMinutesByTaskId = focusRecordRepository
          .sumProductiveFocusMinutesByTaskOnDate(userId, effectiveToday, effectiveZone);
    }

    List<Task> suggestionCandidates = new ArrayList<>();
    Set<UUID> candidateTaskIds = new HashSet<>();
    EnumSet<TransactionType> candidateTypes = EnumSet.noneOf(TransactionType.class);

    if (transactionHistoryRepository != null) {
      LocalDate todoCompletedFloor = effectiveToday.minusDays(2);
      for (Task task : focusableTasks) {
        if (task.getStatus() != TaskStatus.COMPLETED || !task.isRewardAlreadyClaimed(effectiveToday)) {
          continue;
        }
        int todayMinutes = Math.max(0, todayMinutesByTaskId.getOrDefault(task.getId(), 0));
        int relevantMinutes = resolveRelevantFocusMinutes(task, todayMinutes);
        if (relevantMinutes < TaskFocusEffortPolicy.MIN_EASY_MINUTES) {
          continue;
        }
        // Pré-filtro em memória para To-Dos históricos antigos (evita consultá-los em todo load de board)
        if (task instanceof Todo todo
            && todo.getCompletedAt() != null
            && todo.getCompletedAt().toLocalDate().isBefore(todoCompletedFloor)) {
          continue;
        }
        if (candidateTaskIds.add(task.getId())) {
          suggestionCandidates.add(task);
          candidateTypes.add(TaskEffortUpgradeSupport.completionTransactionType(task));
        }
      }
    }

    Map<TxKey, TransactionHistory> latestTxByKey = Map.of();
    if (!suggestionCandidates.isEmpty()) {
      LocalDateTime since = effectiveToday.minusDays(1)
          .atStartOfDay(effectiveZone)
          .withZoneSameInstant(storageZone)
          .toLocalDateTime();
      List<TransactionHistory> recentTxs = transactionHistoryRepository
          .findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
              userId, candidateTypes, candidateTaskIds, since);
      if (recentTxs != null && !recentTxs.isEmpty()) {
        latestTxByKey = new HashMap<>(recentTxs.size());
        for (TransactionHistory tx : recentTxs) {
          if (tx == null || tx.getReferenceId().isEmpty() || tx.getTransactionType() == null) {
            continue;
          }
          latestTxByKey.putIfAbsent(new TxKey(tx.getReferenceId().get(), tx.getTransactionType()), tx);
        }
      }
    }

    Map<UUID, TaskFocusSnapshot> result = new HashMap<>(focusableTasks.size());
    for (Task task : focusableTasks) {
      int todayMinutes = Math.max(0, todayMinutesByTaskId.getOrDefault(task.getId(), 0));
      EffortUpgradeEvaluation suggestion = resolveCompletedEffortSuggestion(
          task, todayMinutes, effectiveToday, effectiveZone, storageZone, latestTxByKey);
      result.put(task.getId(), new TaskFocusSnapshot(todayMinutes, suggestion));
    }

    return result;
  }

  private EffortUpgradeEvaluation resolveCompletedEffortSuggestion(
      Task task,
      int todayMinutes,
      LocalDate effectiveToday,
      ZoneId userZone,
      ZoneId storageZone,
      Map<TxKey, TransactionHistory> latestTxByKey) {
    if (task.getStatus() != TaskStatus.COMPLETED
        || !task.isRewardAlreadyClaimed(effectiveToday)) {
      return null;
    }

    int relevantMinutes = resolveRelevantFocusMinutes(task, todayMinutes);
    if (relevantMinutes < TaskFocusEffortPolicy.MIN_EASY_MINUTES) {
      return null;
    }

    // Afazer reaberto e reconcluído sem gerar nova transação (delta 0): avalia diretamente pelo piso cumulativo
    boolean isReopenedTodoZeroDelta = task instanceof Todo todo
        && todo.hasIncrementalClaimBaseline()
        && !todo.isLastCompletionGrantedReward();

    if (!isReopenedTodoZeroDelta) {
      TransactionType txType = TaskEffortUpgradeSupport.completionTransactionType(task);
      TransactionHistory latestTx = latestTxByKey.get(new TxKey(task.getId(), txType));
      if (latestTx != null) {
        LocalDate txDate = TaskEffortUpgradeSupport.resolveTransactionDate(latestTx, storageZone, userZone);
        if (TaskEffortUpgradeSupport.isWithinUpgradeWindow(task, txDate, effectiveToday)) {
          return TaskEffortUpgradeSupport.evaluateFromTransaction(task, latestTx, relevantMinutes, txDate)
              .orElse(null);
        }
      }
    }

    // Afazer reaberto e reconcluído na janela atual sem gerar nova transação (delta 0) mas com foco acima do piso
    if (task instanceof Todo todo
        && todo.hasIncrementalClaimBaseline()
        && todo.getCompletedAt() != null
        && TaskEffortUpgradeSupport.isWithinUpgradeWindow(todo, todo.getCompletedAt().toLocalDate(), effectiveToday)) {
      return TaskEffortUpgradeSupport.evaluateFromTodoBaseline(todo, relevantMinutes, effectiveToday)
          .orElse(null);
    }

    return null;
  }

  public static int resolveRelevantFocusMinutes(Task task, int todayFocusMinutes) {
    if (task instanceof Daily) {
      return Math.max(0, todayFocusMinutes);
    }
    return Math.max(Math.max(0, todayFocusMinutes), Math.max(0, task.getTotalFocusMinutes()));
  }
}
