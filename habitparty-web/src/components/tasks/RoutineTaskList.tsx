"use client";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckCircle2, GripVertical, MoreVertical, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { RoutineQuickAddForm } from "@/components/tasks/RoutineQuickAddForm";
import {
  BoardEmptyState,
  ColumnCompletedSection,
  ColumnFocusBadge,
  useRoutineColumnTasks,
} from "@/components/tasks/shared";
import { TaskRow } from "@/components/tasks/shared/TaskRow";
import {
  APP_ACTION_GHOST,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { getColumnIcon } from "@/constants/routine";
import { TASK_TABLE_GRID_COLS } from "@/constants/task";
import { useScrollSelectedColumn } from "@/hooks/useScrollSelectedColumn";
import type { Task } from "@/types/task";
import type {
  RoutineTaskListProps,
  RoutineTaskListSectionProps,
} from "@/types/task-ui";
import { cn } from "@/utils";
import {
  STOP_DRAG_PROPAGATION_PROPS,
  splitSortableDragHandleProps,
} from "@/utils/dom";

const DEFERRED_ROW_START_INDEX = 12;

interface RoutineTaskListSectionInternalProps
  extends RoutineTaskListSectionProps {
  activeDraggedTaskId?: string | null;
}

const RoutineTaskListSection = memo(function RoutineTaskListSection({
  column,
  linkedFocusActivity,
  selectedColumnId,
  selectedTaskId,
  deletingTaskIds,
  isReadOnly = false,
  isTaskDragDisabled = false,
  forceExpandCompleted = false,
  activeDraggedTaskId = null,
  onAddTaskToColumn,
  onQuickCreateTask,
  onOpenDetails,
  onContextMenu,
  onOpenColumnMenu,
  onToggleComplete,
  onHabitChange,
  onStartFocus,
  isLoadingArchived = false,
  onLoadArchivedCompleted,
}: RoutineTaskListSectionInternalProps) {
  const t = useTranslations("tasks.taskList");
  const tColumn = useTranslations("tasks.column");
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const {
    isCompletedExpanded,
    toggleCompletedExpanded,
    archivedCompletedCount,
    activeTasks,
    completedTodoTasks,
    draggedCompletedTask,
    activeTaskIds,
    completedTaskIds,
    totalTasks,
    completedTasks,
    isAllDone,
    hasCompletedSection,
    isCompletelyEmpty,
  } = useRoutineColumnTasks(column, forceExpandCompleted, activeDraggedTaskId);

  const sortableData = useMemo(
    () => ({
      type: "Column" as const,
      column,
    }),
    [column],
  );

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: column.id,
    data: sortableData,
    disabled: isReadOnly,
  });

  const sectionRef = useRef<HTMLElement | null>(null);
  const setCombinedRef = useCallback(
    (node: HTMLElement | null) => {
      setNodeRef(node);
      sectionRef.current = node;
    },
    [setNodeRef],
  );
  const isSelected = selectedColumnId === column.id;
  useScrollSelectedColumn(sectionRef, isSelected, "list");

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? undefined : transition,
  };

  const { pointerDragListeners, sortableHandleAttrs } = useMemo(
    () => splitSortableDragHandleProps(attributes, listeners, isReadOnly),
    [attributes, listeners, isReadOnly],
  );

  const isColumnIncludedInFocus = column.includeInFocus !== false;
  const ColumnIcon = getColumnIcon(column.icon);

  const handleOpenRowDetails = useCallback(
    (task: Task, anchorRect?: DOMRect, colId?: string) => {
      onOpenDetails(task, colId || column.id, anchorRect);
    },
    [onOpenDetails, column.id],
  );

  const handleRowContextMenu = useCallback(
    (e: React.MouseEvent, task: Task, colId?: string) => {
      onContextMenu(e, task, colId || column.id);
    },
    [onContextMenu, column.id],
  );

  const handleTriggerAdd = () => {
    if (isReadOnly) {
      onAddTaskToColumn(column.id);
      return;
    }
    if (onQuickCreateTask) {
      setIsQuickAdding(true);
    } else {
      onAddTaskToColumn(column.id);
    }
  };

  return (
    <section
      ref={setCombinedRef}
      style={style}
      data-column-id={column.id}
      className={cn(
        "flex flex-col shrink-0 gap-2.5 w-full transition-[background-color,border-color,opacity] duration-150 rounded-xl",
        isSelected &&
          "ring-2 ring-inset ring-primary/65 dark:ring-primary-light/65 p-2",
        isDragging &&
          "transition-none! opacity-30 border border-dashed border-neutral-500 dark:border-white/30 p-2",
      )}
      aria-label={t("sectionAria", { title: column.title })}
    >
      {/* Header da Seção da Coluna */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-700/65 dark:border-white/[0.08] pb-2">
        <div
          {...pointerDragListeners}
          className={cn(
            "flex items-center gap-2 touch-manipulation select-none py-0.5 px-1 rounded-lg hover:bg-neutral-50/[0.04] transition-colors group/col-header min-w-0 flex-1",
            isReadOnly
              ? "cursor-default"
              : "cursor-grab active:cursor-grabbing",
            isDragging && "touch-none",
          )}
          title={
            isReadOnly
              ? column.title
              : t("dragListTitle", { title: column.title })
          }
        >
          {!isReadOnly && (
            <button
              type="button"
              {...sortableHandleAttrs}
              onKeyDown={
                listeners?.onKeyDown
                  ? (event) => listeners.onKeyDown(event)
                  : undefined
              }
              aria-label={t("dragListTitle", { title: column.title })}
              className="flex items-center justify-center p-0.5 rounded text-neutral-400 group-hover/col-header:text-neutral-100 hover:bg-neutral-50/[0.06] transition-colors shrink-0 cursor-grab active:cursor-grabbing focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <GripVertical size={15} aria-hidden="true" />
            </button>
          )}

          <ColumnIcon
            size={15}
            aria-hidden="true"
            className={cn(
              "shrink-0 transition-colors",
              isAllDone
                ? "text-success-300 dark:text-emerald-400"
                : "text-neutral-300",
            )}
          />
          <h3 className="font-bold text-neutral-50 truncate min-w-0 text-sm">
            {column.title}
          </h3>
          <span
            title={
              totalTasks > 0
                ? tColumn("completedProgressTitle", {
                    completed: completedTasks,
                    total: totalTasks,
                  })
                : undefined
            }
            className={cn(
              APP_SECTION_COUNT,
              "text-xs",
              isAllDone && "text-success-300 dark:text-emerald-400 font-bold",
            )}
          >
            {completedTasks > 0
              ? `${completedTasks}/${totalTasks}`
              : totalTasks}
          </span>
          <ColumnFocusBadge
            includeInFocus={column.includeInFocus}
            linkedFocusActivity={linkedFocusActivity}
            variant="list"
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isReadOnly && (
            <button
              type="button"
              {...STOP_DRAG_PROPAGATION_PROPS}
              onClick={handleTriggerAdd}
              title={t("addTaskInColumnTitle", { title: column.title })}
              className={cn(APP_ACTION_GHOST, "shrink-0")}
            >
              <Plus size={14} aria-hidden="true" />
              <span className="hidden sm:inline">{t("addTaskButton")}</span>
            </button>
          )}

          {onOpenColumnMenu && (
            <button
              type="button"
              {...STOP_DRAG_PROPAGATION_PROPS}
              onClick={(e) => {
                e.stopPropagation();
                onOpenColumnMenu(e, column);
              }}
              aria-label={tColumn("optionsAria", { title: column.title })}
              title={tColumn("optionsTitle")}
              className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <MoreVertical size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Criação Rápida Inline */}
      {isQuickAdding && !isReadOnly && (
        <RoutineQuickAddForm
          columnId={column.id}
          onClose={() => setIsQuickAdding(false)}
          onQuickCreateTask={onQuickCreateTask}
          onOpenDetailedForm={onAddTaskToColumn}
        />
      )}

      {/* Lista de Linhas de Tarefa Sortable (Ativas separadas de Concluídas) */}
      <SortableContext
        items={activeTaskIds}
        strategy={verticalListSortingStrategy}
      >
        {isCompletelyEmpty && !isQuickAdding ? (
          isReadOnly ? (
            <div className="py-6 px-4 text-center rounded-xl border border-dashed border-neutral-700/70 dark:border-white/10 text-neutral-400 text-xs">
              {t("emptyColumnState")}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleTriggerAdd}
              className="w-full py-5 px-4 text-center rounded-xl border border-dashed border-neutral-700/75 dark:border-white/12 hover:border-neutral-500 dark:hover:border-white/25 text-neutral-400 hover:text-neutral-50 text-xs font-medium hover:bg-card/50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Plus size={14} aria-hidden="true" />
              <span>{t("emptyColumnState")}</span>
            </button>
          )
        ) : activeTasks.length === 0 &&
          hasCompletedSection &&
          !isQuickAdding ? (
          <div className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl border border-dashed border-emerald-500/35 bg-emerald-500/[0.04] text-xs">
            <CheckCircle2
              size={16}
              className="text-success-300 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <span className="font-semibold text-neutral-200">
              {tColumn("allDoneEmptyTitle")}
            </span>
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleTriggerAdd}
                className="text-neutral-300 hover:text-neutral-50 font-semibold underline underline-offset-4 cursor-pointer ml-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
              >
                {tColumn("allDoneEmptyCta")}
              </button>
            )}
          </div>
        ) : activeTasks.length > 0 ? (
          <ul className="flex flex-col gap-2 w-full p-0 m-0 list-none min-h-6">
            {activeTasks.map((task, idx) => (
              <TaskRow
                key={task.id}
                task={task}
                as="li"
                className={
                  idx >= DEFERRED_ROW_START_INDEX
                    ? "deferred-list-row"
                    : undefined
                }
                isSelected={selectedTaskId === task.id}
                isReadOnly={isReadOnly}
                isDeleteChecking={Boolean(deletingTaskIds?.has(task.id))}
                columnId={column.id}
                columnTitle={column.title}
                isSortable={!isTaskDragDisabled}
                onOpenDetails={handleOpenRowDetails}
                onContextMenu={handleRowContextMenu}
                onToggleCompleted={onToggleComplete}
                onHabitChange={onHabitChange}
                onStartFocus={
                  isColumnIncludedInFocus ? onStartFocus : undefined
                }
              />
            ))}
          </ul>
        ) : null}
      </SortableContext>

      <SortableContext
        items={completedTaskIds}
        strategy={verticalListSortingStrategy}
      >
        {/* Seção colapsável de ToDos concluídos */}
        {hasCompletedSection && (
          <ColumnCompletedSection
            columnId={column.id}
            variant="list"
            isExpanded={isCompletedExpanded}
            onToggleExpanded={toggleCompletedExpanded}
            totalCompletedCount={
              completedTodoTasks.length + archivedCompletedCount
            }
            archivedCompletedCount={archivedCompletedCount}
            isLoadingArchived={isLoadingArchived}
            onLoadArchivedCompleted={onLoadArchivedCompleted}
          >
            {completedTodoTasks.length > 0 && (
              <ul className="flex flex-col gap-2 w-full p-0 m-0 list-none">
                {completedTodoTasks.map((task, idx) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    as="li"
                    className={
                      idx >= DEFERRED_ROW_START_INDEX
                        ? "deferred-list-row"
                        : undefined
                    }
                    isSelected={selectedTaskId === task.id}
                    isReadOnly={isReadOnly}
                    isDeleteChecking={Boolean(deletingTaskIds?.has(task.id))}
                    columnId={column.id}
                    columnTitle={column.title}
                    isSortable={!isTaskDragDisabled}
                    onOpenDetails={handleOpenRowDetails}
                    onContextMenu={handleRowContextMenu}
                    onToggleCompleted={onToggleComplete}
                    onHabitChange={onHabitChange}
                    onStartFocus={
                      isColumnIncludedInFocus ? onStartFocus : undefined
                    }
                  />
                ))}
              </ul>
            )}
          </ColumnCompletedSection>
        )}

        {/* Mantém a linha concluída arrastada montada caso o usuário passe por cima de uma seção recolhida */}
        {!isCompletedExpanded && draggedCompletedTask && (
          <ul
            aria-hidden="true"
            className="h-0 overflow-hidden pointer-events-none opacity-0 p-0 m-0 list-none"
          >
            <TaskRow
              task={draggedCompletedTask}
              as="li"
              columnId={column.id}
              columnTitle={column.title}
              isReadOnly={isReadOnly}
              isSortable={true}
            />
          </ul>
        )}
      </SortableContext>
    </section>
  );
});

