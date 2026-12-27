"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocale, useTranslations } from "next-intl";
import { type CSSProperties, useMemo } from "react";
import {
  getTaskBorderClass,
  hasTodoIncrementalBaseline,
  normalizeTaskType,
  TASK_PRIORITY_META,
} from "@/constants/task";
import { useCurrentDayKey } from "@/hooks/useCurrentDayKey";
import { useMinuteTicker } from "@/hooks/useMinuteTicker";
import { useTaskProgress } from "@/hooks/useTaskProgress";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type { Task } from "@/types/task";
import {
  buildDailyScheduleSummary,
  formatDailyNextOccurrenceShort,
} from "@/utils/dailySchedule";
import {
  DEFAULT_TIMEZONE,
  getTaskDueDateInfo,
  isTaskHardcoreOverdue,
} from "@/utils/date";
import { getTagLeafLabel } from "@/utils/tags";
import {
  evaluatePendingTaskEffortHint,
  normalizeTaskEffortSuggestion,
} from "@/utils/taskEffortPolicy";

export interface UseTaskItemMetaOptions {
  task: Task;
  isCompact?: boolean;
  isReadOnly?: boolean;
  onToggleCompleted?: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  activeFilter?: string;
}

/**
 * Hook leve de metadados e progresso da tarefa, SEM assinar o contexto `@dnd-kit/sortable`.
 * Ideal para linhas estáticas do Dashboard, cartões somente-leitura e DragOverlay.
 */
