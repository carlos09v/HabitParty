import {
  ArrowRight,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useUserStore } from "@/store/userStore";
import type { WeeklyFocusDayData } from "@/types/focus";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";

interface FocusWeeklyChartProps {
  days: WeeklyFocusDayData[];
  totalWeekMinutes: number;
  dailyFocusGoalMinutes?: number | null;
  weekOffset?: number;
  weekLabel?: string;
  weekDateRange?: string;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  onResetWeek?: () => void;
  onInspectDayRecords?: (dateKey: string, isToday: boolean) => void;
}

export function FocusWeeklyChart({
  days,
  totalWeekMinutes,
  dailyFocusGoalMinutes,
  weekOffset = 0,
  weekLabel,
  weekDateRange,
  onPrevWeek,
  onNextWeek,
  onResetWeek,
  onInspectDayRecords,
}: FocusWeeklyChartProps) {
  const t = useTranslations("focus.weeklyChart");
  const { isGamified } = useExperienceMode();
  const hasHydratedUser = useUserStore((s) => s.user !== null);
  const storeDailyGoalMinutes = useUserStore(
    (s) => s.user?.dailyFocusGoalMinutes,
  );
  const resolvedDailyGoalMinutes = hasHydratedUser
    ? (storeDailyGoalMinutes ?? null)
    : (dailyFocusGoalMinutes ?? null);
  const hasGoalLine =
    typeof resolvedDailyGoalMinutes === "number" &&
    resolvedDailyGoalMinutes > 0;

  const resolvedWeekLabel = weekLabel ?? t("thisWeek");
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [weekAnnouncement, setWeekAnnouncement] = useState("");
  const prevWeekOffsetRef = useRef(weekOffset);

  const maxDayMinutes = days.reduce(
    (max, d) => (d.minutes > max ? d.minutes : max),
    0,
  );
  const scaleMaxMinutes = Math.max(
    1,
    maxDayMinutes,
    hasGoalLine ? resolvedDailyGoalMinutes : 0,
  );
  const goalLinePercent = hasGoalLine
    ? Math.min(
        96,
        Math.max(
          8,
          Math.round((resolvedDailyGoalMinutes / scaleMaxMinutes) * 100),
        ),
      )
    : null;

  // Reseta seleção/tooltip ao trocar de semana e anuncia a mudança via região polite
  useEffect(() => {
    setHoveredIndex(null);
    setSelectedIndex(null);
    if (prevWeekOffsetRef.current !== weekOffset) {
      prevWeekOffsetRef.current = weekOffset;
      setWeekAnnouncement(
        `${resolvedWeekLabel}: ${formatFocusMinutes(totalWeekMinutes)}`,
      );
    }
  }, [weekOffset, resolvedWeekLabel, totalWeekMinutes]);

  // Clique-fora fecha tooltip/seleção fixada no toque (mobile/tablet)
  useClickOutside(
    chartContainerRef,
    () => {
      setHoveredIndex(null);
      setSelectedIndex(null);
    },
    {
      enabled: hoveredIndex !== null || selectedIndex !== null,
    },
  );

  const activeHovered =
    hoveredIndex !== null
      ? days[hoveredIndex]
      : selectedIndex !== null
        ? days[selectedIndex]
        : null;
  const selectedDay =
    selectedIndex !== null ? (days[selectedIndex] ?? null) : null;

  return (
    <div
      ref={chartContainerRef}
      className="app-card rounded-xl flex flex-col w-full p-4 gap-3"
    >
      <output aria-live="polite" aria-atomic="true" className="sr-only">
        {weekAnnouncement}
      </output>

      {/* Header com Título (<h3>) e Navegador de Semanas */}
      <div className="flex items-center justify-between gap-2 w-full min-w-0">
        <div className="flex items-center gap-1.5 text-neutral-300 shrink-0">
          <BarChart2
            size={15}
            aria-hidden="true"
            className="text-primary dark:text-primary-light"
          />
          <h3 className="text-body-s font-bold text-neutral-50 whitespace-nowrap">
            {t("title")}
          </h3>
        </div>

        {/* Navegador Semanal (< Esta Semana >) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrevWeek}
            className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 p-1 rounded-md hover:bg-neutral-50/6 text-neutral-400 hover:text-neutral-50 transition-colors cursor-pointer shrink-0 flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            title={t("prevWeek")}
            aria-label={t("prevWeek")}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>

          {weekOffset !== 0 ? (
            <button
              type="button"
              onClick={onResetWeek}
              className="min-h-7 pointer-coarse:min-h-9 text-label-g font-semibold px-2 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary dark:text-primary-light hover:bg-primary/20 border border-primary/35 dark:border-primary-light/35 truncate max-w-[96px] text-center transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={t("resetWeekTitle")}
              aria-label={`${resolvedWeekLabel} — ${t("resetWeekAria")}`}
            >
              {resolvedWeekLabel}
            </button>
          ) : (
            <span
              className="text-label-g font-semibold px-2 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary dark:text-primary-light border border-primary/35 dark:border-primary-light/35 truncate max-w-[96px] text-center"
              title={weekDateRange || resolvedWeekLabel}
            >
              {resolvedWeekLabel}
            </span>
          )}

          <button
            type="button"
            onClick={onNextWeek}
            disabled={weekOffset >= 0}
            className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 p-1 rounded-md hover:bg-neutral-50/6 text-neutral-400 hover:text-neutral-50 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            title={t("nextWeek")}
            aria-label={t("nextWeek")}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tempo Destaque e Intervalo de Datas */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="metric-value text-subtitle-s text-neutral-50">
            {formatFocusMinutes(totalWeekMinutes)}
          </span>
          <span className="text-tiny text-neutral-400">
            {weekOffset === 0 ? t("inThisWeek") : t("inSelectedWeek")}
          </span>
        </div>

        {activeHovered ? (
          <span
            className={cn(
              "font-mono text-tiny font-semibold tabular-nums",
              isGamified
                ? "text-gold-ink dark:text-gold"
                : "text-sky-700 dark:text-info",
            )}
          >
            {activeHovered.dayLabel}:{" "}
            {formatFocusMinutes(activeHovered.minutes)}
          </span>
        ) : weekDateRange ? (
          <span className="font-mono text-tiny text-neutral-400 font-medium tabular-nums">
            {weekDateRange}
          </span>
        ) : null}
      </div>

      {/* Gráfico de Barras dos 7 Dias da Semana */}
      <figure className="m-0 w-full">
        <figcaption className="sr-only">{t("chartAriaLabel")}</figcaption>
        <div className="w-full flex items-end justify-between gap-2 pt-4 px-1 border-b border-neutral-700/70 dark:border-white/9 relative">
          {/* Linha de referência da Meta Diária */}
          {goalLinePercent !== null && resolvedDailyGoalMinutes && (
            <div
              aria-hidden="true"
              className="absolute inset-x-1 pointer-events-none z-10 border-t border-dashed border-emerald-500/65 dark:border-emerald-400/55"
              style={{
                bottom: `calc(22px + ${(goalLinePercent / 100) * 128}px)`,
              }}
            >
              <span className="absolute right-0 -top-4 px-1 py-px rounded bg-card dark:bg-surface border border-emerald-500/35 font-mono text-label-m font-semibold text-success-300 dark:text-emerald-300 tabular-nums">
                {t("goalLineLabel", {
                  goal: formatFocusMinutes(resolvedDailyGoalMinutes),
                })}
              </span>
            </div>
          )}

          {days.map((item, index) => {
            const isHovered = hoveredIndex === index;
            const isSelected = selectedIndex === index;
            const scaledHeight =
              item.minutes > 0
                ? Math.min(
                    100,
                    Math.round((item.minutes / scaleMaxMinutes) * 100),
                  )
                : 0;
            const heightClamped = Math.max(scaledHeight, 6);
            const isFirst = index === 0;
            const isLast = index === days.length - 1;
            const barLabel = `${item.dayLabel} (${item.fullDate}): ${formatFocusMinutes(item.minutes)}`;

            return (
              <button
                type="button"
                key={item.fullDate}
                aria-label={barLabel}
                aria-pressed={isSelected}
                onClick={() =>
                  setSelectedIndex((prev) => (prev === index ? null : index))
                }
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(index)}
                onBlur={() => setHoveredIndex(null)}
                className="flex-1 flex flex-col items-center gap-1 justify-end group/bar relative cursor-pointer bg-transparent border-0 p-0 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                title={barLabel}
              >
                {/* Tooltip ancorado com clamping nas bordas (Domingo à esquerda, Sábado à direita) */}
                {(isHovered || isSelected) && (
                  <div
                    className={cn(
                      "tooltip-dark absolute -top-7 px-2 py-0.5 rounded-md border border-white/15 font-mono text-tiny font-semibold shadow-xl pointer-events-none whitespace-nowrap z-30 -translate-y-1 tabular-nums",
                      isGamified ? "text-gold" : "text-info",
                      isFirst
                        ? "left-0"
                        : isLast
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {formatFocusMinutes(item.minutes)}
                  </div>
                )}

                <div className="w-full h-32 flex items-end">
                  <div
                    className={cn(
                      "w-full rounded-t-md transition-colors duration-150",
                      item.isToday
                        ? isGamified
                          ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-t colorful:from-amber-600 colorful:to-gold"
                          : "bg-info colorful:bg-linear-to-t colorful:from-sky-700 colorful:to-info"
                        : isHovered
                          ? isGamified
                            ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-t colorful:from-amber-600 colorful:to-gold"
                            : "bg-info colorful:bg-linear-to-t colorful:from-sky-700 colorful:to-info"
                          : item.minutes > 0
                            ? "bg-primary/65 dark:bg-primary-light/60 group-hover/bar:bg-primary dark:group-hover/bar:bg-primary-light colorful:bg-linear-to-t colorful:from-primary/70 colorful:to-primary-light/85"
                            : "bg-neutral-700/60 dark:bg-white/10",
                      isSelected &&
                        "ring-2 ring-emerald-600 dark:ring-emerald-400 ring-offset-1 ring-offset-card dark:ring-offset-surface",
                    )}
                    style={{ height: `${heightClamped}%` }}
                  />
                </div>

                <span
                  className={cn(
                    "font-mono text-tiny leading-tight transition-colors tabular-nums",
                    isSelected
                      ? "text-success-300 dark:text-emerald-300 font-bold"
                      : item.isToday
                        ? isGamified
                          ? "text-gold-ink dark:text-gold font-semibold"
                          : "text-sky-700 dark:text-info font-semibold"
                        : isHovered
                          ? "text-neutral-100 font-semibold"
                          : "text-neutral-400 font-medium",
                  )}
                >
                  {item.dayLabel}
                </span>
              </button>
            );
          })}
        </div>

        {selectedDay && (
          <div className="mt-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface/65 dark:bg-white/5 border border-neutral-700/75 dark:border-white/10 text-label-g">
            <span className="font-mono font-semibold text-neutral-200 truncate tabular-nums">
              {t("selectedDaySummary", {
                day: selectedDay.dayLabel,
                duration: formatFocusMinutes(selectedDay.minutes),
              })}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {selectedDay.minutes > 0 && onInspectDayRecords && (
                <button
                  type="button"
                  onClick={() =>
                    onInspectDayRecords(
                      selectedDay.fullDate,
                      selectedDay.isToday,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-primary/40 bg-primary/12 text-primary dark:text-primary-light hover:bg-primary/20 font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <span>{t("viewDaySessionsButton")}</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                aria-label={t("clearDayFilter")}
                className="p-0.5 rounded text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {totalWeekMinutes === 0 && (
          <p className="mt-2 text-center text-label-g text-neutral-400">
            {t("emptyWeekHint")}
          </p>
        )}
      </figure>
    </div>
  );
}
