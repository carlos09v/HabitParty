"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { Select } from "@/components/ui/Select";
import { ViewModeSelector } from "@/components/ui/ViewModeSelector";
import type { FilterBarProps } from "@/types/ui";
import { cn } from "@/utils/cn";
import { shouldIgnoreGlobalShortcut } from "@/utils/keyboardShortcuts";

export function FilterBar({
  search,
  viewMode,
  dropdownFilters,
  onDropdownChange,
  onClearDropdowns,
  mobileExtraFilters,
  extraActiveFiltersCount = 0,
  leftActions,
  middleActions,
  rightActions,
}: FilterBarProps) {
  const t = useTranslations("ui.filterBar");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hasSearch = Boolean(search);

  // Atalho de teclado "/" para focar a barra de busca (ignora campos editáveis ou modais)
  useEffect(() => {
    if (!hasSearch) return;
    const handleSlashShortcut = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      if (shouldIgnoreGlobalShortcut(e, { allowShift: true })) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleSlashShortcut);
    return () => window.removeEventListener("keydown", handleSlashShortcut);
  }, [hasSearch]);

  const hasDropdownFilters = Boolean(
    dropdownFilters && dropdownFilters.length > 0,
  );
  const hasMobileFilters = hasDropdownFilters || Boolean(mobileExtraFilters);
  const activeFiltersCount =
    (dropdownFilters?.filter((f) => Boolean(f.value)).length ?? 0) +
    extraActiveFiltersCount;
  const hasActiveDropdowns = activeFiltersCount > 0;

  return (
    <search
      className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between w-full gap-3 xl:gap-4"
      aria-label={t("navAria")}
    >
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        {search && (
          <div className="flex items-center gap-2 rounded-lg bg-card dark:bg-surface/55 border border-neutral-600/80 dark:border-white/16 hover:border-neutral-500 dark:hover:border-white/25 w-full sm:w-auto sm:max-w-xs flex-1 transition-colors duration-150 focus-within:border-primary dark:focus-within:border-gold focus-within:ring-2 focus-within:ring-primary/20 dark:focus-within:ring-gold/30 px-3 py-2.5 min-w-0 sm:min-w-44">
            <Search
              size={16}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder || t("searchDefaultPlaceholder")}
              aria-label={search.placeholder || t("searchDefaultPlaceholder")}
              maxLength={search.maxLength}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-transparent text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden text-base sm:text-body-s min-w-0 [&::-webkit-search-cancel-button]:hidden"
            />
            {search.value.length === 0 ? (
              <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-tiny font-mono font-bold text-neutral-400 bg-surface dark:bg-white/8 border border-neutral-700/80 dark:border-white/10 rounded shrink-0 select-none">
                /
              </kbd>
            ) : (
              <button
                type="button"
                onClick={() => search.onChange("")}
                aria-label={t("clearSearchAria")}
                className="min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 -my-1 -mr-1.5 inline-flex items-center justify-center rounded text-neutral-400 hover:text-neutral-100 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {leftActions}

        {viewMode && (
          <ViewModeSelector
            value={viewMode.value}
            onChange={viewMode.onChange}
          />
        )}

        {/* FILTROS DROPDOWN: DESKTOP */}
        {hasDropdownFilters && (
          <div className="hidden md:flex items-center gap-2 flex-wrap">
            {dropdownFilters?.map((filter, index) => (
              <Select
                key={filter.id}
                id={`desktop-filter-${filter.id}`}
                variant="filter"
                placeholder={filter.label}
                value={filter.value}
                options={filter.options}
                align={
                  index >= (dropdownFilters?.length ?? 0) - 1 ? "right" : "left"
                }
                onChange={(val) => onDropdownChange?.(filter.id, val)}
                aria-label={filter.label}
              />
            ))}

            {hasActiveDropdowns && onClearDropdowns && (
              <button
                type="button"
                onClick={onClearDropdowns}
                className="font-medium text-neutral-300 hover:text-neutral-50 transition-colors cursor-pointer ml-1 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded text-sm px-2 py-1 pointer-coarse:min-h-10"
              >
                {t("clear")}
              </button>
            )}
          </div>
        )}

        {/* FILTROS DROPDOWN: MOBILE TRIGGER */}
        {hasMobileFilters && (
          <div className="flex md:hidden items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(true)}
              aria-expanded={isMobileFiltersOpen}
              aria-haspopup="dialog"
              className={cn(
                "flex items-center gap-1.5 rounded-lg border font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring px-3 py-2 text-sm",
                activeFiltersCount > 0
                  ? "bg-primary/10 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                  : "bg-card dark:bg-surface/55 hover:bg-card-hover dark:hover:bg-surface/80 border-neutral-700/75 dark:border-white/9 text-neutral-200 hover:text-neutral-50",
              )}
              aria-label={t("openFiltersAria")}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{t("filters")}</span>
              {activeFiltersCount > 0 && (
                <span className="font-mono text-label-g font-semibold tabular-nums leading-none">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {hasActiveDropdowns && onClearDropdowns && (
              <button
                type="button"
                onClick={onClearDropdowns}
                className="font-medium text-neutral-300 hover:text-neutral-50 transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded text-sm px-2 py-1 pointer-coarse:min-h-10"
              >
                {t("clear")}
              </button>
            )}
          </div>
        )}

        {/* Slot único para ações intermediárias (evita dupla montagem em DOM entre desktop e mobile) */}
        {middleActions && (
          <div className="flex items-center gap-2 flex-wrap">
            {middleActions}
          </div>
        )}
      </div>

      {rightActions && (
        <div className="flex items-center gap-2 w-full sm:w-auto sm:shrink-0 flex-wrap">
          {rightActions}
        </div>
      )}

      {/* DRAWER / MODAL NATIVO DE FILTROS MOBILE (< md) */}
      <BaseModal
        isOpen={isMobileFiltersOpen}
        onClose={() => setIsMobileFiltersOpen(false)}
        title={t("filters")}
        headerExtra={
          <SlidersHorizontal
            size={18}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
        }
        headerBadge={
          activeFiltersCount > 0 ? (
            <span className="font-mono text-label-g font-semibold tabular-nums bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light px-2 py-0.5 rounded-md border border-primary/35 dark:border-primary-light/35">
              {activeFiltersCount === 1
                ? t("activeCountSingular")
                : t("activeCountPlural", { count: activeFiltersCount })}
            </span>
          ) : undefined
        }
        ariaLabel={t("mobileDialogAria")}
        containerClassName="items-end sm:items-center p-0 sm:p-4"
        size="sm"
        className="max-w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl rounded-b-none sm:rounded-b-2xl border-t sm:border border-neutral-700/75 dark:border-white/12 bg-popover max-h-[85dvh]"
        bodyClassName="pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5"
      >
        <div className="flex flex-col gap-3.5 py-1">
          {dropdownFilters?.map((filter) => (
            <Select
              key={filter.id}
              id={`mobile-filter-${filter.id}`}
              label={filter.label}
              value={filter.value || ""}
              options={filter.options}
              compact
              onChange={(val) => onDropdownChange?.(filter.id, val)}
            />
          ))}
          {mobileExtraFilters}
        </div>

        <div className="flex items-center gap-3 pt-3 border-t border-neutral-700/75 dark:border-white/10 mt-3">
          {hasActiveDropdowns && onClearDropdowns && (
            <button
              type="button"
              onClick={() => {
                onClearDropdowns();
                setIsMobileFiltersOpen(false);
              }}
              className={cn(
                APP_ACTION_SECONDARY,
                "flex-1 justify-center py-2.5 text-sm",
              )}
            >
              {t("clear")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(false)}
            className={cn(
              APP_ACTION_PRIMARY,
              "flex-1 justify-center py-2.5 text-sm",
            )}
          >
            {t("apply")}
          </button>
        </div>
      </BaseModal>
    </search>
  );
}
