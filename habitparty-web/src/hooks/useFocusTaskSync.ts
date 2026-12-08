"use client";

import { useEffect } from "react";
import { normalizeTaskType } from "@/constants/task";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useUserStore } from "@/store/userStore";
import type { Task, TaskResponseDTO } from "@/types/task";
import { calculateTaskReward } from "@/utils/economy";
import {
  resolveRelevantTaskFocusMinutes,
  resolveSuggestedFocusEffortTier,
} from "@/utils/taskEffortPolicy";
import {
  computeOptimisticHabitDelta,
  mergeTaskWithResponseDTO,
} from "@/utils/taskMapper";

export interface FocusRecordedEventDetail {
  taskId?: string;
  durationMinutes?: number;
  todayDurationMinutes?: number;
  cycles?: number;
}

export function dispatchTaskFocusRecorded(detail: FocusRecordedEventDetail) {
  if (typeof window === "undefined" || !detail.taskId) return;
  window.dispatchEvent(
    new CustomEvent<FocusRecordedEventDetail>(
      "habitparty:task-focus-recorded",
      { detail },
    ),
  );
}

export interface FocusTaskCompletedEventDetail {
  taskId?: string;
  updatedTask?: TaskResponseDTO;
}

export interface TaskEffortUpgradedEventDetail {
  taskId?: string;
  updatedTask?: TaskResponseDTO;
}

export function dispatchTaskEffortUpgraded(
  detail: TaskEffortUpgradedEventDetail,
) {
  if (typeof window === "undefined" || !detail.taskId) return;
  window.dispatchEvent(
    new CustomEvent<TaskEffortUpgradedEventDetail>(
      "habitparty:task-effort-upgraded",
      { detail },
    ),
  );
}

export function dispatchOpenTaskFocusHistory(task: Task) {
  if (typeof window === "undefined" || !task?.id) return;
  window.dispatchEvent(
    new CustomEvent<{ task: Task }>("habitparty:open-task-focus-history", {
      detail: { task },
    }),
  );
}

export function applyFocusRecordedToTask(
  task: Task,
  durationMinutes: number,
  cycles: number,
  todayDurationMinutes?: number,
): Task {
  const effectiveTodayDelta =
    todayDurationMinutes !== undefined ? todayDurationMinutes : durationMinutes;
  const nextTotalFocusMinutes = Math.max(
    0,
    (task.totalFocusMinutes ?? 0) + durationMinutes,
  );
  const nextTodayFocusMinutes = Math.max(
    0,
    (task.todayFocusMinutes ?? 0) + effectiveTodayDelta,
  );

  let nextEffortSuggestion = task.effortSuggestion;
  if (
    nextEffortSuggestion &&
    (durationMinutes < 0 || effectiveTodayDelta < 0)
  ) {
    const taskType = normalizeTaskType(task);
    const relevantMinutes = resolveRelevantTaskFocusMinutes(
      taskType,
      nextTodayFocusMinutes,
      nextTotalFocusMinutes,
    );
    const nextTier = resolveSuggestedFocusEffortTier(relevantMinutes, taskType);
    const stillMatchesSuggestion =
      nextTier !== null &&
      nextTier.difficulty === nextEffortSuggestion.suggestedDifficulty &&
      nextTier.effortUnits >= nextEffortSuggestion.suggestedEffortUnits;
    if (!stillMatchesSuggestion) {
      nextEffortSuggestion = null;
    }
  }

  return {
    ...task,
    totalFocusMinutes: nextTotalFocusMinutes,
    todayFocusMinutes: nextTodayFocusMinutes,
    focusCyclesCount: Math.max(0, (task.focusCyclesCount ?? 0) + cycles),
    ...(nextEffortSuggestion !== task.effortSuggestion
      ? { effortSuggestion: nextEffortSuggestion }
      : {}),
  };
}

