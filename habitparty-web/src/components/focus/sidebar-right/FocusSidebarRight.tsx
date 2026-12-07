import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import type {
  FocusActivity,
  FocusMetrics,
  FocusPeriodTab,
  FocusRecord,
  FocusRecordsScope,
  WeeklyFocusDayData,
} from "@/types/focus";
import { cn } from "@/utils";
import type { DeleteFocusRecordResult } from "@/utils/focusRecordMutations";
import { FocusAnalyticsPanel } from "./FocusAnalyticsPanel";
import { FocusMetricsGrid } from "./FocusMetricsGrid";
import { FocusRecentRecords } from "./FocusRecentRecords";

interface FocusSidebarRightProps {
  activities?: FocusActivity[];
  metrics: FocusMetrics;
  todayProductiveMinutes?: number;
  todayRewardableMinutes?: number;
  todayDurationByActivityId?: Record<string, number>;
  weekDurationByActivityId?: Record<string, number>;
  totalDurationByActivityId?: Record<string, number>;
  dailyFocusGoalMinutes?: number | null;
  weeklyDays: WeeklyFocusDayData[];
  totalWeekMinutes: number;
  recentRecords: FocusRecord[];
  searchableRecords?: FocusRecord[];
  totalRecordsCount?: number;
  recordsScope?: FocusRecordsScope;
  onRecordsScopeChange?: (scope: FocusRecordsScope) => void;
  isLoadingRecordsScope?: boolean;
  isPartialTotalWindow?: boolean;
  hasMoreRecords?: boolean;
  isLoadingMoreRecords?: boolean;
  onShowMoreRecords?: () => void;
  weekOffset?: number;
  weekLabel?: string;
  weekDateRange?: string;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  onResetWeek?: () => void;
  hasAvailableBackpackItems?: boolean;
  onAddRecord?: (scope?: FocusRecordsScope) => void;
  onOptionsClick?: (scope: FocusRecordsScope) => void;
  onEditRecord?: (record: FocusRecord) => void;
  onDeleteRecord?: (
    recordId: string,
    deleteHistory: boolean,
    confirmPartialReversal?: boolean,
  ) => Promise<DeleteFocusRecordResult> | DeleteFocusRecordResult | undefined;
  onRecordUpdated?: (updatedRecord: FocusRecord) => void;
  selectedActivityId?: string | null;
  selectedActivityName?: string | null;
  onSelectActivity?: (activityId: string | null) => void;
  onClearSelectedActivity?: () => void;
  selectedDateKey?: string | null;
  onSelectDateKey?: (dateKey: string | null) => void;
  className?: string;
}

