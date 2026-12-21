"use client";

import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import {
  CalendarClock,
  GripVertical,
  Loader2,
  MoreHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type CSSProperties, memo, useCallback, useMemo } from "react";
import {
  DailyScheduleBadge,
  TaskActionControl,
  TaskChecklistBadge,
  TaskDescriptionBadge,
  TaskEffortUpgradeBadge,
  TaskEventBadge,
  TaskFocusActionButton,
  TaskFocusTimeBadge,
  TaskHabitScoreBadge,
  TaskHardcoreBadge,
  TaskPriorityBadge,
  TaskReminderBadge,
  TaskReopenedBadge,
  TaskRewardBadges,
  TaskTagBadges,
  TaskTypeBadge,
  TaskWorkspaceBadge,
  TaskYesterdayMissedBadge,
  WeekDaysIndicator,
} from "@/components/tasks/shared";
import { TASK_TABLE_GRID_COLS } from "@/constants/task";
import { dispatchOpenTaskFocusHistory } from "@/hooks/useFocusTaskSync";
import { useSortableTaskNode, useTaskItemMeta } from "@/hooks/useTaskCardItem";
import type { TaskRowProps } from "@/types/task-ui";
import { cn } from "@/utils";
import {
  getClickAnchorRect,
  STOP_DRAG_PROPAGATION_PROPS,
  splitSortableDragHandleProps,
} from "@/utils/dom";
import { preloadTaskDetailsChunks } from "@/utils/taskChunkPreload";

interface TaskRowContentProps extends TaskRowProps {
  setNodeRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  attributes?: DraggableAttributes;
  listeners?: SyntheticListenerMap;
  isDragging?: boolean;
}

interface TaskRowScheduleLabelProps {
  label: string;
  isTodoEvent: boolean;
  isOverdue: boolean;
  isInProgress: boolean;
  isToday: boolean;
  hasDueDate: boolean;
  isDone: boolean;
  inProgressTitle?: string;
  variant: "mobile" | "desktop";
}

function TaskRowScheduleLabel({
  label,
  isTodoEvent,
  isOverdue,
  isInProgress,
  isToday,
  hasDueDate,
  isDone,
  inProgressTitle,
  variant,
}: TaskRowScheduleLabelProps) {
  const isActiveOverdue = isOverdue && !isDone;
  const isActiveInProgress = isInProgress && !isDone;

  return (
    <span
      title={isActiveInProgress ? inProgressTitle : undefined}
      className={cn(
        "truncate inline-flex items-center gap-1",
        variant === "mobile"
          ? "text-tiny font-medium"
          : "text-body-s font-medium",
        hasDueDate && "font-mono tabular-nums",
        isActiveOverdue
          ? "text-danger-500 dark:text-rose-400 font-semibold"
          : isActiveInProgress
            ? "text-emerald-800 dark:text-emerald-400 font-semibold"
            : isToday
              ? "text-primary dark:text-primary-light font-semibold"
              : hasDueDate
                ? "text-neutral-300"
                : "text-neutral-400 font-normal",
      )}
    >
      {isActiveInProgress ? (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 motion-safe:animate-pulse shrink-0"
        />
      ) : (
        isTodoEvent && (
          <CalendarClock
            size={variant === "mobile" ? 11 : 12}
            className="shrink-0 text-sky-700 dark:text-info"
          />
        )
      )}
      <span className="truncate">{label}</span>
    </span>
  );
}

