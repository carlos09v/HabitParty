"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import type {
  DashboardColumnOption,
  DashboardFocusRecordSummary,
  DashboardTransactionSummary,
  DashboardWorkspaceOption,
  WeeklyCalendarTaskSummary,
} from "@/types/dashboard";
import type { FocusActivity } from "@/types/focus";
import type { Task } from "@/types/task";
import {
  buildReadOnlySets,
  isTaskInReadOnlyScope,
  toWeeklyCalendarTaskSummary,
} from "@/utils/taskMapper";

export interface DashboardSharedDataValue {
  initialTasks: Task[];
  calendarTasks: WeeklyCalendarTaskSummary[];
  transactions: DashboardTransactionSummary[];
  focusActivities: FocusActivity[];
  focusRecords: DashboardFocusRecordSummary[];
  allColumns: DashboardColumnOption[];
  readOnlyWorkspaceIds: ReadonlySet<string>;
  readOnlyColumnIds: ReadonlySet<string>;
}

const DashboardSharedDataContext =
  createContext<DashboardSharedDataValue | null>(null);

interface DashboardSharedDataProviderProps {
  initialTasks: Task[];
  workspaces: DashboardWorkspaceOption[];
  allColumns: DashboardColumnOption[];
  transactions: DashboardTransactionSummary[];
  focusActivities: FocusActivity[];
  focusRecords: DashboardFocusRecordSummary[];
  children: ReactNode;
}

/**
 * Provider fino no nível da página `/dashboard` que recebe uma única cópia
 * dos arrays compartilhados entre `DashboardMain`, `WeeklyCalendar` e `ActivitiesWidget`,
 * eliminando serialização duplicada no payload RSC Flight (incluindo `calendarTasks`,
 * derivado em memória a partir de `initialTasks`).
 */
export function DashboardSharedDataProvider({
  initialTasks,
  workspaces,
  allColumns,
  transactions,
  focusActivities,
  focusRecords,
  children,
}: DashboardSharedDataProviderProps) {
  const { readOnlyWorkspaceIds, readOnlyColumnIds } = useMemo(
    () => buildReadOnlySets(workspaces, allColumns),
    [workspaces, allColumns],
  );

  const calendarTasks = useMemo(() => {
    if (readOnlyWorkspaceIds.size === 0 && readOnlyColumnIds.size === 0) {
      return initialTasks.map(toWeeklyCalendarTaskSummary);
    }
    const result: WeeklyCalendarTaskSummary[] = [];
    for (const task of initialTasks) {
      if (
        !isTaskInReadOnlyScope(task, readOnlyWorkspaceIds, readOnlyColumnIds)
      ) {
        result.push(toWeeklyCalendarTaskSummary(task));
      }
    }
    return result;
  }, [initialTasks, readOnlyWorkspaceIds, readOnlyColumnIds]);

  const value = useMemo<DashboardSharedDataValue>(
    () => ({
      initialTasks,
      calendarTasks,
      transactions,
      focusActivities,
      focusRecords,
      allColumns,
      readOnlyWorkspaceIds,
      readOnlyColumnIds,
    }),
    [
      initialTasks,
      calendarTasks,
      transactions,
      focusActivities,
      focusRecords,
      allColumns,
      readOnlyWorkspaceIds,
      readOnlyColumnIds,
    ],
  );

  return (
    <DashboardSharedDataContext.Provider value={value}>
      {children}
    </DashboardSharedDataContext.Provider>
  );
}

export function useDashboardSharedData(): DashboardSharedDataValue | null {
  return useContext(DashboardSharedDataContext);
}
