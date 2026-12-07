"use client";

import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { isDashboardStandardFilterId } from "@/constants/dashboard";
import { normalizeTaskType } from "@/constants/task";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useMinuteTicker } from "@/hooks/useMinuteTicker";
import {
  syncDashboardFilterUrl,
  useDashboardFilterStore,
} from "@/store/dashboardFilterStore";
import { useUserStore } from "@/store/userStore";
import type { DashboardColumnOption } from "@/types/dashboard";
import type { Task, TaskFilterType } from "@/types/task";
import {
  getTodayDateString,
  isTaskScheduledForDate,
} from "@/utils/dashboardMetrics";
import {
  formatDateParts,
  getDatePartsInTimeZone,
  getOffsetDateString,
} from "@/utils/date";
import { doesTaskMatchTagFilter } from "@/utils/tags";
import {
  buildSortableTaskEntry,
  compareSortableTaskEntries,
  isTodoTaskOverdue,
  isTodoTaskOverdueFast,
  matchesCommonTaskFilters,
  matchesTaskSearchQuery,
  type SortableTaskEntry,
} from "@/utils/taskFilters";
import { isTaskInReadOnlyScope } from "@/utils/taskMapper";

export { isTodoTaskOverdue, syncDashboardFilterUrl, useDashboardFilterStore };

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoCalendarDate(val: string | null): val is string {
  if (!val) return false;
  const match = ISO_DATE_PATTERN.exec(val);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

function isDailyScheduledBetween(
  task: Task,
  startDateUtc: Date,
  daysCount: number,
): boolean {
  const cursor = new Date(startDateUtc);
  for (let i = 0; i < daysCount; i++) {
    const iso = formatDateParts(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth(),
      cursor.getUTCDate(),
    );
    if (isTaskScheduledForDate(task, iso, { includeHabits: false })) {
      return true;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return false;
}

export function useDashboardTaskFilters(
  tasks: Task[],
  validWorkspaceIds?: string[],
  validColumns?: ReadonlyArray<
    Pick<DashboardColumnOption, "id" | "workspaceId">
  >,
  options?: {
    readOnlyWorkspaceIds?: ReadonlySet<string>;
    readOnlyColumnIds?: ReadonlySet<string>;
    timeZone?: string | null;
  },
) {
  const searchParams = useSearchParams();
  const storeUserTimeZone = useUserStore((s) => s.user?.timezone);
  const userTimeZone = storeUserTimeZone ?? options?.timeZone;
  const readOnlyWorkspaceIds = options?.readOnlyWorkspaceIds;
  const readOnlyColumnIds = options?.readOnlyColumnIds;
  const todayIsoRollover = useMidnightRollover(userTimeZone);
  const hasTimedTodoToday = useMemo(
    () =>
      tasks.some((task) => {
        if (
          normalizeTaskType(task) !== "todo" ||
          task.completed ||
          !task.dueDate
        ) {
          return false;
        }
        const datePart = task.dueDate.split("T")[0];
        return (
          datePart === todayIsoRollover &&
          Boolean(task.dueTime || task.startTime || task.dueEndTime)
        );
      }),
    [tasks, todayIsoRollover],
  );
  const minuteTick = useMinuteTicker(hasTimedTodoToday);
  const activeFilter = useDashboardFilterStore((s) => s.activeFilter);
  const selectedDate = useDashboardFilterStore((s) => s.selectedDate);
  const searchQuery = useDashboardFilterStore((s) => s.searchQuery);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const advancedFilters = useDashboardFilterStore((s) => s.advancedFilters);
  const setStoreFilter = useDashboardFilterStore((s) => s.setFilter);
  const setStoreSelectedDate = useDashboardFilterStore(
    (s) => s.setSelectedDate,
  );
  const hydrateFromUrl = useDashboardFilterStore((s) => s.hydrateFromUrl);
  const setSearchQuery = useDashboardFilterStore((s) => s.setSearchQuery);
  const setAdvancedFilters = useDashboardFilterStore(
    (s) => s.setAdvancedFilters,
  );

  // Higieniza workspaceId / columnId persistidos caso o ambiente ou lista não exista mais
  // (inclusive quando a última lista é excluída ou movida para outro ambiente)
  useEffect(() => {
    const invalidWorkspace =
      advancedFilters.workspaceId !== "all" &&
      validWorkspaceIds !== undefined &&
      !validWorkspaceIds.includes(advancedFilters.workspaceId);

    const matchedColumn =
      advancedFilters.columnId !== "all" && validColumns !== undefined
        ? validColumns.find((col) => col.id === advancedFilters.columnId)
        : undefined;
    const invalidColumn =
      advancedFilters.columnId !== "all" &&
      validColumns !== undefined &&
      (!matchedColumn ||
        (advancedFilters.workspaceId !== "all" &&
          Boolean(matchedColumn.workspaceId) &&
          matchedColumn.workspaceId !== advancedFilters.workspaceId));

    const invalidTag =
      Boolean(advancedFilters.tag) &&
      tasks.length > 0 &&
      !tasks.some((task) =>
        doesTaskMatchTagFilter(task, advancedFilters.tag as string),
      );

    if (invalidWorkspace || invalidColumn || invalidTag) {
      setAdvancedFilters((prev) => ({
        ...prev,
        workspaceId: invalidWorkspace ? "all" : prev.workspaceId,
        columnId: invalidWorkspace || invalidColumn ? "all" : prev.columnId,
        tag: invalidTag ? null : prev.tag,
      }));
    }
  }, [
    advancedFilters.workspaceId,
    advancedFilters.columnId,
    advancedFilters.tag,
    validWorkspaceIds,
    validColumns,
    tasks,
    setAdvancedFilters,
  ]);

  // Inicializa a partir da URL somente quando os parâmetros da URL efetivamente mudam
  // (evita que a hidratação tardia de userTimeZone sobrescreva uma aba já clicada pelo usuário)
  const urlFilterParam = searchParams.get("filter");
  const urlDateParam = searchParams.get("date");
  const lastSyncedUrlKeyRef = useRef<string | null>(null);
  const userTimeZoneRef = useRef(userTimeZone);
  useEffect(() => {
    userTimeZoneRef.current = userTimeZone;
  }, [userTimeZone]);

  useEffect(() => {
    const validUrlDate = isValidIsoCalendarDate(urlDateParam)
      ? urlDateParam
      : null;
    const urlKey = `${urlFilterParam ?? ""}|${validUrlDate ?? ""}`;
    if (lastSyncedUrlKeyRef.current === urlKey) return;
    lastSyncedUrlKeyRef.current = urlKey;

    const todayIso = getTodayDateString(new Date(), userTimeZoneRef.current);
    const resolvedFilter: TaskFilterType =
      urlFilterParam && isDashboardStandardFilterId(urlFilterParam)
        ? urlFilterParam
        : "today";

    if (validUrlDate && validUrlDate !== todayIso) {
      hydrateFromUrl(resolvedFilter, validUrlDate);
    } else {
      const nextFilter = validUrlDate === todayIso ? "today" : resolvedFilter;
      hydrateFromUrl(nextFilter, null);
      if (validUrlDate === todayIso) {
        syncDashboardFilterUrl("today", null);
      }
    }
  }, [urlFilterParam, urlDateParam, hydrateFromUrl]);

  const effectiveFilter = activeFilter;

  const setActiveFilter = useCallback(
    (newFilter: TaskFilterType) => {
      setStoreFilter(newFilter);
      syncDashboardFilterUrl(newFilter, null);
    },
    [setStoreFilter],
  );

  const handleClearDate = useCallback(() => {
    setStoreSelectedDate(null);
    syncDashboardFilterUrl(activeFilter, null);
  }, [activeFilter, setStoreSelectedDate]);

  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();

  const { filteredTasks, overdueCount } = useMemo(() => {
    void minuteTick;
    void todayIsoRollover;
    const now = new Date();
    const nowParts = getDatePartsInTimeZone(now, userTimeZone);
    const currentMinutes = nowParts.hour * 60 + nowParts.minute;
    const todayUtc = new Date(
      Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day),
    );
    const todayIso = formatDateParts(
      nowParts.year,
      nowParts.month - 1,
      nowParts.day,
    );
    const next7DaysIso = getOffsetDateString(7, now, userTimeZone);

    const daysInCurrentMonth = new Date(
      Date.UTC(nowParts.year, nowParts.month, 0),
    ).getUTCDate();
    const remainingDaysInMonth = Math.max(
      1,
      daysInCurrentMonth - nowParts.day + 1,
    );
    // Alinha o escopo global ("all") com DashboardDailyBriefing e WeeklyCalendar:
    // exclui workspaces somente-leitura quando o filtro está em "Todos", mantendo-os visíveis
    // quando selecionados explicitamente no seletor de ambiente.
    const excludeReadOnlyInAllScope =
      advancedFilters.workspaceId === "all" &&
      Boolean(readOnlyWorkspaceIds && readOnlyColumnIds);

    const sortableEntries: SortableTaskEntry[] = [];
    let nextOverdueCount = 0;

    // Passagem única O(N): aplica filtros estruturais, calcula overdueCount, filtra janela temporal/busca
    // e pré-computa todas as chaves de ordenação (Schwartzian transform, zero Intl dentro do .sort()).
    for (const task of tasks) {
      if (
        excludeReadOnlyInAllScope &&
        isTaskInReadOnlyScope(
          task,
          readOnlyWorkspaceIds as ReadonlySet<string>,
          readOnlyColumnIds as ReadonlySet<string>,
        )
      ) {
        continue;
      }

      if (!matchesCommonTaskFilters(task, advancedFilters)) {
        continue;
      }

      const isOverdue = isTodoTaskOverdueFast(task, todayIso, currentMinutes);
      if (isOverdue) {
        nextOverdueCount += 1;
      }

      const type = normalizeTaskType(task);
      const isDaily = type === "daily";
      const isHabit = type === "habit";

      if (advancedFilters.hideCompleted && task.completed && !isHabit) {
        continue;
      }

      // 1. Filtro Temporal
      let matchesTemporal = false;

      if (selectedDate) {
        matchesTemporal = isTaskScheduledForDate(task, selectedDate, {
          includeHabits: selectedDate === todayIso,
        });
      } else if (effectiveFilter === "today") {
        matchesTemporal = isTaskScheduledForDate(task, todayIso, {
          includeHabits: true,
        });
      } else if (isHabit) {
        matchesTemporal = false;
      } else if (isDaily) {
        if (effectiveFilter === "next7days") {
          matchesTemporal = isDailyScheduledBetween(task, todayUtc, 8);
        } else if (effectiveFilter === "this_month") {
          matchesTemporal = isDailyScheduledBetween(
            task,
            todayUtc,
            remainingDaysInMonth,
          );
        } else {
          matchesTemporal = false;
        }
      } else if (!task.dueDate) {
        matchesTemporal = effectiveFilter === "nodate";
      } else {
        const datePart = task.dueDate.split("T")[0];
        switch (effectiveFilter) {
          case "next7days":
            matchesTemporal = datePart >= todayIso && datePart <= next7DaysIso;
            break;
          case "this_month": {
            const [year, month] = datePart.split("-").map(Number);
            matchesTemporal =
              datePart >= todayIso &&
              year === nowParts.year &&
              month === nowParts.month;
            break;
          }
          case "overdue":
            matchesTemporal = isOverdue;
            break;
          case "nodate":
            matchesTemporal = false;
            break;
          default:
            matchesTemporal = true;
            break;
        }
      }

      if (!matchesTemporal) {
        continue;
      }

      // 2. Busca Inline
      if (!matchesTaskSearchQuery(task, normalizedQuery)) {
        continue;
      }

      sortableEntries.push(buildSortableTaskEntry(task, isOverdue));
    }

    // 3. Ordenação sobre chaves pré-computadas (comparador compartilhado com o quadro Kanban)
    const sortBy = advancedFilters.sortBy;
    sortableEntries.sort((a, b) => compareSortableTaskEntries(a, b, sortBy));

    return {
      filteredTasks: sortableEntries.map((entry) => entry.task),
      overdueCount: nextOverdueCount,
    };
  }, [
    tasks,
    selectedDate,
    effectiveFilter,
    advancedFilters,
    normalizedQuery,
    userTimeZone,
    todayIsoRollover,
    minuteTick,
    readOnlyWorkspaceIds,
    readOnlyColumnIds,
  ]);

  return {
    activeFilter: effectiveFilter,
    setActiveFilter,
    selectedDate,
    handleClearDate,
    searchQuery,
    setSearchQuery,
    advancedFilters,
    setAdvancedFilters,
    filteredTasks,
    overdueCount,
  };
}
