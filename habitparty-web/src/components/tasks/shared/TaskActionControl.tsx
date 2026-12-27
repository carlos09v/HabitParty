import { Check, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  MAX_DAILY_REWARDED_HABIT_SCORES,
  normalizeTaskType,
} from "@/constants/task";
import { useUserStore } from "@/store/userStore";
import type { Task } from "@/types/task";
import { cn } from "@/utils";
import {
  getDateKeyInTimeZone,
  getTodayDateString,
  parseServerDate,
} from "@/utils/date";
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

function getNextHabitRewardPercent(rewardedToday: number): number {
  if (rewardedToday <= 0) return 100;
  if (rewardedToday <= 2) return 75;
  if (rewardedToday <= 4) return 50;
  if (rewardedToday < MAX_DAILY_REWARDED_HABIT_SCORES) return 25;
  return 0;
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
  const userTimeZone = useUserStore((s) => s.user?.timezone);

  if (isHabit) {
    const showPositive =
      task.habitType === "POSITIVE" ||
      task.habitType === "BOTH" ||
      !task.habitType;
    const showNegative =
      task.habitType === "NEGATIVE" || task.habitType === "BOTH";

    let rewardedToday = 0;
    if (typeof task.todayRewardedCount === "number") {
      rewardedToday = Math.max(0, task.todayRewardedCount);
      if (rewardedToday > 0 && task.lastCompletedAt) {
        const parsed = parseServerDate(task.lastCompletedAt);
        if (parsed) {
          const lastKey = getDateKeyInTimeZone(parsed, userTimeZone);
          const todayKey = getTodayDateString(new Date(), userTimeZone);
          if (lastKey < todayKey) {
            rewardedToday = 0;
          }
        }
      }
    }
    const nextPct = getNextHabitRewardPercent(rewardedToday);
    const positiveTitle =
      nextPct === 0
        ? t("positiveHabitTitleLimitReached", {
            max: MAX_DAILY_REWARDED_HABIT_SCORES,
          })
        : t("positiveHabitTitleWithMultiplier", {
            pct: nextPct,
            count: rewardedToday,
            max: MAX_DAILY_REWARDED_HABIT_SCORES,
          });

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
            title={positiveTitle}
            aria-label={t("positiveHabitAria")}
            className={cn(
              "relative rounded-md bg-success-500/15 border border-success-500/45 text-success-500 hover:bg-success-500 hover:border-success-500 hover:text-white dark:hover:text-on-gold flex items-center justify-center font-bold transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-success-500/15 disabled:hover:text-success-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring text-tiny",
              isCompact
                ? "size-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8"
                : "size-7 sm:size-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9",
            )}
          >
            <Plus
              size={isCompact ? 11 : 13}
              className="stroke-3"
              aria-hidden="true"
            />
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
              "relative rounded-md bg-danger-500/15 border border-danger-500/45 text-danger-500 hover:bg-danger-500 hover:border-danger-500 hover:text-white flex items-center justify-center font-bold transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-danger-500/15 disabled:hover:text-danger-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring text-tiny",
              isCompact
                ? "size-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8"
                : "size-7 sm:size-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9",
            )}
          >
            <Minus
              size={isCompact ? 11 : 13}
              className="stroke-3"
              aria-hidden="true"
            />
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
        "relative border-2 flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring after:absolute after:-inset-1.5 pointer-coarse:after:-inset-2.5 after:content-['']",
        isDaily ? "rounded-full" : "rounded-md",
        isCompact ? "size-4.5" : "size-6 sm:size-5 pointer-coarse:size-6",
        completed
          ? "bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-neutral-950"
          : isDaily
            ? isRestDay
              ? "border-dashed border-neutral-500/65 bg-surface/40 hover:border-solid hover:border-magenta/70 hover:bg-magenta/12"
              : "border-magenta/60 bg-magenta/10 hover:border-magenta hover:bg-magenta/20"
            : "border-neutral-500/70 dark:border-white/30 bg-transparent hover:border-primary dark:hover:border-primary-light hover:bg-primary/10",
        className,
      )}
    >
      {completed && (
        <Check
          size={isCompact ? 10 : 12}
          className="stroke-3 text-current"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
