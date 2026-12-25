"use client";

import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useTaskFocusStatus } from "@/hooks/useTaskFocusStatus";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { Task } from "@/types/task";
import { cn } from "@/utils";
import { STOP_DRAG_PROPAGATION_PROPS } from "@/utils/dom";

export interface TaskFocusActionButtonProps {
  task: Task;
  isHabit: boolean;
  isDone: boolean;
  onStartFocus: (task: Task) => void;
  variant: "card" | "row";
  isCompact?: boolean;
}

/**
 * Botão rápido de Play/Pause para iniciar ou controlar o timer de foco em uma tarefa,
 * compartilhado entre cards do Kanban (`RoutineTaskCard`) e linhas de tabela/lista (`TaskRow`).
 */
export function TaskFocusActionButton({
  task,
  isHabit,
  isDone,
  onStartFocus,
  variant,
  isCompact = false,
}: TaskFocusActionButtonProps) {
  const tActions = useTranslations("dashboard.taskShared.actions");
  const { isGamified } = useExperienceMode();
  const focusStatus = useTaskFocusStatus(task.id);

  const isActiveTarget = focusStatus !== "none";
  const isTimerRunning = focusStatus === "running";

  if (isHabit || (isDone && !isActiveTarget)) {
    return null;
  }

  const iconSize = variant === "row" ? 14 : isCompact ? 10 : 11;
  const activeStyleClass = isTimerRunning
    ? isGamified
      ? "bg-primary text-on-primary border-primary font-bold hover:bg-primary-dark"
      : "bg-info text-white dark:text-neutral-900 border-info font-bold hover:bg-info-hover"
    : isGamified
      ? "bg-primary/12 text-primary border-primary/40 hover:bg-primary hover:text-on-primary dark:bg-gold/15 dark:text-gold dark:border-gold/45 dark:hover:bg-primary dark:hover:border-primary dark:hover:text-on-primary font-bold"
      : "bg-info/15 text-info border-info/45 hover:bg-info hover:text-white dark:hover:text-neutral-900 font-bold";

  return (
    <button
      type="button"
      data-focus-active={isActiveTarget ? "true" : undefined}
      {...STOP_DRAG_PROPAGATION_PROPS}
      onClick={(e) => {
        e.stopPropagation();
        if (isActiveTarget) {
          useFocusTimerStore.getState().toggleTimer();
          return;
        }
        onStartFocus(task);
      }}
      aria-label={
        isActiveTarget
          ? isTimerRunning
            ? tActions("pauseFocusAria", { title: task.title })
            : tActions("resumeFocusAria", { title: task.title })
          : tActions("startFocusAria", { title: task.title })
      }
      title={
        isActiveTarget
          ? isTimerRunning
            ? tActions("pauseFocusTitle")
            : tActions("resumeFocusTitle")
          : tActions("startFocusTitle")
      }
      className={cn(
        variant === "row"
          ? cn(
              "flex items-center justify-center rounded-lg border transition-colors duration-150 cursor-pointer shrink-0 w-8 h-8 pointer-coarse:w-9 pointer-coarse:h-9 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isActiveTarget
                ? activeStyleClass
                : "border-neutral-600/60 dark:border-white/12 text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/[0.06] hover:border-neutral-500 dark:hover:border-white/25",
            )
          : cn(
              "flex items-center justify-center rounded-md border transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring size-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9",
              isActiveTarget
                ? activeStyleClass
                : "border-transparent text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/8",
            ),
      )}
    >
      {isActiveTarget && isTimerRunning ? (
        <Pause size={iconSize} className="fill-current" aria-hidden="true" />
      ) : (
        <Play
          size={iconSize}
          className="fill-current ml-0.5"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
