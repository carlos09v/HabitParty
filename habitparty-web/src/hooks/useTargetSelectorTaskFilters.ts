"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLatestRef } from "@/hooks/useLatestRef";
import type {
  FocusActiveTarget,
  FocusActivity,
  FocusableTaskItem,
} from "@/types/focus";
import { normalizeSearchText } from "@/utils";
import {
  isRestDayDailyFocusableTask,
  isTaskRecentInActivity,
  sortFocusableTasks,
} from "@/utils/focusTaskOrdering";

export type TaskScopeOption = "LINKED" | "TODAY" | "ALL";
export type TaskTypeFilterOption = "ALL" | "daily" | "todo";

export interface TargetTaskSection {
  key: string;
  label: string | null;
  tasks: FocusableTaskItem[];
}

interface UseTargetSelectorTaskFiltersParams {
  isOpen: boolean;
  activities: FocusActivity[];
  focusableTasks: FocusableTaskItem[];
  currentTarget?: FocusActiveTarget | null;
}

export function useTargetSelectorTaskFilters({
  isOpen,
  activities,
  focusableTasks,
  currentTarget,
}: UseTargetSelectorTaskFiltersParams) {
  const t = useTranslations("focus.targetSelector");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskTypeFilter, setTaskTypeFilter] =
    useState<TaskTypeFilterOption>("ALL");
  const [taskScope, setTaskScope] = useState<TaskScopeOption>("ALL");
  const [taskColumnFilter, setTaskColumnFilter] = useState<string>("ALL");
  const [showRestDayDailies, setShowRestDayDailies] = useState(false);

  const activeActivityId =
    currentTarget?.type === "activity" ? currentTarget.id : null;
  const activeActivity = useMemo(
    () =>
      activeActivityId
        ? activities.find((act) => act.id === activeActivityId)
        : undefined,
    [activities, activeActivityId],
  );

  const activityHasLinkedColumns = useMemo(() => {
    if (!activeActivityId) return false;
    if ((activeActivity?.linkedColumnIds?.length ?? 0) > 0) return true;
    return focusableTasks.some(
      (task) => task.linkedFocusActivityId === activeActivityId,
    );
  }, [activeActivityId, activeActivity?.linkedColumnIds, focusableTasks]);

  const linkedTasksCount = useMemo(() => {
    if (!activeActivityId) return 0;
    return focusableTasks.filter(
      (task) =>
        task.linkedFocusActivityId === activeActivityId &&
        (!isRestDayDailyFocusableTask(task) ||
          task.id === currentTarget?.taskId),
    ).length;
  }, [focusableTasks, activeActivityId, currentTarget?.taskId]);

  const todayTasksCount = useMemo(
    () =>
      focusableTasks.filter(
        (task) =>
          Boolean(task.dueToday || task.overdue) &&
          (!isRestDayDailyFocusableTask(task) ||
            task.id === currentTarget?.taskId),
      ).length,
    [focusableTasks, currentTarget?.taskId],
  );

  const allActiveTasksCount = useMemo(
    () =>
      focusableTasks.filter(
        (task) =>
          !isRestDayDailyFocusableTask(task) ||
          task.id === currentTarget?.taskId,
      ).length,
    [focusableTasks, currentTarget?.taskId],
  );

  const defaultTaskScope: TaskScopeOption =
    linkedTasksCount > 0 ? "LINKED" : todayTasksCount > 0 ? "TODAY" : "ALL";
  const defaultTaskScopeRef = useLatestRef(defaultTaskScope);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    setTaskSearch("");
    setTaskTypeFilter("ALL");
    setTaskColumnFilter("ALL");
    setShowRestDayDailies(false);
    setTaskScope(defaultTaskScopeRef.current);
  }, [isOpen, defaultTaskScopeRef]);

  const indexedTasks = useMemo(
    () =>
      focusableTasks.map((task) => ({
        task,
        haystack: normalizeSearchText(
          [task.title, task.columnTitle, task.workspaceName]
            .filter(Boolean)
            .join(" "),
        ),
      })),
    [focusableTasks],
  );

  const scopedTasks = useMemo(() => {
    const isSearching = taskSearch.trim().length > 0;
    return indexedTasks.filter(({ task }) => {
      const allowTask =
        isSearching ||
        !isRestDayDailyFocusableTask(task) ||
        task.id === currentTarget?.taskId;
      if (taskScope === "LINKED" && activeActivityId) {
        return task.linkedFocusActivityId === activeActivityId && allowTask;
      }
      if (taskScope === "TODAY") {
        return Boolean(task.dueToday || task.overdue) && allowTask;
      }
      return true;
    });
  }, [
    indexedTasks,
    taskSearch,
    taskScope,
    activeActivityId,
    currentTarget?.taskId,
  ]);

  const availableColumnsInScope = useMemo(() => {
    const map = new Map<string, string>();
    for (const { task } of scopedTasks) {
      if (task.columnId && task.columnTitle && !map.has(task.columnId)) {
        map.set(task.columnId, task.columnTitle);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [scopedTasks]);

  const effectiveColumnFilter =
    taskColumnFilter !== "ALL" &&
    availableColumnsInScope.some((col) => col.id === taskColumnFilter)
      ? taskColumnFilter
      : "ALL";

  const { filteredTasks, restDayTasks } = useMemo(() => {
    const trimmedQuery = taskSearch.trim();
    const q = normalizeSearchText(trimmedQuery);
    const isSearching = trimmedQuery.length > 0;

    const matched = scopedTasks
      .filter(({ task, haystack }) => {
        if (taskTypeFilter !== "ALL" && task.type !== taskTypeFilter) {
          return false;
        }
        if (
          effectiveColumnFilter !== "ALL" &&
          task.columnId !== effectiveColumnFilter
        ) {
          return false;
        }
        if (!q) return true;
        return haystack.includes(q);
      })
      .map(({ task }) => task);

    const primary: FocusableTaskItem[] = [];
    const hiddenRestDay: FocusableTaskItem[] = [];

    for (const task of matched) {
      const isRestDay =
        isRestDayDailyFocusableTask(task) && task.id !== currentTarget?.taskId;
      if (isRestDay && taskScope === "ALL" && !isSearching) {
        hiddenRestDay.push(task);
      } else {
        primary.push(task);
      }
    }

    const sortOptions = {
      activeActivityId,
      selectedTaskId: currentTarget?.taskId ?? null,
      prioritizeLinkedList: Boolean(activeActivityId && taskScope !== "LINKED"),
      linkedPriority: "afterToday" as const,
      sortTieBreaker: "original" as const,
    };

    return {
      filteredTasks: sortFocusableTasks(primary, sortOptions),
      restDayTasks: sortFocusableTasks(hiddenRestDay, sortOptions),
    };
  }, [
    scopedTasks,
    taskSearch,
    taskTypeFilter,
    effectiveColumnFilter,
    currentTarget?.taskId,
    activeActivityId,
    taskScope,
  ]);

  const taskSections = useMemo<TargetTaskSection[]>(() => {
    const isSearching = taskSearch.trim().length > 0;
    if (isSearching || filteredTasks.length === 0) {
      return [{ key: "flat", label: null, tasks: filteredTasks }];
    }

    const selected: FocusableTaskItem[] = [];
    const recent: FocusableTaskItem[] = [];
    const dueOrOverdue: FocusableTaskItem[] = [];
    const others: FocusableTaskItem[] = [];

    for (const task of filteredTasks) {
      if (currentTarget?.taskId && task.id === currentTarget.taskId) {
        selected.push(task);
      } else if (isTaskRecentInActivity(task, activeActivityId)) {
        recent.push(task);
      } else if (task.overdue || task.dueToday) {
        dueOrOverdue.push(task);
      } else {
        others.push(task);
      }
    }

    const nonEmptyBuckets: TargetTaskSection[] = [];
    if (recent.length > 0) {
      nonEmptyBuckets.push({
        key: "recent",
        label: t("recentInActivitySection"),
        tasks: recent,
      });
    }
    if (dueOrOverdue.length > 0) {
      nonEmptyBuckets.push({
        key: "today",
        label: t("dueTodaySection"),
        tasks: dueOrOverdue,
      });
    }
    if (others.length > 0) {
      nonEmptyBuckets.push({
        key: "others",
        label: t("otherTasksSection"),
        tasks: others,
      });
    }

    if (nonEmptyBuckets.length <= 1) {
      return [{ key: "flat", label: null, tasks: filteredTasks }];
    }

    return selected.length > 0
      ? [{ key: "selected", label: null, tasks: selected }, ...nonEmptyBuckets]
      : nonEmptyBuckets;
  }, [filteredTasks, taskSearch, activeActivityId, currentTarget?.taskId, t]);

  return {
    activeActivityId,
    activityHasLinkedColumns,
    taskSearch,
    setTaskSearch,
    taskTypeFilter,
    setTaskTypeFilter,
    taskScope,
    setTaskScope,
    setTaskColumnFilter,
    showRestDayDailies,
    setShowRestDayDailies,
    linkedTasksCount,
    todayTasksCount,
    allActiveTasksCount,
    availableColumnsInScope,
    effectiveColumnFilter,
    filteredTasks,
    restDayTasks,
    taskSections,
  };
}
