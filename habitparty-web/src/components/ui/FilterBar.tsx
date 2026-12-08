"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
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
          <div className="flex items-center gap-2 rounded-lg bg-card dark:bg-surface border border-neutral-500 dark:border-neutral-500 shadow-2xs dark:shadow-none w-full sm:w-auto sm:max-w-xs flex-1 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 dark:focus-within:ring-0 dark:focus-within:border-primary-light dark:focus-within:shadow-[0_0_8px_color-mix(in_srgb,var(--color-primary-light)_25%,transparent)] px-3 py-2.5 min-w-0 sm:min-w-44">
            <Search
              size={16}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder || t("searchDefaultPlaceholder")}
              aria-label={search.placeholder || t("searchDefaultPlaceholder")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-transparent text-neutral-50 placeholder:text-neutral-400 focus:outline-none text-base sm:text-body-s min-w-0"
            />
            {search.value.length === 0 ? (
              <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-bold text-neutral-400 bg-surface dark:bg-white/8 border border-neutral-700/80 dark:border-white/10 rounded shrink-0 select-none">
                /
              </kbd>
            ) : (
              <button
                type="button"
                onClick={() => search.onChange("")}
                aria-label={t("clearSearchAria")}
                className="p-0.5 rounded text-neutral-400 hover:text-neutral-100 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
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
                className="font-medium text-neutral-300 hover:text-neutral-50 transition-colors cursor-pointer ml-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded text-sm px-2 py-1"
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
                "flex items-center gap-1.5 rounded-lg border font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring px-3 py-2 text-sm",
                activeFiltersCount > 0
                  ? "border-amber-500/45 bg-amber-500/15 text-gold-ink dark:border-gold/50 dark:bg-gold/15 dark:text-gold shadow-glow-gold-xs font-bold"
                  : "border-neutral-700 dark:border-white/20 bg-card dark:bg-surface text-neutral-200 hover:border-neutral-600 dark:hover:border-white/30",
              )}
              aria-label={t("openFiltersAria")}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{t("filters")}</span>
              {activeFiltersCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-gold text-on-gold text-[10px] font-black inline-flex items-center justify-center ml-0.5">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {hasActiveDropdowns && onClearDropdowns && (
              <button
                type="button"
                onClick={onClearDropdowns}
                className="font-medium text-neutral-300 hover:text-neutral-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded text-sm px-2 py-1"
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
            className="text-gold-ink dark:text-gold shrink-0"
            aria-hidden="true"
          />
        }
        headerBadge={
          activeFiltersCount > 0 ? (
            <span className="text-xs normal-case tracking-normal bg-amber-500/15 dark:bg-gold/20 text-gold-ink dark:text-gold font-bold px-2 py-0.5 rounded-full border border-amber-500/35 dark:border-gold/30">
              {activeFiltersCount === 1
                ? t("activeCountSingular")
                : t("activeCountPlural", { count: activeFiltersCount })}
            </span>
          ) : undefined
        }
        ariaLabel={t("mobileDialogAria")}
        containerClassName="items-end sm:items-center p-0 sm:p-4"
        maxWidth="sm:max-w-md"
        className="rounded-t-2xl sm:rounded-2xl rounded-b-none sm:rounded-b-2xl border-t sm:border border-neutral-700 dark:border-white/15 bg-card dark:bg-surface p-5 max-h-[85dvh]"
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

        <div className="flex items-center gap-3 pt-3 border-t border-neutral-700 dark:border-white/10 mt-3">
          {hasActiveDropdowns && onClearDropdowns && (
            <button
              type="button"
              onClick={() => {
                onClearDropdowns();
                setIsMobileFiltersOpen(false);
              }}
              className="flex-1 py-2.5 rounded-xl border border-neutral-700 dark:border-white/15 text-neutral-300 hover:text-neutral-100 text-sm font-semibold hover:bg-surface dark:hover:bg-white/5 transition-colors text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {t("clear")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(false)}
            className="flex-1 py-2.5 rounded-xl bg-gold text-on-gold font-bold text-sm hover:bg-gold-hover shadow-glow-gold-xs transition-colors text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("apply")}
          </button>
        </div>
      </BaseModal>
    </search>
  );
}
