"use client";

import { FREE_ACTIVE_WORKSPACE_LIMIT } from "@/constants/routine";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type { WeeklyCalendarTaskSummary } from "@/types/dashboard";
import type { Task } from "@/types/task";
import {
  getTodayDateString,
  isTaskCompletedOnDate,
  isTaskScheduledForDate,
} from "@/utils/dashboardMetrics";

export interface TodayTasksBadgeDelta {
  completedDelta: number;
  totalDelta: number;
}

const ZERO_DELTA: TodayTasksBadgeDelta = {
  completedDelta: 0,
  totalDelta: 0,
};

type BadgeTaskCandidate = WeeklyCalendarTaskSummary & {
  workspaceId?: string | null;
};

/**
 * Verifica se um workspace está em modo somente-leitura para o usuário atual (plano Free com > 2 ambientes).
 */
export function isWorkspaceReadOnlyForCurrentUser(
  workspaceId?: string | null,
): boolean {
  if (!workspaceId) return false;
  const isPremium = Boolean(useUserStore.getState().user?.isPremium);
  if (isPremium) return false;
  const workspaces = useWorkspaceStore.getState().workspaces;
  if (workspaces.length <= FREE_ACTIVE_WORKSPACE_LIMIT) return false;
  const wsIndex = workspaces.findIndex((ws) => ws.id === workspaceId);
  return wsIndex >= FREE_ACTIVE_WORKSPACE_LIMIT;
}

function resolveTodayIso(timeZone?: string | null): string {
  const effectiveTz = timeZone ?? useUserStore.getState().user?.timezone;
  return getTodayDateString(new Date(), effectiveTz);
}

/**
 * Verifica se a tarefa entra no contador do badge da Sidebar (Diárias/Afazeres de hoje em workspaces graváveis).
 */
export function isTaskCountedInTodayBadge(
  task: BadgeTaskCandidate,
  todayIso: string,
): boolean {
  if (isWorkspaceReadOnlyForCurrentUser(task.workspaceId)) {
    return false;
  }
  return isTaskScheduledForDate(task, todayIso, { includeHabits: false });
}

export function applyTodayTasksBadgeDelta(
  delta: TodayTasksBadgeDelta,
  timeZone?: string | null,
): void {
  if (delta.completedDelta === 0 && delta.totalDelta === 0) return;
  useUserStore
    .getState()
    .adjustTodayTasksProgress(resolveTodayIso(timeZone), delta);
}

export function revertTodayTasksBadgeDelta(
  delta: TodayTasksBadgeDelta,
  timeZone?: string | null,
): void {
  if (delta.completedDelta === 0 && delta.totalDelta === 0) return;
  useUserStore.getState().adjustTodayTasksProgress(resolveTodayIso(timeZone), {
    completedDelta: -delta.completedDelta,
    totalDelta: -delta.totalDelta,
  });
}

/**
 * Aplica ajuste otimista imediato ao concluir ou desmarcar uma tarefa fora/dentro da Dashboard.
 * Retorna o delta efetivamente aplicado para rollback seguro em erro ou `statusChanged === false`.
 */
export function applyOptimisticTodayTaskBadgeForToggle(
  task: BadgeTaskCandidate,
  completed: boolean,
  timeZone?: string | null,
): TodayTasksBadgeDelta {
  const effectiveTz = timeZone ?? useUserStore.getState().user?.timezone;
  const todayIso = getTodayDateString(new Date(), effectiveTz);
  if (!isTaskCountedInTodayBadge(task, todayIso)) {
    return ZERO_DELTA;
  }
  const wasCompletedToday = isTaskCompletedOnDate(task, todayIso, effectiveTz);
  if (completed && !wasCompletedToday) {
    const delta = { completedDelta: 1, totalDelta: 0 };
    useUserStore.getState().adjustTodayTasksProgress(todayIso, delta);
    return delta;
  }
  if (!completed && wasCompletedToday) {
    const delta = { completedDelta: -1, totalDelta: 0 };
    useUserStore.getState().adjustTodayTasksProgress(todayIso, delta);
    return delta;
  }
  return ZERO_DELTA;
}

export function applyOptimisticTodayTaskBadgeForCreate(
  task: BadgeTaskCandidate,
  timeZone?: string | null,
): TodayTasksBadgeDelta {
  const effectiveTz = timeZone ?? useUserStore.getState().user?.timezone;
  const todayIso = getTodayDateString(new Date(), effectiveTz);
  if (!isTaskCountedInTodayBadge(task, todayIso)) {
    return ZERO_DELTA;
  }
  const delta = {
    completedDelta: isTaskCompletedOnDate(task, todayIso, effectiveTz) ? 1 : 0,
    totalDelta: 1,
  };
  useUserStore.getState().adjustTodayTasksProgress(todayIso, delta);
  return delta;
}

export function applyOptimisticTodayTaskBadgeForDelete(
  task: BadgeTaskCandidate,
  timeZone?: string | null,
): TodayTasksBadgeDelta {
  const effectiveTz = timeZone ?? useUserStore.getState().user?.timezone;
  const todayIso = getTodayDateString(new Date(), effectiveTz);
  if (!isTaskCountedInTodayBadge(task, todayIso)) {
    return ZERO_DELTA;
  }
  const delta = {
    completedDelta: isTaskCompletedOnDate(task, todayIso, effectiveTz) ? -1 : 0,
    totalDelta: -1,
  };
  useUserStore.getState().adjustTodayTasksProgress(todayIso, delta);
  return delta;
}

export function applyOptimisticTodayTaskBadgeForUpdate(
  previousTask: Task,
  nextTask: Task,
  timeZone?: string | null,
): TodayTasksBadgeDelta {
  const effectiveTz = timeZone ?? useUserStore.getState().user?.timezone;
  const todayIso = getTodayDateString(new Date(), effectiveTz);
  const wasCounted = isTaskCountedInTodayBadge(previousTask, todayIso);
  const isCounted = isTaskCountedInTodayBadge(nextTask, todayIso);
  const wasCompleted =
    wasCounted && isTaskCompletedOnDate(previousTask, todayIso, effectiveTz);
  const isCompleted =
    isCounted && isTaskCompletedOnDate(nextTask, todayIso, effectiveTz);
  const delta = {
    completedDelta: (isCompleted ? 1 : 0) - (wasCompleted ? 1 : 0),
    totalDelta: (isCounted ? 1 : 0) - (wasCounted ? 1 : 0),
  };
  if (delta.completedDelta === 0 && delta.totalDelta === 0) {
    return ZERO_DELTA;
  }
  useUserStore.getState().adjustTodayTasksProgress(todayIso, delta);
  return delta;
}
