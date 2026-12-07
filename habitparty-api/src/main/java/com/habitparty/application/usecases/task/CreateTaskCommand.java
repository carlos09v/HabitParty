package com.habitparty.application.usecases.task;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.enums.task.DailyDaysOfWeek;
import com.habitparty.core.domain.enums.task.DailyRepeatMonthlyOption;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;

public record CreateTaskCommand(
    String name,
    String description,
    TaskPriority priority,
    List<String> tags,
    TaskDifficulty difficulty,
    TaskType taskType,
    boolean isHardcoreModeEnabled,
    LocalDate dueDate,
    HabitType habitType,
    HabitResetCounter resetCounter,
    HabitImportanceType importanceType,
    LocalDate startDate,
    DailyRepeatType repeatType,
    Integer repeatEvery,
    List<DailyDaysOfWeek> daysOfWeek,
    DailyRepeatMonthlyOption monthlyOption,
    TodoReminderType reminderType,
    LocalDateTime customReminderAt,
    Boolean sendEmailReminder,
    LocalTime dueTime,
    LocalTime startTime,
    LocalTime dueEndTime,
    Boolean isAllDay,
    // --- Posicionamento opcional (ex: duplicar abaixo da tarefa referente) ---
    UUID afterTaskId,
    // --- Checklist inicial opcional (criação em lote em 1 requisição) ---
    List<ChecklistItemInput> checklistItems
) {
  public record ChecklistItemInput(String name, Boolean isRewarded) {
    public ChecklistItemInput(String name) {
      this(name, null);
    }
  }

  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt, Boolean sendEmailReminder,
      LocalTime dueTime, LocalTime startTime, LocalTime dueEndTime, Boolean isAllDay,
      UUID afterTaskId) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, sendEmailReminder,
        dueTime, startTime, dueEndTime, isAllDay, afterTaskId, null);
  }

  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt, Boolean sendEmailReminder,
      LocalTime dueTime, LocalTime startTime, LocalTime dueEndTime, Boolean isAllDay) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, sendEmailReminder,
        dueTime, startTime, dueEndTime, isAllDay, null);
  }
  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt, Boolean sendEmailReminder,
      LocalTime dueTime, LocalTime dueEndTime) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, sendEmailReminder, dueTime, null, dueEndTime, false);
  }

  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt, Boolean sendEmailReminder,
      LocalTime dueTime) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, sendEmailReminder, dueTime, null, null, false);
  }

  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt, Boolean sendEmailReminder) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, sendEmailReminder, null);
  }

  public CreateTaskCommand(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      TodoReminderType reminderType, LocalDateTime customReminderAt) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, reminderType, customReminderAt, false, null);
  }
}
