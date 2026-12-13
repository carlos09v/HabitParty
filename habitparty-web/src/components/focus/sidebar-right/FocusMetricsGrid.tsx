import { Award, Flame, ListChecks, Timer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { FocusMetrics, FocusPeriodTab } from "@/types/focus";
import { cn, formatCoins } from "@/utils";
import { getDailyFocusYieldInfo } from "@/utils/focusDailyYield";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { FocusDailyGoalEditor } from "./FocusDailyGoalEditor";
import { FocusDailyYieldMeter } from "./FocusDailyYieldMeter";
import { FocusStatCard } from "./FocusStatCard";

interface FocusMetricsGridProps {
  metrics: FocusMetrics;
  todayProductiveMinutes?: number;
  todayRewardableMinutes?: number;
  dailyFocusGoalMinutes?: number | null;
  isPartialTotalWindow?: boolean;
  isFilteredByActivity?: boolean;
  period?: FocusPeriodTab;
  onPeriodChange?: (p: FocusPeriodTab) => void;
  analysisPanel?: ReactNode;
}

const PERIOD_TABS: readonly FocusPeriodTab[] = ["HOJE", "TOTAL", "ANALISE"];

export function FocusMetricsGrid({
  metrics,
  todayProductiveMinutes,
  todayRewardableMinutes,
  dailyFocusGoalMinutes,
  isPartialTotalWindow = false,
  isFilteredByActivity = false,
  period: controlledPeriod,
  onPeriodChange,
  analysisPanel,
}: FocusMetricsGridProps) {
  const t = useTranslations("focus.metrics");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const tabsIdPrefix = useId();
  const [internalPeriod, setInternalPeriod] = useState<FocusPeriodTab>("HOJE");
  const tabRefs = useRef<
    Partial<Record<FocusPeriodTab, HTMLButtonElement | null>>
  >({});

  const period = controlledPeriod ?? internalPeriod;
  const handlePeriodChange = (next: FocusPeriodTab) => {
    setInternalPeriod(next);
    onPeriodChange?.(next);
  };
  const isToday = period === "HOJE";
  const isAnalysis = period === "ANALISE";

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIdx = PERIOD_TABS.indexOf(period);
    let nextIdx = -1;
    if (e.key === "ArrowRight") {
      nextIdx = (currentIdx + 1) % PERIOD_TABS.length;
    } else if (e.key === "ArrowLeft") {
      nextIdx = (currentIdx - 1 + PERIOD_TABS.length) % PERIOD_TABS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = PERIOD_TABS.length - 1;
    }
    if (nextIdx === -1) return;
    e.preventDefault();
    const nextTab = PERIOD_TABS[nextIdx];
    handlePeriodChange(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const recordsCount = isToday
    ? metrics.todayRecordsCount
    : metrics.totalRecordsCount;
  const showPartialPlus = !isToday && !isAnalysis && isPartialTotalWindow;
  const partialSuffix = showPartialPlus ? "+" : "";
  const partialHint = showPartialPlus ? t("partialTotalWindowHint") : undefined;

  const streakDays = isToday
    ? metrics.activeStreakDays
    : metrics.totalActiveDays;
  const xpCount = isToday ? metrics.todayXp : metrics.totalXp;
  const goldCount = isToday ? metrics.todayGold : metrics.totalGold;
  const focusTime = isToday
    ? metrics.todayFocusMinutes
    : metrics.totalFocusMinutes;
  const pomosCount = isToday
    ? metrics.todayPomosCount
    : metrics.totalPomosCount;

  const todayMinutesForGoal =
    todayProductiveMinutes ?? metrics.todayFocusMinutes;
  const todayYieldMinutes = todayRewardableMinutes ?? todayMinutesForGoal;
  const yieldInfo = getDailyFocusYieldInfo(todayYieldMinutes);

  const tabLabels: Record<FocusPeriodTab, string> = {
    HOJE: t("todayTab"),
    TOTAL: t("totalTab"),
    ANALISE: t("analysisTab"),
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-3 w-full",
        isAnalysis
          ? "[@media(min-width:1280px)_and_(min-height:740px)]:flex-1 [@media(min-width:1280px)_and_(min-height:740px)]:min-h-0"
          : "shrink-0",
      )}
    >
      {/* Header com Título (<h2>) e Abas Hoje / Total / Análise acessíveis */}
      <div className="flex items-center justify-between gap-2 w-full shrink-0">
        <h2 className="font-bold text-neutral-50 text-subtitle-s tracking-[-0.01em] truncate">
          {t("title")}
        </h2>

        <div
          role="tablist"
          aria-label={t("periodTabsAria")}
          onKeyDown={handleTabKeyDown}
          className={cn(APP_SEGMENT_CONTAINER, "shrink-0")}
        >
          {PERIOD_TABS.map((tabKey) => {
            const isSelected = period === tabKey;
            return (
              <button
                key={tabKey}
                id={`${tabsIdPrefix}-tab-${tabKey}`}
                ref={(el) => {
                  tabRefs.current[tabKey] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => handlePeriodChange(tabKey)}
                className={cn(
                  "min-h-7 pointer-coarse:min-h-9 px-2 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                )}
              >
                {tabLabels[tabKey]}
              </button>
            );
          })}
        </div>
      </div>

      {isAnalysis ? (
        <div
          id={`${tabsIdPrefix}-panel-ANALISE`}
          role="tabpanel"
          aria-labelledby={`${tabsIdPrefix}-tab-ANALISE`}
          className="w-full [@media(min-width:1280px)_and_(min-height:740px)]:flex-1 [@media(min-width:1280px)_and_(min-height:740px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:740px)]:overflow-y-auto [@media(min-width:1280px)_and_(min-height:740px)]:overscroll-contain [@media(min-width:1280px)_and_(min-height:740px)]:[scrollbar-gutter:stable] custom-scrollbar [@media(min-width:1280px)_and_(min-height:740px)]:pr-1"
        >
          {analysisPanel}
        </div>
      ) : (
        <div
          id={`${tabsIdPrefix}-panel-${period}`}
          role="tabpanel"
          aria-labelledby={`${tabsIdPrefix}-tab-${period}`}
          className="flex flex-col gap-3 w-full"
        >
          {/* 1. Hero Card: Tempo Total de Foco + Meta Diária + Medidor Visual de Cap (4h/6h/8h) */}
          <div
            title={partialHint}
            className="app-card w-full rounded-xl flex flex-col gap-2.5 p-3.5"
          >
            <div className="flex flex-col min-w-0">
              <div className="metric-label inline-flex items-center gap-1.5">
                <Timer
                  size={13}
                  aria-hidden="true"
                  className="text-sky-700 dark:text-info shrink-0"
                />
                <span className="truncate">
                  {isToday ? t("focusedTodayLabel") : t("totalFocusTimeLabel")}
                </span>
              </div>
              <span className="metric-value text-neutral-50 text-2xl mt-1.5">
                {formatFocusMinutes(focusTime)}
                {partialSuffix}
              </span>
              <span className="text-xs text-neutral-300 truncate mt-1">
                {isToday
                  ? focusTime > 0
                    ? t("dedicatedToday")
                    : t("noFocusToday")
                  : t("accumulatedTotal", {
                      time: `${formatFocusMinutes(focusTime)}${partialSuffix}`,
                    })}
              </span>
            </div>

            {isToday && (
              <FocusDailyGoalEditor
                todayMinutesForGoal={todayMinutesForGoal}
                dailyFocusGoalMinutes={dailyFocusGoalMinutes}
                isFilteredByActivity={isFilteredByActivity}
              />
            )}

            {isToday && (isGamified || yieldInfo.tierPercent < 100) && (
              <FocusDailyYieldMeter
                yieldInfo={yieldInfo}
                isGamified={isGamified}
                isFilteredByActivity={isFilteredByActivity}
              />
            )}
          </div>

          {/* 2. Faixa 2x2 com Divisores Hairline */}
          <div className="app-card grid grid-cols-2 w-full rounded-xl overflow-hidden">
            <FocusStatCard
              label={
                isToday ? t("sessionsTodayLabel") : t("totalSessionsLabel")
              }
              icon={
                <ListChecks
                  size={13}
                  aria-hidden="true"
                  className="text-primary dark:text-primary-light shrink-0"
                />
              }
              value={`${recordsCount}${partialSuffix}`}
              subtitle={
                pomosCount > 0
                  ? t("pomosCount", { count: pomosCount })
                  : t("recordsCount", { count: recordsCount })
              }
              tooltip={partialHint}
            />

            <FocusStatCard
              className="border-l border-neutral-700/70 dark:border-white/9"
              label={isToday ? t("consistencyLabel") : t("activeDaysLabel")}
              icon={
                <Flame
                  size={13}
                  aria-hidden="true"
                  className="text-warning-500 shrink-0"
                />
              }
              value={`${streakDays}${partialSuffix}`}
              subtitle={
                isToday
                  ? streakDays > 0
                    ? t("streakDaysSub")
                    : t("startTodaySub")
                  : t("daysWithFocusSub")
              }
              tooltip={partialHint}
            />

            <FocusStatCard
              className="border-t border-neutral-700/70 dark:border-white/9"
              label={
                isToday
                  ? isGamified
                    ? t("focusXpLabel")
                    : t("focusPointsLabel")
                  : isGamified
                    ? t("totalXpLabel")
                    : t("totalPointsLabel")
              }
              icon={
                <Award
                  size={13}
                  aria-hidden="true"
                  className={cn(
                    "shrink-0",
                    isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                  )}
                />
              }
              value={`+${xpCount}${partialSuffix} ${isGamified ? "XP" : "pts"}`}
              valueClassName={
                isGamified ? "text-gold-ink dark:text-gold" : "text-info"
              }
              subtitle={
                isToday && (isGamified || yieldInfo.tierPercent < 100)
                  ? t(
                      isGamified
                        ? "activeYieldRateSub"
                        : "activeYieldRateSubProductivity",
                      { percent: yieldInfo.tierPercent },
                    )
                  : t("focusActivitiesSub")
              }
              tooltip={
                partialHint ??
                (isGamified ? t("xpTooltip") : t("pointsTooltip"))
              }
            />

            <FocusStatCard
              className="border-t border-l border-neutral-700/70 dark:border-white/9"
              label={
                isToday
                  ? isGamified
                    ? t("goldEarnedLabel")
                    : t("creditsEarnedLabel")
                  : isGamified
                    ? t("totalGoldLabel")
                    : t("totalCreditsLabel")
              }
              icon={<CoinIcon size={13} />}
              value={`+${formatCoins(goldCount, { locale })}${partialSuffix}`}
              valueClassName={
                isGamified ? "text-gold-ink dark:text-gold" : "text-info"
              }
              subtitle={
                isToday && (isGamified || yieldInfo.tierPercent < 100)
                  ? t(
                      isGamified
                        ? "activeYieldRateSub"
                        : "activeYieldRateSubProductivity",
                      { percent: yieldInfo.tierPercent },
                    )
                  : t("focusActivitiesSub")
              }
              tooltip={
                partialHint ??
                (isGamified ? t("goldTooltip") : t("creditsTooltip"))
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
