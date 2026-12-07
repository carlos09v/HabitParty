"use client";

import { useCallback, useMemo, useState } from "react";
import { useViewMode } from "@/hooks/useViewMode";

import type { ItemCatalogFilterState, ViewMode } from "@/types/ui";

export type { ItemCatalogFilterState };

const DEFAULT_FILTERS: ItemCatalogFilterState = {
  search: "",
  type: "",
  category: "",
  packageLevel: "",
  status: "",
  sortBy: "",
};

export function useItemCatalogFilters(
  storageKey: "rewards" | "inventory",
  initialViewMode?: ViewMode,
) {
  const [viewMode, setViewMode] = useViewMode(
    storageKey,
    "card",
    initialViewMode,
  );
  const [filters, setFilters] =
    useState<ItemCatalogFilterState>(DEFAULT_FILTERS);

  const handleFilterChange = useCallback(
    (partial: Partial<ItemCatalogFilterState>) => {
      setFilters((prev) => ({ ...prev, ...partial }));
    },
    [],
  );

  const handleClearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const isFiltering = useMemo(() => {
    return Boolean(
      filters.search.trim() ||
        filters.type ||
        filters.category ||
        filters.packageLevel ||
        filters.status ||
        filters.sortBy,
    );
  }, [filters]);

  return {
    viewMode,
    setViewMode,
    filters,
    isFiltering,
    handleFilterChange,
    handleClearFilters,
  };
}
