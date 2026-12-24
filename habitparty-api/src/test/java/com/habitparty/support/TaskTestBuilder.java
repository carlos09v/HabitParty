package com.habitparty.support;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatMonthlyOption;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;

/**
 * Builders fluentes para instâncias reais de {@link Todo}, {@link Daily} e {@link Habit} em testes.
 */
public final class TaskTestBuilder {

  private TaskTestBuilder() {
  }

  public static TodoBuilder aTodo() {
    return new TodoBuilder();
  }

  public static DailyBuilder aDaily() {
    return new DailyBuilder();
  }

  public static HabitBuilder aHabit() {
    return new HabitBuilder();
  }

  public static final class TodoBuilder {
    private UUID id = UUID.randomUUID();
    private UUID boardColumnId = UUID.randomUUID();
    private UUID userId = UUID.randomUUID();
    private String name = "Tarefa de Teste";
    private String description;
    private int orderIndex = 0;
    private TaskPriority priority = TaskPriority.MEDIUM;
    private List<String> tags = List.of();
    private TaskDifficulty difficulty = TaskDifficulty.EASY;
    private TaskStatus status = TaskStatus.PENDING;
    private boolean hardcoreModeEnabled = false;
    private LocalDate dueDate = LocalDate.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC).plusDays(1);
    private LocalTime dueTime;
    private LocalDateTime createdAt = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC);
    private List<ChecklistItem> checklist = List.of();
    private TodoReminderType reminderType = TodoReminderType.NONE;
    private LocalDateTime reminderAt;
    private LocalDateTime completedAt;
    private boolean penaltyApplied = false;
    private boolean sendEmailReminder = false;
    private boolean emailReminderSent = false;

    public TodoBuilder withId(UUID id) {
      this.id = id;
      return this;
    }

    public TodoBuilder withBoardColumnId(UUID boardColumnId) {
      this.boardColumnId = boardColumnId;
      return this;
    }

    public TodoBuilder withUserId(UUID userId) {
      this.userId = userId;
      return this;
    }

    public TodoBuilder withName(String name) {
      this.name = name;
      return this;
    }

    public TodoBuilder withDescription(String description) {
      this.description = description;
      return this;
    }

    public TodoBuilder withOrderIndex(int orderIndex) {
      this.orderIndex = orderIndex;
      return this;
    }

    public TodoBuilder withPriority(TaskPriority priority) {
      this.priority = priority;
      return this;
    }

    public TodoBuilder withTags(List<String> tags) {
      this.tags = tags;
      return this;
    }

    public TodoBuilder withDifficulty(TaskDifficulty difficulty) {
      this.difficulty = difficulty;
      return this;
    }

    public TodoBuilder withStatus(TaskStatus status) {
      this.status = status;
      return this;
    }

    public TodoBuilder withHardcoreModeEnabled(boolean hardcoreModeEnabled) {
      this.hardcoreModeEnabled = hardcoreModeEnabled;
      return this;
    }

    public TodoBuilder withDueDate(LocalDate dueDate) {
      this.dueDate = dueDate;
      return this;
    }

    public TodoBuilder withDueTime(LocalTime dueTime) {
      this.dueTime = dueTime;
      return this;
    }

    public TodoBuilder withCreatedAt(LocalDateTime createdAt) {
      this.createdAt = createdAt;
      return this;
    }

    public TodoBuilder withChecklist(List<ChecklistItem> checklist) {
      this.checklist = checklist;
      return this;
    }

    public TodoBuilder withReminder(TodoReminderType reminderType, LocalDateTime reminderAt, boolean sendEmail) {
      this.reminderType = reminderType;
      this.reminderAt = reminderAt;
      this.sendEmailReminder = sendEmail;
      return this;
    }

    public TodoBuilder withCompletedAt(LocalDateTime completedAt) {
      this.completedAt = completedAt;
      return this;
    }

    public TodoBuilder withPenaltyApplied(boolean penaltyApplied) {
      this.penaltyApplied = penaltyApplied;
      return this;
    }

    public TodoBuilder withEmailReminderSent(boolean emailReminderSent) {
      this.emailReminderSent = emailReminderSent;
      return this;
    }

    public Todo build() {
      return new Todo(
          id, boardColumnId, userId, name, description, orderIndex, priority, tags, difficulty, status,
          TaskType.TODO, hardcoreModeEnabled, dueDate, createdAt, checklist,
          reminderType, reminderAt, completedAt, penaltyApplied, sendEmailReminder, emailReminderSent, dueTime);
    }
  }

  public static final class DailyBuilder {
    private UUID id = UUID.randomUUID();
    private UUID boardColumnId = UUID.randomUUID();
    private UUID userId = UUID.randomUUID();
    private String name = "Diária de Teste";
    private String description;
    private int orderIndex = 0;
    private TaskPriority priority = TaskPriority.MEDIUM;
    private List<String> tags = List.of();
    private TaskDifficulty difficulty = TaskDifficulty.EASY;
    private TaskStatus status = TaskStatus.PENDING;
    private boolean hardcoreModeEnabled = false;
    private LocalDate dueDate = LocalDate.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC);
    private LocalDateTime createdAt = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC).minusDays(10);
    private List<ChecklistItem> checklist = List.of();
    private int currentStreak = 0;
    private LocalDate startDate = LocalDate.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC).minusDays(10);
    private DailyRepeatType repeatType = DailyRepeatType.DAILY;
    private int repeatEvery = 1;
    private List<DailyDaysOfWeek> daysOfWeek;
    private DailyRepeatMonthlyOption monthlyOption;
    private LocalDateTime lastCompletedAt;

    public DailyBuilder withId(UUID id) {
      this.id = id;
      return this;
    }

    public DailyBuilder withBoardColumnId(UUID boardColumnId) {
      this.boardColumnId = boardColumnId;
      return this;
    }

    public DailyBuilder withUserId(UUID userId) {
      this.userId = userId;
      return this;
    }

    public DailyBuilder withName(String name) {
      this.name = name;
      return this;
    }

    public DailyBuilder withOrderIndex(int orderIndex) {
      this.orderIndex = orderIndex;
      return this;
    }

    public DailyBuilder withPriority(TaskPriority priority) {
      this.priority = priority;
      return this;
    }

    public DailyBuilder withTags(List<String> tags) {
      this.tags = tags;
      return this;
    }

    public DailyBuilder withDifficulty(TaskDifficulty difficulty) {
      this.difficulty = difficulty;
      return this;
    }

    public DailyBuilder withStatus(TaskStatus status) {
      this.status = status;
      return this;
    }

    public DailyBuilder withHardcoreModeEnabled(boolean hardcoreModeEnabled) {
      this.hardcoreModeEnabled = hardcoreModeEnabled;
      return this;
    }

    public DailyBuilder withDueDate(LocalDate dueDate) {
      this.dueDate = dueDate;
      return this;
    }

    public DailyBuilder withCreatedAt(LocalDateTime createdAt) {
      this.createdAt = createdAt;
      return this;
    }

    public DailyBuilder withChecklist(List<ChecklistItem> checklist) {
      this.checklist = checklist;
      return this;
    }

    public DailyBuilder withCurrentStreak(int currentStreak) {
      this.currentStreak = currentStreak;
      return this;
    }

    public DailyBuilder withStartDate(LocalDate startDate) {
      this.startDate = startDate;
      return this;
    }

    public DailyBuilder withRepeat(DailyRepeatType repeatType, int repeatEvery,
        List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption) {
      this.repeatType = repeatType;
      this.repeatEvery = repeatEvery;
      this.daysOfWeek = daysOfWeek;
      this.monthlyOption = monthlyOption;
      return this;
    }

    public DailyBuilder withLastCompletedAt(LocalDateTime lastCompletedAt) {
      this.lastCompletedAt = lastCompletedAt;
      return this;
    }

    public Daily build() {
      return new Daily(
          id, boardColumnId, userId, name, description, orderIndex, priority, tags, difficulty, status,
          TaskType.DAILY, hardcoreModeEnabled, dueDate, createdAt, checklist,
          currentStreak, startDate, repeatType, repeatEvery, daysOfWeek, monthlyOption, lastCompletedAt);
    }
  }

  public static final class HabitBuilder {
    private UUID id = UUID.randomUUID();
    private UUID boardColumnId = UUID.randomUUID();
    private UUID userId = UUID.randomUUID();
    private String name = "Hábito de Teste";
    private String description;
    private int orderIndex = 0;
    private TaskPriority priority = TaskPriority.MEDIUM;
    private List<String> tags = List.of();
    private TaskDifficulty difficulty = TaskDifficulty.EASY;
    private TaskStatus status = TaskStatus.PENDING;
    private boolean hardcoreModeEnabled = false;
    private LocalDateTime createdAt = LocalDateTime.ofInstant(TestClock.DEFAULT_INSTANT, ZoneOffset.UTC);
    private List<ChecklistItem> checklist = List.of();
    private int currentStreak = 0;
    private HabitType habitType = HabitType.BOTH;
    private HabitResetCounter resetCounter = HabitResetCounter.DAILY;
    private HabitImportanceType importanceType = HabitImportanceType.NORMAL;
    private LocalDateTime lastCompletedAt;
    private int positiveCount = 0;
    private int negativeCount = 0;

    public HabitBuilder withId(UUID id) {
      this.id = id;
      return this;
    }

    public HabitBuilder withBoardColumnId(UUID boardColumnId) {
      this.boardColumnId = boardColumnId;
      return this;
    }

    public HabitBuilder withUserId(UUID userId) {
      this.userId = userId;
      return this;
    }

    public HabitBuilder withName(String name) {
      this.name = name;
      return this;
    }

    public HabitBuilder withDescription(String description) {
      this.description = description;
      return this;
    }

    public HabitBuilder withOrderIndex(int orderIndex) {
      this.orderIndex = orderIndex;
      return this;
    }

    public HabitBuilder withPriority(TaskPriority priority) {
      this.priority = priority;
      return this;
    }

    public HabitBuilder withTags(List<String> tags) {
      this.tags = tags;
      return this;
    }

    public HabitBuilder withDifficulty(TaskDifficulty difficulty) {
      this.difficulty = difficulty;
      return this;
    }

    public HabitBuilder withStatus(TaskStatus status) {
      this.status = status;
      return this;
    }

    public HabitBuilder withHardcoreModeEnabled(boolean hardcoreModeEnabled) {
      this.hardcoreModeEnabled = hardcoreModeEnabled;
      return this;
    }

    public HabitBuilder withCreatedAt(LocalDateTime createdAt) {
      this.createdAt = createdAt;
      return this;
    }

    public HabitBuilder withCurrentStreak(int currentStreak) {
      this.currentStreak = currentStreak;
      return this;
    }

    public HabitBuilder withHabitType(HabitType habitType) {
      this.habitType = habitType;
      return this;
    }

    public HabitBuilder withResetCounter(HabitResetCounter resetCounter) {
      this.resetCounter = resetCounter;
      return this;
    }

    public HabitBuilder withImportanceType(HabitImportanceType importanceType) {
      this.importanceType = importanceType;
      return this;
    }

    public HabitBuilder withLastCompletedAt(LocalDateTime lastCompletedAt) {
      this.lastCompletedAt = lastCompletedAt;
      return this;
    }

    public HabitBuilder withCounts(int positiveCount, int negativeCount) {
      this.positiveCount = positiveCount;
      this.negativeCount = negativeCount;
      return this;
    }

    public Habit build() {
      return new Habit(
          id, boardColumnId, userId, name, description, orderIndex, priority, tags, difficulty, status,
          TaskType.HABIT, hardcoreModeEnabled, null, createdAt, checklist,
          currentStreak, habitType, resetCounter, importanceType, lastCompletedAt, positiveCount, negativeCount);
    }
  }
}
