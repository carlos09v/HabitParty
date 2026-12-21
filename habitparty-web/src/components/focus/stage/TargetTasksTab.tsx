"use client";

import {
  Calendar,
  ChevronDown,
  ClockAlert,
  Columns3,
  History,
  ListTodo,
  Search,
  Timer,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import type {
  TargetTaskSection,
  TaskScopeOption,
  TaskTypeFilterOption,
} from "@/hooks/useTargetSelectorTaskFilters";
import type { FocusActiveTarget, FocusableTaskItem } from "@/types/focus";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  isRestDayDailyFocusableTask,
  isTaskRecentInActivity,
} from "@/utils/focusTaskOrdering";

interface TargetTasksTabProps {
  currentTarget?: FocusActiveTarget | null;
  activeActivityId: string | null;
  isTaskSession: boolean;
  isGamified: boolean;
  focusableTasks: FocusableTaskItem[];
  taskSearch: string;
  setTaskSearch: (value: string) => void;
  taskTypeFilter: TaskTypeFilterOption;
  setTaskTypeFilter: (value: TaskTypeFilterOption) => void;
  taskScope: TaskScopeOption;
  setTaskScope: (value: TaskScopeOption) => void;
  effectiveColumnFilter: string;
  setTaskColumnFilter: (value: string) => void;
  showRestDayDailies: boolean;
  setShowRestDayDailies: (updater: (prev: boolean) => boolean) => void;
  activityHasLinkedColumns: boolean;
  linkedTasksCount: number;
  todayTasksCount: number;
  allActiveTasksCount: number;
  availableColumnsInScope: Array<{ id: string; title: string }>;
  filteredTasks: FocusableTaskItem[];
  restDayTasks: FocusableTaskItem[];
  taskSections: TargetTaskSection[];
  onSelectTask?: (task: { id: string; title: string }) => void;
  onUnlinkTask?: () => void;
  onClose: () => void;
}

