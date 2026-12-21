"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEFAULT_BOARD_FILTERS } from "@/constants/task";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useMinuteTicker } from "@/hooks/useMinuteTicker";
import { useUserStore } from "@/store/userStore";
import type { BoardColumn, BoardFilterState, Task } from "@/types/task";
import { isCompletedTodoSectionTask } from "@/utils/boardDnd";
import { isTaskScheduledForDate } from "@/utils/dashboardMetrics";
import { formatDateParts, getDatePartsInTimeZone } from "@/utils/date";
import { computeTagTaskCounts, extractAvailableTagOptions } from "@/utils/tags";
import {
  isTodoTaskOverdueFast,
  matchesCommonTaskFilters,
  matchesTaskSearchQuery,
  sortTasksByCriterion,
} from "@/utils/taskFilters";
import { hasTimedTodoOnDate } from "@/utils/taskSchedule";
import { replaceUrlSearchParams } from "@/utils/urlParams";

export interface HiddenColumnMatch {
  columnId: string;
  title: string;
  count: number;
}

const URL_SEARCH_SYNC_DEBOUNCE_MS = 280;

/**
 * Hook dedicado ao controle de busca (?q= sincronizado na URL), filtros de tags,
 * tipos, dificuldade, prioridade, status, agenda temporal, modo Hardcore e
 * ordenação dentro das colunas no Kanban.
 * Utiliza useDeferredValue para garantir digitação suave a 60/120fps sem travar o thread principal.
 */
