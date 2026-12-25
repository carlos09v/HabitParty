"use client";

import { FilterX, RotateCcw, X } from "lucide-react";
import { getTagLeafLabel } from "@/utils/tags";

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export interface CommonFilterChipDescriptors {
  taskType?: {
    value: string;
    label: string;
    displayValue: string;
    onRemove: () => void;
  };
  difficulty?: {
    value: string;
    label: string;
    displayValue: string;
    onRemove: () => void;
  };
  priority?: {
    value: string;
    label: string;
    displayValue: string;
    onRemove: () => void;
  };
  tag?: {
    value: string | null;
    label: string;
    onRemove: () => void;
  };
  sortBy?: {
    isActive: boolean;
    label: string;
    displayValue: string;
    key?: string;
    onRemove: () => void;
  };
}

/**
 * Monta os chips de filtro compartilhados entre `TaskFilters` (Dashboard)
 * e `TasksBoardFilterBar` (Tasks): tipo, dificuldade, prioridade, tag e ordenação.
 */
export function buildCommonFilterChips(
  descriptors: CommonFilterChipDescriptors,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (descriptors.taskType && descriptors.taskType.value !== "all") {
    chips.push({
      key: `type-${descriptors.taskType.value}`,
      label: descriptors.taskType.label,
      value: descriptors.taskType.displayValue,
      onRemove: descriptors.taskType.onRemove,
    });
  }

  if (descriptors.difficulty && descriptors.difficulty.value !== "all") {
    chips.push({
      key: `difficulty-${descriptors.difficulty.value}`,
      label: descriptors.difficulty.label,
      value: descriptors.difficulty.displayValue,
      onRemove: descriptors.difficulty.onRemove,
    });
  }

  if (descriptors.priority && descriptors.priority.value !== "all") {
    chips.push({
      key: `priority-${descriptors.priority.value}`,
      label: descriptors.priority.label,
      value: descriptors.priority.displayValue,
      onRemove: descriptors.priority.onRemove,
    });
  }

  if (descriptors.tag?.value) {
    chips.push({
      key: `tag-${descriptors.tag.value}`,
      label: descriptors.tag.label,
      value: `#${getTagLeafLabel(descriptors.tag.value)}`,
      onRemove: descriptors.tag.onRemove,
    });
  }

  if (descriptors.sortBy?.isActive) {
    chips.push({
      key: descriptors.sortBy.key ?? "sortBy",
      label: descriptors.sortBy.label,
      value: descriptors.sortBy.displayValue,
      onRemove: descriptors.sortBy.onRemove,
    });
  }

  return chips;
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
            className="inline-flex items-center gap-1 min-h-6 px-2 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-full text-label-g font-semibold bg-primary/12 dark:bg-primary/25 border border-primary/35 dark:border-primary-light/40 text-primary dark:text-primary-light hover:bg-primary/18 dark:hover:bg-primary/35 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span>{chip.label}:</span>
            <span className="max-w-40 truncate">{chip.value}</span>
            <X size={11} className="shrink-0 ml-0.5" aria-hidden="true" />
          </button>
        ) : (
          <span
            key={chip.key}
            className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg text-xs font-medium bg-primary/10 dark:bg-primary/20 border border-primary/35 dark:border-primary-light/40 text-neutral-100"
          >
            <span className="text-neutral-400 font-normal">{chip.label}:</span>
            <span className="font-semibold text-primary dark:text-primary-light max-w-40 truncate">
              {chip.value}
            </span>
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={getRemoveAriaLabel(chip)}
              className="min-w-6 min-h-6 p-0.5 pointer-coarse:min-w-9 pointer-coarse:min-h-9 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/8 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
              ? "inline-flex items-center gap-1 min-h-6 px-2 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-lg text-label-g font-semibold text-neutral-400 hover:text-danger-400 dark:hover:text-danger-300 hover:bg-danger-500/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              : "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-lg text-xs font-semibold text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
