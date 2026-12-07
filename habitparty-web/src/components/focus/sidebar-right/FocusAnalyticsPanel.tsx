"use client";

import { Activity } from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  FocusActivity,
  FocusMetrics,
  WeeklyFocusDayData,
} from "@/types/focus";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { FocusActivityDistribution } from "./FocusActivityDistribution";
import { FocusWeeklyChart } from "./FocusWeeklyChart";

interface FocusAnalyticsPanelProps {
  activities: FocusActivity[];
  metrics: FocusMetrics;
  dailyFocusGoalMinutes?: number | null;
  weeklyDays: WeeklyFocusDayData[];
  totalWeekMinutes: number;
  weekOffset?: number;
  weekLabel?: string;
  weekDateRange?: string;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  onResetWeek?: () => void;
  onInspectDayRecords?: (dateKey: string, isToday: boolean) => void;
  todayDurationByActivityId: Record<string, number>;
  weekDurationByActivityId: Record<string, number>;
  totalDurationByActivityId: Record<string, number>;
  selectedActivityId?: string | null;
  onSelectActivity?: (activityId: string | null) => void;
}

/**
 * Painel dedicado da aba "Análise" na sidebar direita do Foco:
 * reúne gráfico semanal, médias de duração/ritmo e distribuição por atividade.
 */
export function FocusAnalyticsPanel({
  activities,
  metrics,
  dailyFocusGoalMinutes,
  weeklyDays,
  totalWeekMinutes,
  weekOffset = 0,
  weekLabel,
  weekDateRange,
  onPrevWeek,
  onNextWeek,
  onResetWeek,
  onInspectDayRecords,
  todayDurationByActivityId,
  weekDurationByActivityId,
  totalDurationByActivityId,
  selectedActivityId = null,
  onSelectActivity,
}: FocusAnalyticsPanelProps) {
  const t = useTranslations("focus.analytics");

  const activeDaysInWeek = weeklyDays.filter((d) => d.minutes > 0).length;
  const weekDailyAverage =
    activeDaysInWeek > 0 ? Math.round(totalWeekMinutes / activeDaysInWeek) : 0;

  const formatOrDash = (minutes: number) =>
    minutes > 0 ? formatFocusMinutes(minutes) : t("noDataShort");

  return (
    <div className="flex flex-col gap-3 w-full">
      <FocusWeeklyChart
        days={weeklyDays}
        totalWeekMinutes={totalWeekMinutes}
        dailyFocusGoalMinutes={dailyFocusGoalMinutes}
        weekOffset={weekOffset}
        weekLabel={weekLabel}
        weekDateRange={weekDateRange}
        onPrevWeek={onPrevWeek}
        onNextWeek={onNextWeek}
        onResetWeek={onResetWeek}
        onInspectDayRecords={onInspectDayRecords}
      />

      {/* Médias de Duração & Ritmo */}
      <div className="rounded-xl border border-neutral-700/80 dark:border-primary/25 bg-card dark:bg-surface/45 p-3.5 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <Activity
            size={14}
            className="text-amber-700 dark:text-gold shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-body-s font-bold text-neutral-100 truncate">
            {t("averagesTitle")}
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-neutral-700/70 dark:border-white/10 bg-surface/60 dark:bg-white/5 px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold text-neutral-400 truncate">
              {t("avgTodayLabel")}
            </span>
            <span className="text-sm font-extrabold text-amber-800 dark:text-gold tabular-nums truncate">
              {formatOrDash(metrics.todayAverageMinutes)}
            </span>
          </div>

          <div className="rounded-lg border border-neutral-700/70 dark:border-white/10 bg-surface/60 dark:bg-white/5 px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold text-neutral-400 truncate">
              {t("avgWeekDayLabel")}
            </span>
            <span className="text-sm font-extrabold text-neutral-100 tabular-nums truncate">
              {formatOrDash(weekDailyAverage)}
            </span>
          </div>

          <div className="rounded-lg border border-neutral-700/70 dark:border-white/10 bg-surface/60 dark:bg-white/5 px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold text-neutral-400 truncate">
              {t("avgTotalLabel")}
            </span>
            <span className="text-sm font-extrabold text-neutral-100 tabular-nums truncate">
              {formatOrDash(metrics.totalAverageMinutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Distribuição por atividade (já expandida na aba Análise) */}
      <FocusActivityDistribution
        activities={activities}
        todayDurationByActivityId={todayDurationByActivityId}
        weekDurationByActivityId={weekDurationByActivityId}
        totalDurationByActivityId={totalDurationByActivityId}
        selectedActivityId={selectedActivityId}
        onSelectActivity={onSelectActivity}
        collapsible={false}
      />
    </div>
  );
}
