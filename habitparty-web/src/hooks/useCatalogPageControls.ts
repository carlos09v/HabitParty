"use client";

import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo } from "react";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useItemCatalogFilters } from "@/hooks/useItemCatalogFilters";
import type { AppLocale } from "@/i18n/config";
import type { ExperienceMode, SelectOption, ViewMode } from "@/types/ui";
import {
  buildCatalogCategoryOptions,
  buildCatalogPackageOptions,
  buildCatalogTypeOptions,
} from "@/utils/catalogFiltering";

interface UseCatalogPageControlsOptions {
  storageKey: "rewards" | "inventory";
  initialViewMode?: ViewMode;
  initialIsPremium?: boolean;
  initialExperienceMode?: ExperienceMode;
}

/**
 * Encapsula o boilerplate compartilhado entre as telas de catálogo (Recompensas e Inventário):
 * modo de experiência, status premium hidratado, viewMode com cookie SSR, busca adiada
 * (`useDeferredValue`) e opções de filtros padronizadas e memoizadas.
 */
export function useCatalogPageControls({
  storageKey,
  initialViewMode,
  initialIsPremium = false,
  initialExperienceMode = "PRODUCTIVITY",
}: UseCatalogPageControlsOptions) {
  const locale = useLocale() as AppLocale;
  const tRewardOptions = useTranslations("rewards.options");
  const tInventoryFilters = useTranslations("inventory.container.filters");
  const { isGamified } = useExperienceMode(initialExperienceMode);
  const isPremium = useResolvedIsPremium(initialIsPremium);

  const {
    viewMode,
    setViewMode,
    filters,
    isFiltering,
    handleFilterChange,
    handleClearFilters,
  } = useItemCatalogFilters(storageKey, initialViewMode);

  const deferredSearch = useDeferredValue(filters.search);
  const effectiveFilters = useMemo(
    () => ({ ...filters, search: deferredSearch }),
    [filters, deferredSearch],
  );
  const isEffectiveFiltering = Boolean(
    deferredSearch.trim() ||
      filters.type ||
      filters.category ||
      filters.packageLevel ||
      filters.status ||
      filters.sortBy,
  );

  const isInventory = storageKey === "inventory";

  const categoryOptions = useMemo<SelectOption[]>(
    () =>
      buildCatalogCategoryOptions({
        allLabel: tRewardOptions("categories.all"),
        getCategoryLabel: (key) => tRewardOptions(`categories.${key}`),
        excludeDebt: isInventory,
      }),
    [tRewardOptions, isInventory],
  );

  const typeOptions = useMemo<SelectOption[]>(
    () =>
      isInventory
        ? buildCatalogTypeOptions({
            allLabel: tInventoryFilters("typeAll"),
            isGamified,
            getTypeLabel: (typeKey) => tInventoryFilters(`type${typeKey}`),
          })
        : buildCatalogTypeOptions({
            allLabel: tRewardOptions("types.all"),
            isGamified,
            getTypeLabel: (typeKey) => tRewardOptions(`types.${typeKey}`),
          }),
    [isInventory, isGamified, tInventoryFilters, tRewardOptions],
  );

  const packageOptions = useMemo<SelectOption[]>(
    () =>
      buildCatalogPackageOptions({
        allLabel: tRewardOptions("packages.all"),
        getPackageLabel: (key) => tRewardOptions(`packages.${key}`),
      }),
    [tRewardOptions],
  );

  return {
    locale,
    isGamified,
    isPremium,
    viewMode,
    setViewMode,
    filters,
    effectiveFilters,
    isFiltering,
    isEffectiveFiltering,
    handleFilterChange,
    handleClearFilters,
    categoryOptions,
    typeOptions,
    packageOptions,
  };
}
