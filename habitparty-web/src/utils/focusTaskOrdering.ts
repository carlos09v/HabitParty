import type { FocusableTaskItem } from "@/types/focus";

function parseTimestampMs(raw?: string | null): number {
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Retorna o timestamp (ms) do último foco de uma tarefa na atividade informada,
 * consultando primeiro o mapa por atividade (`recentFocusedAtByActivityId`) e usando
 * `lastFocusActivityId`/`lastFocusedAt` como fallback retrocompatível.
 */
export function getTaskRecentFocusMsForActivity(
  task: FocusableTaskItem,
  activityId?: string | null,
): number {
  if (!activityId) return 0;
  const perActivity = task.recentFocusedAtByActivityId?.[activityId];
  if (perActivity) {
    return parseTimestampMs(perActivity);
  }
  if (task.lastFocusActivityId === activityId && task.lastFocusedAt) {
    return parseTimestampMs(task.lastFocusedAt);
  }
  return 0;
}

export function isTaskRecentInActivity(
  task: FocusableTaskItem,
  activityId?: string | null,
): boolean {
  return getTaskRecentFocusMsForActivity(task, activityId) > 0;
}

export interface SortFocusableTasksOptions {
  activeActivityId?: string | null;
  selectedTaskId?: string | null;
  prioritizeLinkedList?: boolean;
  linkedPriority?: "beforeRecent" | "afterToday";
  sortTieBreaker?: "original" | "focusAndTitle";
}

/**
 * Ordenação determinística compartilhada entre o Seletor do Palco de Foco e o Registro Manual.
 * Pré-computa timestamps fora do comparator para evitar alocações de `Date` em O(N log N).
 */
export function sortFocusableTasks(
  tasks: ReadonlyArray<FocusableTaskItem>,
  options: SortFocusableTasksOptions = {},
): FocusableTaskItem[] {
  const {
    activeActivityId = null,
    selectedTaskId = null,
    prioritizeLinkedList = true,
    linkedPriority = "beforeRecent",
    sortTieBreaker = "original",
  } = options;

  const decorated = tasks.map((task, originalIndex) => ({
    task,
    originalIndex,
    isSelected: selectedTaskId && task.id === selectedTaskId ? 1 : 0,
    isCompleted: task.completed ? 1 : 0,
    isLinked:
      prioritizeLinkedList &&
      activeActivityId &&
      task.linkedFocusActivityId === activeActivityId
        ? 1
        : 0,
    recentMs: getTaskRecentFocusMsForActivity(task, activeActivityId),
    isOverdue: task.overdue ? 1 : 0,
    isDueToday: task.dueToday ? 1 : 0,
  }));

  decorated.sort((a, b) => {
    if (a.isSelected !== b.isSelected) return b.isSelected - a.isSelected;
    if (a.isCompleted !== b.isCompleted) return a.isCompleted - b.isCompleted;
    if (linkedPriority === "beforeRecent" && a.isLinked !== b.isLinked) {
      return b.isLinked - a.isLinked;
    }
    if (a.recentMs !== b.recentMs) return b.recentMs - a.recentMs;
    if (a.isOverdue !== b.isOverdue) return b.isOverdue - a.isOverdue;
    if (a.isDueToday !== b.isDueToday) return b.isDueToday - a.isDueToday;
    if (linkedPriority === "afterToday" && a.isLinked !== b.isLinked) {
      return b.isLinked - a.isLinked;
    }

    if (sortTieBreaker === "focusAndTitle") {
      const focusDiff =
        (b.task.totalFocusMinutes ?? 0) - (a.task.totalFocusMinutes ?? 0);
      if (focusDiff !== 0) return focusDiff;
      return a.task.title.localeCompare(b.task.title);
    }

    return a.originalIndex - b.originalIndex;
  });

  return decorated.map(({ task }) => task);
}
