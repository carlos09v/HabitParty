package com.habitparty.adapters.in.web.dtos.request;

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

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(example = """
    {
      "name": "Estudar Spring Boot",
      "description": "Revisar Clean Architecture e DDD.",
      "priority": "MEDIUM",
      "tags": ["estudos"],
      "difficulty": "MEDIUM",
      "taskType": "",
      "isHardcoreModeEnabled": false
    }
    """)
public record CreateTaskDTO(
    // --- Campos Base (Comuns a todas as tarefas) ---
    @NotBlank(message = "O nome é obrigatório.") @Size(max = 50, message = "O nome deve ter até 50 caracteres.") String name,

    @Size(max = 2000, message = "A descrição deve ter até 2000 caracteres.") String description,

    TaskPriority priority,

    @Size(max = 5, message = "Uma tarefa pode ter no máximo 5 tags.")
    List<@Size(max = 80, message = "Cada tag deve ter até 80 caracteres.") String> tags,

    TaskDifficulty difficulty,

    @NotNull(message = "O tipo da tarefa (HABIT, DAILY, TODO) é obrigatório.") TaskType taskType,

    boolean isHardcoreModeEnabled,

    LocalDate dueDate,

    // --- Campos Específicos de Hábito ---
    HabitType habitType,
    HabitResetCounter resetCounter,
    HabitImportanceType importanceType,

    // --- Campos Específicos de Daily ---
    LocalDate startDate,
    DailyRepeatType repeatType,
    Integer repeatEvery,
    List<DailyDaysOfWeek> daysOfWeek,
    DailyRepeatMonthlyOption monthlyOption,

    // --- Campos Específicos de Todo ---
    LocalTime dueTime,
    TodoReminderType reminderType,
    LocalDateTime customReminderAt, // Usado apenas se reminderType for CUSTOM
    Boolean sendEmailReminder,
    LocalTime startTime,
    LocalTime dueEndTime,
    Boolean isAllDay,

    // --- Posicionamento opcional (ex: duplicar abaixo da tarefa referente) ---
    UUID afterTaskId,

    // --- Checklist inicial opcional (criação em lote em 1 requisição) ---
    @Size(max = 50, message = "Uma tarefa pode ter no máximo 50 itens no checklist.")
    List<@Valid CreateChecklistItemDTO> checklistItems
) {
  public CreateTaskDTO(
      String name, String description, TaskPriority priority, List<String> tags,
      TaskDifficulty difficulty, TaskType taskType, boolean isHardcoreModeEnabled,
      LocalDate dueDate, HabitType habitType, HabitResetCounter resetCounter,
      HabitImportanceType importanceType, LocalDate startDate, DailyRepeatType repeatType,
      Integer repeatEvery, List<DailyDaysOfWeek> daysOfWeek, DailyRepeatMonthlyOption monthlyOption,
      LocalTime dueTime, TodoReminderType reminderType, LocalDateTime customReminderAt,
      Boolean sendEmailReminder, LocalTime startTime, LocalTime dueEndTime, Boolean isAllDay,
      UUID afterTaskId) {
    this(name, description, priority, tags, difficulty, taskType, isHardcoreModeEnabled,
        dueDate, habitType, resetCounter, importanceType, startDate, repeatType,
        repeatEvery, daysOfWeek, monthlyOption, dueTime, reminderType, customReminderAt,
        sendEmailReminder, startTime, dueEndTime, isAllDay, afterTaskId, null);
  }
}
