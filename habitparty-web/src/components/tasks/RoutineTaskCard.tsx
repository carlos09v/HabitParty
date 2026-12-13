"use client";

import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import {
  Calendar,
  CalendarClock,
  Clock,
  ClockAlert,
  Loader2,
  MoreHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type CSSProperties, memo, useCallback, useMemo } from "react";
import {
  DailyScheduleBadge,
  TaskActionControl,
  TaskChecklistBadge,
  TaskEffortUpgradeBadge,
  TaskEventBadge,
  TaskFocusActionButton,
  TaskFocusTimeBadge,
  TaskHabitScoreBadge,
  TaskHardcoreBadge,
  TaskPriorityBadge,
  TaskReminderBadge,
  TaskRewardBadges,
  TaskTagBadges,
  TaskTypeBadge,
  TaskYesterdayMissedBadge,
} from "@/components/tasks/shared";
import { dispatchOpenTaskFocusHistory } from "@/hooks/useFocusTaskSync";
import { useSortableTaskNode, useTaskItemMeta } from "@/hooks/useTaskCardItem";
import type { RoutineTaskCardProps } from "@/types/task-ui";
import { cn } from "@/utils";
import {
  STOP_DRAG_PROPAGATION_PROPS,
  splitSortableDragHandleProps,
} from "@/utils/dom";
import { preloadTaskDetailsChunks } from "@/utils/taskChunkPreload";

interface RoutineTaskCardContentProps extends RoutineTaskCardProps {
  setNodeRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  attributes?: DraggableAttributes;
  listeners?: SyntheticListenerMap;
  isDragging?: boolean;
}

