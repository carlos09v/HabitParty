package com.habitparty.application.usecases.task;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ReferenceTimestamp;
import com.habitparty.core.domain.entities.KanbanBoard;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskStatus;

/**
 * Resolve em uma única consulta em lote as datas recentes (últimos 8 dias no fuso do usuário)
 * em que cada tarefa Diária foi concluída, permitindo exibir o histórico semanal e do dia anterior
 * nos cards de Diárias sem criar tabelas extras nem causar queries N+1.
 */
@Service
public class DailyCompletionHistoryResolver {
  public static final int LOOKBACK_DAYS = 8;

  private final TransactionHistoryRepository transactionHistoryRepository;
  private Clock clock = Clock.systemUTC();

  public DailyCompletionHistoryResolver(TransactionHistoryRepository transactionHistoryRepository) {
    this.transactionHistoryRepository = transactionHistoryRepository;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  @Transactional(readOnly = true)
  public Map<UUID, List<LocalDate>> resolveForBoard(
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
  public Map<UUID, List<LocalDate>> resolveForBoards(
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
  public Map<UUID, List<LocalDate>> resolveForTasks(
      UUID userId,
      Collection<Task> tasks,
      LocalDate userToday,
      ZoneId userZone) {
    if (userId == null || tasks == null || tasks.isEmpty()) {
      return Map.of();
    }

    List<Daily> dailies = tasks.stream()
        .filter(Daily.class::isInstance)
        .map(Daily.class::cast)
        .filter(d -> d.getId() != null)
        .toList();
    if (dailies.isEmpty()) {
      return Map.of();
    }

    ZoneId storageZone = clock.getZone();
    ZoneId effectiveZone = userZone != null ? userZone : storageZone;
    LocalDate effectiveToday = userToday != null ? userToday : LocalDate.now(clock.withZone(effectiveZone));
    LocalDate minDate = effectiveToday.minusDays(LOOKBACK_DAYS);

    LocalDateTime sinceInStorageZone = minDate
        .atStartOfDay(effectiveZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();

    List<UUID> dailyIds = dailies.stream().map(Daily::getId).distinct().toList();
    List<ReferenceTimestamp> rows = transactionHistoryRepository
        .findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
            userId,
            TransactionType.DAILY_COMPLETED,
            dailyIds,
            sinceInStorageZone);

    Map<UUID, Set<LocalDate>> datesByTaskId = new HashMap<>();
    for (ReferenceTimestamp row : rows) {
      if (row.referenceId() == null || row.createdAt() == null) {
        continue;
      }
      LocalDate completionDate = row.createdAt()
          .atZone(storageZone)
          .withZoneSameInstant(effectiveZone)
          .toLocalDate();
      if (!completionDate.isBefore(minDate) && !completionDate.isAfter(effectiveToday)) {
        datesByTaskId
            .computeIfAbsent(row.referenceId(), k -> new TreeSet<>())
            .add(completionDate);
      }
    }

    Map<UUID, List<LocalDate>> result = new HashMap<>(dailies.size());
    for (Daily daily : dailies) {
      Set<LocalDate> dates = datesByTaskId.computeIfAbsent(daily.getId(), k -> new TreeSet<>());
      if (daily.getStatus() == TaskStatus.COMPLETED) {
        dates.add(effectiveToday);
      } else {
        // Se foi desmarcada hoje e o estorno manteve/deixou rastros, garante consistência com o status atual
        dates.remove(effectiveToday);
      }
      if (daily.getLastCompletedAt() != null) {
        LocalDate lastDate = daily.getLastCompletedAt().toLocalDate();
        if (!lastDate.isBefore(minDate) && lastDate.isBefore(effectiveToday)) {
          dates.add(lastDate);
        }
      }
      result.put(daily.getId(), List.copyOf(dates));
    }

    return result;
  }
}
