"use client";

import {
  CalendarCheck,
  Crown,
  FilterX,
  FolderPlus,
  Lock,
  Plus,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { useResolvedReadOnlySets } from "@/components/dashboard/useResolvedReadOnlySets";
import { TaskRow } from "@/components/tasks/shared/TaskRow";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { Pagination } from "@/components/ui/Pagination";
import {
  DASHBOARD_EMPTY_MESSAGES,
  DASHBOARD_ITEMS_PER_PAGE,
  DASHBOARD_PAGE_SIZE_OPTIONS,
  isDashboardStandardFilterId,
} from "@/constants/dashboard";
import { normalizeTaskType, TASK_TABLE_GRID_COLS } from "@/constants/task";
import { useCurrentDayKey } from "@/hooks/useCurrentDayKey";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useLatestRef } from "@/hooks/useLatestRef";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { TaskTableProps } from "@/types/dashboard";
import type { Task } from "@/types/task";
import { cn } from "@/utils";
import { isTaskCompletedOnDate } from "@/utils/dashboardMetrics";
import { formatShortDate } from "@/utils/date";
import { isTaskInReadOnlyScope } from "@/utils/taskMapper";
import { replaceUrlSearchParams } from "@/utils/urlParams";

export const TaskTable = memo(function TaskTable({
  itemsPerPage = DASHBOARD_ITEMS_PER_PAGE,
  onItemsPerPageChange,
  currentPage = 1,
  tasks,
  columns,
  workspaces = [],
  readOnlyWorkspaceIds: propReadOnlyWorkspaceIds,
  readOnlyColumnIds: propReadOnlyColumnIds,
  activeFilter = "today",
  onToggle,
  onHabitChange,
  onContextMenu,
  onOpenDetails,
  selectedDate,
  onPageChange,
  deletingTaskIds,
  onStartFocus,
  emptyVariant = "default",
  onEmptyAction,
  onCreateTask,
  hasActiveFilters = false,
  onClearFilters,
  timeZone,
}: TaskTableProps) {
  const t = useTranslations("dashboard.taskTable");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const userTimeZone = timeZone ?? storeTimeZone;
  const todayIso = useCurrentDayKey(userTimeZone);
  const isViewingPastDate = Boolean(selectedDate && selectedDate < todayIso);
  const totalItems = tasks.length;
  const hasMultipleWorkspaces = workspaces.length > 1;
  const { columnTitleMap, columnWorkspaceMap, excludedFocusColIds } =
    useMemo(() => {
      const titleMap = new Map<string, string>();
      const workspaceMap = new Map<string, string>();
      const excludedIds = new Set<string>();
      if (!columns) {
        return {
          columnTitleMap: titleMap,
          columnWorkspaceMap: workspaceMap,
          excludedFocusColIds: excludedIds,
        };
      }
      for (const col of columns) {
        if (!col.id) continue;
        const title = col.name;
        if (title) {
          titleMap.set(col.id, title);
        }
        if (hasMultipleWorkspaces && col.workspaceName) {
          workspaceMap.set(col.id, col.workspaceName);
        }
        if (col.includeInFocus === false) {
          excludedIds.add(col.id);
        }
      }
      return {
        columnTitleMap: titleMap,
        columnWorkspaceMap: workspaceMap,
        excludedFocusColIds: excludedIds,
      };
    }, [columns, hasMultipleWorkspaces]);
  const { readOnlyWorkspaceIds, readOnlyColumnIds } = useResolvedReadOnlySets(
    workspaces,
    columns,
    propReadOnlyWorkspaceIds,
    propReadOnlyColumnIds,
  );
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const paginatedTasks = useMemo(
    () => tasks.slice(startIndex, startIndex + itemsPerPage),
    [tasks, startIndex, itemsPerPage],
  );
  const originalTaskById = useMemo(
    () => new Map(paginatedTasks.map((task) => [task.id, task])),
    [paginatedTasks],
  );
  const originalTaskByIdRef = useLatestRef(originalTaskById);
  const handleOpenHistoricalDetails = useCallback(
    (displayTask: Task, anchorRect?: DOMRect) => {
      if (!onOpenDetails) return;
      onOpenDetails(
        originalTaskByIdRef.current.get(displayTask.id) ?? displayTask,
        anchorRect,
      );
    },
    [onOpenDetails, originalTaskByIdRef],
  );

  const formattedDate = formatShortDate(selectedDate, {
    locale,
    dateFormat,
    timeZone: userTimeZone,
  });

  const EmptyIcon = isDashboardStandardFilterId(activeFilter)
    ? DASHBOARD_EMPTY_MESSAGES[activeFilter].icon
    : CalendarCheck;

  const isNoColumns = emptyVariant === "no_columns";
  const isNoColumnsReadOnly = emptyVariant === "no_columns_readonly";
  const isFilteredEmpty =
    !isNoColumns && !isNoColumnsReadOnly && hasActiveFilters;

  const canShowCreateCta = Boolean(
    onCreateTask &&
      !isViewingPastDate &&
      activeFilter !== "overdue" &&
      !isNoColumns &&
      !isNoColumnsReadOnly &&
      !isFilteredEmpty,
  );

  const emptyMeta = isNoColumns
    ? {
        title: t("empty.noColumns.title"),
        description: t("empty.noColumns.description"),
        actionLabel: t("empty.noColumns.action"),
        actionIcon: Plus,
        onAction: onEmptyAction,
        icon: FolderPlus,
      }
    : isNoColumnsReadOnly
      ? {
          title: t("empty.noColumnsReadOnly.title"),
          description: t("empty.noColumnsReadOnly.description"),
          actionLabel: t("empty.noColumnsReadOnly.action"),
          actionIcon: Crown,
          onAction: onEmptyAction,
          icon: Lock,
        }
      : isFilteredEmpty
        ? {
            title: t("empty.filtered.title"),
            description: t("empty.filtered.description"),
            actionLabel: onClearFilters
              ? t("empty.filtered.action")
              : undefined,
            actionIcon: FilterX,
            onAction: onClearFilters,
            icon: FilterX,
          }
        : selectedDate
          ? {
              title: t("emptyDateTitle"),
              description: t("emptyDateDesc", { date: formattedDate }),
              actionLabel: canShowCreateCta
                ? t("emptyCreateTaskCta")
                : undefined,
              actionIcon: Plus,
              onAction: canShowCreateCta ? onCreateTask : undefined,
              icon: CalendarCheck,
            }
          : isDashboardStandardFilterId(activeFilter)
            ? {
                title: t(`empty.${activeFilter}.title`),
                description: t(`empty.${activeFilter}.description`),
                actionLabel: canShowCreateCta
                  ? t("emptyCreateTaskCta")
                  : undefined,
                actionIcon: Plus,
                onAction: canShowCreateCta ? onCreateTask : undefined,
                icon: EmptyIcon,
              }
            : {
                title: t("emptyFallbackTitle"),
                description: t("emptyFallbackDesc"),
                actionLabel: canShowCreateCta
                  ? t("emptyCreateTaskCta")
                  : undefined,
                actionIcon: Plus,
                onAction: canShowCreateCta ? onCreateTask : undefined,
                icon: CalendarCheck,
              };

  const EmptyStateIcon = emptyMeta.icon;
  const EmptyActionIcon = emptyMeta.actionIcon ?? Plus;

  const panelId = selectedDate ? "panel-date" : `panel-${activeFilter}`;
  const tabId = selectedDate ? undefined : `tab-${activeFilter}`;
  const showItemsPerPageSelector = Boolean(
    onItemsPerPageChange && totalItems > 5,
  );
  const showFooter =
    totalItems > 0 && (showItemsPerPageSelector || totalPages > 1);

  return (
    <section
      id={panelId}
      role={selectedDate ? undefined : "tabpanel"}
      aria-labelledby={tabId}
      aria-label={selectedDate ? t("ariaLabel") : undefined}
      className="@container flex flex-col gap-1.5 w-full"
    >
      {/* Cabeçalho da Grade Responsivo */}
      <div
        className={cn(
          "grid items-center text-label-g font-medium text-neutral-300 border-l-[3px] border-r border-transparent gap-2.5 @lg:gap-3 px-3 @lg:px-4 py-1",
          TASK_TABLE_GRID_COLS,
        )}
        aria-hidden="true"
      >
        <span className="min-w-0 truncate pl-8.5 sm:pl-7.5">
          {t("colName")}
        </span>
        <span className="hidden @lg:block min-w-0">
          {hasMultipleWorkspaces ? t("colWorkspaceList") : t("colList")}
        </span>
        <span className="hidden @sm:block min-w-0">{t("colType")}</span>
        <span className="hidden @lg:block text-center min-w-0">
          {t("colPriority")}
        </span>
        <span className="hidden @2xl:block min-w-0 truncate">
          {t("colSchedule")}
        </span>
        <span className="text-right sr-only">{t("colActions")}</span>
      </div>

      {/* Linhas de Tarefas ou Estado Vazio */}
      {paginatedTasks.length === 0 ? (
        <div className="w-full flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-neutral-600/70 dark:border-white/15 bg-card/50 dark:bg-surface/30 py-11 px-6 gap-3">
          <div className="size-11 rounded-full bg-surface dark:bg-white/6 flex items-center justify-center text-neutral-300">
            <EmptyStateIcon size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-body-m font-bold text-neutral-100">
              {emptyMeta.title}
            </h3>
            <p className="editorial-prose text-body-s text-neutral-400 max-w-sm">
              {emptyMeta.description}
            </p>
          </div>
          {emptyMeta.actionLabel && emptyMeta.onAction && (
            <button
              type="button"
              onClick={emptyMeta.onAction}
              className={cn(
                "mt-1",
                isFilteredEmpty ? APP_ACTION_SECONDARY : APP_ACTION_PRIMARY,
              )}
            >
              <EmptyActionIcon size={14} aria-hidden="true" />
              <span>{emptyMeta.actionLabel}</span>
            </button>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5 w-full p-0 m-0 list-none">
          {paginatedTasks.map((task, idx) => {
            const isHistoricalDaily = Boolean(
              isViewingPastDate &&
                selectedDate &&
                normalizeTaskType(task) === "daily",
            );
            const displayTask =
              isHistoricalDaily && selectedDate
                ? {
                    ...task,
                    completed: isTaskCompletedOnDate(
                      task,
                      selectedDate,
                      userTimeZone,
                    ),
                  }
                : task;
            return (
              <li
                key={task.id}
                className={cn("list-none", idx >= 12 && "deferred-list-row")}
              >
                <TaskRow
                  task={displayTask}
                  className="sm:py-1.5"
                  columnTitle={
                    columns
                      ? (task.columnId
                          ? columnTitleMap.get(task.columnId)
                          : undefined) || ""
                      : undefined
                  }
                  workspaceName={
                    hasMultipleWorkspaces
                      ? task.workspaceName ||
                        (task.columnId
                          ? columnWorkspaceMap.get(task.columnId)
                          : undefined)
                      : undefined
                  }
                  isReadOnly={isTaskInReadOnlyScope(
                    task,
                    readOnlyWorkspaceIds,
                    readOnlyColumnIds,
                  )}
                  isActionDisabled={isHistoricalDaily}
                  activeFilter={activeFilter}
                  isDeleteChecking={Boolean(deletingTaskIds?.has(task.id))}
                  onToggle={isHistoricalDaily ? undefined : onToggle}
                  onHabitChange={onHabitChange}
                  onContextMenu={onContextMenu}
                  onOpenDetails={
                    isHistoricalDaily && onOpenDetails
                      ? handleOpenHistoricalDetails
                      : onOpenDetails
                  }
                  onStartFocus={
                    task.columnId && excludedFocusColIds.has(task.columnId)
                      ? undefined
                      : onStartFocus
                  }
                />
              </li>
            );
          })}
        </ul>
      )}

      {showFooter && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-700/70 dark:border-white/10 pt-2">
          {showItemsPerPageSelector && onItemsPerPageChange && (
            <div className="flex items-center gap-1.5 text-tiny text-neutral-400">
              <span>{t("itemsPerPageLabel")}</span>
              <div className={APP_SEGMENT_CONTAINER}>
                {DASHBOARD_PAGE_SIZE_OPTIONS.map((size) => {
                  const isActive = itemsPerPage === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onItemsPerPageChange(size)}
                      aria-pressed={isActive}
                      className={cn(
                        "px-2 py-0.5 pointer-coarse:min-w-11 pointer-coarse:min-h-11 inline-flex items-center justify-center rounded-md font-mono font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                        isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                      )}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex-1 min-w-0">
            <Pagination
              currentPage={safeCurrentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              itemLabel={t("paginationItemLabel")}
              isCompact={true}
              className="border-t-0 py-0 px-0"
              onPageChange={(newPage) => {
                if (newPage < 1 || newPage > totalPages) return;
                onPageChange?.(newPage);
                replaceUrlSearchParams((params) => {
                  if (newPage <= 1) {
                    params.delete("page");
                  } else {
                    params.set("page", String(newPage));
                  }
                });
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
});