export function TargetTasksTab({
  currentTarget,
  activeActivityId,
  isTaskSession,
  isGamified,
  focusableTasks,
  taskSearch,
  setTaskSearch,
  taskTypeFilter,
  setTaskTypeFilter,
  taskScope,
  setTaskScope,
  effectiveColumnFilter,
  setTaskColumnFilter,
  showRestDayDailies,
  setShowRestDayDailies,
  activityHasLinkedColumns,
  linkedTasksCount,
  todayTasksCount,
  allActiveTasksCount,
  availableColumnsInScope,
  filteredTasks,
  restDayTasks,
  taskSections,
  onSelectTask,
  onUnlinkTask,
  onClose,
}: TargetTasksTabProps) {
  const t = useTranslations("focus.targetSelector");

  const renderTaskRow = (task: FocusableTaskItem) => {
    const isLinked = currentTarget?.taskId === task.id;
    const canUnlink = isLinked && currentTarget?.type === "activity";
    const isRecentInActivity = isTaskRecentInActivity(task, activeActivityId);
    const isFromLinkedColumn = Boolean(
      activeActivityId && task.linkedFocusActivityId === activeActivityId,
    );
    const isRestDay = isRestDayDailyFocusableTask(task);
    const isDailyTask = task.type === "daily";
    const todayMins = Math.max(0, task.todayFocusMinutes ?? 0);
    const totalMins = Math.max(0, task.totalFocusMinutes ?? 0);
    const displayMins = isDailyTask
      ? todayMins
      : Math.max(todayMins, totalMins);
    const formattedDisplay =
      displayMins > 0 ? formatFocusMinutes(displayMins) : "";
    const badgeTitle =
      isDailyTask && totalMins > todayMins
        ? t("todayFocusWithTotalTitle", {
            today: formattedDisplay,
            total: formatFocusMinutes(totalMins),
          })
        : undefined;

    return (
      <div
        key={task.id}
        className={cn(
          "flex items-center justify-between p-2.5 rounded-xl border transition-colors gap-2",
          isLinked
            ? isGamified
              ? "bg-amber-500/8 border-amber-500/45 dark:bg-gold/10 dark:border-gold/45"
              : "bg-sky-500/8 border-sky-600/40 dark:bg-info/10 dark:border-info/45"
            : isRestDay
              ? "bg-surface/65 dark:bg-surface/40 border-neutral-700/60 dark:border-white/8 hover:border-primary/40 hover:bg-surface/80"
              : "bg-card dark:bg-surface/65 border-neutral-700/75 dark:border-white/10 hover:border-primary/40 hover:bg-surface/60",
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="hidden sm:flex size-8 rounded-lg bg-primary/10 border border-primary/25 text-primary dark:bg-primary/18 dark:border-primary/35 items-center justify-center dark:text-primary-light shrink-0">
            <ListTodo size={15} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
            <span
              className={cn(
                "text-xs font-bold line-clamp-2 sm:truncate leading-snug",
                isRestDay ? "text-neutral-300" : "text-neutral-100",
              )}
            >
              {task.title}
            </span>
            <div className="flex items-center gap-1.5 text-tiny text-neutral-400 flex-wrap">
              <span>
                {isDailyTask ? t("taskTypeDaily") : t("taskTypeTodo")}
              </span>
              {task.columnTitle && (
                <span className="px-1.5 py-px rounded bg-surface border border-neutral-700/75 dark:bg-white/5 dark:border-white/10 text-neutral-300 truncate max-w-[140px]">
                  {task.columnTitle}
                </span>
              )}
              {isRestDay && (
                <span className="px-1.5 py-px rounded bg-surface border border-neutral-700/75 dark:bg-white/5 dark:border-white/10 text-neutral-400 font-medium">
                  {t("restDayBadge")}
                </span>
              )}
              {!isRestDay && task.overdue && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-danger-500/12 border border-danger-500/35 text-danger-500 font-semibold">
                  <ClockAlert size={10} aria-hidden="true" />
                  <span>{t("overdueBadge")}</span>
                </span>
              )}
              {!isRestDay && !task.overdue && task.dueToday && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-primary/10 border border-primary/30 text-primary dark:text-primary-light font-semibold">
                  <Calendar size={10} aria-hidden="true" />
                  <span>{t("dueTodayBadge")}</span>
                </span>
              )}
              {isRecentInActivity && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-primary/10 border border-primary/30 text-primary dark:text-primary-light font-semibold">
                  <History size={10} aria-hidden="true" />
                  <span>{t("recentBadge")}</span>
                </span>
              )}
              {isFromLinkedColumn && taskScope !== "LINKED" && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-primary/10 border border-primary/30 text-primary dark:text-primary-light font-medium">
                  <Columns3 size={9} aria-hidden="true" />
                  <span>{t("linkedListBadge")}</span>
                </span>
              )}
              {displayMins > 0 && (
                <span
                  title={badgeTitle}
                  className={cn(
                    "inline-flex items-center gap-0.5 font-mono tabular-nums font-medium",
                    isGamified
                      ? "text-gold-ink dark:text-gold"
                      : "text-sky-700 dark:text-info",
                  )}
                >
                  <Timer size={10} aria-hidden="true" />
                  {isDailyTask
                    ? t("todayFocusBadge", { time: formattedDisplay })
                    : formattedDisplay}
                </span>
              )}
            </div>
          </div>
        </div>

        {canUnlink ? (
          <button
            type="button"
            onClick={() => {
              onUnlinkTask?.();
              onClose();
            }}
            className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors shrink-0 bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-500/35 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("unlink")}
          </button>
        ) : (
          <button
            type="button"
            disabled={isLinked}
            onClick={() => {
              if (isLinked) return;
              onSelectTask?.({
                id: task.id,
                title: task.title,
              });
              onClose();
            }}
            className={cn(
              isLinked
                ? "px-3 py-1 rounded-lg text-xs font-semibold shrink-0 bg-primary text-on-primary cursor-default"
                : cn(
                    APP_ACTION_SECONDARY,
                    "px-3 py-1 rounded-lg text-xs shrink-0",
                  ),
            )}
          >
            {isLinked
              ? t("selected")
              : isTaskSession || currentTarget?.type === "inventory"
                ? t("switchAction")
                : t("link")}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {currentTarget?.type === "activity" && (
        <div className="px-3 py-2 rounded-lg bg-primary/8 dark:bg-primary/15 border border-primary/25 text-tiny text-neutral-200 leading-relaxed">
          {t("macroMicroHint", {
            activityName: currentTarget.name,
          })}
        </div>
      )}

      {currentTarget?.type === "inventory" && (
        <div className="px-3 py-2 rounded-lg bg-amber-500/8 dark:bg-amber-500/12 border border-amber-500/30 text-tiny text-amber-800 dark:text-amber-300 leading-relaxed">
          {isGamified
            ? t("backpackCouponTaskHint")
            : t("inventoryCouponTaskHint")}
        </div>
      )}

      {focusableTasks.length > 0 && (
        <search
          aria-label={t("searchTasksRegionAria")}
          className="flex flex-col gap-2"
        >
          {(activityHasLinkedColumns || todayTasksCount > 0) && (
            <fieldset className="flex items-center gap-1.5 flex-wrap border-0 p-0 m-0">
              <legend className="sr-only">{t("taskScopeLegend")}</legend>
              {activityHasLinkedColumns && (
                <button
                  type="button"
                  aria-pressed={taskScope === "LINKED"}
                  onClick={() => {
                    setTaskScope("LINKED");
                    setTaskColumnFilter("ALL");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    taskScope === "LINKED"
                      ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                      : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-300 hover:text-neutral-100",
                  )}
                >
                  <Columns3 size={11} aria-hidden="true" />
                  <span>
                    {t("taskScopeLinked", { count: linkedTasksCount })}
                  </span>
                </button>
              )}
              {todayTasksCount > 0 && (
                <button
                  type="button"
                  aria-pressed={taskScope === "TODAY"}
                  onClick={() => {
                    setTaskScope("TODAY");
                    setTaskColumnFilter("ALL");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    taskScope === "TODAY"
                      ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                      : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-300 hover:text-neutral-100",
                  )}
                >
                  <Calendar size={11} aria-hidden="true" />
                  <span>{t("taskScopeToday", { count: todayTasksCount })}</span>
                </button>
              )}
              <button
                type="button"
                aria-pressed={taskScope === "ALL"}
                onClick={() => {
                  setTaskScope("ALL");
                  setTaskColumnFilter("ALL");
                }}
                className={cn(
                  "px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  taskScope === "ALL"
                    ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                    : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-300 hover:text-neutral-100",
                )}
              >
                {t("taskScopeAll", { count: allActiveTasksCount })}
              </button>
            </fieldset>
          )}

          <div className="relative flex items-center">
            <Search
              size={13}
              className="absolute left-3 text-neutral-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              placeholder={t("searchTasksPlaceholder")}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t("searchTasksPlaceholder")}
              className="w-full pl-8 pr-9 py-1.5 rounded-lg border border-neutral-700/75 dark:border-white/14 bg-surface/70 text-base sm:text-xs text-neutral-100 placeholder:text-neutral-400 outline-hidden focus:border-focus-ring focus:ring-1 focus:ring-focus-ring/40 transition-colors"
            />
            {taskSearch && (
              <button
                type="button"
                onClick={() => setTaskSearch("")}
                aria-label={t("clearSearchAria")}
                className="absolute right-1 size-7 pointer-coarse:size-9 rounded-md flex items-center justify-center text-neutral-400 hover:text-neutral-200 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <fieldset className="flex items-center gap-1.5 flex-wrap border-0 p-0 m-0">
              <legend className="sr-only">{t("taskFilterLegend")}</legend>
              {(
                [
                  { id: "ALL", label: t("taskFilterAll") },
                  { id: "daily", label: t("taskFilterDaily") },
                  { id: "todo", label: t("taskFilterTodo") },
                ] as const
              ).map((filterOpt) => {
                const active = taskTypeFilter === filterOpt.id;
                return (
                  <button
                    key={filterOpt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTaskTypeFilter(filterOpt.id)}
                    className={cn(
                      "px-2.5 py-0.5 pointer-coarse:min-h-8 rounded-md border text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      active
                        ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                        : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-400 hover:text-neutral-100",
                    )}
                  >
                    {filterOpt.label}
                  </button>
                );
              })}
            </fieldset>
          </div>

          {availableColumnsInScope.length > 1 && (
            <fieldset className="min-w-0 w-full border-0 p-0 m-0">
              <legend className="sr-only">{t("taskColumnFilterLegend")}</legend>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full min-w-0 pb-0.5">
                <button
                  type="button"
                  aria-pressed={effectiveColumnFilter === "ALL"}
                  onClick={() => setTaskColumnFilter("ALL")}
                  className={cn(
                    "px-2 py-0.5 pointer-coarse:min-h-8 rounded-md border text-tiny font-semibold shrink-0 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    effectiveColumnFilter === "ALL"
                      ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                      : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-400 hover:text-neutral-100",
                  )}
                >
                  {t("taskColumnAll")}
                </button>
                {availableColumnsInScope.map((col) => {
                  const active = effectiveColumnFilter === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTaskColumnFilter(col.id)}
                      className={cn(
                        "px-2 py-0.5 pointer-coarse:min-h-8 rounded-md border text-tiny font-semibold shrink-0 max-w-[140px] truncate transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                        active
                          ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/20 dark:border-primary-light/45 dark:text-primary-light"
                          : "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-400 hover:text-neutral-100",
                      )}
                    >
                      {col.title}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        </search>
      )}

      {filteredTasks.length === 0 ? (
        taskScope === "LINKED" &&
        activeActivityId &&
        focusableTasks.length > 0 &&
        taskTypeFilter === "ALL" &&
        effectiveColumnFilter === "ALL" &&
        !taskSearch.trim() ? (
          <div className="p-5 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl">
            <p>
              {t("emptyLinkedTasks", {
                activityName: currentTarget?.name || "",
              })}
            </p>
            <button
              type="button"
              onClick={() => {
                setTaskScope("ALL");
                setTaskColumnFilter("ALL");
              }}
              className={cn(
                APP_ACTION_SECONDARY,
                "px-3 py-1.5 rounded-lg text-xs",
              )}
            >
              {t("showAllTasksCta", { count: allActiveTasksCount })}
            </button>
          </div>
        ) : restDayTasks.length > 0 ? (
          <div className="p-4 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl">
            {t("restDayEmptyPrimaryHint")}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl">
            {t("emptyTasks")}
          </div>
        )
      ) : (
        taskSections.map((section) => (
          <div key={section.key} className="flex flex-col gap-1.5">
            {section.label && (
              <span className="text-label-g font-semibold text-neutral-400 px-1 pt-1">
                {section.label}
              </span>
            )}
            {section.tasks.map(renderTaskRow)}
          </div>
        ))
      )}

      {restDayTasks.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <button
            type="button"
            aria-expanded={showRestDayDailies}
            onClick={() => setShowRestDayDailies((prev) => !prev)}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-neutral-700/60 dark:border-white/10 bg-surface/50 hover:bg-surface/80 text-tiny font-semibold text-neutral-300 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span className="inline-flex items-center gap-1.5">
              <Calendar size={12} aria-hidden="true" />
              <span>
                {t("restDayGroupToggle", { count: restDayTasks.length })}
              </span>
            </span>
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={cn(
                "transition-transform",
                showRestDayDailies && "rotate-180",
              )}
            />
          </button>
          {showRestDayDailies && (
            <div className="flex flex-col gap-1.5">
              {restDayTasks.map(renderTaskRow)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
