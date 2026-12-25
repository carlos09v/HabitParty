import {
  DIFFICULTY_SORT_WEIGHTS,
  normalizeTaskDifficulty,
  normalizeTaskType,
  PRIORITY_SORT_WEIGHTS,
} from "@/constants/task";
import type { Task } from "@/types/task";
import { markdownToPlainText } from "@/utils/markdown";
import { doesTaskMatchTagFilter } from "@/utils/tags";
import {
  isTodoTimeOverdueToday,
  isTodoTimeOverdueTodayFast,
} from "@/utils/taskSchedule";

export interface CommonTaskFilterCriteria {
  workspaceId?: string;
  columnId?: string;
  taskType: string;
  difficulty: string;
  priority: string;
  tag: string | null;
}

export type SharedTaskSortCriterion =
  | "default"
  | "overdue"
  | "dueDate"
  | "priority"
  | "difficulty"
  | "reward";

/**
 * Predicado compartilhado de busca textual em título, descrição e tags.
 * Espera `normalizedQuery` já em minúsculas e sem espaços nas pontas.
 */
export function matchesTaskSearchQuery(
  task: Task,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) return true;
  if (task.title.toLowerCase().includes(normalizedQuery)) return true;
  if (task.description) {
    if (task.description.toLowerCase().includes(normalizedQuery)) return true;
    if (
      markdownToPlainText(task.description)
        .toLowerCase()
        .includes(normalizedQuery)
    ) {
      return true;
    }
  }
  return Boolean(
    task.tags?.some((tag) => tag.toLowerCase().includes(normalizedQuery)),
  );
}

/**
 * Predicado estrutural unificado entre Dashboard e Tasks:
 * - workspaceId e columnId (quando informados)
 * - taskType
 * - difficulty (Hábitos não possuem dificuldade na UI, portanto são excluídos)
 * - priority (comparação case-insensitive para acomodar `Low` vs `LOW`)
 * - tag (hierárquica via `doesTaskMatchTagFilter`)
 */
export function matchesCommonTaskFilters(
  task: Task,
  criteria: CommonTaskFilterCriteria,
): boolean {
  if (
    criteria.workspaceId &&
    criteria.workspaceId !== "all" &&
    task.workspaceId !== criteria.workspaceId
  ) {
    return false;
  }

  if (
    criteria.columnId &&
    criteria.columnId !== "all" &&
    task.columnId !== criteria.columnId
  ) {
    return false;
  }

  const resolvedType = normalizeTaskType(task);

  if (
    criteria.taskType !== "all" &&
    resolvedType.toUpperCase() !== criteria.taskType.toUpperCase()
  ) {
    return false;
  }

  if (criteria.difficulty !== "all") {
    if (
      resolvedType === "habit" ||
      normalizeTaskDifficulty(task.difficulty) !== criteria.difficulty
    ) {
      return false;
    }
  }

  if (criteria.priority !== "all") {
    const taskPriority = (task.priority || "NONE").toUpperCase();
    if (taskPriority !== criteria.priority.toUpperCase()) {
      return false;
    }
  }

  if (criteria.tag && !doesTaskMatchTagFilter(task, criteria.tag)) {
    return false;
  }

  return true;
}

export function getTaskPrioritySortWeight(task: Task): number {
  const priority = task.priority;
  if (priority && priority.toUpperCase() !== "NONE") {
    return PRIORITY_SORT_WEIGHTS[priority] || 0;
  }
  if (normalizeTaskType(task) === "habit") {
    const habitImportance = task.importanceType || task.importance || "";
    return PRIORITY_SORT_WEIGHTS[habitImportance] || 0;
  }
  return 0;
}

export function getTaskDueSortKey(task: Task): string {
  const datePart = task.dueDate ? task.dueDate.split("T")[0] : "9999-99-99";
  const timePart = task.dueTime || task.startTime || "99:99";
  return `${datePart}T${timePart}`;
}

