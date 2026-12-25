"use client";

import {
  Calendar,
  Crown,
  EyeOff,
  Layers,
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useId, useMemo, useRef } from "react";
import { TaskAdvancedFilterPopover } from "@/components/dashboard/filters/TaskAdvancedFilterPopover";
import {
  type ActiveFilterChip,
  ActiveFilterChips,
  buildCommonFilterChips,
} from "@/components/tasks/shared";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { Select } from "@/components/ui/Select";
import {
  DASHBOARD_TASK_FILTERS,
  DEFAULT_DASHBOARD_ADVANCED_FILTERS,
} from "@/constants/dashboard";
import {
  TASK_DIFFICULTY_OPTIONS,
  TASK_TYPE_FILTER_OPTIONS,
  TODO_PRIORITY_OPTIONS,
} from "@/constants/task";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { TaskFiltersProps } from "@/types/dashboard";
import type { TaskFilterType } from "@/types/task";
import { cn } from "@/utils";
import { formatShortDate } from "@/utils/date";
import { preloadCreateTaskModalChunk } from "@/utils/taskChunkPreload";

export function TaskFilters({
  activeFilter = "today",
  onFilterChange,
  selectedDate,
  onClearDate,
  searchQuery = "",
  onSearchQueryChange,
  columns = [],
  workspaces = [],
  availableTags = [],
  tagCounts = {},
  advancedFilters = DEFAULT_DASHBOARD_ADVANCED_FILTERS,
  onAdvancedFiltersChange,
  onClearAllFilters,
  onCreateTask,
  canCreateTask = true,
  createTaskBlockedByPlan,
  needsFirstColumn = false,
  createTaskDisabledReason,
  overdueCount = 0,
  timeZone,
  searchInputRef,
}: TaskFiltersProps) {
  const t = useTranslations("dashboard.taskFilters");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const { isGamified } = useExperienceMode();
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const userTimeZone = timeZone ?? storeTimeZone;
  const hasMultipleWorkspaces = workspaces.length > 1;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const advancedPopoverId = useId();
  const {
    containerRef,
    triggerRef,
    popoverRef,
    isOpen: showPopover,
    toggle: togglePopover,
    coords,
    shouldRenderPortal,
    portalContainer,
    floatingStyle,
  } = useFloatingPopover<HTMLDivElement, HTMLButtonElement, HTMLDivElement>({
    align: "right",
    estimatedHeight: 320,
    estimatedWidth: 420,
    maxAllowedHeight: 440,
    offset: 8,
    margin: 12,
    zIndex: 130,
    restoreFocusOnEscape: true,
  });

  // Conta os 6 controles que vivem dentro do popover avançado
  const activeFiltersCount = useMemo(() => {
    return (
      (advancedFilters.taskType !== "all" ? 1 : 0) +
      (advancedFilters.columnId !== "all" ? 1 : 0) +
      (advancedFilters.difficulty !== "all" ? 1 : 0) +
      (advancedFilters.priority !== "all" ? 1 : 0) +
      (advancedFilters.tag !== null ? 1 : 0) +
      (advancedFilters.sortBy !== "default" ? 1 : 0)
    );
  }, [advancedFilters]);

  const formattedDateLabel = useMemo(() => {
    if (!selectedDate) return null;
    return formatShortDate(selectedDate, {
      monthFormat: "short",
      locale,
      dateFormat,
      timeZone: userTimeZone,
    });
  }, [selectedDate, locale, dateFormat, userTimeZone]);

  const workspaceSelectOptions = useMemo(
    () => [
      { value: "", label: t("allWorkspaces") },
      ...workspaces
        .filter((ws): ws is typeof ws & { id: string } => Boolean(ws.id))
        .map((ws) => {
          const baseName = ws.name || t("untitledWorkspace");
          return {
            value: ws.id,
            label: ws.isReadOnly
              ? `${baseName} ${t("readOnlyWorkspaceSuffix")}`
              : baseName,
            icon: ws.isReadOnly ? (
              <Lock size={12} className="text-neutral-400" aria-hidden="true" />
            ) : undefined,
          };
        }),
    ],
    [workspaces, t],
  );

  const columnOptions = useMemo(() => {
    const opts = [{ value: "all", label: t("allColumns") }];
    const scopedColumns =
      advancedFilters.workspaceId === "all"
        ? columns
        : columns.filter((c) => c.workspaceId === advancedFilters.workspaceId);

    for (const c of scopedColumns) {
      if (c.id) {
        const baseName = c.name || t("untitledColumn");
        const label =
          advancedFilters.workspaceId === "all" &&
          hasMultipleWorkspaces &&
          c.workspaceName
            ? `${baseName} (${c.workspaceName})`
            : baseName;
        opts.push({ value: c.id, label });
      }
    }
    return opts;
  }, [columns, advancedFilters.workspaceId, hasMultipleWorkspaces, t]);

  const taskTypeOptions = useMemo(() => {
    const labelKeys: Record<
      string,
      "allTypes" | "habits" | "dailies" | "todos"
    > = {
      all: "allTypes",
      HABIT: "habits",
      DAILY: "dailies",
      TODO: "todos",
    };
    return TASK_TYPE_FILTER_OPTIONS.map((opt) => ({
      value: opt.value,
      label: t(labelKeys[opt.id] ?? "allTypes"),
    }));
  }, [t]);

  const difficultyOptions = useMemo(() => {
    const labelKeys: Record<
      (typeof TASK_DIFFICULTY_OPTIONS)[number]["id"],
      "trivial" | "easy" | "medium" | "hard"
    > = {
      TRIVIAL: "trivial",
      EASY: "easy",
      MEDIUM: "medium",
      HARD: "hard",
    };
    return [
      {
        value: "all",
        label: isGamified ? t("allDifficulties") : t("allEfforts"),
      },
      ...TASK_DIFFICULTY_OPTIONS.map((opt) => ({
        value: opt.id,
        label: t(labelKeys[opt.id]),
      })),
    ];
  }, [t, isGamified]);

  const priorityOptions = useMemo(() => {
    const labelKeys: Record<
      (typeof TODO_PRIORITY_OPTIONS)[number]["id"],
      "priorityHigh" | "priorityMedium" | "priorityLow" | "priorityNone"
    > = {
      HIGH: "priorityHigh",
      MEDIUM: "priorityMedium",
      Low: "priorityLow",
      NONE: "priorityNone",
    };
    return [
      { value: "all", label: t("allPriorities") },
      ...[...TODO_PRIORITY_OPTIONS].reverse().map((opt) => ({
        value: opt.id,
        label: t(labelKeys[opt.id]),
      })),
    ];
  }, [t]);

  const sortOptions = useMemo(
    () => [
      { value: "default", label: t("sortDefault") },
      { value: "dueDate", label: t("sortDueDate") },
      {
        value: "difficulty",
        label: isGamified ? t("sortDifficulty") : t("sortEffort"),
      },
      { value: "priority", label: t("sortPriority") },
      {
        value: "reward",
        label: isGamified
          ? t("sortRewardGamified")
          : t("sortRewardProductivity"),
      },
    ],
    [t, isGamified],
  );

  const handleSelectStandardFilter = (id: TaskFilterType, index?: number) => {
    onFilterChange?.(id);
    if (index !== undefined) {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tabRefs.current[index]?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  };

  const handleClearDateWithFocus = () => {
    onClearDate?.();
    const targetIdx = Math.max(
      0,
      DASHBOARD_TASK_FILTERS.findIndex((f) => f.id === activeFilter),
    );
    window.requestAnimationFrame(() => {
      tabRefs.current[targetIdx]?.focus();
    });
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = DASHBOARD_TASK_FILTERS.length;
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % total;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + total) % total;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = total - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const targetFilter = DASHBOARD_TASK_FILTERS[nextIndex];
    handleSelectStandardFilter(targetFilter.id, nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleResetAdvanced = () => {
    onAdvancedFiltersChange?.({
      ...advancedFilters,
      taskType: "all",
      columnId: "all",
      difficulty: "all",
      priority: "all",
      tag: null,
      sortBy: "default",
    });
  };

  const handleWorkspaceChange = useCallback(
    (workspaceId: string) => {
      const keepColumn =
        workspaceId === "all" ||
        columns.some(
          (c) =>
            c.id === advancedFilters.columnId && c.workspaceId === workspaceId,
        );
      onAdvancedFiltersChange?.({
        ...advancedFilters,
        workspaceId,
        columnId: keepColumn ? advancedFilters.columnId : "all",
      });
    },
    [columns, advancedFilters, onAdvancedFiltersChange],
  );

  const handleToggleQuickHideCompleted = () => {
    onAdvancedFiltersChange?.({
      ...advancedFilters,
      hideCompleted: !advancedFilters.hideCompleted,
    });
  };

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];

    if (hasMultipleWorkspaces && advancedFilters.workspaceId !== "all") {
      const wsName =
        workspaces.find((w) => w.id === advancedFilters.workspaceId)?.name ||
        t("untitledWorkspace");
      chips.push({
        key: "workspace",
        label: t("workspaceLabel"),
        value: wsName,
        onRemove: () => handleWorkspaceChange("all"),
      });
    }

    if (advancedFilters.columnId !== "all") {
      const colName =
        columns.find((c) => c.id === advancedFilters.columnId)?.name ||
        t("untitledColumn");
      chips.push({
        key: "column",
        label: t("columnLabel"),
        value: colName,
        onRemove: () =>
          onAdvancedFiltersChange?.({ ...advancedFilters, columnId: "all" }),
      });
    }

    chips.push(
      ...buildCommonFilterChips({
        taskType: {
          value: advancedFilters.taskType,
          label: t("taskTypeLabel"),
          displayValue:
            taskTypeOptions.find((o) => o.value === advancedFilters.taskType)
              ?.label ?? advancedFilters.taskType,
          onRemove: () =>
            onAdvancedFiltersChange?.({ ...advancedFilters, taskType: "all" }),
        },
        difficulty: {
          value: advancedFilters.difficulty,
          label: isGamified ? t("difficultyLabel") : t("effortLabel"),
          displayValue:
            difficultyOptions.find(
              (o) => o.value === advancedFilters.difficulty,
            )?.label ?? advancedFilters.difficulty,
          onRemove: () =>
            onAdvancedFiltersChange?.({
              ...advancedFilters,
              difficulty: "all",
            }),
        },
        priority: {
          value: advancedFilters.priority,
          label: t("priorityLabel"),
          displayValue:
            priorityOptions.find((o) => o.value === advancedFilters.priority)
              ?.label ?? advancedFilters.priority,
          onRemove: () =>
            onAdvancedFiltersChange?.({ ...advancedFilters, priority: "all" }),
        },
        tag: {
          value: advancedFilters.tag,
          label: t("tagLabel"),
          onRemove: () =>
            onAdvancedFiltersChange?.({ ...advancedFilters, tag: null }),
        },
      }),
    );

    if (advancedFilters.hideCompleted) {
      chips.push({
        key: "hideCompleted",
        label: t("quickHideCompleted"),
        value: t("hideCompletedChip"),
        onRemove: () =>
          onAdvancedFiltersChange?.({
            ...advancedFilters,
            hideCompleted: false,
          }),
      });
    }

    chips.push(
      ...buildCommonFilterChips({
        sortBy: {
          isActive: advancedFilters.sortBy !== "default",
          key: "sortBy",
          label: t("sortByLabel"),
          displayValue:
            sortOptions.find((o) => o.value === advancedFilters.sortBy)
              ?.label ?? advancedFilters.sortBy,
          onRemove: () =>
            onAdvancedFiltersChange?.({
              ...advancedFilters,
              sortBy: "default",
            }),
        },
      }),
    );

    return chips;
  }, [
    hasMultipleWorkspaces,
    advancedFilters,
    workspaces,
    columns,
    taskTypeOptions,
    difficultyOptions,
    priorityOptions,
    sortOptions,
    isGamified,
    handleWorkspaceChange,
    onAdvancedFiltersChange,
    t,
  ]);

  return (
    <div className="w-full relative flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2.5 w-full flex-wrap">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:custom-scrollbar horizontal-scroll-fade snap-x snap-proximity px-1 py-1 -mx-1 min-w-0 max-w-full">
          {selectedDate && (
            <button
              type="button"
              id="chip-date"
              onClick={handleClearDateWithFocus}
              className="flex items-center gap-1.5 rounded-lg border border-primary/45 dark:border-primary-light/45 bg-primary/12 dark:bg-primary/25 text-primary dark:text-primary-light font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 snap-start px-2.5 py-1.5 pointer-coarse:min-h-11 text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
              title={t("clearDateTitle")}
            >
              <Calendar size={13} className="shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {t("datePillLabel", { date: formattedDateLabel || "" })}
              </span>
              <X size={13} className="shrink-0 ml-0.5" aria-hidden="true" />
            </button>
          )}

          <div
            className={cn(APP_SEGMENT_CONTAINER, "min-w-0")}
            role="tablist"
            aria-label={t("ariaLabel")}
          >
            {DASHBOARD_TASK_FILTERS.map((f, index) => {
              const isSelected = !selectedDate && activeFilter === f.id;
              const showOverdueBadge = f.id === "overdue" && overdueCount > 0;
              return (
                <button
                  key={f.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  tabIndex={
                    isSelected || (selectedDate && index === 0) ? 0 : -1
                  }
                  aria-selected={isSelected}
                  aria-controls={isSelected ? `panel-${f.id}` : undefined}
                  id={`tab-${f.id}`}
                  aria-label={
                    showOverdueBadge
                      ? `${t(`tabs.${f.id}`)} — ${t("overdueBadgeAria", { count: overdueCount })}`
                      : undefined
                  }
                  onClick={() => handleSelectStandardFilter(f.id, index)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={cn(
                    "inline-flex items-center rounded-md font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring shrink-0 snap-start px-2.5 py-1 pointer-coarse:min-h-10 text-xs",
                    isSelected
                      ? APP_SEGMENT_ACTIVE
                      : cn(
                          APP_SEGMENT_INACTIVE,
                          selectedDate && "opacity-80 hover:opacity-100",
                        ),
                  )}
                >
                  <span>{t(`tabs.${f.id}`)}</span>
                  {showOverdueBadge && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "ml-1.5 font-mono text-label-g font-semibold leading-none tabular-nums",
                        isSelected
                          ? "rounded px-1 py-0.5 bg-on-primary/18 text-on-primary"
                          : "text-danger-500 dark:text-rose-400",
                      )}
                    >
                      {overdueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 w-full @4xl:w-auto @4xl:shrink-0 @4xl:ml-auto flex-wrap">
          {/* Busca rápida inline (largura estável sem layout shift ao focar) */}
          {onSearchQueryChange && (
            <div className="relative flex items-center flex-1 min-w-36 @4xl:flex-initial">
              <Search
                size={13}
                className="absolute left-2.5 text-neutral-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchAriaLabel")}
                className="w-full @4xl:w-48 transition-colors duration-150 pl-7 pr-7 py-1.5 pointer-coarse:min-h-10 rounded-lg bg-card dark:bg-surface/65 border border-neutral-600/65 dark:border-white/12 hover:border-neutral-500 dark:hover:border-white/20 focus:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring text-base sm:text-xs text-neutral-100 placeholder:text-neutral-400 outline-hidden [&::-webkit-search-cancel-button]:appearance-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchQueryChange("")}
                  aria-label={t("clearSearchAria")}
                  className="absolute right-1 pointer-coarse:right-0 min-w-6 min-h-6 pointer-coarse:min-w-11 pointer-coarse:min-h-11 inline-flex items-center justify-center text-neutral-400 hover:text-neutral-100 cursor-pointer rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center justify-center absolute right-2 px-1 py-0.5 text-tiny leading-none font-mono font-semibold text-neutral-400 bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/10 rounded pointer-events-none select-none">
                  /
                </kbd>
              )}
            </div>
          )}

          {hasMultipleWorkspaces && (
            <Select
              variant="filter"
              size="sm"
              active={advancedFilters.workspaceId !== "all"}
              usePortal={true}
              align="right"
              icon={<Layers size={13} aria-hidden="true" />}
              placeholder={t("allWorkspaces")}
              aria-label={t("workspaceFilterAria")}
              options={workspaceSelectOptions}
              value={
                advancedFilters.workspaceId === "all"
                  ? ""
                  : advancedFilters.workspaceId
              }
              onChange={(val) => handleWorkspaceChange(val || "all")}
              className="max-w-44"
              dropdownClassName="w-56"
              triggerClassName={cn(
                "px-2.5 py-1.5 transition-colors",
                advancedFilters.workspaceId === "all" &&
                  "bg-card dark:bg-surface/55 hover:bg-card-hover dark:hover:bg-surface/80 border-neutral-700/75 dark:border-white/9 text-neutral-300 hover:text-neutral-50",
              )}
            />
          )}

          <button
            type="button"
            onClick={handleToggleQuickHideCompleted}
            aria-pressed={advancedFilters.hideCompleted}
            aria-label={t("quickHideCompletedAria")}
            title={t("quickHideCompleted")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring px-2.5 py-1.5 pointer-coarse:min-h-10 pointer-coarse:min-w-10 text-xs",
              advancedFilters.hideCompleted
                ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/25 dark:border-primary-light/45 dark:text-primary-light font-semibold"
                : "bg-card dark:bg-surface/55 hover:bg-card-hover dark:hover:bg-surface/80 border-neutral-700/75 dark:border-white/9 text-neutral-300 hover:text-neutral-50",
            )}
          >
            <EyeOff size={14} className="shrink-0" aria-hidden="true" />
            <span className="hidden @3xl:inline">
              {t("quickHideCompleted")}
            </span>
          </button>

          <div ref={containerRef} className="relative shrink-0">
            <button
              ref={triggerRef}
              type="button"
              onClick={togglePopover}
              title={t("advancedButtonTitle")}
              aria-expanded={showPopover}
              aria-controls={showPopover ? advancedPopoverId : undefined}
              aria-label={t("openAdvancedAria")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg border transition-colors duration-150 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer p-1.5 sm:p-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10 text-xs",
                activeFiltersCount > 0
                  ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/25 dark:border-primary-light/45 dark:text-primary-light font-semibold"
                  : "bg-card dark:bg-surface/55 hover:bg-card-hover dark:hover:bg-surface/80 border-neutral-700/75 dark:border-white/9 text-neutral-300 hover:text-neutral-50",
              )}
            >
              <SlidersHorizontal
                size={15}
                className={
                  activeFiltersCount > 0
                    ? "text-primary dark:text-primary-light"
                    : ""
                }
                aria-hidden="true"
              />
              {activeFiltersCount > 0 && (
                <span className="font-mono text-label-g font-semibold tabular-nums leading-none">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {showPopover && shouldRenderPortal && coords && portalContainer && (
              <TaskAdvancedFilterPopover
                id={advancedPopoverId}
                popoverRef={popoverRef}
                portalContainer={portalContainer}
                floatingStyle={floatingStyle}
                placement={coords.placement}
                activeFiltersCount={activeFiltersCount}
                advancedFilters={advancedFilters}
                columnOptions={columnOptions}
                hasColumns={columns.length > 0}
                taskTypeOptions={taskTypeOptions}
                difficultyOptions={difficultyOptions}
                priorityOptions={priorityOptions}
                availableTags={availableTags}
                tagCounts={tagCounts}
                sortOptions={sortOptions}
                isGamified={isGamified}
                onAdvancedFiltersChange={onAdvancedFiltersChange}
                onReset={handleResetAdvanced}
              />
            )}
          </div>

          {onCreateTask &&
            (() => {
              const isBlockedByPlan =
                createTaskBlockedByPlan ??
                (!canCreateTask && !needsFirstColumn);
              const showVipStyle = !canCreateTask && isBlockedByPlan;
              return (
                <>
                  <span
                    className="hidden @4xl:block h-5 w-px bg-neutral-700/70 dark:bg-white/10"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={onCreateTask}
                    onPointerEnter={
                      canCreateTask ? preloadCreateTaskModalChunk : undefined
                    }
                    onFocus={
                      canCreateTask ? preloadCreateTaskModalChunk : undefined
                    }
                    aria-label={
                      !canCreateTask && createTaskDisabledReason
                        ? createTaskDisabledReason
                        : t("newTaskAria")
                    }
                    title={
                      !canCreateTask
                        ? createTaskDisabledReason
                        : t("newTaskAria")
                    }
                    className={cn(
                      "whitespace-nowrap",
                      showVipStyle ? APP_ACTION_SECONDARY : APP_ACTION_PRIMARY,
                    )}
                  >
                    {showVipStyle ? (
                      <Crown
                        size={14}
                        className="shrink-0 text-gold-ink dark:text-gold"
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus
                        size={15}
                        strokeWidth={2.5}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {needsFirstColumn
                        ? t("createFirstListButton")
                        : t("newTaskButton")}
                    </span>
                  </button>
                </>
              );
            })()}
        </div>
      </div>

      {/* Chips de filtros ativos (visibilidade imediata + remoção em 1 clique) */}
      <ActiveFilterChips
        variant="dashboard"
        chips={activeChips}
        ariaLabel={t("activeFiltersAria")}
        getRemoveAriaLabel={(chip) =>
          t("removeFilterAria", {
            label: chip.label,
            value: chip.value,
          })
        }
        clearAllLabel={t("clearAllFilters")}
        showClearAll={
          (activeChips.length > 1 || searchQuery.trim() !== "") &&
          Boolean(onClearAllFilters)
        }
        onClearAll={onClearAllFilters}
      />
    </div>
  );
}
