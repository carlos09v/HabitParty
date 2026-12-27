package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.KanbanBoard;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.TransactionType;

/**
 * Resolve em lote o contexto econômico diário de um quadro/lista sem N+1:
 * - contagem de registros positivos recompensados hoje por Hábito (decaimento intradiário)
 * - uso da cota diária de bônus Hardcore do usuário (máx. 3/dia, usando o índice parcial da V40)
 */
@Service
public class TaskEconomyContextResolver {

  public record EconomyContext(
      Map<UUID, Integer> habitRewardedTodayByTaskId,
      int hardcoreBonusQuotaUsedToday,
      boolean hardcoreQuotaResolved) {
    public EconomyContext(Map<UUID, Integer> habitRewardedTodayByTaskId, int hardcoreBonusQuotaUsedToday) {
      this(habitRewardedTodayByTaskId, hardcoreBonusQuotaUsedToday, true);
    }

    public static final EconomyContext EMPTY = new EconomyContext(Map.of(), 0, false);
  }

  private final TransactionHistoryRepository transactionHistoryRepository;
  private Clock clock = Clock.systemUTC();

  public TaskEconomyContextResolver(TransactionHistoryRepository transactionHistoryRepository) {
    this.transactionHistoryRepository = transactionHistoryRepository;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  @Transactional(readOnly = true)
  public EconomyContext resolveForBoard(
      UUID userId,
      KanbanBoard board,
      LocalDate userToday,
      ZoneId userZone) {
    if (board == null || board.columns() == null || board.columns().isEmpty()) {
      return resolveForTasks(userId, List.of(), userToday, userZone, true);
    }
    List<Task> allTasks = board.columns().stream()
        .flatMap(col -> col.tasks().stream())
        .toList();
    return resolveForTasks(userId, allTasks, userToday, userZone, true);
  }

  @Transactional(readOnly = true)
  public EconomyContext resolveForBoards(
      UUID userId,
      Collection<KanbanBoard> boards,
      LocalDate userToday,
      ZoneId userZone) {
    if (boards == null || boards.isEmpty()) {
      return resolveForTasks(userId, List.of(), userToday, userZone, true);
    }
    List<Task> allTasks = boards.stream()
        .filter(b -> b != null && b.columns() != null)
        .flatMap(b -> b.columns().stream())
        .flatMap(col -> col.tasks().stream())
        .toList();
    return resolveForTasks(userId, allTasks, userToday, userZone, true);
  }

  @Transactional(readOnly = true)
  public EconomyContext resolveForTasks(
      UUID userId,
      Collection<Task> tasks,
      LocalDate userToday,
      ZoneId userZone) {
    return resolveForTasks(userId, tasks, userToday, userZone, false);
  }

  @Transactional(readOnly = true)
  public EconomyContext resolveForTasks(
      UUID userId,
      Collection<Task> tasks,
      LocalDate userToday,
      ZoneId userZone,
      boolean forceResolveHardcoreQuota) {
    if (userId == null || transactionHistoryRepository == null) {
      return EconomyContext.EMPTY;
    }
    ZoneId effectiveZone = userZone != null ? userZone : clock.getZone();
    LocalDate effectiveToday = userToday != null ? userToday : LocalDate.now(clock.withZone(effectiveZone));

    List<UUID> habitIds = tasks == null ? List.of() : tasks.stream()
        .filter(Habit.class::isInstance)
        .map(Task::getId)
        .filter(java.util.Objects::nonNull)
        .distinct()
        .toList();

    Map<UUID, Integer> habitCounts = habitIds.isEmpty()
        ? Map.of()
        : transactionHistoryRepository.countByUserIdAndReferenceIdsAndTypeOnDate(
            userId, habitIds, TransactionType.HABIT_COMPLETED, effectiveToday, effectiveZone);

    boolean hasHardcoreNonHabitTask = tasks != null && tasks.stream()
        .anyMatch(t -> t != null && !(t instanceof Habit) && t.isHardcoreModeEnabled());
    boolean shouldResolveQuota = forceResolveHardcoreQuota || hasHardcoreNonHabitTask;
    int quotaUsed = shouldResolveQuota
        ? (int) Math.max(
            0L,
            transactionHistoryRepository.countHardcoreBonusesOnDate(userId, effectiveToday, effectiveZone))
        : 0;

    return new EconomyContext(habitCounts != null ? habitCounts : Map.of(), quotaUsed, shouldResolveQuota);
  }

  @Transactional(readOnly = true)
  public int resolveHardcoreBonusQuotaUsedToday(UUID userId, LocalDate userToday, ZoneId userZone) {
    if (userId == null || transactionHistoryRepository == null) {
      return 0;
    }
    ZoneId effectiveZone = userZone != null ? userZone : clock.getZone();
    LocalDate effectiveToday = userToday != null ? userToday : LocalDate.now(clock.withZone(effectiveZone));
    return (int) Math.max(
        0L,
        transactionHistoryRepository.countHardcoreBonusesOnDate(userId, effectiveToday, effectiveZone));
  }
}