export function isTodoTaskOverdueFast(
  task: Task,
  todayIso: string,
  currentMinutes: number,
): boolean {
  if (normalizeTaskType(task) !== "todo" || task.completed || !task.dueDate) {
    return false;
  }
  const datePart = task.dueDate.split("T")[0];
  if (datePart < todayIso) {
    return true;
  }
  return (
    datePart === todayIso && isTodoTimeOverdueTodayFast(task, currentMinutes)
  );
}

export function isTodoTaskOverdue(
  task: Task,
  todayIso: string,
  now: Date,
  timeZone?: string | null,
): boolean {
  if (normalizeTaskType(task) !== "todo" || task.completed || !task.dueDate) {
    return false;
  }
  const datePart = task.dueDate.split("T")[0];
  if (datePart < todayIso) {
    return true;
  }
  return datePart === todayIso && isTodoTimeOverdueToday(task, now, timeZone);
}

export interface SortableTaskEntry {
  task: Task;
  completedNum: number;
  overdueNum: number;
  hardcoreUrgentNum: number;
  dueSortKey: string;
  priorityWeight: number;
  difficultyWeight: number;
  rewardScore: number;
}

export function buildSortableTaskEntry(
  task: Task,
  isOverdue: boolean,
): SortableTaskEntry {
  return {
    task,
    completedNum: task.completed ? 1 : 0,
    overdueNum: isOverdue ? 1 : 0,
    hardcoreUrgentNum: task.isHardcoreModeEnabled && !task.completed ? 1 : 0,
    dueSortKey: getTaskDueSortKey(task),
    priorityWeight: getTaskPrioritySortWeight(task),
    difficultyWeight: DIFFICULTY_SORT_WEIGHTS[task.difficulty || ""] || 0,
    rewardScore: (task.rewardGold ?? 0) + (task.rewardXp ?? 0),
  };
}

export function compareSortableTaskEntries(
  a: SortableTaskEntry,
  b: SortableTaskEntry,
  sortBy: SharedTaskSortCriterion,
): number {
  if (sortBy === "default" || sortBy === "overdue") {
    const completedDiff = a.completedNum - b.completedNum;
    if (completedDiff !== 0) return completedDiff;

    const overdueDiff = b.overdueNum - a.overdueNum;
    if (overdueDiff !== 0) return overdueDiff;

    const hardcoreDiff = b.hardcoreUrgentNum - a.hardcoreUrgentNum;
    if (hardcoreDiff !== 0) return hardcoreDiff;

    if (a.dueSortKey !== b.dueSortKey) {
      return a.dueSortKey < b.dueSortKey ? -1 : 1;
    }

    return b.priorityWeight - a.priorityWeight;
  }

  if (sortBy === "dueDate") {
    if (a.dueSortKey !== b.dueSortKey) {
      return a.dueSortKey < b.dueSortKey ? -1 : 1;
    }
    return b.priorityWeight - a.priorityWeight;
  }

  if (sortBy === "difficulty") {
    const diff = b.difficultyWeight - a.difficultyWeight;
    return diff !== 0 ? diff : b.priorityWeight - a.priorityWeight;
  }

  if (sortBy === "priority") {
    const diff = b.priorityWeight - a.priorityWeight;
    return diff !== 0
      ? diff
      : a.dueSortKey === b.dueSortKey
        ? 0
        : a.dueSortKey < b.dueSortKey
          ? -1
          : 1;
  }

  if (sortBy === "reward") {
    return b.rewardScore - a.rewardScore;
  }

  return 0;
}

/**
 * Ordena uma lista de tarefas usando Schwartzian transform (chaves pré-computadas O(N))
 * compartilhada entre o Dashboard e o Quadro Kanban (`/tasks`).
 */
export function sortTasksByCriterion(
  tasks: readonly Task[],
  sortBy: SharedTaskSortCriterion,
  context: { todayIso: string; currentMinutes: number },
): Task[] {
  if (tasks.length <= 1) return [...tasks];
  const entries = tasks.map((task) =>
    buildSortableTaskEntry(
      task,
      isTodoTaskOverdueFast(task, context.todayIso, context.currentMinutes),
    ),
  );
  entries.sort((a, b) => compareSortableTaskEntries(a, b, sortBy));
  return entries.map((entry) => entry.task);
}
