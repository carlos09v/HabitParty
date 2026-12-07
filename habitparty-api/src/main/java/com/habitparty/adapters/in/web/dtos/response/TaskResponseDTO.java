package com.habitparty.adapters.in.web.dtos.response;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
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

@JsonInclude(JsonInclude.Include.NON_NULL) // Oculta tudo que for null do JSON
public record TaskResponseDTO(
        UUID id,
        String name,
        String description,
        int orderIndex,
        TaskPriority priority,
        TaskDifficulty difficulty,
        TaskStatus status,
        TaskType taskType,
        List<String> tags,
        boolean isHardcoreModeEnabled,
        LocalDate dueDate,

        // --- Campos de Hábito e Daily ---
        Integer currentStreak,
        Integer highestStreak,

        // --- Campos específicos de Hábito ---
        HabitType habitType,
        HabitResetCounter resetCounter,
        HabitImportanceType importanceType,
        Integer positiveCount,
        Integer negativeCount,

        // --- Campos específicos de Daily ---
        LocalDate startDate,
        DailyRepeatType repeatType,
        Integer repeatEvery, // Alterado para Integer para permitir null
        List<DailyDaysOfWeek> daysOfWeek,
        DailyRepeatMonthlyOption monthlyOption,
        List<LocalDate> recentCompletedDates,

        // --- Campos específicos de Todo ---
        @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "HH:mm")
        LocalTime dueTime,
        @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "HH:mm")
        LocalTime startTime,
        @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "HH:mm")
        LocalTime dueEndTime,
        Boolean isAllDay,
        TodoReminderType reminderType,
        LocalDateTime reminderAt,
        Boolean isPenaltyApplied,
        Boolean sendEmailReminder,
        Boolean emailReminderSent,
        Boolean isRewardClaimed,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer claimedXp,
        @JsonInclude(JsonInclude.Include.NON_NULL) java.math.BigDecimal claimedCoins,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer claimedEffortUnits,
        @JsonInclude(JsonInclude.Include.NON_NULL) TaskDifficulty claimedDifficulty,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean statusChanged,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean rewardGranted,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer earnedXp,
        @JsonInclude(JsonInclude.Include.NON_NULL) java.math.BigDecimal earnedCoins,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean rewardReverted,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean partialReversal,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer revertedXp,
        @JsonInclude(JsonInclude.Include.NON_NULL) java.math.BigDecimal revertedCoins,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean streakReverted,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer penaltyAppliedXp,
        @JsonInclude(JsonInclude.Include.NON_NULL) java.math.BigDecimal penaltyAppliedCoins,
        OffsetDateTime lastCompletedAt,

        // --- Métricas de Foco Vinculado ---
        Integer totalFocusMinutes,
        Integer todayFocusMinutes,
        Integer focusCyclesCount,
        @JsonInclude(JsonInclude.Include.NON_NULL) TaskEffortSuggestionResponseDTO effortSuggestion,

        // --- A lista de Checklist ---
        List<ChecklistItemResponseDTO> checklist) {
    public static TaskResponseDTO fromDomain(Task task) {
        return fromDomain(task, LocalDate.now(), ZoneId.systemDefault());
    }

    public static TaskResponseDTO fromDomain(Task task, LocalDate referenceDate) {
        return fromDomain(task, referenceDate, ZoneId.systemDefault());
    }

    public static TaskResponseDTO fromDomain(Task task, LocalDate referenceDate, ZoneId zoneId) {
        return fromDomain(task, referenceDate, zoneId, (Boolean) null);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            List<LocalDate> recentCompletedDates) {
        return fromDomain(
                task, referenceDate, zoneId, null, null, null, null, null, null, null, recentCompletedDates);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            List<LocalDate> recentCompletedDates,
            Integer todayFocusMinutes,
            EffortUpgradeEvaluation effortSuggestion) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                recentCompletedDates,
                todayFocusMinutes,
                effortSuggestion);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted) {
        return fromDomain(task, referenceDate, zoneId, rewardGranted, null, null, null, null);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Boolean rewardReverted,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                rewardGranted,
                rewardReverted,
                revertedXp,
                revertedCoins,
                streakReverted,
                null,
                null,
                null);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Boolean rewardReverted,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                rewardGranted,
                rewardReverted,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                null);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Boolean rewardReverted,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins,
            List<LocalDate> recentCompletedDates) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                rewardGranted,
                null,
                null,
                rewardReverted,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                recentCompletedDates);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Integer earnedXp,
            java.math.BigDecimal earnedCoins,
            Boolean rewardReverted,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins,
            List<LocalDate> recentCompletedDates) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                rewardGranted,
                earnedXp,
                earnedCoins,
                rewardReverted,
                null,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                recentCompletedDates,
                null,
                null);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Integer earnedXp,
            java.math.BigDecimal earnedCoins,
            Boolean rewardReverted,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins,
            List<LocalDate> recentCompletedDates,
            Integer todayFocusMinutes,
            EffortUpgradeEvaluation effortSuggestion) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                rewardGranted,
                earnedXp,
                earnedCoins,
                rewardReverted,
                null,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                recentCompletedDates,
                todayFocusMinutes,
                effortSuggestion);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean rewardGranted,
            Integer earnedXp,
            java.math.BigDecimal earnedCoins,
            Boolean rewardReverted,
            Boolean partialReversal,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins,
            List<LocalDate> recentCompletedDates,
            Integer todayFocusMinutes,
            EffortUpgradeEvaluation effortSuggestion) {
        return fromDomain(
                task,
                referenceDate,
                zoneId,
                null,
                rewardGranted,
                earnedXp,
                earnedCoins,
                rewardReverted,
                partialReversal,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                recentCompletedDates,
                todayFocusMinutes,
                effortSuggestion);
    }

    public static TaskResponseDTO fromDomain(
            Task task,
            LocalDate referenceDate,
            ZoneId zoneId,
            Boolean statusChanged,
            Boolean rewardGranted,
            Integer earnedXp,
            java.math.BigDecimal earnedCoins,
            Boolean rewardReverted,
            Boolean partialReversal,
            Integer revertedXp,
            java.math.BigDecimal revertedCoins,
            Boolean streakReverted,
            Integer penaltyAppliedXp,
            java.math.BigDecimal penaltyAppliedCoins,
            List<LocalDate> recentCompletedDates,
            Integer todayFocusMinutes,
            EffortUpgradeEvaluation effortSuggestion) {
        LocalDate effectiveDate = referenceDate != null ? referenceDate : LocalDate.now();
        ZoneId effectiveZone = zoneId != null ? zoneId : ZoneId.systemDefault();
        // Converte o checklist para DTO (se existir)
        List<ChecklistItemResponseDTO> checklistDTOs = task.getChecklist() != null
                ? task.getChecklist().stream().map(ChecklistItemResponseDTO::fromDomain).toList()
                : List.of();

        Integer effectiveStreak = task instanceof Habit h
                ? (Integer) h.getEffectiveStreak(effectiveDate)
                : task instanceof Daily d
                        ? (Integer) d.getEffectiveStreak(effectiveDate)
                        : null;

        Integer effectiveHighestStreak = task instanceof Habit h
                ? (Integer) Math.max(h.getHighestStreak(), h.getEffectiveStreak(effectiveDate))
                : task instanceof Daily d
                        ? (Integer) Math.max(d.getHighestStreak(), d.getEffectiveStreak(effectiveDate))
                        : null;

        LocalDateTime rawLastCompletedAt = task instanceof Habit h
                ? h.getLastCompletedAt()
                : task instanceof Daily d
                        ? d.getLastCompletedAt()
                        : task instanceof Todo t ? t.getCompletedAt() : null;
        OffsetDateTime lastCompletedAt = rawLastCompletedAt != null
                ? rawLastCompletedAt.atZone(effectiveZone).toOffsetDateTime()
                : null;

        // Montagem do DTO dinâmico
        return new TaskResponseDTO(
                task.getId(),
                task.getName(),
                task.getDescription().orElse(null),
                task.getOrderIndex(),
                task.getPriority().orElse(null),
                task instanceof Habit ? null : task.getDifficulty(),
                task.getStatus(),
                task.getTaskType(),
                task.getTags(),
                task.isHardcoreModeEnabled(),
                task.getDueDate().orElse(null),

                // --- A Mágica do Java para extrair campos das subclasses ---

                // currentStreak efetivo e recorde no ciclo atual (Existe no Habit e no Daily)
                effectiveStreak,
                effectiveHighestStreak,

                // Específicos do Habit
                task instanceof Habit h ? h.getHabitType() : null,
                task instanceof Habit h ? h.getResetCounter() : null,
                task instanceof Habit h ? h.getImportanceType() : null,
                task instanceof Habit h ? (Integer) h.getPositiveCount() : null,
                task instanceof Habit h ? (Integer) h.getNegativeCount() : null,

                // Específicos do Daily
                task instanceof Daily d ? d.getStartDate() : null,
                task instanceof Daily d ? d.getRepeatType() : null,
                task instanceof Daily d ? (Integer) d.getRepeatEvery() : null,
                task instanceof Daily d ? d.getDaysOfWeek() : null,
                task instanceof Daily d ? d.getMonthlyOpt().orElse(null) : null,
                task instanceof Daily ? recentCompletedDates : null,

                // Específicos do Todo
                task instanceof Todo t ? t.getDueTime().orElse(null) : null,
                task instanceof Todo t ? t.getStartTime().orElse(null) : null,
                task instanceof Todo t ? t.getDueEndTime().orElse(null) : null,
                task instanceof Todo t ? t.isAllDay() : null,
                task instanceof Todo t ? t.getReminderType() : null,
                task instanceof Todo t ? t.getReminderAt().orElse(null) : null,
                task instanceof Todo t ? t.isPenaltyApplied() : null,
                task instanceof Todo t ? t.isSendEmailReminder() : null,
                task instanceof Todo t ? t.isEmailReminderSent() : null,
                task.isRewardAlreadyClaimed(effectiveDate),
                task instanceof Todo t && t.hasIncrementalClaimBaseline() ? t.getClaimedXp() : null,
                task instanceof Todo t && t.hasIncrementalClaimBaseline() ? t.getClaimedCoins() : null,
                task instanceof Todo t && t.hasIncrementalClaimBaseline() ? t.getClaimedEffortUnits() : null,
                task instanceof Todo t && t.hasIncrementalClaimBaseline() ? t.getClaimedDifficulty().orElse(null) : null,
                statusChanged,
                rewardGranted,
                earnedXp,
                earnedCoins,
                rewardReverted,
                partialReversal,
                revertedXp,
                revertedCoins,
                streakReverted,
                penaltyAppliedXp,
                penaltyAppliedCoins,
                lastCompletedAt,

                // Métricas de Foco
                task.getTotalFocusMinutes(),
                task instanceof Habit ? null : todayFocusMinutes,
                task.getFocusCyclesCount(),
                task instanceof Habit ? null : TaskEffortSuggestionResponseDTO.fromEvaluation(effortSuggestion),

                checklistDTOs);
    }
}
