"use client";

import {
  ArrowDownUp,
  CalendarClock,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  FilterPopoverShell,
  HierarchicalTagRow,
} from "@/components/tasks/shared";
import {
  STATUS_FILTER_OPTIONS,
  TASK_TYPE_FILTER_OPTIONS,
} from "@/constants/routine";
import {
  DEFAULT_BOARD_FILTERS,
  TASK_DIFFICULTY_OPTIONS,
  TODO_PRIORITY_OPTIONS,
  toPriorityMessageKey,
} from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import type {
  BoardFilterState,
  BoardScheduleFilter,
  BoardSortOption,
  TaskDifficultyOption,
  TaskPriorityOption,
  TaskTypeOption,
} from "@/types/task";
import type { RoutineFilterPopoverProps } from "@/types/task-ui";
import { cn } from "@/utils";

const UNSELECTED_PILL_CLASSES =
  "bg-surface/80 border border-neutral-700/70 text-neutral-200 hover:bg-surface-hover dark:border-white/8 dark:bg-white/4 dark:text-neutral-300 dark:hover:bg-white/8";
const SELECTED_PILL_CLASSES =
  "bg-primary text-on-primary font-semibold border border-transparent";
const PILL_FOCUS_CLASSES =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring";

const SCHEDULE_FILTER_OPTIONS: readonly BoardScheduleFilter[] = [
  "all",
  "today",
  "overdue",
];

const SORT_OPTIONS: readonly BoardSortOption[] = [
  "manual",
  "overdue",
  "dueDate",
  "priority",
  "difficulty",
  "reward",
];

