"use client";

import { FilterX, RotateCcw, X } from "lucide-react";

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export interface ActiveFilterChipsProps {
  chips: ActiveFilterChip[];
  ariaLabel: string;
  getRemoveAriaLabel: (chip: ActiveFilterChip) => string;
  clearAllLabel?: string;
  showClearAll?: boolean;
  onClearAll?: () => void;
  variant?: "dashboard" | "board";
}

/**
 * Barra compartilhada de chips de filtros ativos com remoção individual e botão
 * opcional de "Limpar tudo", usada em `TaskFilters` (Dashboard) e `TasksBoardFilterBar` (Tasks).
 */
export function ActiveFilterChips({
  chips,
  ariaLabel,
  getRemoveAriaLabel,
  clearAllLabel,
  showClearAll = false,
  onClearAll,
  variant = "board",
}: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;

  const isDashboard = variant === "dashboard";

  return (
    <section
      aria-label={ariaLabel}
      className={
        isDashboard
          ? "flex items-center gap-1.5 flex-wrap pt-0.5"
          : "flex flex-wrap items-center gap-1.5 px-0.5"
      }
    >
      {chips.map((chip) =>
        isDashboard ? (
          <button
            key={chip.key}
            type="button"
            onClick={chip.onRemove}
            aria-label={getRemoveAriaLabel(chip)}
            className="inline-flex items-center gap-1 px-2 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-full text-tiny font-semibold bg-amber-500/12 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/35 text-amber-800 dark:text-gold hover:bg-amber-500/20 dark:hover:bg-gold/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span className="opacity-75">{chip.label}:</span>
            <span className="max-w-[160px] truncate">{chip.value}</span>
            <X size={11} className="shrink-0 ml-0.5" aria-hidden="true" />
          </button>
        ) : (
          <span
            key={chip.key}
            className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-primary/10 dark:bg-gold/12 border border-primary/25 dark:border-gold/30 text-neutral-100"
          >
            <span className="text-neutral-400 font-normal">{chip.label}:</span>
            <span className="font-semibold text-primary dark:text-gold max-w-[160px] truncate">
              {chip.value}
            </span>
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={getRemoveAriaLabel(chip)}
              className="p-0.5 pointer-coarse:min-w-9 pointer-coarse:min-h-9 inline-flex items-center justify-center rounded-full text-neutral-400 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ),
      )}

      {showClearAll && onClearAll && clearAllLabel && (
        <button
          type="button"
          onClick={onClearAll}
          className={
            isDashboard
              ? "inline-flex items-center gap-1 px-2 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-full text-tiny font-semibold text-neutral-400 hover:text-danger-500 dark:hover:text-danger-400 hover:bg-danger-500/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              : "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-full text-xs font-semibold text-neutral-400 hover:text-neutral-100 hover:bg-surface-hover dark:hover:bg-white/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          }
        >
          {isDashboard ? (
            <FilterX size={11} aria-hidden="true" />
          ) : (
            <RotateCcw size={11} aria-hidden="true" />
          )}
          <span>{clearAllLabel}</span>
        </button>
      )}
    </section>
  );
}