export function applyFocusCompletionToTask(
  task: Task,
  timeZone?: string | null,
  updatedTask?: TaskResponseDTO,
): Task {
  if (normalizeTaskType(task) === "habit") {
    if (updatedTask) {
      return mergeTaskWithResponseDTO(task, updatedTask, timeZone);
    }
    return {
      ...task,
      ...computeOptimisticHabitDelta(task, 1, timeZone),
      completed: true,
      hasClaimedReward: true,
    };
  }

  if (updatedTask) {
    const merged = mergeTaskWithResponseDTO(task, updatedTask, timeZone);
    return {
      ...merged,
      completed: true,
      hasClaimedReward: true,
      lastCompletedAt: merged.lastCompletedAt ?? new Date().toISOString(),
    };
  }

  const nextChecklist =
    task.checklist && task.checklist.length > 0
      ? task.checklist.map((item) => ({ ...item, isCompleted: true }))
      : task.checklist;
  const reward = calculateTaskReward({
    ...task,
    checklist: nextChecklist,
    timeZone,
  });

  return {
    ...task,
    completed: true,
    hasClaimedReward: true,
    lastCompletedAt: new Date().toISOString(),
    checklist: nextChecklist,
    rewardXp: reward.xp,
    rewardGold: reward.gold,
  };
}

interface UseFocusTaskSyncOptions {
  onFocusRecorded?: (
    taskId: string,
    durationMinutes: number,
    cycles: number,
    todayDurationMinutes?: number,
  ) => void;
  onTaskCompleted?: (taskId: string, transformTask: (t: Task) => Task) => void;
}

/**
 * Hook unificado para sincronizar eventos do Palco/Widget de Foco (`habitparty:task-focus-recorded`,
 * `habitparty:task-completed-from-focus` e `habitparty:task-effort-upgraded`) com listas de tarefas,
 * colunas do Kanban e popovers.
 */
export function useFocusTaskSync({
  onFocusRecorded,
  onTaskCompleted,
}: UseFocusTaskSyncOptions) {
  const onFocusRecordedRef = useLatestRef(onFocusRecorded);
  const onTaskCompletedRef = useLatestRef(onTaskCompleted);

  useEffect(() => {
    const handleFocusRecorded = (event: Event) => {
      const detail = (event as CustomEvent<FocusRecordedEventDetail>).detail;
      if (!detail?.taskId) return;
      onFocusRecordedRef.current?.(
        detail.taskId,
        detail.durationMinutes ?? 0,
        detail.cycles ?? 0,
        detail.todayDurationMinutes,
      );
    };

    const handleTaskCompleted = (event: Event) => {
      const detail = (event as CustomEvent<FocusTaskCompletedEventDetail>)
        .detail;
      if (!detail?.taskId) return;
      const tz = useUserStore.getState().user?.timezone;
      onTaskCompletedRef.current?.(detail.taskId, (task) =>
        applyFocusCompletionToTask(task, tz, detail.updatedTask),
      );
    };

    const handleTaskEffortUpgraded = (event: Event) => {
      const detail = (event as CustomEvent<TaskEffortUpgradedEventDetail>)
        .detail;
      if (!detail?.taskId || !detail.updatedTask) return;
      const updatedDto = detail.updatedTask;
      const tz = useUserStore.getState().user?.timezone;
      onTaskCompletedRef.current?.(detail.taskId, (task) => ({
        ...mergeTaskWithResponseDTO(task, updatedDto, tz),
        effortSuggestion: null,
      }));
    };

    window.addEventListener(
      "habitparty:task-focus-recorded",
      handleFocusRecorded,
    );
    window.addEventListener(
      "habitparty:task-completed-from-focus",
      handleTaskCompleted,
    );
    window.addEventListener(
      "habitparty:task-effort-upgraded",
      handleTaskEffortUpgraded,
    );
    return () => {
      window.removeEventListener(
        "habitparty:task-focus-recorded",
        handleFocusRecorded,
      );
      window.removeEventListener(
        "habitparty:task-completed-from-focus",
        handleTaskCompleted,
      );
      window.removeEventListener(
        "habitparty:task-effort-upgraded",
        handleTaskEffortUpgraded,
      );
    };
  }, [onFocusRecordedRef, onTaskCompletedRef]);
}
