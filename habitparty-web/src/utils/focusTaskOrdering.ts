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

/**
 * Identifica Dailies em dia de folga que ainda não acumularam foco hoje,
 * permitindo ocultá-las das sugestões e listas principais sem bloqueá-las em busca manual.
 */
export function isRestDayDailyFocusableTask(task: FocusableTaskItem): boolean {
  return (
    task.type === "daily" &&
    task.scheduledToday === false &&
    (task.todayFocusMinutes ?? 0) <= 0
  );
}

export function isActionableFocusableTask(task: FocusableTaskItem): boolean {
  return !task.completed && !isRestDayDailyFocusableTask(task);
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
    isRestDay: isRestDayDailyFocusableTask(task) ? 1 : 0,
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
    if (a.isRestDay !== b.isRestDay) return a.isRestDay - b.isRestDay;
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

export interface FindSuggestedTaskOptions {
  preferredColumnId?: string | null;
  excludeTaskIds?: ReadonlyArray<string>;
}

/**
 * Seleciona a melhor próxima tarefa acionável para 1-clique em uma atividade de Foco,
 * priorizando coluna preferida (continuidade), vínculo direto à atividade ou histórico recente nela.
 */
export function findSuggestedTaskForActivity(
  tasks: ReadonlyArray<FocusableTaskItem>,
  activityId?: string | null,
  options: FindSuggestedTaskOptions = {},
): FocusableTaskItem | null {
  const { preferredColumnId = null, excludeTaskIds = [] } = options;
  const excluded = excludeTaskIds.length > 0 ? new Set(excludeTaskIds) : null;

  const relevant = tasks.filter((task) => {
    if (excluded?.has(task.id)) return false;
    if (!isActionableFocusableTask(task)) return false;
    if (preferredColumnId && task.columnId === preferredColumnId) return true;
    if (!activityId) return false;
    return (
      task.linkedFocusActivityId === activityId ||
      isTaskRecentInActivity(task, activityId) ||
      task.lastFocusActivityId === activityId
    );
  });

  if (relevant.length === 0) return null;

  if (preferredColumnId) {
    const sameColumn = relevant.filter(
      (task) => task.columnId === preferredColumnId,
    );
    if (sameColumn.length > 0) {
      return (
        sortFocusableTasks(sameColumn, {
          activeActivityId: activityId,
        })[0] ?? null
      );
    }
  }

  return (
    sortFocusableTasks(relevant, {
      activeActivityId: activityId,
    })[0] ?? null
  );
}

export interface ContinuityTaskContext {
  completedTaskId: string;
  columnId?: string | null;
  linkedFocusActivityId?: string | null;
  lastFocusActivityId?: string | null;
}

/**
 * Sugere a próxima tarefa acionável após concluir uma tarefa no Palco,
 * priorizando a mesma coluna e usando a atividade associada como fallback.
 */
export function findNextContinuityTask(
  tasks: ReadonlyArray<FocusableTaskItem>,
  context: ContinuityTaskContext,
  activeActivityId?: string | null,
): FocusableTaskItem | null {
  const fallbackActivityId =
    activeActivityId ??
    context.linkedFocusActivityId ??
    context.lastFocusActivityId ??
    null;

  return findSuggestedTaskForActivity(tasks, fallbackActivityId, {
    preferredColumnId: context.columnId ?? null,
    excludeTaskIds: [context.completedTaskId],
  });
}
