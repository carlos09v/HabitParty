"use client";

import {
  type Announcements,
  DndContext,
  DragOverlay,
  defaultDropAnimation,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  restrictToVerticalAxis,
  restrictToWindowEdges,
} from "@dnd-kit/modifiers";
import { GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { RoutineBoard } from "@/components/tasks/RoutineBoard";
import { RoutineTaskCard } from "@/components/tasks/RoutineTaskCard";
import { RoutineTaskList } from "@/components/tasks/RoutineTaskList";
import { TaskRow } from "@/components/tasks/shared/TaskRow";
import { TasksBoardFilterBar } from "@/components/tasks/TasksBoardFilterBar";
import { getColumnIcon } from "@/constants/routine";
import type { HiddenColumnMatch } from "@/hooks/useBoardFilters";
import { useLatestRef } from "@/hooks/useLatestRef";
import type { FocusActivity } from "@/types/focus";
import type {
  BoardColumn,
  CreateTaskDTO,
  Task,
  TaskTypeOption,
} from "@/types/task";
import type {
  BoardAlignment,
  BoardDndState,
  ColumnWidthPreset,
  InitialTaskFormData,
  RoutineFiltersProps,
} from "@/types/task-ui";
import type { ViewMode } from "@/types/ui";
import { cn } from "@/utils";

const CARD_DND_MODIFIERS = [restrictToWindowEdges];
const LIST_DND_MODIFIERS = [restrictToVerticalAxis, restrictToWindowEdges];

function RoutineColumnDragOverlay({
  column,
  widthClass,
}: {
  column: BoardColumn;
  widthClass: string;
}) {
  const ColumnIcon = getColumnIcon(column.icon);
  const totalCount = column.tasks.length + (column.archivedTotalCount ?? 0);
  const previewTasks = column.tasks.slice(0, 3);
  const remainingCount = Math.max(0, totalCount - previewTasks.length);

  return (
    <div
      className={cn(
        "rounded-2xl border border-primary/60 dark:border-gold/65 bg-card dark:bg-surface shadow-xl p-3.5 flex flex-col gap-2.5 select-none pointer-events-none",
        widthClass,
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <GripVertical
          size={15}
          className="text-neutral-300 shrink-0"
          aria-hidden="true"
        />
        <ColumnIcon
          size={16}
          className="text-neutral-300 shrink-0"
          aria-hidden="true"
        />
        <span className="font-bold text-neutral-50 truncate text-sm sm:text-base flex-1">
          {column.title}
        </span>
        <span className="font-mono font-semibold text-neutral-300 text-xs shrink-0 tabular-nums">
          {totalCount}
        </span>
      </div>

      {previewTasks.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1.5 border-t border-neutral-700/65 dark:border-white/[0.08]">
          {previewTasks.map((task) => (
            <div
              key={task.id}
              className="px-2.5 py-2 rounded-lg bg-surface/80 dark:bg-white/[0.04] border border-neutral-700/70 dark:border-white/[0.08] text-xs font-medium text-neutral-200 truncate"
            >
              {task.title}
            </div>
          ))}
          {remainingCount > 0 && (
            <span className="font-mono text-tiny text-neutral-400 font-semibold text-center pt-0.5 tabular-nums">
              +{remainingCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface TasksBoardViewportProps {
  viewMode: ViewMode;
  isReadOnly?: boolean;
  isTaskDragDisabled?: boolean;
  sharedFilterProps: Omit<
    RoutineFiltersProps,
    "isDraggingColumn" | "enableDroppable"
  >;
  searchQuery: string;
  localMatchCount: number;
  hiddenColumnMatches?: ReadonlyArray<HiddenColumnMatch>;
  onRevealColumn?: (columnId: string) => void;
  filteredColumns: BoardColumn[];
  visibleColumnIds: string[];
  focusActivitiesById?: ReadonlyMap<string, FocusActivity>;
  selectedColumnId: string | null;
  selectedTaskId?: string;
  deletingTaskIds: ReadonlySet<string>;
  alignment: BoardAlignment;
  columnWidths: Record<string, ColumnWidthPreset>;
  getColumnWidthClass: (colId: string) => string;
  forceExpandCompleted: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onManageColumns?: () => void;
  boardDnd: BoardDndState;
  onOpenCreateColumn: () => void;
  onAddTaskToColumn: (
    colId: string,
    initialType?: TaskTypeOption,
    initialTitle?: string,
    initialValues?: InitialTaskFormData,
  ) => void;
  onQuickCreateTask: (
    title: string,
    columnId: string,
    taskType?: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void>;
  onOpenDetails: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onContextMenu: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onOpenColumnMenu: (e: React.MouseEvent, column: BoardColumn) => void;
  onToggleComplete: (taskId: string, completed: boolean) => boolean | undefined;
  onHabitChange: (taskId: string, delta: number) => boolean | undefined;
  onStartFocusTask: (task: Task) => void;
  onLoadArchivedCompleted: (columnId: string) => Promise<void>;
  loadingArchivedColumnIds?: ReadonlySet<string>;
}

export function TasksBoardViewport({
  viewMode,
  isReadOnly = false,
  isTaskDragDisabled = false,
  sharedFilterProps,
  searchQuery,
  localMatchCount,
  hiddenColumnMatches,
  onRevealColumn,
  filteredColumns,
  visibleColumnIds,
  focusActivitiesById,
  selectedColumnId,
  selectedTaskId,
  deletingTaskIds,
  alignment,
  columnWidths,
  getColumnWidthClass,
  forceExpandCompleted,
  hasActiveFilters = false,
  onClearFilters,
  onManageColumns,
  boardDnd,
  onOpenCreateColumn,
  onAddTaskToColumn,
  onQuickCreateTask,
  onOpenDetails,
  onContextMenu,
  onOpenColumnMenu,
  onToggleComplete,
  onHabitChange,
  onStartFocusTask,
  onLoadArchivedCompleted,
  loadingArchivedColumnIds,
}: TasksBoardViewportProps) {
  const t = useTranslations("tasks.container");
  const tList = useTranslations("tasks.taskList");
  const tDnd = useTranslations("tasks.dnd");
  const isCardView = viewMode === "card";
  const activeTaskColumn = boardDnd.activeTask?.columnId
    ? filteredColumns.find((c) => c.id === boardDnd.activeTask?.columnId)
    : undefined;

  const filteredColumnsRef = useLatestRef(filteredColumns);

  const resolveDndLabel = useCallback(
    (id: UniqueIdentifier): string => {
      const strId = String(id);
      if (strId === "store-column-button") {
        return tDnd("storeColumnTarget");
      }
      for (const col of filteredColumnsRef.current) {
        if (col.id === strId) return col.title;
        const foundTask = col.tasks.find((item) => item.id === strId);
        if (foundTask) return foundTask.title;
      }
      return strId;
    },
    [filteredColumnsRef, tDnd],
  );

  const dndAccessibility = useMemo(() => {
    const announcements: Announcements = {
      onDragStart({ active }) {
        return tDnd("dragStart", { item: resolveDndLabel(active.id) });
      },
      onDragOver({ active, over }) {
        const item = resolveDndLabel(active.id);
        if (over) {
          return tDnd("dragOver", { item, target: resolveDndLabel(over.id) });
        }
        return tDnd("dragOverNone", { item });
      },
      onDragEnd({ active, over }) {
        const item = resolveDndLabel(active.id);
        if (over) {
          return tDnd("dragEnd", { item, target: resolveDndLabel(over.id) });
        }
        return tDnd("dragEndUnchanged", { item });
      },
      onDragCancel({ active }) {
        return tDnd("dragCancel", { item: resolveDndLabel(active.id) });
      },
    };

    return {
      announcements,
      screenReaderInstructions: {
        draggable: tDnd("instructions"),
      },
    };
  }, [resolveDndLabel, tDnd]);

  return (
    <DndContext
      id="routine-board-dnd"
      sensors={boardDnd.sensors}
      collisionDetection={boardDnd.collisionDetection}
      modifiers={isCardView ? CARD_DND_MODIFIERS : LIST_DND_MODIFIERS}
      accessibility={dndAccessibility}
      {...boardDnd.handlers}
    >
      {/* Barra de Filtros com Popover, Busca e Seletor de Visualização (Cards / Lista) */}
      <TasksBoardFilterBar
        sharedFilterProps={sharedFilterProps}
        searchQuery={searchQuery}
        localMatchCount={localMatchCount}
        hiddenColumnMatches={hiddenColumnMatches}
        onRevealColumn={onRevealColumn}
        onManageColumns={onManageColumns}
        isDraggingColumn={Boolean(boardDnd.activeColumn)}
        enableDroppable={!isReadOnly}
        onClearAllFilters={onClearFilters}
      />

      <section
        className="flex-1 min-h-[440px] sm:min-h-[500px] lg:min-h-0 min-w-0 flex flex-col"
        aria-label={t("boardAria")}
      >
        {isCardView ? (
          <RoutineBoard
            columns={filteredColumns}
            visibleColumnIds={visibleColumnIds}
            focusActivitiesById={focusActivitiesById}
            selectedColumnId={selectedColumnId}
            selectedTaskId={selectedTaskId}
            deletingTaskIds={deletingTaskIds}
            isReadOnly={isReadOnly}
            isTaskDragDisabled={isTaskDragDisabled}
            alignment={alignment}
            columnWidths={columnWidths}
            getColumnWidthClass={getColumnWidthClass}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={onClearFilters}
            onManageColumns={onManageColumns}
            onAddColumn={onOpenCreateColumn}
            onAddTaskToColumn={onAddTaskToColumn}
            onQuickCreateTask={onQuickCreateTask}
            onOpenDetails={onOpenDetails}
            onContextMenu={onContextMenu}
            onOpenColumnMenu={onOpenColumnMenu}
            onToggleComplete={onToggleComplete}
            onHabitChange={onHabitChange}
            onStartFocus={onStartFocusTask}
            onLoadArchivedCompleted={onLoadArchivedCompleted}
            loadingArchivedColumnIds={loadingArchivedColumnIds}
            forceExpandCompleted={forceExpandCompleted}
            activeDraggedTaskId={boardDnd.activeTask?.id}
          />
        ) : (
          <RoutineTaskList
            columns={filteredColumns}
            visibleColumnIds={visibleColumnIds}
            focusActivitiesById={focusActivitiesById}
            selectedColumnId={selectedColumnId}
            selectedTaskId={selectedTaskId}
            deletingTaskIds={deletingTaskIds}
            isReadOnly={isReadOnly}
            isTaskDragDisabled={isTaskDragDisabled}
            forceExpandCompleted={forceExpandCompleted}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={onClearFilters}
            onManageColumns={onManageColumns}
            onAddColumn={onOpenCreateColumn}
            onAddTaskToColumn={onAddTaskToColumn}
            onQuickCreateTask={onQuickCreateTask}
            onOpenDetails={onOpenDetails}
            onContextMenu={onContextMenu}
            onOpenColumnMenu={onOpenColumnMenu}
            onToggleComplete={onToggleComplete}
            onHabitChange={onHabitChange}
            onStartFocus={onStartFocusTask}
            onLoadArchivedCompleted={onLoadArchivedCompleted}
            loadingArchivedColumnIds={loadingArchivedColumnIds}
            activeDraggedTaskId={boardDnd.activeTask?.id}
          />
        )}
      </section>

      {/* Overlay único leve durante o arrasto (Card e Lista) */}
      <DragOverlay
        dropAnimation={isCardView ? undefined : defaultDropAnimation}
      >
        {boardDnd.activeColumn &&
          (isCardView ? (
            <RoutineColumnDragOverlay
              column={boardDnd.activeColumn}
              widthClass={getColumnWidthClass(boardDnd.activeColumn.id)}
            />
          ) : (
            <div className="opacity-95 shadow-xl p-3 rounded-xl bg-card dark:bg-surface border border-primary/60 dark:border-gold/65 flex items-center gap-2.5">
              <GripVertical
                size={14}
                className="text-neutral-300"
                aria-hidden="true"
              />
              <span className="font-bold text-neutral-50 text-sm">
                {boardDnd.activeColumn.title}
              </span>
              <span className="font-mono text-label-g font-semibold text-neutral-300 tabular-nums">
                {tList("overlayTasksCount", {
                  count:
                    boardDnd.activeColumn.tasks.length +
                    (boardDnd.activeColumn.archivedTotalCount ?? 0),
                })}
              </span>
            </div>
          ))}
        {boardDnd.activeTask &&
          (isCardView ? (
            <RoutineTaskCard
              task={boardDnd.activeTask}
              columnId={boardDnd.activeTask.columnId || ""}
              isCompact={
                columnWidths[boardDnd.activeTask.columnId || ""] === "compact"
              }
              isOverlay
            />
          ) : (
            <ul className="@container opacity-95 shadow-xl list-none m-0 p-0">
              <TaskRow
                task={boardDnd.activeTask}
                as="li"
                columnId={boardDnd.activeTask.columnId || ""}
                columnTitle={activeTaskColumn?.title}
                isSortable
                isOverlay
              />
            </ul>
          ))}
      </DragOverlay>
    </DndContext>
  );
}
