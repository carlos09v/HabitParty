package com.habitparty.application.ports;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;

import com.habitparty.core.domain.entities.focus.FocusRecord;

public interface FocusRecordRepository {
  FocusRecord save(FocusRecord record);
  Optional<FocusRecord> findById(UUID id);

  // Busca TODO o histórico do usuário (Gráficos gerais)
  List<FocusRecord> findAllByUserId(UUID userId);

  // Busca o histórico de uma ÚNICA atividade (Gráfico específico)
  List<FocusRecord> findAllByFocusActivityId(UUID focusActivityId);

  // Busca o histórico de foco vinculado a uma ÚNICA tarefa
  List<FocusRecord> findAllByTaskId(UUID taskId);

  // Busca o histórico cronológico de uso de um ÚNICO item de inventário (ex.: consolidação de notas no histórico)
  default List<FocusRecord> findAllByInventoryItemIdOrderByStartTimeAsc(UUID inventoryItemId) {
    return List.of();
  }

  default java.util.Set<UUID> findInventoryItemIdsWithFocusRecords(Collection<UUID> inventoryItemIds) {
    return java.util.Set.of();
  }

  void deleteById(UUID id);

  default void deleteAllByIds(List<UUID> ids) {
    if (ids != null) {
      ids.forEach(this::deleteById);
    }
  }

  // Cascade Delete
  void deleteAllByFocusActivityId(UUID focusActivityId);

  // Preservar Histórico: Seta a FK para null se a Atividade ou Tarefa for apagada
  void nullifyFocusActivityId(UUID focusActivityId);

  void nullifyTaskId(UUID taskId);

  default void nullifyTaskIds(Collection<UUID> taskIds) {
    if (taskIds != null) {
      taskIds.forEach(this::nullifyTaskId);
    }
  }

  default boolean existsOverlappingProductiveRecord(
      UUID userId, LocalDateTime startTime, LocalDateTime endTime, UUID excludedRecordId) {
    return false;
  }

  Page<FocusRecord> findAllByFocusActivityId(UUID focusActivityId, int page, int size);

  Page<FocusRecord> findAllByTaskId(UUID taskId, int page, int size);

  Page<FocusRecord> findAllByUserId(UUID userId, int page, int size);

  default Page<FocusRecord> findAllProductiveByUserId(UUID userId, int page, int size) {
    return findAllByUserId(userId, page, size);
  }

  default Page<FocusRecord> findAllInventoryByUserId(UUID userId, int page, int size) {
    return Page.empty();
  }

  default Page<FocusRecord> findAllByUserIdAndActivityId(UUID userId, UUID focusActivityId, int page, int size) {
    return Page.empty();
  }

  default Page<FocusRecord> findAllByUserIdAndQueueItemId(UUID userId, UUID queueItemId, int page, int size) {
    return Page.empty();
  }

  default Page<FocusRecord> findAllByUserIdOnDate(
      UUID userId, LocalDate targetDate, ZoneId userZone, String scope, UUID activityId, int page, int size) {
    return Page.empty();
  }

  default Page<FocusRecord> findAllByUserIdAndQueueItemIdOnDate(
      UUID userId, LocalDate targetDate, ZoneId userZone, UUID queueItemId, int page, int size) {
    return Page.empty();
  }

  record ActivityDeletionSummary(
      long totalRecordsCount,
      int totalXpEarned,
      BigDecimal totalCoinsEarned) {}

  // Soma de minutos produtivos de foco no dia de hoje (excluindo itens de inventário)
  int sumFocusMinutesToday(UUID userId);

  default int sumFocusMinutesToday(UUID userId, ZoneId userZone) {
    return sumFocusMinutesToday(userId);
  }

  default int sumFocusMinutesOnDate(UUID userId, LocalDate targetDate, ZoneId userZone) {
    return sumFocusMinutesToday(userId, userZone);
  }

  default int sumFocusMinutesOnDateExcludingRecord(
      UUID userId, LocalDate targetDate, ZoneId userZone, UUID excludedRecordId) {
    return sumFocusMinutesOnDate(userId, targetDate, userZone);
  }

  void deleteAllByUserId(UUID userId);

  // Verifica se há registros de foco avulsos (sem atividade de foco vinculada) para a tarefa
  boolean existsStandaloneByTaskId(UUID taskId);

  default List<FocusRecord> findAllByUserIdAndPeriod(
      UUID userId, java.time.LocalDateTime startInclusive, java.time.LocalDateTime endInclusive) {
    return List.of();
  }

  record RetrospectiveFocusBucket(
      int year,
      int month,
      int day,
      int hour,
      int quarterHour,
      int totalMinutes,
      int sessionsCount,
      int pomodorosCompleted,
      boolean hasActiveDaySession) {}

  default Optional<List<RetrospectiveFocusBucket>> aggregateForRetrospective(
      UUID userId, LocalDateTime startInclusive, LocalDateTime endExclusive, int minActiveDayMinutes) {
    return Optional.empty();
  }

  default Optional<List<FocusRecord>> findAllProductiveByUserIds(Collection<UUID> userIds) {
    return Optional.empty();
  }

  default java.util.Optional<java.time.LocalDateTime> findEarliestStartTimeByUserId(UUID userId) {
    return java.util.Optional.empty();
  }

