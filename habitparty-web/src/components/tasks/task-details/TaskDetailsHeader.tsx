"use client";

import { Flame, FolderKanban, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { TaskTypeBadge, TaskWorkspaceBadge } from "@/components/tasks/shared";
import { Select } from "@/components/ui/Select";
import { useUserStore } from "@/store/userStore";
import type { Task, TaskPriorityOption } from "@/types/task";
import type { DatePickerEventSchedulePatch } from "@/types/ui";
import { cn } from "@/utils";
import { isTaskCycleBasedStreak, isTaskHardcoreLocked } from "@/utils/date";
import { TaskDatePicker } from "./TaskDatePicker";
import { TaskPriorityPicker } from "./TaskPriorityPicker";

interface TaskHeaderStreakBadgeProps {
  streak: number;
  highestStreak: number;
  isCycleBasedStreak: boolean;
}

function TaskHeaderStreakBadge({
  streak,
  highestStreak,
  isCycleBasedStreak,
}: TaskHeaderStreakBadgeProps) {
  const t = useTranslations("tasks.detailsPopover.header");
  if (streak <= 0 && highestStreak <= 0) return null;

  const streakUnit = isCycleBasedStreak ? "x" : "d";
  const title =
    highestStreak > 0
      ? t(
          isCycleBasedStreak
            ? "streakCyclesWithRecordTitle"
            : "streakWithRecordTitle",
          { streak, highestStreak },
        )
      : t(isCycleBasedStreak ? "streakCyclesTitle" : "streakTitle", {
          streak,
        });

  return (
    <span
      className="flex items-center gap-1 font-mono text-tiny tabular-nums text-warning-400 dark:text-warning-500 font-semibold shrink-0"
      title={title}
    >
      <Flame size={12} className="fill-current shrink-0" aria-hidden="true" />
      <span>
        {streak}
        {streakUnit}
      </span>
      {highestStreak > streak && (
        <span className="text-tiny font-semibold text-gold-ink dark:text-gold/85">
          (
          {t("recordShort", {
            count: highestStreak,
            unit: streakUnit,
          })}
          )
        </span>
      )}
    </span>
  );
}

interface TaskDetailsHeaderProps {
  task: Task;
  columnTitle?: string;
  workspaceName?: string;
  columns?: { id: string; title: string }[];
  completed: boolean;
  isHabit: boolean;
  isDaily: boolean;
  isTodo: boolean;
  dueDate: string;
  dueTime?: string;
  startTime?: string;
  dueEndTime?: string;
  isAllDay?: boolean;
  priority: string;
  isReadOnly?: boolean;
  onDateChange: (newDate: string) => void;
  onEventScheduleChange?: (patch: DatePickerEventSchedulePatch) => void;
  onPrioritySelect: (p: TaskPriorityOption) => void;
  onMoveToColumn?: (targetColumnId: string) => void;
  onEdit?: () => void;
  onClose?: () => void;
}

export function TaskDetailsHeader({
  task,
  columnTitle,
  workspaceName,
  columns = [],
  completed,
  isHabit,
  isDaily,
  isTodo,
  dueDate,
  dueTime,
  startTime,
  dueEndTime,
  isAllDay,
  priority,
  isReadOnly = false,
  onDateChange,
  onEventScheduleChange,
  onPrioritySelect,
  onMoveToColumn,
  onEdit,
  onClose,
}: TaskDetailsHeaderProps) {
  const t = useTranslations("tasks.detailsPopover.header");
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const streak = task.streak ?? task.currentStreak ?? 0;
  const highestStreak = Math.max(task.highestStreak ?? 0, streak);
  const isCycleBasedStreak = isTaskCycleBasedStreak(task);
  const habitScore = (task.positiveCount ?? 0) - (task.negativeCount ?? 0);
  const isDateLocked = isTaskHardcoreLocked(task, new Date(), userTimeZone);
  const canMoveColumn = Boolean(
    !isReadOnly &&
      onMoveToColumn &&
      columns.length > 1 &&
      task.columnId &&
      columns.some((c) => c.id === task.columnId),
  );
  const columnOptions = useMemo(
    () => columns.map((c) => ({ value: c.id, label: c.title })),
    [columns],
  );

  return (
    <div className="shrink-0 flex items-center justify-between gap-2 border-b border-neutral-700/60 dark:border-white/8 pb-2.5">
      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
        {(workspaceName || columnTitle || canMoveColumn) && (
          <>
            <TaskWorkspaceBadge
              workspaceName={workspaceName}
              isReadOnly={isReadOnly}
              size="header"
            />
            {canMoveColumn ? (
              <Select
                variant="filter"
                size="xs"
                active={false}
                usePortal
                align="left"
                icon={
                  <FolderKanban
                    size={11}
                    className="text-neutral-400 shrink-0"
                    aria-hidden="true"
                  />
                }
                aria-label={t("moveColumnAria")}
                value={task.columnId || ""}
                options={columnOptions}
                onChange={(val) => {
                  if (val && val !== task.columnId) {
                    onMoveToColumn?.(val);
                  }
                }}
                className="max-w-[138px]"
                dropdownClassName="w-52"
                triggerClassName="bg-surface border-neutral-700/80 dark:bg-white/6 dark:border-white/10 text-neutral-300 hover:border-neutral-500 dark:hover:border-white/25"
              />
            ) : (
              columnTitle && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface border border-neutral-700/80 dark:bg-white/6 dark:border-white/10 text-neutral-300 text-tiny font-semibold truncate max-w-[120px]"
                  title={columnTitle}
                >
                  <FolderKanban
                    size={11}
                    className="text-neutral-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{columnTitle}</span>
                </span>
              )
            )}
            <div className="h-3.5 w-px bg-neutral-700/60 dark:bg-white/12 shrink-0" />
          </>
        )}

        {/* HÁBITO: Badge + Reset + Saldo */}
        {isHabit ? (
          <div className="flex items-center gap-1.5 min-w-0">
            <TaskTypeBadge
              task={task}
              showIcon={false}
              className="h-auto px-2 py-0.5 text-tiny font-bold tracking-wider shadow-none"
            />
            <span className="text-tiny font-medium text-neutral-400 truncate">
              {task.resetCounter === "WEEKLY"
                ? t("resetWeekly")
                : task.resetCounter === "MONTHLY"
                  ? t("resetMonthly")
                  : t("resetDaily")}
            </span>
            {habitScore !== 0 && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded font-mono text-tiny font-bold tabular-nums shrink-0",
                  habitScore > 0
                    ? "text-success-300 dark:text-emerald-400 bg-emerald-500/10"
                    : "text-danger-500 dark:text-rose-400 bg-danger-500/10",
                )}
                title={t("repetitionsTitle")}
              >
                {t("repetitionsCount", {
                  score: habitScore > 0 ? `+${habitScore}` : String(habitScore),
                })}
              </span>
            )}
            <TaskHeaderStreakBadge
              streak={streak}
              highestStreak={highestStreak}
              isCycleBasedStreak={isCycleBasedStreak}
            />
          </div>
        ) : isTodo ? (
          <TaskDatePicker
            dueDate={dueDate}
            dueTime={dueTime}
            startTime={startTime ?? task.startTime}
            dueEndTime={dueEndTime ?? task.dueEndTime}
            isAllDay={isAllDay ?? task.isAllDay}
            isCompleted={completed}
            onDateChange={onDateChange}
            onEventScheduleChange={onEventScheduleChange}
            allowClear={
              !isDateLocked &&
              !isReadOnly &&
              !completed &&
              !task.isHardcoreModeEnabled
            }
            disabled={isDateLocked || isReadOnly || completed}
            disabledReason={
              isReadOnly
                ? "readonly"
                : isDateLocked
                  ? "hardcore"
                  : completed
                    ? "completed"
                    : undefined
            }
          />
        ) : isDaily ? (
          <div className="flex items-center gap-1.5">
            <TaskTypeBadge
              task={task}
              showIcon={false}
              className="h-auto px-2 py-0.5 text-tiny font-medium tracking-wider shadow-none"
            />
            <TaskHeaderStreakBadge
              streak={streak}
              highestStreak={highestStreak}
              isCycleBasedStreak={isCycleBasedStreak}
            />
          </div>
        ) : null}
      </div>

      {/* Canto Superior Direito: Bandeira de Prioridade + Lápis + Fechar X */}
      <div className="flex items-center gap-1 shrink-0">
        <TaskPriorityPicker
          priority={priority}
          onPrioritySelect={onPrioritySelect}
          disabled={isReadOnly}
        />
        {onEdit && !isReadOnly && (
          <button
            type="button"
            onClick={onEdit}
            className="w-9 h-9 sm:w-7 sm:h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label={t("editFullAria")}
            title={t("editFullTitle")}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 sm:w-7 sm:h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/8 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label={t("closeAria")}
            title={t("closeTitle")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
