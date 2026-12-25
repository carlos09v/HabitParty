import { type Dispatch, type SetStateAction, useMemo } from "react";
import type { AppLocale } from "@/i18n/config";
import type { BoardColumn, BoardFilterState } from "@/types/task";
import { calculateTasksWelcomeStats } from "@/utils/catalogMetrics";

interface UseTasksWelcomeStatsParams {
  columns: BoardColumn[];
  filteredColumns: BoardColumn[];
  filters: BoardFilterState;
  setFilters: Dispatch<SetStateAction<BoardFilterState>>;
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  locale: AppLocale;
  isGamified?: boolean;
}

/**
 * Calcula estatísticas interativas de boas-vindas e contagem local de correspondências do quadro.
 */
export function useTasksWelcomeStats({
  columns,
  filteredColumns,
  filters,
  setFilters,
  hasActiveFilters,
  clearAllFilters,
  locale,
  isGamified = false,
}: UseTasksWelcomeStatsParams) {
  const localMatchCount = useMemo(
    () => filteredColumns.reduce((sum, col) => sum + col.tasks.length, 0),
    [filteredColumns],
  );

  const tasksStats = useMemo(() => {
    const { stats } = calculateTasksWelcomeStats(
      columns,
      undefined,
      locale,
      isGamified,
    );
    return stats.map((stat, index) => {
      if (index === 0) {
        return {
          ...stat,
          onClick: hasActiveFilters ? clearAllFilters : undefined,
        };
      }
      if (index === 1) {
        return {
          ...stat,
          active: filters.status === "completed",
          onClick: () =>
            setFilters((prev) => ({
              ...prev,
              status: prev.status === "completed" ? "all" : "completed",
            })),
        };
      }
      if (index === 2) {
        return {
          ...stat,
          active: filters.taskType === "HABIT",
          onClick: () =>
            setFilters((prev) => ({
              ...prev,
              taskType: prev.taskType === "HABIT" ? "all" : "HABIT",
            })),
        };
      }
      return stat;
    });
  }, [
    columns,
    locale,
    isGamified,
    hasActiveFilters,
    clearAllFilters,
    filters.status,
    filters.taskType,
    setFilters,
  ]);

  return {
    localMatchCount,
    tasksStats,
  };
}