const RoutineTaskCardContent = memo(function RoutineTaskCardContent({
  task,
  columnId,
  isSelected = false,
  isReadOnly = false,
  isDeleteChecking = false,
  isCompact: propIsCompact,
  onOpenDetails,
  onToggleCompleted,
  onHabitChange,
  onContextMenu,
  onStartFocus,
  isOverlay = false,
  deferRendering = false,
  setNodeRef,
  style,
  attributes,
  listeners,
  isDragging = false,
}: RoutineTaskCardContentProps) {
  const tBadges = useTranslations("dashboard.taskShared.badges");
  const tActions = useTranslations("dashboard.taskShared.actions");
  const {
    isCompact,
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
    isDailyScheduledToday,
    isDailyRestDay,
    dailyNextLabel,
    canCompleteYesterday,
    activeEffortSuggestion,
    pendingEffortHint,
    displayTag,
    displayTagTitle,
    hasExtraTags,
    extraTagsCount,
    hasChecklist,
    checklistTotal,
    checklistCompleted,
    isChecklistAllDone,
    isHardcoreOverdue,
  } = useTaskItemMeta({
    task,
    isCompact: propIsCompact,
    isReadOnly,
    onToggleCompleted,
    onHabitChange,
  });

  const canSortCard = !isReadOnly && !isOverlay;
  const hasContextMenu = !isOverlay && Boolean(onContextMenu);
  const hasFocusControl =
    !isOverlay && !isReadOnly && Boolean(onStartFocus) && !isHabit;
  const hasQuickActions = hasContextMenu || hasFocusControl;
  const hasAlertHighlight = Boolean(
    activeEffortSuggestion || canCompleteYesterday,
  );
  const isUrgentOrActiveDueDate = Boolean(
    !isDone &&
      (dueDateInfo.isOverdue ||
        dueDateInfo.isInProgress ||
        dueDateInfo.isToday),
  );
  const { pointerDragListeners, sortableHandleAttrs: sortableButtonAttrs } =
    useMemo(
      () => splitSortableDragHandleProps(attributes, listeners, !canSortCard),
      [attributes, listeners, canSortCard],
    );

  const handleTitleButtonKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (e.key === "Enter") {
      if (onOpenDetails && !isDragging && !isOverlay && !isDeleteChecking) {
        e.preventDefault();
        e.stopPropagation();
        const cardEl = e.currentTarget.closest<HTMLElement>("[data-task-card]");
        onOpenDetails(
          task,
          columnId,
          (cardEl ?? e.currentTarget).getBoundingClientRect(),
        );
      }
      return;
    }
    if (canSortCard && !isDeleteChecking) {
      listeners?.onKeyDown?.(e);
    }
  };

  const handleOpenFocusHistory = useCallback(() => {
    if (isOverlay || isDragging || isDeleteChecking) return;
    dispatchOpenTaskFocusHistory(task);
  }, [isDeleteChecking, isDragging, isOverlay, task]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Pointer convenience click on card; keyboard activation & DnD live on the semantic title button
    <article
      ref={setNodeRef}
      data-task-card={task.id}
      style={style}
      aria-busy={isDeleteChecking || undefined}
      {...pointerDragListeners}
      onPointerEnter={
        onOpenDetails && !isOverlay ? preloadTaskDetailsChunks : undefined
      }
      onFocus={
        onOpenDetails && !isOverlay ? preloadTaskDetailsChunks : undefined
      }
      onClick={(e) => {
        if (isDragging || isDeleteChecking) return;
        e.stopPropagation();
        if (onOpenDetails) {
          onOpenDetails(
            task,
            columnId,
            e.currentTarget.getBoundingClientRect(),
          );
        }
      }}
      onContextMenu={(e) => {
        if (onContextMenu) {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(e, task, columnId);
        }
      }}
      className={cn(
        "relative w-full shrink-0 @container/card group/card flex flex-col overflow-hidden transition-[background-color,border-color,opacity] duration-150 select-none touch-manipulation cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        isDragging && "touch-none",
        isCompact
          ? "gap-2 p-3 rounded-lg border border-l-[3px] has-[[data-card-footer]:empty]:pb-4.5"
          : "gap-2.5 p-3.5 rounded-xl border border-l-[3px] has-[[data-card-footer]:empty]:pb-5.5",
        isSelected
          ? "bg-primary/8 dark:bg-primary/15 border-y-primary/65 border-r-primary/65 dark:border-y-primary-light/60 dark:border-r-primary-light/60 colorful:bg-primary/14 colorful:dark:bg-primary/22 colorful:shadow-sm"
          : "app-card hover:bg-card-hover dark:hover:bg-surface/80",
        !isSelected &&
          (isHabit
            ? "hover:border-y-info/45 hover:border-r-info/45"
            : isDaily
              ? "hover:border-y-magenta/45 hover:border-r-magenta/45"
              : isTodo && dueDateInfo.isOverdue && !isDone
                ? "hover:bg-danger-500/6 hover:border-y-danger-500/60 hover:border-r-danger-500/60"
                : "hover:border-y-neutral-500/80 hover:border-r-neutral-500/80 dark:hover:border-y-white/22 dark:hover:border-r-white/22 colorful:hover:border-y-primary/45 colorful:hover:border-r-primary/45 colorful:dark:hover:border-y-primary-light/40 colorful:dark:hover:border-r-primary-light/40"),
        borderClass,
        "border-l-[3px]",
        isTodo &&
          dueDateInfo.isOverdue &&
          !isDone &&
          !isHardcoreOverdue &&
          "border-y-danger-500/45 border-r-danger-500/45 hover:border-y-danger-500/65 hover:border-r-danger-500/65 bg-danger-500/4 dark:bg-danger-500/8",
        isHardcoreOverdue &&
          "border-y-danger-500/70 border-r-danger-500/70 hover:border-y-danger-500/85 hover:border-r-danger-500/85 bg-danger-500/6 dark:bg-danger-500/11",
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
          "transition-none! shadow-xl border-y-primary/65 border-r-primary/65 dark:border-y-primary-light/60 dark:border-r-primary-light/60 bg-card dark:bg-surface cursor-grabbing z-50",
        deferRendering &&
          !isDragging &&
          !isOverlay &&
          !isSelected &&
          "deferred-kanban-card",
      )}
    >
      {/* 1. TOPO: Tipo + Agenda inline + Alertas acionáveis | Hardcore, Prioridade e Ações rápidas */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div
          className={cn(
            "flex items-center gap-1.5 min-w-0 flex-wrap",
            isCompact ? "min-h-4.5" : "min-h-5",
          )}
        >
          <TaskTypeBadge task={task} isCompact={isCompact} />
          {isDaily && (
            <DailyScheduleBadge
              isScheduledToday={isDailyScheduledToday}
              isRestDay={isDailyRestDay}
              isDone={isDone}
              nextLabel={dailyNextLabel}
              isCompact={isCompact}
              appearance="inline"
            />
          )}
          {isTodoEvent && (
            <TaskEventBadge
              isCompact={isCompact}
              isInProgress={Boolean(dueDateInfo.isInProgress && !isDone)}
              endTime={dueDateInfo.endTime}
              className="min-w-0 shrink"
            />
          )}
          {(activeEffortSuggestion || pendingEffortHint) && (
            <TaskEffortUpgradeBadge
              activeSuggestion={activeEffortSuggestion}
              pendingHint={pendingEffortHint}
              isCompact={isCompact}
              variant="card"
            />
          )}
          {canCompleteYesterday && (
            <TaskYesterdayMissedBadge isCompact={isCompact} variant="card" />
          )}
        </div>

        {/* Indicadores críticos + ações rápidas */}
        <div
          className={cn(
            "flex items-center gap-1 shrink-0 ml-auto",
            isCompact ? "min-h-4.5" : "min-h-5",
          )}
        >
          {isDeleteChecking && (
            <Loader2
              size={isCompact ? 13 : 14}
              className="motion-safe:animate-spin text-gold shrink-0"
              aria-label={tActions("checkingDeleteAria")}
            />
          )}

          {task.isHardcoreModeEnabled && (
            <TaskHardcoreBadge
              isHardcoreOverdue={isHardcoreOverdue}
              isCompact={isCompact}
            />
          )}

          <TaskPriorityBadge
            priority={task.priority}
            isCompact={isCompact}
            sizeVariant="card"
          />

          {hasQuickActions && (
            <div
              data-card-actions
              className={cn(
                "hidden has-[button]:flex items-center gap-0.5 shrink-0 opacity-60 group-hover/card:opacity-100 focus-within:opacity-100 has-[[data-focus-active='true']]:opacity-100 pointer-coarse:opacity-100 transition-opacity duration-150",
                isCompact
                  ? "-my-px pointer-coarse:my-0"
                  : "-my-0.5 pointer-coarse:my-0",
              )}
            >
              {hasFocusControl && onStartFocus && (
                <TaskFocusActionButton
                  task={task}
                  isHabit={isHabit}
                  isDone={isDone}
                  isCompact={isCompact}
                  variant="card"
                  onStartFocus={onStartFocus}
                />
              )}

              {hasContextMenu && onContextMenu && (
                <button
                  type="button"
                  {...STOP_DRAG_PROPAGATION_PROPS}
                  onClick={(e) => {
                    e.stopPropagation();
                    onContextMenu(e, task, columnId);
                  }}
                  aria-label={tActions("taskOptionsAria", {
                    title: task.title,
                  })}
                  title={tActions("taskOptionsTitle")}
                  className={cn(
                    "flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/8 transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring pointer-coarse:min-w-9 pointer-coarse:min-h-9",
                    isCompact ? "size-5" : "size-6",
                  )}
                >
                  <MoreHorizontal
                    size={isCompact ? 13 : 14}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. CORPO: Controle de Ação + Título da Tarefa */}
      <div className="flex items-start gap-2.5 min-w-0">
        <TaskActionControl
          task={task}
          isHabit={isHabit}
          isDaily={isDaily}
          isRestDay={isDailyRestDay}
          completed={completed}
          disabled={isReadOnly}
          onToggle={toggleCompleted}
          onDelta={changeHabit}
          isCompact={isCompact}
        />

        {isOverlay ? (
          <span
            className={cn(
              "flex-1 font-semibold text-neutral-50 leading-snug line-clamp-2 min-w-0 wrap-break-word transition-colors",
              isCompact ? "text-xs" : "text-sm",
              isDone && "line-through text-neutral-400 font-medium",
            )}
          >
            {task.title}
          </span>
        ) : (
          <button
            type="button"
            {...(canSortCard ? sortableButtonAttrs : {})}
            onKeyDown={handleTitleButtonKeyDown}
            onClick={(e) => {
              if (isDragging || isDeleteChecking) return;
              e.stopPropagation();
              const cardEl =
                e.currentTarget.closest<HTMLElement>("[data-task-card]");
              onOpenDetails?.(
                task,
                columnId,
                (cardEl ?? e.currentTarget).getBoundingClientRect(),
              );
            }}
            className={cn(
              "flex-1 text-left font-semibold text-neutral-50 leading-snug line-clamp-2 min-w-0 wrap-break-word transition-colors cursor-pointer bg-transparent border-0 p-0 rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isCompact ? "text-xs" : "text-sm",
              isDone && "line-through text-neutral-400 font-medium",
            )}
          >
            {task.title}
          </button>
        )}
      </div>

      {/* 3. RODAPÉ ENXUTO: Metadados essenciais inline (colapsa a 0px quando vazio) */}
      <div
        data-card-footer
        className={cn(
          "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0 text-neutral-300 empty:hidden",
          isCompact ? "text-label-s" : "text-tiny",
        )}
      >
        {isTodo && dueDateInfo.hasDueDate && (
          <span
            title={
              dueDateInfo.isInProgress && !isDone
                ? dueDateInfo.endTime
                  ? tBadges("eventInProgressTitle", {
                      end: dueDateInfo.endTime,
                    })
                  : tBadges("eventInProgressAllDayTitle")
                : undefined
            }
            className={cn(
              "inline-flex items-center gap-1 min-w-0 font-mono tabular-nums leading-none transition-colors",
              isUrgentOrActiveDueDate
                ? cn(
                    "font-semibold px-1.5 rounded-md border",
                    isCompact ? "h-4.5" : "h-5",
                    dueDateInfo.isOverdue
                      ? "text-danger-300 bg-danger-500/12 border-danger-500/35"
                      : dueDateInfo.isInProgress
                        ? "text-success-300 bg-emerald-500/12 border-emerald-500/35 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/35"
                        : "text-primary bg-primary/12 border-primary/35 dark:text-primary-light dark:bg-primary/20 dark:border-primary-light/35",
                  )
                : "font-medium text-neutral-300",
            )}
          >
            {dueDateInfo.isOverdue && !isDone ? (
              <ClockAlert
                size={isCompact ? 10 : 11}
                className="shrink-0 text-danger-icon"
              />
            ) : dueDateInfo.isInProgress && !isDone ? (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 motion-safe:animate-pulse shrink-0"
              />
            ) : isTodoEvent ? (
              <CalendarClock
                size={isCompact ? 10 : 11}
                className="shrink-0 text-sky-700 dark:text-info"
              />
            ) : dueDateInfo.isToday && task.dueTime && !isDone ? (
              <Clock
                size={isCompact ? 10 : 11}
                className="shrink-0 text-primary dark:text-primary-light"
              />
            ) : (
              <Calendar
                size={isCompact ? 10 : 11}
                className={cn(
                  "shrink-0",
                  dueDateInfo.isToday && !isDone
                    ? "text-primary dark:text-primary-light"
                    : dueDateInfo.isTomorrow && !isDone
                      ? "text-sky-700 dark:text-info"
                      : "text-neutral-400",
                )}
              />
            )}
            <span className="truncate">{dueDateInfo.label}</span>
          </span>
        )}

        {isTodo && (
          <TaskReminderBadge
            reminderType={task.reminderType}
            sendEmailReminder={task.sendEmailReminder}
            emailReminderSent={task.emailReminderSent}
            isCompact={isCompact}
            variant="card"
          />
        )}

        {isHabit && (
          <TaskHabitScoreBadge
            habitScore={habitScore}
            resetCounter={task.resetCounter}
            variant="card"
            isCompact={isCompact}
          />
        )}

        {hasChecklist && (
          <TaskChecklistBadge
            checklistCompleted={checklistCompleted}
            checklistTotal={checklistTotal}
            isChecklistAllDone={isChecklistAllDone}
            isCompact={isCompact}
            variant="card"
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
            claimedEffortUnits={isTodo ? task.claimedEffortUnits : undefined}
            claimedDifficulty={isTodo ? task.claimedDifficulty : undefined}
            isCompact={isCompact}
            variant="card"
            onClick={handleOpenFocusHistory}
          />
        )}

        <TaskTagBadges
          primaryLabel={displayTag}
          primaryTitle={displayTagTitle}
          hasExtraTags={hasExtraTags}
          extraTagsCount={extraTagsCount}
          extraTagsTitle={task.tags?.slice(1).join(", ")}
          isCompact={isCompact}
          variant="card"
        />

        <TaskRewardBadges
          task={task}
          isCompact={isCompact}
          showStreak={true}
          showRewards={false}
          showDifficulty={false}
          className="ml-auto first:ml-0"
        />
      </div>
    </article>
  );
});

function SortableRoutineTaskCard(props: RoutineTaskCardProps) {
  const { setNodeRef, style, attributes, listeners, isDragging } =
    useSortableTaskNode({
      task: props.task,
      columnId: props.columnId,
      disabled: props.isOverlay || props.isReadOnly || props.isDragDisabled,
    });

  return (
    <RoutineTaskCardContent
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
 * Card arrastável de Tarefa para as colunas do quadro Kanban de Rotina.
 * Evita registrar hooks `@dnd-kit/sortable` quando `isOverlay`, `isReadOnly` ou `isDragDisabled`.
 */
export const RoutineTaskCard = memo(function RoutineTaskCard(
  props: RoutineTaskCardProps,
) {
  if (!props.isReadOnly && !props.isDragDisabled && !props.isOverlay) {
    return <SortableRoutineTaskCard {...props} />;
  }
  return <RoutineTaskCardContent {...props} />;
});