export function useTaskItemMeta({
  task,
  isCompact: propIsCompact,
  isReadOnly = false,
  onToggleCompleted,
  onHabitChange,
  activeFilter,
}: UseTaskItemMetaOptions) {
  const locale = useLocale() as AppLocale;
  const tWeekDays = useTranslations("dashboard.taskShared.weekDays");
  const dateFormat = useUIStore((state) => state.dateFormat);
  const timeFormat = useUIStore((state) => state.timeFormat);
  const userTimeZone = useUserStore((state) => state.user?.timezone);
  const effectiveTimeZone =
    userTimeZone ??
    (typeof window === "undefined" ? DEFAULT_TIMEZONE : undefined);
  const currentDayKey = useCurrentDayKey(userTimeZone);
  const isCompact = propIsCompact ?? false;

  const { completed, habitScore, toggleCompleted, changeHabit, isDone } =
    useTaskProgress(task, {
      onToggle: onToggleCompleted,
      onHabitChange,
    });

  const taskType = normalizeTaskType(task);
  const isHabit = taskType === "habit";
  const isDaily = taskType === "daily";
  const isTodo = taskType === "todo";
  const needsMinuteTick = Boolean(
    isTodo &&
      !isDone &&
      task.dueDate &&
      task.dueDate.split("T")[0] === currentDayKey &&
      (task.dueTime || task.startTime || task.dueEndTime),
  );
  const minuteTick = useMinuteTicker(needsMinuteTick);
  const isTodoEvent = Boolean(
    isTodo && (task.isAllDay || task.startTime || task.dueEndTime),
  );
  const dueDateInfo = useMemo(() => {
    void currentDayKey;
    void minuteTick;
    return getTaskDueDateInfo(task.dueDate, {
      activeFilter,
      locale,
      dueTime: task.dueTime,
      startTime: task.startTime,
      dueEndTime: task.dueEndTime,
      isAllDay: task.isAllDay,
      dateFormat,
      timeFormat,
      timeZone: userTimeZone,
    });
  }, [
    currentDayKey,
    minuteTick,
    task.dueDate,
    activeFilter,
    locale,
    task.dueTime,
    task.startTime,
    task.dueEndTime,
    task.isAllDay,
    dateFormat,
    timeFormat,
    userTimeZone,
  ]);
  const isTodoOverdue = Boolean(isTodo && dueDateInfo.isOverdue && !isDone);
  const borderClass = isTodoOverdue
    ? "border-l-danger-500 hover:border-l-danger-500"
    : getTaskBorderClass(task);

  const rawDisplayTag =
    task.tags && task.tags.length > 0
      ? task.tags[0]
      : task.category && task.category !== "Geral"
        ? task.category
        : null;

  const displayTag = rawDisplayTag ? getTagLeafLabel(rawDisplayTag) : null;
  const displayTagTitle = rawDisplayTag;

  const hasExtraTags = Boolean(task.tags && task.tags.length > 1);
  const extraTagsCount =
    task.tags && task.tags.length > 1 ? task.tags.length - 1 : 0;

  const priorityMeta =
    task.priority && (task.priority as string).toUpperCase() !== "NONE"
      ? TASK_PRIORITY_META[task.priority]
      : null;

  const checklistTotal = task.checklist?.length || 0;
  const checklistCompleted =
    task.checklist?.filter((item) => Boolean(item.isCompleted)).length || 0;
  const hasChecklist = checklistTotal > 0;
  const isChecklistAllDone =
    hasChecklist && checklistCompleted === checklistTotal;

  const isHardcoreOverdue = useMemo(
    () =>
      isTaskHardcoreOverdue(task, userTimeZone, {
        isDone,
        dueDateInfo,
      }),
    [task, userTimeZone, isDone, dueDateInfo],
  );

  const dailySchedule = useMemo(() => {
    if (!isDaily) return undefined;
    return buildDailyScheduleSummary(
      { ...task, completed },
      { timeZone: effectiveTimeZone, todayKey: currentDayKey },
    );
  }, [isDaily, task, completed, effectiveTimeZone, currentDayKey]);

  const isDailyScheduledToday = Boolean(
    isDaily && dailySchedule?.isScheduledToday,
  );
  const isDailyRestDay = Boolean(
    isDaily && !isDone && dailySchedule?.isRestDayToday,
  );
  const dailyNextLabel = useMemo(() => {
    if (!dailySchedule || !isDailyRestDay) return null;
    return formatDailyNextOccurrenceShort(
      dailySchedule.nextOccurrenceIso,
      dailySchedule.nextOccurrenceDiffDays,
      {
        locale,
        tomorrowLabel: tWeekDays("tomorrowShort"),
        dateFormat,
      },
    );
  }, [dailySchedule, isDailyRestDay, locale, tWeekDays, dateFormat]);

  const canCompleteYesterday = Boolean(
    !isReadOnly &&
      isDaily &&
      !task.isHardcoreModeEnabled &&
      dailySchedule?.yesterdayStatus === "missed",
  );

  const activeEffortSuggestion = useMemo(() => {
    if (isReadOnly || isHabit || !isDone) return null;
    return normalizeTaskEffortSuggestion(task.effortSuggestion);
  }, [isReadOnly, isHabit, isDone, task.effortSuggestion]);

  const hasIncrementalClaimBaseline = Boolean(
    isTodo && !isDone && hasTodoIncrementalBaseline(task),
  );

  const pendingEffortHint = useMemo(() => {
    if (isReadOnly || isHabit || isDone) return null;
    return evaluatePendingTaskEffortHint(
      {
        type: task.type,
        taskType: task.taskType,
        difficulty: task.difficulty,
        completed,
        hasClaimedReward: task.hasClaimedReward,
        claimedXp: task.claimedXp,
        claimedCoins: task.claimedCoins,
        claimedEffortUnits: task.claimedEffortUnits,
        claimedDifficulty: task.claimedDifficulty,
        checklist: task.checklist,
        todayFocusMinutes: task.todayFocusMinutes,
        totalFocusMinutes: task.totalFocusMinutes,
        streak: task.streak,
        currentStreak: task.currentStreak,
        isHardcoreModeEnabled: task.isHardcoreModeEnabled,
        hardcoreBonusEligibleFrom: task.hardcoreBonusEligibleFrom,
        hardcoreBonusEligibleToday: task.hardcoreBonusEligibleToday,
        hardcoreBonusQuotaUsedToday: task.hardcoreBonusQuotaUsedToday,
        hardcoreBonusQuotaLimit: task.hardcoreBonusQuotaLimit,
        isPenaltyApplied: task.isPenaltyApplied,
        dueDate: task.dueDate,
      },
      effectiveTimeZone,
    );
  }, [
    isReadOnly,
    isHabit,
    isDone,
    task.type,
    task.taskType,
    task.difficulty,
    completed,
    task.hasClaimedReward,
    task.claimedXp,
    task.claimedCoins,
    task.claimedEffortUnits,
    task.claimedDifficulty,
    task.checklist,
    task.todayFocusMinutes,
    task.totalFocusMinutes,
    task.streak,
    task.currentStreak,
    task.isHardcoreModeEnabled,
    task.hardcoreBonusEligibleFrom,
    task.hardcoreBonusEligibleToday,
    task.hardcoreBonusQuotaUsedToday,
    task.hardcoreBonusQuotaLimit,
    task.isPenaltyApplied,
    task.dueDate,
    effectiveTimeZone,
  ]);

  return {
    isCompact,
    completed,
    habitScore,
    toggleCompleted,
    changeHabit,
    isDone,
    taskType,
    isHabit,
    isDaily,
    isTodo,
    isTodoEvent,
    borderClass,
    dueDateInfo,
    dailySchedule,
    isDailyScheduledToday,
    isDailyRestDay,
    dailyNextLabel,
    canCompleteYesterday,
    hasIncrementalClaimBaseline,
    activeEffortSuggestion,
    pendingEffortHint,
    displayTag,
    displayTagTitle,
    hasExtraTags,
    extraTagsCount,
    priorityMeta,
    hasChecklist,
    checklistTotal,
    checklistCompleted,
    isChecklistAllDone,
    isHardcoreOverdue,
  };
}

/**
 * Hook compartilhado de `@dnd-kit/sortable` para itens arrastáveis de tarefa
 * (`SortableRoutineTaskCard` e `SortableTaskRow`), isolado para que overlays,
 * linhas do Dashboard e cartões somente-leitura nunca registrem sensores DnD.
 */
export function useSortableTaskNode({
  task,
  columnId,
  disabled = false,
}: {
  task: Task;
  columnId?: string;
  disabled?: boolean;
}) {
  const sortableData = useMemo(
    () => ({
      type: "Task" as const,
      task,
      columnId,
    }),
    [task, columnId],
  );

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: sortableData,
    disabled,
  });

  const transformStr = CSS.Translate.toString(transform);
  const resolvedTransition = isDragging ? undefined : transition;
  const style: CSSProperties = useMemo(
    () => ({
      transform: transformStr,
      transition: resolvedTransition,
    }),
    [transformStr, resolvedTransition],
  );

  return {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
    style,
  };
}