  default java.util.Optional<java.time.LocalDateTime> findEarliestEndTimeByUserId(UUID userId) {
    return findEarliestStartTimeByUserId(userId);
  }

  default List<UUID> findDistinctProductiveUserIds() {
    return List.of();
  }

  default int findMaxProductiveDurationMinutesExcludingRecord(UUID userId, UUID excludedRecordId) {
    return 0;
  }

  default int findMaxProductiveDurationMinutesExcludingRecords(UUID userId, List<UUID> excludedRecordIds) {
    if (excludedRecordIds != null && excludedRecordIds.size() == 1) {
      return findMaxProductiveDurationMinutesExcludingRecord(userId, excludedRecordIds.get(0));
    }
    return 0;
  }

  default ActivityDeletionSummary summarizeImpactByFocusActivityId(UUID focusActivityId) {
    List<FocusRecord> records = findAllByFocusActivityId(focusActivityId);
    if (records == null || records.isEmpty()) {
      return new ActivityDeletionSummary(0L, 0, BigDecimal.ZERO);
    }
    int totalXp = records.stream().mapToInt(r -> r.getXpEarned().orElse(0)).sum();
    BigDecimal totalCoins = records.stream()
        .map(r -> r.getCoinsEarned().orElse(BigDecimal.ZERO))
        .reduce(BigDecimal.ZERO, BigDecimal::add);
    return new ActivityDeletionSummary(records.size(), totalXp, totalCoins);
  }

  default int updateFocusRewards(UUID recordId, int xpEarned, BigDecimal coinsEarned) {
    return 0;
  }

  record FocusSessionSummary(UUID userId, LocalDateTime endTime, int durationMinutes) {}

  default int sumProductiveFocusMinutesOnDate(UUID userId, LocalDate targetDate, ZoneId userZone) {
    return 0;
  }

  default int sumProductiveFocusMinutesOnDateExcludingRecord(
      UUID userId, LocalDate targetDate, ZoneId userZone, UUID excludedRecordId) {
    return sumProductiveFocusMinutesOnDate(userId, targetDate, userZone);
  }

  default int sumProductiveFocusMinutesByTaskIdOnDate(
      UUID userId, UUID taskId, LocalDate targetDate, ZoneId userZone) {
    if (userId == null || taskId == null) {
      return 0;
    }
    return sumProductiveFocusMinutesByTaskIdsOnDate(userId, List.of(taskId), targetDate, userZone)
        .getOrDefault(taskId, 0);
  }

  default Map<UUID, Integer> sumProductiveFocusMinutesByTaskIdsOnDate(
      UUID userId, Collection<UUID> taskIds, LocalDate targetDate, ZoneId userZone) {
    return Map.of();
  }

  default Map<UUID, Integer> sumProductiveFocusMinutesByTaskOnDate(
      UUID userId, LocalDate targetDate, ZoneId userZone) {
    return Map.of();
  }

  default int updateTaskLinkLockedForTask(UUID userId, UUID taskId, boolean locked) {
    return 0;
  }

  default int updateTaskLinkLockedForTaskOnDate(
      UUID userId, UUID taskId, LocalDate targetDate, ZoneId userZone, boolean locked) {
    return 0;
  }

  default List<FocusSessionSummary> findProductiveFocusSessionsByUserIdsSince(
      Collection<UUID> userIds, LocalDateTime since) {
    return List.of();
  }

  record TaskRecentFocusMeta(UUID taskId, UUID focusActivityId, LocalDateTime lastEndTime) {}

  default List<TaskRecentFocusMeta> findRecentFocusMetaByUserIdAndTaskIds(UUID userId, Collection<UUID> taskIds) {
    return List.of();
  }

  record FocusAnalyticsEntry(
      UUID focusActivityId,
      LocalDateTime endTime,
      int durationMinutes,
      int completedPomos,
      int xpEarned,
      BigDecimal coinsEarned) {}

  default List<FocusAnalyticsEntry> findProductiveAnalyticsEntriesByUserId(UUID userId) {
    List<FocusRecord> records = findAllByUserId(userId);
    if (records == null || records.isEmpty()) {
      return List.of();
    }
    return records.stream()
        .filter(r -> r.getInventoryItemId().isEmpty() && r.getDurationMinutes() > 0 && r.getEndTime() != null)
        .map(r -> new FocusAnalyticsEntry(
            r.getFocusActivityId().orElse(null),
            r.getEndTime(),
            r.getDurationMinutes(),
            Math.max(0, r.getCompletedPomos().orElse(0)),
            Math.max(0, r.getXpEarned().orElse(0)),
            r.getCoinsEarned().orElse(BigDecimal.ZERO)))
        .toList();
  }

  default Map<UUID, Long> sumTrackedSecondsByUserId(UUID userId) {
    return Map.of();
  }

  default Map<UUID, Long> sumTrackedSecondsByQueueItemIds(UUID userId, Collection<UUID> queueItemIds) {
    return Map.of();
  }

  default void syncQueueItemTitleSnapshot(UUID userId, UUID queueItemId, String title) {}

  default int attachTrackableQueueItemToInventoryRecords(
      UUID userId, UUID inventoryItemId, UUID queueItemId, String title) {
    return 0;
  }
}