export function RoutineTaskList({
  columns,
  visibleColumnIds,
  focusActivitiesById,
  selectedColumnId,
  selectedTaskId,
  deletingTaskIds,
  isReadOnly = false,
  isTaskDragDisabled = false,
  forceExpandCompleted = false,
  hasActiveFilters = false,
  onClearFilters,
  onManageColumns,
  onAddColumn,
  onAddTaskToColumn,
  onQuickCreateTask,
  onOpenDetails,
  onContextMenu,
  onOpenColumnMenu,
  onToggleComplete,
  onHabitChange,
  onStartFocus,
  loadingArchivedColumnIds,
  onLoadArchivedCompleted,
  activeDraggedTaskId = null,
}: RoutineTaskListProps) {
  const t = useTranslations("tasks.taskList");

  const visibleColumns = useMemo(
    () => columns.filter((col) => visibleColumnIds.includes(col.id)),
    [columns, visibleColumnIds],
  );

  const visibleColumnIdsOrdered = useMemo(
    () => visibleColumns.map((col) => col.id),
    [visibleColumns],
  );

  const totalTasksCount = useMemo(
    () =>
      visibleColumns.reduce(
        (acc, col) => acc + col.tasks.length + (col.archivedTotalCount ?? 0),
        0,
      ),
    [visibleColumns],
  );

  const isEmptyState =
    columns.length === 0 ||
    visibleColumns.length === 0 ||
    (totalTasksCount === 0 && hasActiveFilters);

  const listContent = (
    <div className="@container flex-1 min-h-0 w-full flex flex-col gap-6 overflow-y-auto overflow-x-hidden pr-1 pb-10">
      {/* Cabeçalho tabular global sticky (oculto nos estados vazios) */}
      {!isEmptyState && (
        <div
          className={cn(
            "hidden @lg:grid sticky top-0 z-10 bg-background items-center text-xs font-semibold text-neutral-400 border-b border-b-neutral-700/75 dark:border-b-white/[0.09] border-l-[3px] border-l-transparent border-r border-r-transparent select-none gap-2.5 @lg:gap-3 px-3 @lg:px-4 py-2",
            TASK_TABLE_GRID_COLS,
          )}
          aria-hidden="true"
        >
          <span
            className={cn(
              "min-w-0 truncate",
              isReadOnly || isTaskDragDisabled
                ? "pl-8.5 sm:pl-7.5"
                : "pl-16 sm:pl-15",
            )}
          >
            {t("headerTaskName")}
          </span>
          <span className="min-w-0">{t("headerList")}</span>
          <span className="min-w-0">{t("headerType")}</span>
          <span className="text-center min-w-0">{t("headerPriority")}</span>
          <span className="hidden @2xl:block min-w-0 truncate">
            {t("headerFrequencyDue")}
          </span>
          <span className="text-right pr-1 min-w-0">{t("headerActions")}</span>
        </div>
      )}

      {columns.length === 0 ? (
        <BoardEmptyState
          variant="no_columns"
          isReadOnly={isReadOnly}
          onAddColumn={onAddColumn}
        />
      ) : visibleColumns.length === 0 ? (
        <BoardEmptyState
          variant="all_hidden"
          onManageColumns={onManageColumns}
        />
      ) : totalTasksCount === 0 && hasActiveFilters ? (
        <BoardEmptyState
          variant="no_filter_matches"
          onClearFilters={onClearFilters}
        />
      ) : (
        <SortableContext
          items={visibleColumnIdsOrdered}
          strategy={verticalListSortingStrategy}
        >
          {visibleColumns.map((col) => {
            const colHasSelected = Boolean(
              selectedTaskId &&
                col.tasks.some((task) => task.id === selectedTaskId),
            );
            const colHasDragged = Boolean(
              activeDraggedTaskId &&
                col.tasks.some((task) => task.id === activeDraggedTaskId),
            );
            const colHasDeleting = Boolean(
              deletingTaskIds &&
                deletingTaskIds.size > 0 &&
                col.tasks.some((task) => deletingTaskIds.has(task.id)),
            );

            return (
              <RoutineTaskListSection
                key={col.id}
                column={col}
                linkedFocusActivity={
                  col.linkedFocusActivityId
                    ? focusActivitiesById?.get(col.linkedFocusActivityId)
                    : undefined
                }
                selectedColumnId={selectedColumnId}
                selectedTaskId={colHasSelected ? selectedTaskId : undefined}
                deletingTaskIds={colHasDeleting ? deletingTaskIds : undefined}
                isReadOnly={isReadOnly}
                isTaskDragDisabled={isTaskDragDisabled}
                forceExpandCompleted={forceExpandCompleted}
                activeDraggedTaskId={colHasDragged ? activeDraggedTaskId : null}
                onAddTaskToColumn={onAddTaskToColumn}
                onQuickCreateTask={onQuickCreateTask}
                onOpenDetails={onOpenDetails}
                onContextMenu={onContextMenu}
                onOpenColumnMenu={onOpenColumnMenu}
                onToggleComplete={onToggleComplete}
                onHabitChange={onHabitChange}
                onStartFocus={onStartFocus}
                isLoadingArchived={Boolean(
                  loadingArchivedColumnIds?.has(col.id),
                )}
                onLoadArchivedCompleted={onLoadArchivedCompleted}
              />
            );
          })}
        </SortableContext>
      )}
    </div>
  );

  return listContent;
}
