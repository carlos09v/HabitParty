package com.habitparty.adapters.out.persistence.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;

import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TodoReminderType;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "todo")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(callSuper = true, onlyExplicitlyIncluded = true)
public class TodoJpaEntity extends TaskJpaEntity {

  @Column(name = "due_time")
  private LocalTime dueTime;

  @Column(name = "start_time")
  private LocalTime startTime;

  @Column(name = "due_end_time")
  private LocalTime dueEndTime;

  @Builder.Default
  @Column(name = "is_all_day", nullable = false, columnDefinition = "boolean default false")
  private boolean isAllDay = false;

  @Enumerated(EnumType.STRING)
  @Column(name = "reminder_type", nullable = false)
  private TodoReminderType reminderType;

  @Column(name = "reminder_at")
  private LocalDateTime reminderAt;

  @Column(name = "completed_at")
  private LocalDateTime completedAt;

  @Builder.Default
  @Column(name = "is_penalty_applied", nullable = false, columnDefinition = "boolean default false")
  private boolean isPenaltyApplied = false;

  @Builder.Default
  @Column(name = "send_email_reminder", nullable = false, columnDefinition = "boolean default false")
  private boolean sendEmailReminder = false;

  @Builder.Default
  @Column(name = "email_reminder_sent", nullable = false, columnDefinition = "boolean default false")
  private boolean emailReminderSent = false;

  @Builder.Default
  @Column(name = "reminder_attempts", nullable = false, columnDefinition = "int default 0")
  private int reminderAttempts = 0;

  @Builder.Default
  @Column(name = "claimed_xp", nullable = false, columnDefinition = "int default 0")
  private int claimedXp = 0;

  @Builder.Default
  @Column(name = "claimed_coins", nullable = false, precision = 19, scale = 2, columnDefinition = "numeric(19,2) default 0.00")
  private BigDecimal claimedCoins = BigDecimal.ZERO;

  @Builder.Default
  @Column(name = "claimed_effort_units", nullable = false, columnDefinition = "int default 0")
  private int claimedEffortUnits = 0;

  @Enumerated(EnumType.STRING)
  @Column(name = "claimed_difficulty", length = 30)
  private TaskDifficulty claimedDifficulty;

  @Builder.Default
  @Column(name = "last_completion_rewarded", nullable = false, columnDefinition = "boolean default false")
  private boolean lastCompletionRewarded = false;
}