export function useBoardFilters(
  columns: BoardColumn[],
  initialSearchQuery = "",
  options?: {
    visibleColumnIds?: string[];
    timeZone?: string | null;
  },
) {
  const storeUserTimeZone = useUserStore((s) => s.user?.timezone);
  const userTimeZone = options?.timeZone ?? storeUserTimeZone;
  const visibleColumnIds = options?.visibleColumnIds;

  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const prevInitialSearchRef = useRef(initialSearchQuery);
  const lastSyncedUrlQueryRef = useRef(initialSearchQuery.trim());
  useEffect(() => {
    if (prevInitialSearchRef.current !== initialSearchQuery) {
      prevInitialSearchRef.current = initialSearchQuery;
      const incomingTrimmed = initialSearchQuery.trim();
      if (incomingTrimmed !== lastSyncedUrlQueryRef.current) {
        lastSyncedUrlQueryRef.current = incomingTrimmed;
        setSearchQuery(initialSearchQuery);
      }
    }
  }, [initialSearchQuery]);

  // Sincroniza `?q=` na URL com debounce (e limpa imediatamente quando esvaziado)
  const hasMountedUrlSyncRef = useRef(false);
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!hasMountedUrlSyncRef.current) {
      hasMountedUrlSyncRef.current = true;
      // Evita mexer na URL no mount inicial se o estado já espelha a URL
      if (trimmed === lastSyncedUrlQueryRef.current) return;
    }

    if (trimmed === lastSyncedUrlQueryRef.current) return;

    if (!trimmed) {
      lastSyncedUrlQueryRef.current = "";
      replaceUrlSearchParams((params) => {
        params.delete("q");
      });
      return;
    }

    const timer = setTimeout(() => {
      lastSyncedUrlQueryRef.current = trimmed;
      replaceUrlSearchParams((params) => {
        params.set("q", trimmed);
      });
    }, URL_SEARCH_SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [filters, setFilters] = useState<BoardFilterState>(
    DEFAULT_BOARD_FILTERS,
  );

  const todayIsoRollover = useMidnightRollover(userTimeZone);
  const needsOverdueTimeClock =
    filters.schedule === "overdue" || filters.sortBy === "overdue";

  const hasTimedTodoToday = useMemo(() => {
    if (!needsOverdueTimeClock) return false;
    return columns.some((col) =>
      hasTimedTodoOnDate(col.tasks, todayIsoRollover),
    );
  }, [columns, needsOverdueTimeClock, todayIsoRollover]);

  const minuteTick = useMinuteTicker(hasTimedTodoToday);

  const hasActiveFilterCriteria =
    searchQuery.trim() !== "" ||
    filters.taskType !== "all" ||
    filters.difficulty !== "all" ||
    filters.priority !== "all" ||
    filters.status !== "all" ||
    filters.schedule !== "all" ||
    filters.hardcoreOnly ||
    filters.tag !== null;

  const hasActiveFilters =
    hasActiveFilterCriteria || filters.sortBy !== "manual";

  const clearAllFilters = useCallback(() => {
    setSearchQuery("");
    setFilters(DEFAULT_BOARD_FILTERS);
  }, []);

  // Lista de tags únicas presentes nas tarefas atuais (estabilizadas por igualdade rasa sem mutar refs no render)
  const prevAvailableTagsRef = useRef<string[]>([]);
  const prevTagCountsRef = useRef<Record<string, number>>({});
  const { availableTags, tagCounts } = useMemo(() => {
    const allTasks = columns.flatMap((col) => col.tasks);
    const nextTags = extractAvailableTagOptions(allTasks);
    const prevTags = prevAvailableTagsRef.current;
    const tagsUnchanged =
      prevTags.length === nextTags.length &&
      prevTags.every((tag, idx) => tag === nextTags[idx]);
    const stableTags = tagsUnchanged ? prevTags : nextTags;

    const nextCounts = computeTagTaskCounts(allTasks, stableTags);
    const prevCounts = prevTagCountsRef.current;
    const prevKeys = Object.keys(prevCounts);
    const nextKeys = Object.keys(nextCounts);
    const countsUnchanged =
      prevKeys.length === nextKeys.length &&
      nextKeys.every((key) => prevCounts[key] === nextCounts[key]);
    const stableCounts = countsUnchanged ? prevCounts : nextCounts;

    return { availableTags: stableTags, tagCounts: stableCounts };
  }, [columns]);

  useIsomorphicLayoutEffect(() => {
    prevAvailableTagsRef.current = availableTags;
    prevTagCountsRef.current = tagCounts;
  }, [availableTags, tagCounts]);

  const hasDeferredFilterCriteria =
    deferredSearchQuery.trim() !== "" ||
    filters.taskType !== "all" ||
    filters.difficulty !== "all" ||
    filters.priority !== "all" ||
    filters.status !== "all" ||
    filters.schedule !== "all" ||
    filters.hardcoreOnly ||
    filters.tag !== null;

  // Cache por coluna para preservar estabilidade referencial das colunas intocadas durante filtros/ordenação
  const columnFilterCacheRef = useRef<{
    signature: string;
    entries: Map<string, { source: BoardColumn; result: BoardColumn }>;
  }>({ signature: "", entries: new Map() });

  // Colunas com tarefas filtradas e ordenadas aplicadas em memória (commit de cache em layout effect)
  const { filteredColumns, nextFilterCache } = useMemo(() => {
    const sortCriterion = filters.sortBy !== "manual" ? filters.sortBy : null;

    if (!hasDeferredFilterCriteria && !sortCriterion) {
      return {
        filteredColumns: columns,
        nextFilterCache: {
          signature: "",
          entries: new Map<
            string,
            { source: BoardColumn; result: BoardColumn }
          >(),
        },
      };
    }

    const effectiveMinuteTick = needsOverdueTimeClock ? minuteTick : 0;
    const q = deferredSearchQuery.toLowerCase().trim();
    const signature = `${q}|${filters.taskType}|${filters.difficulty}|${filters.priority}|${filters.status}|${filters.schedule}|${filters.hardcoreOnly ? "1" : "0"}|${filters.tag ?? ""}|${filters.sortBy}|${userTimeZone ?? ""}|${todayIsoRollover}|${effectiveMinuteTick}`;
    const prevCache =
      columnFilterCacheRef.current.signature === signature
        ? columnFilterCacheRef.current.entries
        : null;
    const nextCache = new Map<
      string,
      { source: BoardColumn; result: BoardColumn }
    >();

    const now = new Date();
    const nowParts = getDatePartsInTimeZone(now, userTimeZone);
    const currentMinutes = nowParts.hour * 60 + nowParts.minute;
    const todayIso = formatDateParts(
      nowParts.year,
      nowParts.month - 1,
      nowParts.day,
    );

    const canKeepArchivedCompleted =
      (filters.status === "all" || filters.status === "completed") &&
      q === "" &&
      (filters.taskType === "all" || filters.taskType === "TODO") &&
      filters.difficulty === "all" &&
      filters.priority === "all" &&
      filters.schedule === "all" &&
      !filters.hardcoreOnly &&
      filters.tag === null;

    const mapped = columns.map((col) => {
      const cached = prevCache?.get(col.id);
      if (cached && cached.source === col) {
        nextCache.set(col.id, cached);
        return cached.result;
      }

      let nextTasks: Task[] = hasDeferredFilterCriteria
        ? col.tasks.filter((task) => {
            if (!matchesTaskSearchQuery(task, q)) return false;
            if (!matchesCommonTaskFilters(task, filters)) return false;
            if (filters.status === "completed" && !task.completed) return false;
            if (filters.status === "pending" && task.completed) return false;
            if (filters.hardcoreOnly && !task.isHardcoreModeEnabled) {
              return false;
            }
            if (filters.schedule === "overdue") {
              if (!isTodoTaskOverdueFast(task, todayIso, currentMinutes)) {
                return false;
              }
            } else if (filters.schedule === "today") {
              if (
                !isTaskScheduledForDate(task, todayIso, {
                  includeHabits: false,
                })
              ) {
                return false;
              }
            }
            return true;
          })
        : col.tasks;

      if (sortCriterion && nextTasks.length > 1) {
        const activeList: Task[] = [];
        const completedTodoList: Task[] = [];
        for (const task of nextTasks) {
          if (isCompletedTodoSectionTask(task)) {
            completedTodoList.push(task);
          } else {
            activeList.push(task);
          }
        }
        const sortCtx = { todayIso, currentMinutes };
        const sortedActive = sortTasksByCriterion(
          activeList,
          sortCriterion,
          sortCtx,
        );
        const sortedCompleted = sortTasksByCriterion(
          completedTodoList,
          sortCriterion,
          sortCtx,
        );
        nextTasks = [...sortedActive, ...sortedCompleted];
      }

      const nextArchivedTotal = canKeepArchivedCompleted
        ? col.archivedTotalCount
        : 0;
      const nextArchivedCompleted = canKeepArchivedCompleted
        ? col.archivedCompletedCount
        : 0;

      const result =
        !sortCriterion &&
        nextTasks.length === col.tasks.length &&
        nextArchivedTotal === col.archivedTotalCount &&
        nextArchivedCompleted === col.archivedCompletedCount
          ? col
          : {
              ...col,
              tasks: nextTasks,
              archivedTotalCount: nextArchivedTotal,
              archivedCompletedCount: nextArchivedCompleted,
            };

      nextCache.set(col.id, { source: col, result });
      return result;
    });

    return {
      filteredColumns: mapped,
      nextFilterCache: { signature, entries: nextCache },
    };
  }, [
    columns,
    deferredSearchQuery,
    hasDeferredFilterCriteria,
    filters,
    needsOverdueTimeClock,
    userTimeZone,
    todayIsoRollover,
    minuteTick,
  ]);

  useIsomorphicLayoutEffect(() => {
    columnFilterCacheRef.current = nextFilterCache;
  }, [nextFilterCache]);

  // Detecta resultados correspondentes em colunas ocultas sincronizado com filteredColumns (deferred)
  const hiddenColumnMatches = useMemo<HiddenColumnMatch[]>(() => {
    if (!hasDeferredFilterCriteria || !visibleColumnIds) return [];
    const visibleSet = new Set(visibleColumnIds);
    const matches: HiddenColumnMatch[] = [];
    for (const col of filteredColumns) {
      if (!visibleSet.has(col.id) && col.tasks.length > 0) {
        matches.push({
          columnId: col.id,
          title: col.title,
          count: col.tasks.length,
        });
      }
    }
    return matches;
  }, [hasDeferredFilterCriteria, visibleColumnIds, filteredColumns]);

  return {
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    hasActiveFilters,
    hasActiveFilterCriteria,
    clearAllFilters,
    availableTags,
    tagCounts,
    filteredColumns,
    hiddenColumnMatches,
  };
}
