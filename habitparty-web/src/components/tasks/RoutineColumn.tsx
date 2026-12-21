"use client";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreVertical, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  ColumnCompletedSection,
  ColumnEmptyPlaceholder,
  ColumnFocusBadge,
  useRoutineColumnTasks,
} from "@/components/tasks/shared";
import { APP_SECTION_COUNT } from "@/components/ui/appActionStyles";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getColumnIcon } from "@/constants/routine";
import { useScrollSelectedColumn } from "@/hooks/useScrollSelectedColumn";
import type { RoutineColumnProps } from "@/types/task-ui";
import { cn } from "@/utils";
import {
  STOP_DRAG_PROPAGATION_PROPS,
  splitSortableDragHandleProps,
} from "@/utils/dom";
import { RoutineQuickAddForm } from "./RoutineQuickAddForm";
import { RoutineTaskCard } from "./RoutineTaskCard";

export const RoutineColumn = memo(function RoutineColumn({
  column,
  linkedFocusActivity,
  isSelected = false,
  isReadOnly = false,
  isTaskDragDisabled = false,
  selectedTaskId,
  deletingTaskIds,
  widthPreset = "normal",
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
  forceExpandCompleted = false,
  activeDraggedTaskId = null,
  isOverlay = false,
}: RoutineColumnProps) {
  const t = useTranslations("tasks.column");
  const tDnd = useTranslations("tasks.dnd");
  const ColumnIcon = getColumnIcon(column.icon);
  const columnRef = useRef<HTMLDivElement | null>(null);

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
    progressPercent,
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
    disabled: isOverlay || isReadOnly,
  });

  const setCombinedRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      columnRef.current = node;
    },
    [setNodeRef],
  );

  useScrollSelectedColumn(columnRef, isSelected, "kanban");

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? undefined : transition,
  };

  const { pointerDragListeners, sortableHandleAttrs } = useMemo(
    () => splitSortableDragHandleProps(attributes, listeners, isReadOnly),
    [attributes, listeners, isReadOnly],
  );

  const handleTriggerAdd = () => {
    if (isReadOnly) {
      onAddTaskToColumn?.(column.id);
      return;
    }
    if (onQuickCreateTask) {
      setIsQuickAdding(true);
    } else {
      onAddTaskToColumn?.(column.id);
    }
  };

  return (
    <div
      ref={setCombinedRef}
      data-column-id={column.id}
      style={style}
      className={cn(
        "flex flex-col w-full lg:h-full lg:min-h-0 flex-1 min-w-0 transition-[background-color,border-color,opacity] duration-150 select-none rounded-2xl border bg-surface/65 dark:bg-surface/35 border-neutral-700/75 dark:border-white/9 colorful:bg-surface/80 colorful:dark:bg-surface/50 colorful:border-primary/24 colorful:dark:border-primary-light/18",
        !isDragging && !isOverlay && "kanban-column-contain",
        isSelected &&
          "ring-2 ring-inset ring-primary/65 dark:ring-primary-light/65",
        isDragging &&
          "transition-none! opacity-30 border-dashed border-neutral-500 dark:border-white/30",
        isOverlay &&
          "transition-none! shadow-xl border-primary/65 dark:border-primary-light/65 bg-card dark:bg-surface z-50",
      )}
    >
      {/* HEADER DA COLUNA (alça de arrasto isolada dos botões de ação para semântica acessível) */}
      <div className="flex flex-col group/header shrink-0 border-b border-neutral-700/65 dark:border-white/8 colorful:border-primary/18 colorful:dark:border-primary-light/14 px-3.5 pt-3.5 pb-2.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div
            {...pointerDragListeners}
            className={cn(
              "flex items-center gap-2 min-w-0 flex-1 touch-manipulation rounded-lg",
              isReadOnly
                ? "cursor-default"
                : "cursor-grab active:cursor-grabbing",
              isDragging && "touch-none",
            )}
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
                aria-label={tDnd("dragColumnHandleAria", {
                  title: column.title,
                })}
                className="flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 p-0.5 rounded-md text-neutral-400 group-hover/header:text-neutral-100 hover:bg-neutral-50/6 transition-colors shrink-0 -mr-1 cursor-grab active:cursor-grabbing focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <GripVertical size={15} aria-hidden="true" />
              </button>
            )}
            <ColumnIcon
              size={16}
              aria-hidden="true"
              className={cn(
                "shrink-0 transition-colors",
                isAllDone
                  ? "text-success-300 dark:text-emerald-400"
                  : "text-neutral-300 colorful:text-primary colorful:dark:text-primary-light",
              )}
            />

            <h3 className="font-bold text-neutral-50 truncate text-sm sm:text-base">
              {column.title}
            </h3>

            <span
              title={
                totalTasks > 0
                  ? t("completedProgressTitle", {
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
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {!isReadOnly && (
              <button
                type="button"
                aria-label={t("addTaskHeaderAria", { title: column.title })}
                title={t("addTaskHeaderTitle")}
                {...STOP_DRAG_PROPAGATION_PROPS}
                onClick={(e) => {
                  e.stopPropagation();
                  handleTriggerAdd();
                }}
                className="inline-flex items-center justify-center min-w-7 min-h-7 sm:min-w-6 sm:min-h-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10 text-neutral-400 hover:text-neutral-50 p-1.5 sm:p-1 rounded-md hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              aria-label={t("optionsAria", { title: column.title })}
              aria-haspopup="menu"
              {...STOP_DRAG_PROPAGATION_PROPS}
              onClick={(e) => {
                e.stopPropagation();
                onOpenColumnMenu?.(e, column);
              }}
              className="inline-flex items-center justify-center min-w-7 min-h-7 sm:min-w-6 sm:min-h-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10 text-neutral-400 hover:text-neutral-50 p-1.5 sm:p-1 rounded-md hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={t("optionsTitle")}
            >
              <MoreVertical size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Indicador sutil de integração com o Modo Foco */}
        {(column.includeInFocus === false || linkedFocusActivity) && (
          <div className="flex items-center gap-1.5 mt-1.5 min-w-0">
            <ColumnFocusBadge
              includeInFocus={column.includeInFocus}
              linkedFocusActivity={linkedFocusActivity}
              variant="column"
            />
          </div>
        )}

        {/* Barra de Progresso Fina da Coluna */}
        {totalTasks > 0 && (
          <ProgressBar
            decorative
            percent={progressPercent}
            className="h-1.5 bg-neutral-700/75 dark:bg-white/18 mt-2.5"
            fillClassName={cn(
              "transition-[transform,background-color] duration-300",
              isAllDone
                ? "bg-emerald-500 dark:bg-emerald-400 colorful:bg-linear-to-r colorful:from-emerald-500 colorful:to-emerald-400"
                : "bg-primary dark:bg-primary-light colorful:bg-linear-to-r colorful:from-primary colorful:to-primary-light",
            )}
          />
        )}
      </div>

      {/* ÁREA DE TAREFAS (Sortable vertical separado entre Ativas e Concluídas) */}
      <div className="flex flex-col flex-1 lg:min-h-0 lg:overflow-y-auto overflow-x-hidden custom-scrollbar gap-2.5 p-3 pb-3.5">
        {/* Campo de Criação Rápida Inline no topo da coluna (sempre visível ao clicar no '+' do cabeçalho) */}
        {isQuickAdding && !isReadOnly && (
          <RoutineQuickAddForm
            columnId={column.id}
            isColumnCompact={widthPreset === "compact"}
            onClose={() => setIsQuickAdding(false)}
            onQuickCreateTask={onQuickCreateTask}
            onOpenDetailedForm={onAddTaskToColumn}
          />
        )}

        <SortableContext
          items={activeTaskIds}
          strategy={verticalListSortingStrategy}
        >
          {isCompletelyEmpty && !isQuickAdding ? (
            <ColumnEmptyPlaceholder
              mode="empty"
              variant="column"
              isReadOnly={isReadOnly}
              emptyLabel={t("emptyState")}
              emptyCtaLabel={t("emptyStateCta")}
              allDoneTitle={t("allDoneEmptyTitle")}
              allDoneCtaLabel={t("allDoneEmptyCta")}
              onAdd={handleTriggerAdd}
            />
          ) : activeTasks.length === 0 &&
            hasCompletedSection &&
            !isQuickAdding ? (
            <ColumnEmptyPlaceholder
              mode="all_done"
              variant="column"
              isReadOnly={isReadOnly}
              emptyLabel={t("emptyState")}
              allDoneTitle={t("allDoneEmptyTitle")}
              allDoneCtaLabel={t("allDoneEmptyCta")}
              onAdd={handleTriggerAdd}
            />
          ) : (
            activeTasks.map((task, idx) => (
              <RoutineTaskCard
                key={task.id}
                task={task}
                columnId={column.id}
                isSelected={selectedTaskId === task.id}
                isReadOnly={isReadOnly}
                isDragDisabled={isTaskDragDisabled}
                isDeleteChecking={Boolean(deletingTaskIds?.has(task.id))}
                isCompact={widthPreset === "compact"}
                deferRendering={idx >= 8}
                onOpenDetails={onOpenDetails}
                onContextMenu={onContextMenu}
                onToggleCompleted={onToggleComplete}
                onHabitChange={onHabitChange}
                onStartFocus={
                  column.includeInFocus !== false ? onStartFocus : undefined
                }
              />
            ))
          )}
        </SortableContext>

        <SortableContext
          items={completedTaskIds}
          strategy={verticalListSortingStrategy}
        >
          {/* Seção colapsável de ToDos concluídos na base da coluna */}
          {hasCompletedSection && (
            <ColumnCompletedSection
              columnId={column.id}
              variant="card"
              isExpanded={isCompletedExpanded}
              onToggleExpanded={toggleCompletedExpanded}
              totalCompletedCount={
                completedTodoTasks.length + archivedCompletedCount
              }
              archivedCompletedCount={archivedCompletedCount}
              isLoadingArchived={isLoadingArchived}
              onLoadArchivedCompleted={onLoadArchivedCompleted}
            >
              {completedTodoTasks.map((task, idx) => (
                <RoutineTaskCard
                  key={task.id}
                  task={task}
                  columnId={column.id}
                  isSelected={selectedTaskId === task.id}
                  isReadOnly={isReadOnly}
                  isDragDisabled={isTaskDragDisabled}
                  isDeleteChecking={Boolean(deletingTaskIds?.has(task.id))}
                  isCompact={widthPreset === "compact"}
                  deferRendering={idx >= 6}
                  onOpenDetails={onOpenDetails}
                  onContextMenu={onContextMenu}
                  onToggleCompleted={onToggleComplete}
                  onHabitChange={onHabitChange}
                  onStartFocus={
                    column.includeInFocus !== false ? onStartFocus : undefined
                  }
                />
              ))}
            </ColumnCompletedSection>
          )}

          {/* Mantém o card concluído arrastado montado caso o usuário passe por cima de uma coluna com Concluídos recolhido */}
          {!isCompletedExpanded && draggedCompletedTask && (
            <div
              aria-hidden="true"
              className="h-0 overflow-hidden pointer-events-none opacity-0"
            >
              <RoutineTaskCard
                task={draggedCompletedTask}
                columnId={column.id}
                isReadOnly={isReadOnly}
                isCompact={widthPreset === "compact"}
              />
            </div>
          )}
        </SortableContext>
      </div>

      {/* BOTÃO INFERIOR DE ADICIONAR TAREFA RÁPIDA */}
      {!isReadOnly && !isQuickAdding && (
        <div className="shrink-0 border-t border-neutral-700/65 dark:border-white/8 p-3 pt-2.5">
          <button
            type="button"
            onClick={handleTriggerAdd}
            className="w-full flex items-center justify-center border border-dashed border-neutral-600/80 dark:border-white/15 bg-transparent hover:bg-card/70 dark:hover:bg-white/4 hover:border-neutral-500 dark:hover:border-white/30 text-neutral-300 hover:text-neutral-50 font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring gap-2 py-2 rounded-xl text-body-s"
          >
            <Plus size={15} aria-hidden="true" />
            <span>{t("addTaskFooterButton")}</span>
          </button>
        </div>
      )}
    </div>
  );
});