export function RoutineFilterPopover({
  filters = DEFAULT_BOARD_FILTERS,

  onFilterChange,
  availableTags = [],
  tagCounts,
}: RoutineFilterPopoverProps) {
  const t = useTranslations("tasks.filters.popover");
  const { isGamified } = useExperienceMode();
  const popoverId = useId();
  const {
    containerRef,
    triggerRef,
    popoverRef,
    isOpen: showFilterPopover,
    toggle: toggleFilterPopover,
    coords,
    shouldRenderPortal,
    portalContainer,
    floatingStyle,
  } = useFloatingPopover<HTMLDivElement, HTMLButtonElement, HTMLDivElement>({
    align: "left",
    estimatedHeight: 460,
    estimatedWidth: 320,
    maxAllowedHeight: 500,
    offset: 8,
    margin: 12,
    zIndex: 130,
    restoreFocusOnEscape: true,
  });

  const activeFiltersCount =
    (filters.taskType !== "all" ? 1 : 0) +
    (filters.difficulty !== "all" ? 1 : 0) +
    (filters.priority !== "all" ? 1 : 0) +
    (filters.status !== "all" ? 1 : 0) +
    (filters.schedule !== "all" ? 1 : 0) +
    (filters.hardcoreOnly ? 1 : 0) +
    (filters.sortBy !== "manual" ? 1 : 0) +
    (filters.tag !== null ? 1 : 0);

  const handleResetFilters = () => {
    onFilterChange?.(DEFAULT_BOARD_FILTERS);
  };

  const updateFilter = <K extends keyof BoardFilterState>(
    key: K,
    val: BoardFilterState[K],
  ) => {
    onFilterChange?.({
      ...filters,
      [key]: val,
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleFilterPopover}
        aria-expanded={showFilterPopover}
        aria-controls={showFilterPopover ? popoverId : undefined}
        className={cn(
          "flex items-center gap-1.5 rounded-lg border font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring px-3 py-2 pointer-coarse:min-h-10 text-body-s",
          activeFiltersCount > 0
            ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/25 dark:border-primary-light/45 dark:text-primary-light font-semibold"
            : "bg-card dark:bg-surface/55 hover:bg-card-hover dark:hover:bg-surface/80 border-neutral-700/75 dark:border-white/9 text-neutral-200 hover:text-neutral-50",
        )}
      >
        <SlidersHorizontal
          size={15}
          aria-hidden="true"
          className={cn(
            "shrink-0",
            activeFiltersCount > 0
              ? "text-primary dark:text-primary-light"
              : "text-neutral-300",
          )}
        />
        <span>{t("triggerLabel")}</span>
        {activeFiltersCount > 0 && (
          <span className="font-mono text-label-g font-semibold tabular-nums leading-none">
            {activeFiltersCount}
          </span>
        )}
      </button>

      {showFilterPopover && shouldRenderPortal && coords && portalContainer && (
        <FilterPopoverShell
          id={popoverId}
          popoverRef={popoverRef}
          portalContainer={portalContainer}
          floatingStyle={floatingStyle}
          placement={coords.placement}
          title={t("title")}
          clearLabel={t("clear")}
          activeFiltersCount={activeFiltersCount}
          onReset={handleResetFilters}
          className="w-72 sm:w-80 max-w-[calc(100vw-1.5rem)]"
        >
          <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            {/* 1. Agenda / Prazo + Modo Hardcore */}
            <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5 flex items-center gap-1">
                <CalendarClock size={11} aria-hidden="true" />
                <span>{t("scheduleLabel")}</span>
              </legend>
              <div className="grid grid-cols-3 gap-1">
                {SCHEDULE_FILTER_OPTIONS.map((scheduleId) => (
                  <button
                    key={scheduleId}
                    type="button"
                    aria-pressed={filters.schedule === scheduleId}
                    onClick={() => updateFilter("schedule", scheduleId)}
                    className={cn(
                      "px-2 py-1 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors text-center cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.schedule === scheduleId
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`schedules.${scheduleId}`)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={filters.hardcoreOnly}
                onClick={() =>
                  updateFilter("hardcoreOnly", !filters.hardcoreOnly)
                }
                className={cn(
                  "mt-0.5 flex items-center justify-center gap-1.5 px-2.5 py-1.5 pointer-coarse:min-h-9 rounded-md text-xs font-semibold border transition-colors cursor-pointer",
                  PILL_FOCUS_CLASSES,
                  filters.hardcoreOnly
                    ? "bg-danger-500/15 border-danger-500/50 text-danger-300 dark:bg-danger-500/20 dark:border-danger-400/50"
                    : UNSELECTED_PILL_CLASSES,
                )}
              >
                <ShieldAlert
                  size={13}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>
                  {isGamified
                    ? t("hardcoreOnlyLabel")
                    : t("hardcoreOnlyLabelProductivity")}
                </span>
              </button>
            </fieldset>

            {/* 2. Ordenação dentro das colunas */}
            <fieldset className="flex flex-col gap-1.5 pt-2 border-0 border-t border-neutral-700/70 dark:border-white/8 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5 flex items-center gap-1">
                <ArrowDownUp size={11} aria-hidden="true" />
                <span>{t("sortLabel")}</span>
              </legend>
              <div className="grid grid-cols-2 gap-1">
                {SORT_OPTIONS.map((sortId) => (
                  <button
                    key={sortId}
                    type="button"
                    aria-pressed={filters.sortBy === sortId}
                    onClick={() => updateFilter("sortBy", sortId)}
                    className={cn(
                      "px-2 py-1 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors text-center cursor-pointer truncate",
                      PILL_FOCUS_CLASSES,
                      filters.sortBy === sortId
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`sorts.${sortId}`)}
                  </button>
                ))}
              </div>
              {filters.sortBy !== "manual" && (
                <p className="text-tiny text-neutral-400 leading-snug">
                  {t("sortManualDragPausedHint")}
                </p>
              )}
            </fieldset>

            {/* 3. Tipo de Tarefa */}
            <fieldset className="flex flex-col gap-1.5 pt-2 border-0 border-t border-neutral-700/70 dark:border-white/8 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5">
                {t("typeLabel")}
              </legend>
              <div className="grid grid-cols-2 gap-1.5">
                {TASK_TYPE_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={filters.taskType === opt.id}
                    onClick={() =>
                      updateFilter("taskType", opt.id as "all" | TaskTypeOption)
                    }
                    className={cn(
                      "px-2 py-1 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors text-center cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.taskType === opt.id
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`types.${opt.id as "all" | TaskTypeOption}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* 4. Dificuldade / Esforço */}
            <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5">
                {isGamified ? t("difficultyLabel") : t("effortLabel")}
              </legend>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={filters.difficulty === "all"}
                  onClick={() => updateFilter("difficulty", "all")}
                  className={cn(
                    "px-2 py-0.5 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors cursor-pointer",
                    PILL_FOCUS_CLASSES,
                    filters.difficulty === "all"
                      ? SELECTED_PILL_CLASSES
                      : UNSELECTED_PILL_CLASSES,
                  )}
                >
                  {t("allOptions")}
                </button>
                {TASK_DIFFICULTY_OPTIONS.map((diff) => (
                  <button
                    key={diff.id}
                    type="button"
                    aria-pressed={filters.difficulty === diff.id}
                    onClick={() =>
                      updateFilter(
                        "difficulty",
                        diff.id as TaskDifficultyOption,
                      )
                    }
                    className={cn(
                      "px-2 py-0.5 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.difficulty === diff.id
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`difficulties.${diff.id}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* 5. Prioridade */}
            <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5">
                {t("priorityLabel")}
              </legend>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={filters.priority === "all"}
                  onClick={() => updateFilter("priority", "all")}
                  className={cn(
                    "px-2 py-0.5 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors cursor-pointer",
                    PILL_FOCUS_CLASSES,
                    filters.priority === "all"
                      ? SELECTED_PILL_CLASSES
                      : UNSELECTED_PILL_CLASSES,
                  )}
                >
                  {t("allOptions")}
                </button>
                {TODO_PRIORITY_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={filters.priority === p.id}
                    onClick={() =>
                      updateFilter("priority", p.id as TaskPriorityOption)
                    }
                    className={cn(
                      "px-2 py-0.5 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.priority === p.id
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`priorities.${toPriorityMessageKey(p.id)}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* 6. Status */}
            <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0">
              <legend className="text-label-g font-semibold text-neutral-400 mb-1.5">
                {t("statusLabel")}
              </legend>
              <div className="grid grid-cols-3 gap-1">
                {STATUS_FILTER_OPTIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={filters.status === st.id}
                    onClick={() =>
                      updateFilter(
                        "status",
                        st.id as "all" | "pending" | "completed",
                      )
                    }
                    className={cn(
                      "px-2 py-1 pointer-coarse:min-h-9 rounded-md text-xs font-medium transition-colors text-center cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.status === st.id
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t(`statuses.${st.id as "all" | "pending" | "completed"}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* 7. Tags (se houver disponíveis no quadro) */}
            {availableTags.length > 0 && (
              <fieldset className="flex flex-col gap-1.5 pt-1 border-0 border-t border-neutral-700 dark:border-white/5 p-0 m-0">
                <legend className="sr-only">{t("tagsLabel")}</legend>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-label-g font-semibold text-neutral-400 flex items-center gap-1"
                    aria-hidden="true"
                  >
                    <Tag size={11} aria-hidden="true" /> {t("tagsLabel")}
                  </span>
                  <button
                    type="button"
                    aria-pressed={filters.tag === null}
                    onClick={() => updateFilter("tag", null)}
                    className={cn(
                      "px-2 py-0.5 pointer-coarse:min-h-9 rounded-md text-tiny font-medium transition-colors cursor-pointer",
                      PILL_FOCUS_CLASSES,
                      filters.tag === null
                        ? SELECTED_PILL_CLASSES
                        : UNSELECTED_PILL_CLASSES,
                    )}
                  >
                    {t("allOptions")}
                  </button>
                </div>
                <div className="flex flex-col gap-0.5 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
                  {availableTags.map((tagItem) => (
                    <HierarchicalTagRow
                      key={tagItem}
                      tag={tagItem}
                      isSelected={filters.tag === tagItem}
                      count={tagCounts?.[tagItem]}
                      onSelect={(selected) =>
                        updateFilter(
                          "tag",
                          filters.tag === selected ? null : selected,
                        )
                      }
                    />
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        </FilterPopoverShell>
      )}
    </div>
  );
}
