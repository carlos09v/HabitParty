"use client";

import { Calendar, Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useCurrentDayKey } from "@/hooks/useCurrentDayKey";
import { useDateFormat } from "@/hooks/useDateFormat";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { DailyDaysOfWeek, Task } from "@/types/task";
import { cn } from "@/utils";
import {
  buildDailyScheduleSummary,
  type DailyScheduleSummary,
  type DailyWeekDayStatus,
} from "@/utils/dailySchedule";
import {
  DEFAULT_TIMEZONE,
  formatShortMonthCalendarDate,
  parseDateParts,
  resolveEffectiveDateFormat,
} from "@/utils/date";

interface WeekDaysIndicatorProps {
  /** Tarefa Diária completa (preferencial: habilita histórico semanal, status de ontem e cadência real). */
  task?: Pick<
    Task,
    | "id"
    | "type"
    | "taskType"
    | "completed"
    | "dueDate"
    | "startDate"
    | "repeatType"
    | "repeatEvery"
    | "daysOfWeek"
    | "monthlyOption"
    | "lastCompletedAt"
    | "recentCompletedDates"
  >;
  /** Resumo pré-calculado para evitar recomputação quando o pai já chamou `buildDailyScheduleSummary`. */
  scheduleSummary?: DailyScheduleSummary;
  /** Compatibilidade legada quando apenas `daysOfWeek` está disponível. */
  daysOfWeek?: DailyDaysOfWeek[] | null;
  completed?: boolean;
  isCompact?: boolean;
  variant?: "card" | "row";
  className?: string;
}

function resolveDayStatusText(
  status: DailyWeekDayStatus,
  t: ReturnType<typeof useTranslations<"dashboard.taskShared.weekDays">>,
): string {
  switch (status) {
    case "past_done":
      return t("doneStatus");
    case "past_missed":
      return t("missedStatus");
    case "today_done":
      return t("todayDoneStatus");
    case "today_pending":
      return t("todayPendingStatus");
    case "today_off":
      return t("todayOffStatus");
    case "future_scheduled":
      return t("activeStatus");
    case "before_start":
      return t("beforeStartStatus");
    default:
      return t("inactiveStatus");
  }
}

/**
 * Indicador semanal fixo (Dom–Sáb) para tarefas Diárias com:
 * - Check verde (✓) nos dias concluídos da semana (atualizado otimisticamente hoje)
 * - Indicação discreta (×) nos dias agendados passados não realizados
 * - Cursor explícito abaixo do dia atual (sem confundir folga com dia ativo)
 * - Fallback compacto de "Ontem" no Domingo (1º dia após reset semanal)
 * - Rótulo limpo para Diárias mensais/anuais (em vez de acender todos os 7 dias)
 */
