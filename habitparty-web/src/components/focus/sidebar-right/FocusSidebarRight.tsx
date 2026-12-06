import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  FocusMetrics,
  FocusRecord,
  FocusRecordsScope,
  WeeklyFocusDayData,
} from "@/types/focus";
import { cn } from "@/utils";
import type { DeleteFocusRecordResult } from "@/utils/focusRecordMutations";
import { FocusMetricsGrid } from "./FocusMetricsGrid";
import { FocusRecentRecords } from "./FocusRecentRecords";

interface FocusSidebarRightProps {
  metrics: FocusMetrics;
  todayProductiveMinutes?: number;
  todayRewardableMinutes?: number;
  dailyFocusGoalMinutes?: number | null;
  weeklyDays: WeeklyFocusDayData[];
  totalWeekMinutes: number;
  recentRecords: FocusRecord[];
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
  selectedActivityName?: string | null;
  onClearSelectedActivity?: () => void;
  className?: string;
}

export function FocusSidebarRight({
  metrics,
  todayProductiveMinutes,
  todayRewardableMinutes,
  dailyFocusGoalMinutes,
  weeklyDays,
  totalWeekMinutes,
  recentRecords,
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
  selectedActivityName,
  onClearSelectedActivity,
  className,
}: FocusSidebarRightProps) {
  const t = useTranslations("focus.sidebar");
  const resolvedWeekLabel = weekLabel ?? t("thisWeek");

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

      {/* 1. Visão Geral Unificada (Hoje | Total | Semana) — bloco fixo no topo */}
      <FocusMetricsGrid
        metrics={metrics}
        todayProductiveMinutes={todayProductiveMinutes}
        todayRewardableMinutes={todayRewardableMinutes}
        dailyFocusGoalMinutes={dailyFocusGoalMinutes}
        weeklyDays={weeklyDays}
        totalWeekMinutes={totalWeekMinutes}
        weekOffset={weekOffset}
        weekLabel={resolvedWeekLabel}
        weekDateRange={weekDateRange}
        onPrevWeek={onPrevWeek}
        onNextWeek={onNextWeek}
        onResetWeek={onResetWeek}
        isPartialTotalWindow={isPartialTotalWindow}
        isFilteredByActivity={Boolean(selectedActivityName)}
      />

      <div className="h-px w-full bg-neutral-700 dark:bg-white/10 shrink-0" />

      {/* 2. Foco em Registro (área única com scroll vertical no desktop) */}
      <FocusRecentRecords
        records={recentRecords}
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
      />
    </aside>
  );
}
