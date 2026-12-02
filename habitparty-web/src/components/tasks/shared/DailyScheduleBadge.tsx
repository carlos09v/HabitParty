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
  className?: string;
}

/**
 * Badge compartilhado de agenda do dia para tarefas Diárias ("Hoje" vs "Próx: ..." / "Folga hoje"),
 * unificando a exibição entre `RoutineTaskCard` e `TaskRow`.
 */
export function DailyScheduleBadge({
  isScheduledToday,
  isRestDay,
  isDone,
  nextLabel,
  isCompact = false,
  className,
}: DailyScheduleBadgeProps) {
  const tWeekDays = useTranslations("dashboard.taskShared.weekDays");

  if (!isDone && isScheduledToday) {
    return (
      <span
        title={tWeekDays("dailyTodayTitle")}
        className={cn(
          "inline-flex items-center gap-1 rounded font-bold border shrink-0 leading-none",
          isCompact
            ? "h-[18px] px-1.5 text-label-s"
            : "h-[20px] px-1.5 text-label-m",
          "bg-primary/12 text-primary border-primary/35 dark:bg-magenta/15 dark:text-fuchsia-200 dark:border-magenta/40",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-magenta shrink-0"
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
          "inline-flex items-center gap-1 rounded font-semibold border min-w-0 shrink leading-none",
          isCompact
            ? "h-[18px] px-1.5 text-label-s"
            : "h-[20px] px-1.5 text-label-m",
          "bg-surface/85 text-neutral-300 border-neutral-600/80 dark:bg-white/[0.06] dark:text-neutral-200 dark:border-white/15",
          className,
        )}
      >
        <Calendar
          size={isCompact ? 9 : 10}
          className="shrink-0 opacity-80"
          aria-hidden="true"
        />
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