const TaskRowContent = memo(function TaskRowContent({
  task,
  as,
  className,
  isSelected = false,
  columnId = task.columnId,
  columnTitle = task.category,
  workspaceName,
  isReadOnly = false,
  isActionDisabled = false,
  activeFilter,
  isSortable = false,
  isOverlay = false,
  isDeleteChecking = false,
  onToggle,
  onToggleCompleted,
  onHabitChange,
  onContextMenu,
  onOpenDetails,
  onStartFocus,
  setNodeRef,
  style,
  attributes,
  listeners,
  isDragging = false,
}: TaskRowContentProps) {
  const t = useTranslations("dashboard.taskShared");
  const effectiveToggle = onToggleCompleted || onToggle;

  const {
    completed,
    habitScore,
    toggleCompleted,
    changeHabit,
    isDone,
    isHabit,
    isDaily,
    isTodo,
    isTodoEvent,
    borderClass,
    dueDateInfo,
    dailySchedule,
    isDailyScheduledToday,
    isDailyRestDay,
    dailyNextLabel,
    canCompleteYesterday,
    activeEffortSuggestion,
    pendingEffortHint,
    hasIncrementalClaimBaseline,
    displayTag,
    displayTagTitle,
    hasExtraTags,
    extraTagsCount,
    priorityMeta,
    hasChecklist,
    checklistTotal,
    checklistCompleted,
    isChecklistAllDone,
    isHardcoreOverdue,
  } = useTaskItemMeta({
    task,
    isReadOnly,
    onToggleCompleted: effectiveToggle,
    onHabitChange,
    activeFilter,
  });

  const hasAlertHighlight = Boolean(
    activeEffortSuggestion || canCompleteYesterday,
  );

  const inProgressTitle =
    dueDateInfo.isInProgress && !isDone
      ? dueDateInfo.endTime
        ? t("badges.eventInProgressTitle", { end: dueDateInfo.endTime })
        : t("badges.eventInProgressAllDayTitle")
      : undefined;

  const canDragRow = isSortable && !isReadOnly;

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (isDragging || isDeleteChecking) return;
    e.stopPropagation();
    if (onOpenDetails) {
      onOpenDetails(task, getClickAnchorRect(e), columnId);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e, task, columnId);
    }
  };

  const { pointerDragListeners, sortableHandleAttrs: sortableButtonAttrs } =
    useMemo(
      () => splitSortableDragHandleProps(attributes, listeners, !canDragRow),
      [attributes, listeners, canDragRow],
    );

  const handleTitleButtonKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (e.key === "Enter") {
      if (onOpenDetails && !isDragging && !isOverlay && !isDeleteChecking) {
        e.preventDefault();
        e.stopPropagation();
        onOpenDetails(task, e.currentTarget.getBoundingClientRect(), columnId);
      }
      return;
    }
    if (canDragRow && !isOverlay && !isDeleteChecking) {
      listeners?.onKeyDown?.(e);
    }
  };

  const handleOpenFocusHistory = useCallback(() => {
    if (isOverlay || isDragging || isDeleteChecking) return;
    dispatchOpenTaskFocusHistory(task);
  }, [isDeleteChecking, isDragging, isOverlay, task]);

  const ElementTag = as ?? (isSortable ? "li" : "div");

  return (
    <ElementTag
      ref={setNodeRef as React.Ref<never>}
      data-task-row={task.id}
      style={style}
      aria-busy={isDeleteChecking || undefined}
      {...pointerDragListeners}
      onPointerEnter={
        onOpenDetails && !isOverlay ? preloadTaskDetailsChunks : undefined
      }
      onFocus={
        onOpenDetails && !isOverlay ? preloadTaskDetailsChunks : undefined
      }
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={cn(
        "relative w-full shrink-0 grid items-center rounded-xl border transition-[background-color,border-color,opacity] duration-150 select-none group overflow-hidden",
        TASK_TABLE_GRID_COLS,
        canDragRow
          ? cn(
              "cursor-grab active:cursor-grabbing touch-manipulation",
              isDragging && "touch-none",
            )
          : "cursor-pointer touch-manipulation",
        "gap-2.5 @lg:gap-3 px-3 @lg:px-4 py-2 text-body-s",
        isHardcoreOverdue
          ? "bg-danger-500/6 dark:bg-danger-500/11 border-y-danger-500/65 border-r-danger-500/65 hover:border-y-danger-500/80 hover:border-r-danger-500/80 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          : isTodo && dueDateInfo.isOverdue && !isDone
            ? "bg-danger-500/4 dark:bg-danger-500/8 border-y-danger-500/45 border-r-danger-500/45 hover:border-y-danger-500/65 hover:border-r-danger-500/65 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            : isSelected
              ? "bg-primary/8 dark:bg-primary/15 border-y-primary/65 border-r-primary/65 dark:border-y-primary-light/60 dark:border-r-primary-light/60 colorful:bg-primary/14 colorful:dark:bg-primary/22 colorful:shadow-sm"
              : "app-card hover:bg-card-hover dark:hover:bg-surface/80 hover:border-y-neutral-500/80 hover:border-r-neutral-500/80 dark:hover:border-y-white/22 dark:hover:border-r-white/22 colorful:hover:border-y-primary/45 colorful:hover:border-r-primary/45 colorful:dark:hover:border-y-primary-light/40 colorful:dark:hover:border-r-primary-light/40 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        borderClass,
        "border-l-[3px]",
        isDailyRestDay &&
          !isSelected &&
          "border-y-neutral-700/65 border-r-neutral-700/65 dark:border-y-white/8 dark:border-r-white/8 bg-surface/45 dark:bg-surface/25 opacity-75 hover:opacity-100 focus-within:opacity-100",
        isDone &&
          (hasAlertHighlight
            ? "opacity-85 bg-card/85 dark:bg-surface/40"
            : "opacity-75 bg-card/75 dark:bg-surface/35"),
        isDeleteChecking && "opacity-75 pointer-events-none cursor-wait",
        isDragging &&
          "transition-none! opacity-30 border-dashed border-y-neutral-500 border-r-neutral-500 dark:border-y-white/30 dark:border-r-white/30",
        isOverlay &&
          "transition-none! shadow-xl border-y-primary/60 border-r-primary/60 dark:border-y-primary-light/65 dark:border-r-primary-light/65 bg-card dark:bg-surface cursor-grabbing z-50",
        !isDragging && !isOverlay && className,
      )}
    >
      {/* Coluna 1: [Grip opcional] + Ação + Título + Metadados (Streak, Recompensas e Saldo) */}
      <div className="flex items-center gap-2.5 min-w-0">
        {canDragRow &&
          (onOpenDetails || isOverlay ? (
            <div
              className="size-5 flex items-center justify-center shrink-0 text-neutral-400 group-hover:text-neutral-200 transition-colors p-0.5 pointer-events-none"
              aria-hidden="true"
            >
              <GripVertical size={15} />
            </div>
          ) : (
            <button
              type="button"
              {...sortableButtonAttrs}
              onKeyDown={(e) => {
                if (!isDeleteChecking) listeners?.onKeyDown?.(e);
              }}
              aria-label={task.title}
              className="size-5 flex items-center justify-center shrink-0 text-neutral-400 group-hover:text-neutral-200 transition-colors p-0.5 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-grab active:cursor-grabbing"
            >
              <GripVertical size={15} aria-hidden="true" />
            </button>
          ))}

        {/* biome-ignore lint/a11y/noStaticElementInteractions: Evita propagação de clique para o pai */}
        <div
          className="shrink-0"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <TaskActionControl
            task={task}
            isHabit={isHabit}
            isDaily={isDaily}
            isRestDay={isDailyRestDay}
            completed={completed}
            disabled={isReadOnly || isActionDisabled}
            onToggle={toggleCompleted}
            onDelta={changeHabit}
          />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {isOverlay || !onOpenDetails ? (
              <span
                className={cn(
                  "font-medium text-neutral-100 truncate group-hover:text-neutral-50 transition-colors text-sm",
                  isDone && "line-through text-neutral-400",
                )}
                title={task.title}
              >
                {task.title}
              </span>
            ) : (
              <button
                type="button"
                {...(canDragRow ? sortableButtonAttrs : {})}
                onKeyDown={handleTitleButtonKeyDown}
                onClick={(e) => {
                  if (isDragging || isDeleteChecking) return;
                  e.stopPropagation();
                  onOpenDetails(
                    task,
                    e.detail > 0
                      ? getClickAnchorRect(e)
                      : e.currentTarget.getBoundingClientRect(),
                    columnId,
                  );
                }}
                className={cn(
                  "text-left font-medium text-neutral-100 truncate group-hover:text-neutral-50 transition-colors text-sm cursor-pointer bg-transparent border-0 p-0 rounded max-w-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isDone && "line-through text-neutral-400",
                )}
                title={task.title}
              >
                {task.title}
              </button>
            )}

            {(activeEffortSuggestion || pendingEffortHint) && (
              <TaskEffortUpgradeBadge
                activeSuggestion={activeEffortSuggestion}
                pendingHint={pendingEffortHint}
                variant="row"
              />
            )}

            {canCompleteYesterday && <TaskYesterdayMissedBadge variant="row" />}

            {hasIncrementalClaimBaseline && (
              <TaskReopenedBadge
                claimedXp={task.claimedXp}
                claimedCoins={task.claimedCoins}
                variant="row"
              />
            )}

            {!isHabit && (
              <TaskFocusTimeBadge
                taskId={task.id}
                totalFocusMinutes={task.totalFocusMinutes}
                todayFocusMinutes={task.todayFocusMinutes}
                focusCyclesCount={task.focusCyclesCount}
                isDaily={isDaily}
                completed={isDone}
                difficulty={task.difficulty}
                claimedEffortUnits={task.claimedEffortUnits}
                claimedDifficulty={task.claimedDifficulty}
                onClick={handleOpenFocusHistory}
              />
            )}

            {hasChecklist && (
              <TaskChecklistBadge
                checklistCompleted={checklistCompleted}
                checklistTotal={checklistTotal}
                isChecklistAllDone={isChecklistAllDone}
              />
            )}

            {task.isHardcoreModeEnabled && (
              <TaskHardcoreBadge isHardcoreOverdue={isHardcoreOverdue} />
            )}

            {task.description && (
              <TaskDescriptionBadge description={task.description} />
            )}

            {isTodo && (
              <TaskReminderBadge
                reminderType={task.reminderType}
                sendEmailReminder={task.sendEmailReminder}
                emailReminderSent={task.emailReminderSent}
              />
            )}
          </div>

          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-label-g text-neutral-400 mt-0.5">
            <TaskTypeBadge
              task={task}
              isCompact={true}
              className="@sm:hidden"
            />
            {isHabit && (
              <TaskHabitScoreBadge habitScore={habitScore} variant="row" />
            )}
            <TaskRewardBadges
              task={task}
              showStreak={true}
              showRewards={!isHabit}
            />
            <span className="@2xl:hidden inline-flex flex-wrap items-center gap-1.5 min-w-0 empty:hidden">
              {isDaily ? (
                <>
                  <DailyScheduleBadge
                    isScheduledToday={isDailyScheduledToday}
                    isRestDay={isDailyRestDay}
                    isDone={isDone}
                    nextLabel={dailyNextLabel}
                    isCompact={true}
                    className="@lg:hidden"
                  />
                  <WeekDaysIndicator
                    task={task}
                    scheduleSummary={dailySchedule}
                    completed={completed}
                    isCompact={true}
                    variant="card"
                  />
                </>
              ) : isTodo && dueDateInfo.hasDueDate ? (
                <TaskRowScheduleLabel
                  label={dueDateInfo.label}
                  isTodoEvent={isTodoEvent}
                  isOverdue={dueDateInfo.isOverdue}
                  isInProgress={Boolean(dueDateInfo.isInProgress)}
                  isToday={dueDateInfo.isToday}
                  hasDueDate={dueDateInfo.hasDueDate}
                  isDone={isDone}
                  inProgressTitle={inProgressTitle}
                  variant="mobile"
                />
              ) : isHabit ? (
                <span className="text-label-g text-neutral-400 font-medium">
                  {task.resetCounter === "DAILY"
                    ? t("resetCounters.DAILY")
                    : task.resetCounter === "WEEKLY"
                      ? t("resetCounters.WEEKLY")
                      : task.resetCounter === "MONTHLY"
                        ? t("resetCounters.MONTHLY")
                        : t("resetCounters.CONTINUOUS")}
                </span>
              ) : null}
            </span>
            {(priorityMeta || workspaceName || columnTitle || displayTag) && (
              <span className="@lg:hidden inline-flex items-center gap-1 min-w-0 flex-wrap">
                {priorityMeta && (
                  <TaskPriorityBadge
                    priority={task.priority}
                    isCompact={true}
                    sizeVariant="card"
                  />
                )}
                <TaskWorkspaceBadge
                  workspaceName={workspaceName}
                  size="xs"
                  isReadOnly={isReadOnly}
                />
                <TaskTagBadges
                  primaryLabel={columnTitle || displayTag}
                  primaryTitle={columnTitle || displayTagTitle}
                  hasExtraTags={
                    columnTitle
                      ? Boolean(task.tags && task.tags.length > 0)
                      : hasExtraTags
                  }
                  extraTagsCount={
                    columnTitle ? (task.tags?.length ?? 0) : extraTagsCount
                  }
                  extraTagsTitle={
                    columnTitle
                      ? task.tags?.join(", ")
                      : task.tags?.slice(1).join(", ")
                  }
                  variant="card"
                />
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Coluna 2: Ambiente (multi-workspace) + Categoria / Coluna */}
      <div className="hidden @lg:flex items-center gap-1 min-w-0 flex-wrap">
        <TaskWorkspaceBadge
          workspaceName={workspaceName}
          size="row"
          isReadOnly={isReadOnly}
        />
        <TaskTagBadges
          primaryLabel={columnTitle || displayTag}
          primaryTitle={columnTitle || displayTagTitle}
          fallbackLabel={workspaceName ? undefined : "-"}
          hasExtraTags={
            columnTitle
              ? Boolean(task.tags && task.tags.length > 0)
              : hasExtraTags
          }
          extraTagsCount={
            columnTitle ? (task.tags?.length ?? 0) : extraTagsCount
          }
          extraTagsTitle={
            columnTitle ? task.tags?.join(", ") : task.tags?.slice(1).join(", ")
          }
          variant="row"
        />
      </div>

      {/* Coluna 3: Badge do Tipo + Badge de Evento / Status Diária */}
      <div className="hidden @sm:flex items-center gap-1 sm:gap-1.5 flex-wrap justify-start min-w-0">
        <TaskTypeBadge task={task} />
        {isDaily && (
          <DailyScheduleBadge
            isScheduledToday={isDailyScheduledToday}
            isRestDay={isDailyRestDay}
            isDone={isDone}
            nextLabel={dailyNextLabel}
            className="hidden @lg:inline-flex"
          />
        )}
        {isTodoEvent && (
          <TaskEventBadge
            isInProgress={Boolean(dueDateInfo.isInProgress && !isDone)}
            endTime={dueDateInfo.endTime}
          />
        )}
      </div>

      {/* Coluna 4: Prioridade */}
      <div className="hidden @lg:flex items-center justify-center min-w-0">
        {priorityMeta ? (
          <TaskPriorityBadge priority={task.priority} sizeVariant="row" />
        ) : (
          <span className="text-neutral-400 text-tiny font-normal italic">
            -
          </span>
        )}
      </div>

      {/* Coluna 5: Frequência / Prazo */}
      <div className="hidden @2xl:flex items-center min-w-0">
        {isDaily ? (
          <WeekDaysIndicator
            task={task}
            scheduleSummary={dailySchedule}
            completed={completed}
          />
        ) : isTodo ? (
          <TaskRowScheduleLabel
            label={dueDateInfo.label}
            isTodoEvent={isTodoEvent}
            isOverdue={dueDateInfo.isOverdue}
            isInProgress={Boolean(dueDateInfo.isInProgress)}
            isToday={dueDateInfo.isToday}
            hasDueDate={dueDateInfo.hasDueDate}
            isDone={isDone}
            inProgressTitle={inProgressTitle}
            variant="desktop"
          />
        ) : (
          <span className="text-body-s text-neutral-400 font-medium truncate">
            {task.resetCounter === "DAILY"
              ? t("resetCounters.DAILY")
              : task.resetCounter === "WEEKLY"
                ? t("resetCounters.WEEKLY")
                : task.resetCounter === "MONTHLY"
                  ? t("resetCounters.MONTHLY")
                  : t("resetCounters.CONTINUOUS")}
          </span>
        )}
      </div>

      {/* Coluna 6: Ações (Foco rápido, Spinner durante checagem de exclusão ou Menu de Opções) */}
      <div className="flex items-center justify-end gap-1 min-w-0">
        {isDeleteChecking ? (
          <output
            className="p-1 text-gold inline-flex items-center justify-center"
            title={t("actions.checkingDeleteAria")}
            aria-label={t("actions.checkingDeleteAria")}
          >
            <Loader2
              size={16}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          </output>
        ) : (
          <>
            {onStartFocus && !isReadOnly && !isOverlay && (
              <TaskFocusActionButton
                task={task}
                isHabit={isHabit}
                isDone={isDone}
                variant="row"
                onStartFocus={onStartFocus}
              />
            )}
            {!isOverlay && onContextMenu && (
              <button
                type="button"
                {...STOP_DRAG_PROPAGATION_PROPS}
                onClick={(e) => {
                  e.stopPropagation();
                  onContextMenu(e, task, columnId);
                }}
                aria-label={t("actions.taskOptionsAria", { title: task.title })}
                title={t("actions.taskOptionsTitle")}
                className="p-1.5 sm:p-1 min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 inline-flex items-center justify-center rounded-md text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring transition-colors cursor-pointer"
              >
                <MoreHorizontal size={16} aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
    </ElementTag>
  );
});

function SortableTaskRow(props: TaskRowProps) {
  const { setNodeRef, style, attributes, listeners, isDragging } =
    useSortableTaskNode({
      task: props.task,
      columnId: props.columnId ?? props.task.columnId,
      disabled: props.isOverlay || props.isReadOnly,
    });

  return (
    <TaskRowContent
      {...props}
      setNodeRef={setNodeRef}
      style={style}
      attributes={attributes}
      listeners={listeners}
      isDragging={isDragging}
    />
  );
}

/**
 * Linha de Tarefa Unificada (Dashboard & Quadro Kanban em Lista).
 * Evita registrar hooks e sensores do `@dnd-kit/sortable` quando `isSortable = false`, `isOverlay` ou `isReadOnly`.
 */
export const TaskRow = memo(function TaskRow(props: TaskRowProps) {
  if (props.isSortable && !props.isOverlay && !props.isReadOnly) {
    return <SortableTaskRow {...props} />;
  }
  return <TaskRowContent {...props} />;
});
