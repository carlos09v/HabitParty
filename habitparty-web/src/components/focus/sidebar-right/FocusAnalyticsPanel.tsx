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

      {/* Médias de Duração & Ritmo (card único com divisores hairline) */}
      <div className="app-card rounded-xl overflow-hidden flex flex-col shrink-0">
        <div className="flex items-center gap-1.5 px-3.5 pt-3 pb-2.5">
          <Activity
            size={14}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-body-s font-bold text-neutral-50 truncate">
            {t("averagesTitle")}
          </h3>
        </div>

        <div className="grid grid-cols-3 border-t border-neutral-700/70 dark:border-white/9 divide-x divide-neutral-700/70 dark:divide-white/9">
          <div className="px-3 py-2.5 flex flex-col gap-1 min-w-0">
            <span className="text-label-g font-semibold text-neutral-300 truncate">
              {t("avgTodayLabel")}
            </span>
            <span className="metric-value text-sm text-primary dark:text-primary-light truncate">
              {formatOrDash(metrics.todayAverageMinutes)}
            </span>
          </div>

          <div className="px-3 py-2.5 flex flex-col gap-1 min-w-0">
            <span className="text-label-g font-semibold text-neutral-300 truncate">
              {t("avgWeekDayLabel")}
            </span>
            <span className="metric-value text-sm text-neutral-50 truncate">
              {formatOrDash(weekDailyAverage)}
            </span>
          </div>

          <div className="px-3 py-2.5 flex flex-col gap-1 min-w-0">
            <span className="text-label-g font-semibold text-neutral-300 truncate">
              {t("avgTotalLabel")}
            </span>
            <span className="metric-value text-sm text-neutral-50 truncate">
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