export function WeekDaysIndicator({
  task,
  scheduleSummary,
  daysOfWeek,
  completed,
  isCompact = false,
  variant = "row",
  className,
}: WeekDaysIndicatorProps) {
  const t = useTranslations("dashboard.taskShared.weekDays");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const effectiveTimeZone =
    userTimeZone ??
    (typeof window === "undefined" ? DEFAULT_TIMEZONE : undefined);
  const currentDayKey = useCurrentDayKey(userTimeZone);

  const summary = useMemo(() => {
    if (scheduleSummary) return scheduleSummary;
    const effectiveTask = task
      ? {
          ...task,
          completed: completed ?? task.completed,
        }
      : {
          id: "legacy-daily",
          type: "daily" as const,
          completed: Boolean(completed),
          repeatType: (daysOfWeek && daysOfWeek.length > 0
            ? "WEEKLY"
            : "DAILY") as "WEEKLY" | "DAILY",
          repeatEvery: 1,
          daysOfWeek: daysOfWeek ?? undefined,
        };
    return buildDailyScheduleSummary(effectiveTask, {
      timeZone: effectiveTimeZone,
      todayKey: currentDayKey,
    });
  }, [
    scheduleSummary,
    task,
    completed,
    daysOfWeek,
    effectiveTimeZone,
    currentDayKey,
  ]);

  // Diárias mensais ou anuais: exibe regra/intervalo real em vez de 7 bolinhas de semana
  if (!summary.usesWeeklyStrip) {
    const repeatType = (task?.repeatType || "MONTHLY").toUpperCase();
    const repeatEvery = Math.max(1, task?.repeatEvery ?? 1);
    const anchorParts = parseDateParts(
      (task?.startDate || task?.dueDate)?.split("T")[0],
    );
    const resolvedDateFormat = resolveEffectiveDateFormat(dateFormat, locale);
    const cadenceLabel =
      repeatType === "YEARLY"
        ? repeatEvery > 1
          ? t("everyYearsLabel", { count: repeatEvery })
          : anchorParts
            ? formatShortMonthCalendarDate(
                anchorParts.year,
                anchorParts.month + 1,
                anchorParts.day,
                resolvedDateFormat,
                locale,
                false,
              )
            : t("yearlyLabel")
        : repeatEvery > 1
          ? t("everyMonthsLabel", { count: repeatEvery })
          : task?.monthlyOption === "DAY_OF_THE_WEEK"
            ? t("monthlyWeekdayLabel")
            : anchorParts
              ? t("monthlyDayLabel", { day: anchorParts.day })
              : t("monthlyLabel");

    const isDoneToday = Boolean(completed ?? task?.completed);

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md border font-semibold leading-none shrink-0",
          variant === "card"
            ? isCompact
              ? "h-[17px] px-1.5 text-label-s"
              : "h-[19px] px-1.5 text-tiny"
            : "h-[20px] px-2 text-tiny",
          isDoneToday
            ? "bg-emerald-500/12 border-emerald-500/35 text-success-300 dark:text-emerald-300"
            : summary.isScheduledToday
              ? "bg-primary/10 border-primary/35 text-primary dark:bg-magenta/15 dark:border-magenta/40 dark:text-fuchsia-300"
              : "bg-surface border-neutral-700/70 text-neutral-400 dark:bg-white/[0.05] dark:border-white/10",
          className,
        )}
        title={cadenceLabel}
      >
        {isDoneToday ? (
          <Check
            size={isCompact ? 9 : 10}
            className="stroke-3 shrink-0"
            aria-hidden="true"
          />
        ) : (
          <Calendar
            size={isCompact ? 9 : 10}
            className="shrink-0"
            aria-hidden="true"
          />
        )}
        <span>{cadenceLabel}</span>
      </span>
    );
  }

  const circleSizeClass =
    variant === "card"
      ? isCompact
        ? "w-[14px] h-[14px]"
        : "w-[16px] h-[16px]"
      : isCompact
        ? "w-[15px] h-[15px]"
        : "w-[18px] h-[18px]";

  const dayLabelClass = isCompact
    ? "text-label-s leading-none"
    : "text-label-m leading-none";

  const iconSize =
    variant === "card" ? (isCompact ? 8 : 9) : isCompact ? 8 : 10;

  const showSundayYesterdayFallback =
    !summary.isYesterdayInCurrentWeek && summary.yesterdayStatus !== "off";

  const yesterdayDayKey = summary.weekDays[summary.yesterdayWeekday]?.enumValue;
  const yesterdayFullName = yesterdayDayKey ? t(`${yesterdayDayKey}.full`) : "";
  const yesterdayTooltip =
    summary.yesterdayStatus === "completed"
      ? t("yesterdayDoneTitle", { day: yesterdayFullName })
      : t("yesterdayMissedTitle", { day: yesterdayFullName });

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-y-1 min-w-0",
        isCompact
          ? "gap-x-[2px]"
          : variant === "card"
            ? "gap-x-[3px]"
            : "gap-x-1",
        className,
      )}
    >
      <span className="sr-only">{t("activeDaysTitle")}: </span>
      {summary.weekDays.map((day) => {
        const fullName = t(`${day.enumValue}.full`);
        const shortLabel = t(`${day.enumValue}.short`);
        const statusText = resolveDayStatusText(day.status, t);
        const tooltip = `${fullName}${day.isToday ? t("todaySuffix") : ""}: ${statusText}`;

        const isDone =
          day.status === "past_done" || day.status === "today_done";
        const isMissed = day.status === "past_missed";
        const isTodayPending = day.status === "today_pending";
        const isTodayOff = day.status === "today_off";
        const isFutureScheduled = day.status === "future_scheduled";

        return (
          <span
            key={day.enumValue}
            title={tooltip}
            className="inline-flex flex-col items-center gap-[1.5px] shrink-0"
          >
            <span className="sr-only">{tooltip}</span>
            {/* Letra do dia sempre visível acima do círculo (essencial em telas touch sem hover) */}
            <span
              aria-hidden="true"
              className={cn(
                "font-bold select-none transition-colors",
                dayLabelClass,
                day.isToday
                  ? isDone
                    ? "text-success-300 dark:text-emerald-300"
                    : isTodayPending
                      ? "text-primary dark:text-fuchsia-300"
                      : "text-neutral-200 dark:text-neutral-200"
                  : isDone
                    ? "text-success-300 dark:text-emerald-300/90"
                    : isMissed
                      ? "text-danger-300"
                      : isFutureScheduled
                        ? "text-neutral-300 dark:text-neutral-300"
                        : "text-neutral-400",
              )}
            >
              {shortLabel}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "rounded-full flex items-center justify-center font-bold transition-colors shrink-0 leading-none",
                circleSizeClass,
                isDone &&
                  "bg-emerald-500/18 border border-emerald-500/55 text-success-300 dark:bg-emerald-500/20 dark:border-emerald-400/55 dark:text-emerald-300",
                isMissed &&
                  "bg-danger-500/10 border border-danger-500/35 text-danger-300 dark:bg-danger-500/12 dark:border-danger-400/35",
                isTodayPending &&
                  "bg-primary dark:bg-magenta text-on-primary dark:text-neutral-950 ring-2 ring-primary/25 dark:ring-magenta/35",
                isTodayOff &&
                  "bg-surface/80 border border-dashed border-neutral-500/75 text-neutral-400 dark:bg-white/[0.04] dark:border-white/25",
                isFutureScheduled &&
                  "bg-surface/90 border border-neutral-500/55 text-neutral-200 dark:bg-white/[0.07] dark:border-white/22",
                !isDone &&
                  !isMissed &&
                  !isTodayPending &&
                  !isTodayOff &&
                  !isFutureScheduled &&
                  "bg-transparent border border-neutral-700/35 dark:border-white/10",
              )}
            >
              {isDone ? (
                <Check
                  size={iconSize}
                  className="stroke-[3]"
                  aria-hidden="true"
                />
              ) : isMissed ? (
                <X
                  size={iconSize}
                  className="stroke-[2.5]"
                  aria-hidden="true"
                />
              ) : isTodayPending ? (
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
              ) : isFutureScheduled ? (
                <span className="w-1 h-1 rounded-full bg-current opacity-65" />
              ) : null}
            </span>

            {/* Cursor discreto de "Hoje": deixa inequívoca a posição do dia atual na semana */}
            <span
              aria-hidden="true"
              className={cn(
                "rounded-full transition-colors",
                isCompact ? "w-2 h-[2px]" : "w-2.5 h-[2px]",
                day.isToday
                  ? isDone
                    ? "bg-emerald-500 dark:bg-emerald-400"
                    : isTodayPending
                      ? "bg-primary dark:bg-magenta"
                      : "bg-neutral-400/70 dark:bg-neutral-500"
                  : "bg-transparent",
              )}
            />
          </span>
        );
      })}

      {/* Fallback de ontem na virada da semana (Domingo): preserva a visão do dia anterior após o reset semanal */}
      {showSundayYesterdayFallback && (
        <span
          title={yesterdayTooltip}
          className={cn(
            "inline-flex items-center gap-0.5 rounded-md border font-semibold leading-none shrink-0 ml-0.5",
            isCompact
              ? "px-1 h-[15px] text-label-m"
              : "px-1.5 h-[17px] text-tiny",
            summary.yesterdayStatus === "completed"
              ? "bg-emerald-500/12 border-emerald-500/35 text-success-300 dark:text-emerald-300"
              : "bg-danger-500/10 border-danger-500/30 text-danger-300",
          )}
        >
          <span className="sr-only">{yesterdayTooltip}</span>
          {summary.yesterdayStatus === "completed" ? (
            <Check size={9} className="stroke-[3]" aria-hidden="true" />
          ) : (
            <X size={9} className="stroke-[2.5]" aria-hidden="true" />
          )}
          <span aria-hidden="true">
            {summary.yesterdayStatus === "completed"
              ? t("yesterdayDoneShort")
              : t("yesterdayMissedShort")}
          </span>
        </span>
      )}
    </div>
  );
}
