package com.habitparty.application.usecases.user;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;

@Service
public class GetUserLayoutSummaryUseCase {
  public record UserLayoutSummary(
      OffsetDateTime lastTaskCompletionAt,
      int todayFocusMinutes,
      int todayTasksCompleted,
      int todayTasksTotal) {
    public UserLayoutSummary(OffsetDateTime lastTaskCompletionAt, int todayFocusMinutes) {
      this(lastTaskCompletionAt, todayFocusMinutes, 0, 0);
    }
  }

  private final TransactionHistoryRepository transactionHistoryRepository;
  private final UserTimeResolver userTimeResolver;
  private final FocusRecordRepository focusRecordRepository;
  private final TaskRepository taskRepository;
  private final Clock clock;

  @Autowired
  public GetUserLayoutSummaryUseCase(
      TransactionHistoryRepository transactionHistoryRepository,
      UserTimeResolver userTimeResolver,
      FocusRecordRepository focusRecordRepository,
      TaskRepository taskRepository,
      Clock clock) {
    this.transactionHistoryRepository = transactionHistoryRepository;
    this.userTimeResolver = userTimeResolver;
    this.focusRecordRepository = focusRecordRepository;
    this.taskRepository = taskRepository;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  public GetUserLayoutSummaryUseCase(
      TransactionHistoryRepository transactionHistoryRepository,
      UserTimeResolver userTimeResolver,
      FocusRecordRepository focusRecordRepository,
      Clock clock) {
    this(transactionHistoryRepository, userTimeResolver, focusRecordRepository, null, clock);
  }

  public GetUserLayoutSummaryUseCase(
      TransactionHistoryRepository transactionHistoryRepository,
      UserTimeResolver userTimeResolver) {
    this(transactionHistoryRepository, userTimeResolver, null, null, Clock.systemDefaultZone());
  }

  @Transactional(readOnly = true)
  public UserLayoutSummary execute(UUID userId) {
    ZoneId effectiveZone = userTimeResolver != null ? userTimeResolver.resolveZone(userId) : clock.getZone();
    LocalDateTime latestCreatedAt = transactionHistoryRepository
        .findLatestTaskCompletionCreatedAtByUserId(userId)
        .orElse(null);
    OffsetDateTime zonedLastTaskCompletionAt = UtcDateTimeMapper.toUserOffsetDateTime(latestCreatedAt, effectiveZone);

    LocalDate today = LocalDate.now(clock.withZone(effectiveZone));
    int todayFocusMinutes = 0;
    if (focusRecordRepository != null && userId != null) {
      todayFocusMinutes = focusRecordRepository.sumProductiveFocusMinutesOnDate(userId, today, effectiveZone);
    }

    int todayTasksCompleted = 0;
    int todayTasksTotal = 0;
    if (taskRepository != null && userId != null) {
      TaskRepository.TodayTasksProgress progress = taskRepository.countTodayTasksProgress(userId, today, effectiveZone);
      if (progress != null) {
        todayTasksCompleted = Math.max(0, progress.completed());
        todayTasksTotal = Math.max(0, progress.total());
      }
    }

    return new UserLayoutSummary(zonedLastTaskCompletionAt, todayFocusMinutes, todayTasksCompleted, todayTasksTotal);
  }
}
