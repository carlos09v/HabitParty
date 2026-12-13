import { Check, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { normalizeTaskType } from "@/constants/task";
import type { Task } from "@/types/task";
import { cn } from "@/utils";
import { STOP_DRAG_PROPAGATION_PROPS } from "@/utils/dom";

interface TaskActionControlProps {
  task: Task;
  isHabit: boolean;
  isDaily?: boolean;
  isRestDay?: boolean;
  completed?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  onDelta?: (delta: number) => void;
  isCompact?: boolean;
  className?: string;
}

/**
 * Controle de ação padronizado para tarefas:
 * - Checkbox de conclusão para To-Do (quadrado) e Diárias (circular).
 * - Botões de incremento/decremento (+/-) para Hábitos.
 */
export function TaskActionControl({
  task,
  isHabit,
  isDaily: propIsDaily,
  isRestDay = false,
  completed = false,
  disabled = false,
  onToggle,
  onDelta,
  isCompact = false,
  className,
}: TaskActionControlProps) {
  const t = useTranslations("dashboard.taskShared.actions");

  if (isHabit) {
    const showPositive =
      task.habitType === "POSITIVE" ||
      task.habitType === "BOTH" ||
      !task.habitType;
    const showNegative =
      task.habitType === "NEGATIVE" || task.habitType === "BOTH";

    return (
      <div className={cn("flex items-center gap-1 shrink-0", className)}>
        {showPositive && (
          <button
            type="button"
            disabled={disabled}
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) onDelta?.(1);
            }}
            title={t("positiveHabitTitle")}
            aria-label={t("positiveHabitAria")}
            className={cn(
              "rounded-md bg-success-500/15 border border-success-500/45 text-success-500 hover:bg-success-500 hover:border-success-500 hover:text-white dark:hover:text-on-gold flex items-center justify-center font-bold transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-success-500/15 disabled:hover:text-success-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isCompact
                ? "w-5 h-5 text-label-m"
                : "w-7 h-7 sm:w-6 sm:h-6 text-tiny",
            )}
          >
            <Plus size={isCompact ? 11 : 13} className="stroke-3" />
          </button>
        )}
        {showNegative && (
          <button
            type="button"
            disabled={disabled}
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) onDelta?.(-1);
            }}
            title={t("negativeHabitTitle")}
            aria-label={t("negativeHabitAria")}
            className={cn(
              "rounded-md bg-danger-500/15 border border-danger-500/45 text-danger-500 hover:bg-danger-500 hover:border-danger-500 hover:text-white flex items-center justify-center font-bold transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-danger-500/15 disabled:hover:text-danger-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isCompact
                ? "w-5 h-5 text-label-m"
                : "w-7 h-7 sm:w-6 sm:h-6 text-tiny",
            )}
          >
            <Minus size={isCompact ? 11 : 13} className="stroke-3" />
          </button>
        )}
      </div>
    );
  }

  const isDaily = propIsDaily ?? normalizeTaskType(task) === "daily";

  return (
    <button
      type="button"
      disabled={disabled}
      {...STOP_DRAG_PROPAGATION_PROPS}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onToggle?.();
      }}
      title={
        isDaily && isRestDay && !completed
          ? t("markCompletedEarlyTitle")
          : undefined
      }
      aria-label={completed ? t("markPendingAria") : t("markCompletedAria")}
      className={cn(
        "border-2 flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        isDaily ? "rounded-full" : "rounded-md",
        isCompact ? "w-4 h-4" : "w-6 h-6 sm:w-5 sm:h-5",
        completed
          ? "bg-gold border-gold text-on-gold"
          : isDaily
            ? isRestDay
              ? "border-dashed border-neutral-500/65 bg-surface/40 hover:border-solid hover:border-magenta/70 hover:bg-magenta/12"
              : "border-magenta/60 bg-magenta/10 hover:border-magenta hover:bg-magenta/20"
            : "border-neutral-500/70 dark:border-white/30 bg-transparent hover:border-primary dark:hover:border-primary-light hover:bg-primary/10",
        className,
      )}
    >
      {completed && (
        <Check size={isCompact ? 10 : 12} className="stroke-3 text-on-gold" />
      )}
    </button>
  );
}
