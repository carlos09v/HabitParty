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
  initialSearchQuery?: string;
  queueItemFilterTitle?: string | null;
  onClearQueueItemFilter?: () => void;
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
  initialSearchQuery = "",
  queueItemFilterTitle = null,
  onClearQueueItemFilter,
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
        "shrink-0 bg-surface/65 dark:bg-popover/45 border-t xl:border-t-0 xl:border-l border-neutral-700/75 dark:border-white/9 colorful:bg-surface/80 colorful:dark:bg-popover/65 colorful:border-primary/20 colorful:dark:border-primary-light/16 h-full flex flex-col overflow-y-auto [@media(min-width:1280px)_and_(min-height:740px)]:overflow-hidden overscroll-contain [scrollbar-gutter:stable] custom-scrollbar w-full xl:w-[345px] p-4 gap-3.5",
        className,
      )}
      aria-label={t("ariaLabel")}
    >
      {/* Indicador de Filtro Ativo */}
      {selectedActivityName && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-primary/10 dark:bg-primary/18 border border-primary/40 text-xs shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-label-g text-neutral-300">
              {t("activityFilterLabel")}
            </span>
            <span className="font-semibold text-primary dark:text-primary-light truncate">
              {selectedActivityName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearSelectedActivity}
            className="inline-flex items-center gap-1 text-neutral-300 hover:text-neutral-50 text-label-g font-semibold px-1.5 py-0.5 rounded hover:bg-primary/15 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            title={t("viewAllActivities")}
          >
            <span>{t("allActivities")}</span>
            <X size={12} aria-hidden="true" />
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
          <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />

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
            initialSearchQuery={initialSearchQuery}
            queueItemFilterTitle={queueItemFilterTitle}
            onClearQueueItemFilter={onClearQueueItemFilter}
          />
        </>
      )}
    </aside>
  );
}
