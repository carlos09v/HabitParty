"use client";

import { Calendar } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";

interface DailyScheduleBadgeProps {
  isScheduledToday: boolean;
  isRestDay: boolean;
  isDone: boolean;
  nextLabel?: string | null;
  isCompact?: boolean;
  appearance?: "inline" | "pill";
  className?: string;
}

/**
 * Indicador compartilhado de agenda do dia para tarefas Diárias ("Hoje" vs "Próx: ..." / "Folga hoje"),
 * unificando a exibição entre `RoutineTaskCard` e `TaskRow`.
 */
export function DailyScheduleBadge({
  isScheduledToday,
  isRestDay,
  isDone,
  nextLabel,
  isCompact = false,
  appearance = "inline",
  className,
}: DailyScheduleBadgeProps) {
  const tWeekDays = useTranslations("dashboard.taskShared.weekDays");
  const isInline = appearance === "inline";

  if (!isDone && isScheduledToday) {
    return (
      <span
        title={tWeekDays("dailyTodayTitle")}
        className={cn(
          "inline-flex items-center gap-1 shrink-0 leading-none",
          isInline
            ? cn(
                "font-semibold text-primary dark:text-fuchsia-300",
                isCompact ? "text-label-g" : "text-tiny",
              )
            : cn(
                "rounded-sm font-bold border bg-primary/12 text-primary border-primary/35 dark:bg-magenta/15 dark:text-fuchsia-200 dark:border-magenta/40",
                isCompact
                  ? "h-4.5 px-1.5 text-label-s"
                  : "h-5 px-1.5 text-label-m",
              ),
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-primary dark:bg-magenta shrink-0"
        />
        <span>{tWeekDays("dailyTodayBadge")}</span>
      </span>
    );
  }

  if (isRestDay) {
    return (
      <span
        title={
          nextLabel
            ? tWeekDays("dailyRestTitle", { next: nextLabel })
            : tWeekDays("dailyRestNoNextTitle")
        }
        className={cn(
          "inline-flex items-center gap-1 min-w-0 shrink leading-none",
          isInline
            ? cn(
                "font-medium text-neutral-300",
                isCompact ? "text-label-g" : "text-tiny",
              )
            : cn(
                "rounded-sm font-semibold border bg-surface/85 text-neutral-300 border-neutral-600/80 dark:bg-white/6 dark:text-neutral-200 dark:border-white/15",
                isCompact
                  ? "h-4.5 px-1.5 text-label-s"
                  : "h-5 px-1.5 text-label-m",
              ),
          className,
        )}
      >
        {!isInline && (
          <Calendar
            size={isCompact ? 9 : 10}
            className="shrink-0 opacity-80"
            aria-hidden="true"
          />
        )}
        <span className="truncate">
          {nextLabel
            ? tWeekDays("dailyNextBadge", { next: nextLabel })
            : tWeekDays("dailyRestBadge")}
        </span>
      </span>
    );
  }

  return null;
}