export function FocusSidebarRight({
  activities = [],
  metrics,
  todayProductiveMinutes,
  todayRewardableMinutes,
  todayDurationByActivityId = {},
  weekDurationByActivityId = {},
  totalDurationByActivityId = {},
  dailyFocusGoalMinutes,
  weeklyDays,
  totalWeekMinutes,
  recentRecords,
  searchableRecords,
  totalRecordsCount,
  recordsScope = "ALL",
  onRecordsScopeChange,
  isLoadingRecordsScope = false,
  isPartialTotalWindow = false,
  hasMoreRecords = false,
  isLoadingMoreRecords = false,
  onShowMoreRecords,
  weekOffset = 0,
  weekLabel,
  weekDateRange,
  onPrevWeek,
  onNextWeek,
  onResetWeek,
  hasAvailableBackpackItems = false,
  onAddRecord,
  onOptionsClick,
  onEditRecord,
  onDeleteRecord,
  onRecordUpdated,
  selectedActivityId = null,
  selectedActivityName,
  onSelectActivity,
  onClearSelectedActivity,
  selectedDateKey: controlledSelectedDateKey,
  onSelectDateKey,
  className,
}: FocusSidebarRightProps) {
  const t = useTranslations("focus.sidebar");
  const resolvedWeekLabel = weekLabel ?? t("thisWeek");
  const [period, setPeriod] = useState<FocusPeriodTab>("HOJE");
  const [internalSelectedDateKey, setInternalSelectedDateKey] = useState<
    string | null
  >(null);

  const selectedDateKey =
    controlledSelectedDateKey !== undefined
      ? controlledSelectedDateKey
      : internalSelectedDateKey;

  const handleSelectDateKey = useCallback(
    (nextDateKey: string | null) => {
      setInternalSelectedDateKey(nextDateKey);
      onSelectDateKey?.(nextDateKey);
    },
    [onSelectDateKey],
  );

  const handleInspectDayRecords = useCallback(
    (dateKey: string, isToday: boolean) => {
      // O gráfico semanal só conta sessões produtivas; se o usuário estava na aba Mochila,
      // muda automaticamente para Foco para não cair em lista vazia.
      if (!selectedActivityId && recordsScope === "INVENTORY") {
        onRecordsScopeChange?.("PRODUCTIVE");
      }
      handleSelectDateKey(dateKey);
      setPeriod(isToday ? "HOJE" : "TOTAL");
    },
    [
      selectedActivityId,
      recordsScope,
      onRecordsScopeChange,
      handleSelectDateKey,
    ],
  );

  const isAnalysisTab = period === "ANALISE";

  return (
    <aside
      data-panel="sidebar-right"
      className={cn(
        "shrink-0 bg-background dark:bg-primary-dark/25 border-t xl:border-t-0 xl:border-l border-neutral-700 dark:border-primary/30 h-full flex flex-col overflow-y-auto [@media(min-width:1280px)_and_(min-height:740px)]:overflow-hidden overscroll-contain [scrollbar-gutter:stable] custom-scrollbar w-full xl:w-[345px] p-4 gap-3.5",
        className,
      )}
      aria-label={t("ariaLabel")}
    >
      {/* Indicador de Filtro Ativo */}
      {selectedActivityName && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-gold/10 border border-gold/40 text-xs shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-label-g text-neutral-400">
              {t("activityFilterLabel")}
            </span>
            <span className="font-bold text-gold truncate">
              {selectedActivityName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearSelectedActivity}
            className="flex items-center gap-1 text-neutral-400 hover:text-neutral-100 text-label-g font-semibold px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
            title={t("viewAllActivities")}
          >
            <span>{t("allActivities")}</span>
            <X size={12} />
          </button>
        </div>
      )}

      {/* 1. Visão Geral Unificada (Hoje | Total | Análise) */}
      <FocusMetricsGrid
        metrics={metrics}
        todayProductiveMinutes={todayProductiveMinutes}
        todayRewardableMinutes={todayRewardableMinutes}
        dailyFocusGoalMinutes={dailyFocusGoalMinutes}
        isPartialTotalWindow={isPartialTotalWindow}
        isFilteredByActivity={Boolean(selectedActivityName)}
        period={period}
        onPeriodChange={setPeriod}
        analysisPanel={
          <FocusAnalyticsPanel
            activities={activities}
            metrics={metrics}
            dailyFocusGoalMinutes={dailyFocusGoalMinutes}
            weeklyDays={weeklyDays}
            totalWeekMinutes={totalWeekMinutes}
            weekOffset={weekOffset}
            weekLabel={resolvedWeekLabel}
            weekDateRange={weekDateRange}
            onPrevWeek={onPrevWeek}
            onNextWeek={onNextWeek}
            onResetWeek={onResetWeek}
            onInspectDayRecords={handleInspectDayRecords}
            todayDurationByActivityId={todayDurationByActivityId}
            weekDurationByActivityId={weekDurationByActivityId}
            totalDurationByActivityId={totalDurationByActivityId}
            selectedActivityId={selectedActivityId}
            onSelectActivity={onSelectActivity}
          />
        }
      />

      {/* 2. Foco em Registro (exibido apenas nas abas operacionais Hoje e Total) */}
      {!isAnalysisTab && (
        <>
          <div className="h-px w-full bg-neutral-700 dark:bg-white/10 shrink-0" />

          <FocusRecentRecords
            records={recentRecords}
            searchableRecords={searchableRecords}
            totalRecordsCount={totalRecordsCount}
            recordsScope={recordsScope}
            onRecordsScopeChange={onRecordsScopeChange}
            isLoadingScope={isLoadingRecordsScope}
            hasMoreRecords={hasMoreRecords}
            isLoadingMore={isLoadingMoreRecords}
            onShowMore={onShowMoreRecords}
            hasAvailableBackpackItems={hasAvailableBackpackItems}
            onAddRecord={onAddRecord}
            onOptionsClick={onOptionsClick}
            onEditRecord={onEditRecord}
            onDeleteRecord={onDeleteRecord}
            onRecordUpdated={onRecordUpdated}
            selectedActivityName={selectedActivityName}
            onClearSelectedActivity={onClearSelectedActivity}
            selectedDateKey={selectedDateKey}
            onClearSelectedDateKey={() => handleSelectDateKey(null)}
          />
        </>
      )}
    </aside>
  );
}
