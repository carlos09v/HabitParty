"use client";

import { BarChart2, Timer } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { useBoardStaleRefresh } from "@/hooks/useBoardStaleRefresh";
import {
  ExperienceModeFallbackProvider,
  useExperienceMode,
} from "@/hooks/useExperienceMode";
import { useFocusRecordsState } from "@/hooks/useFocusRecordsState";
import { useFocusTargetController } from "@/hooks/useFocusTargetController";
import { useFocusTaskSync } from "@/hooks/useFocusTaskSync";
import {
  useFocusContainerTimerSlice,
  useFocusTimerLiveTick,
} from "@/hooks/useFocusTimer";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useRovingTabIndex } from "@/hooks/useRovingTabIndex";
import type { FocusInitialHistoryBundle } from "@/services/focusService";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusColumnOption,
  FocusRecord,
  FocusRecordsScope,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { ExperienceMode } from "@/types/ui";
import { removeBrowserQueryParam } from "@/utils";
import { cn } from "@/utils/cn";
import { isBackpackItemTimeDepleted } from "@/utils/focusFormatters";
import { mergeUniqueRecords } from "@/utils/focusRecordsCache";
import { FocusMain } from "./FocusMain";
import { FocusSidebarRight } from "./sidebar-right/FocusSidebarRight";
import { FocusSidebarRightSkeleton } from "./sidebar-right/FocusSidebarRightSkeleton";

const FocusManualRecordModal = dynamic(
  () =>
    import("./modals/FocusManualRecordModal").then(
      (mod) => mod.FocusManualRecordModal,
    ),
  { ssr: false },
);

const SwitchFocusTargetModal = dynamic(
  () =>
    import("./modals/SwitchFocusTargetModal").then(
      (mod) => mod.SwitchFocusTargetModal,
    ),
  { ssr: false },
);

function preloadFocusContainerModalChunks() {
  void import("./modals/FocusManualRecordModal");
  void import("./modals/SwitchFocusTargetModal");
}

interface SyncedTodayStats {
  isLoaded: boolean;
  todayProductiveMinutes: number;
  todayRewardableMinutes: number;
  todaySessionsCount: number | null;
  todayAverageMinutes: number | null;
  activeStreakDays: number | null;
  todayDurationByActivityId: Record<string, number>;
}

const MOBILE_TABS = ["timer", "metrics"] as const;
type MobileTab = (typeof MOBILE_TABS)[number];

function areDurationMapsEqual(
  a: Record<string, number>,
  b: Record<string, number>,
): boolean {
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

function MobileTabLiveTimeBadge({ isActiveTab }: { isActiveTab: boolean }) {
  const { formattedTime } = useFocusTimerLiveTick();
  return (
    <span
      className={cn(
        "font-mono tabular-nums text-label-g leading-none px-1.5 py-0.5 rounded-sm shrink-0",
        isActiveTab
          ? "bg-on-primary/20 text-on-primary"
          : "bg-surface-hover/80 text-neutral-100",
      )}
    >
      {formattedTime}
    </span>
  );
}

interface RecordsMutationBridge {
  onRecordUpdated: (updated: FocusRecord) => void;
  onActivityDeleted: (activityId: string, deleteHistory: boolean) => void;
}

interface FocusSidebarStreamProps {
  historyBundlePromise: Promise<FocusInitialHistoryBundle>;
  initialActivities: FocusActivity[];
  initialAllInventoryItems: InventoryItemResponseDTO[];
  initialDailyFocusGoalMinutes: number | null;
  initialTimeZone: string | null;
  initialRecordsScope: FocusRecordsScope;
  initialSearchQuery: string;
  initialQueueItemId: string | null;
  initialQueueItemTitle: string;
  filterActivityId: string | null;
  hasAvailableBackpackItems: boolean;
  className: string;
  onAddRecord: (scope?: FocusRecordsScope) => void;
  onOptionsClick: (scope: FocusRecordsScope) => void;
  onEditRecord: (record: FocusRecord) => void;
  onSelectActivity: (activityId: string | null) => void;
  onClearSelectedActivity: () => void;
  onSyncTodayStats: (stats: SyncedTodayStats) => void;
  allRecordsRef: React.RefObject<FocusRecord[]>;
  mutationBridgeRef: React.RefObject<RecordsMutationBridge>;
}

/**
 * Resolve `historyBundlePromise` dentro da fronteira `<Suspense>`, permitindo que o Palco de Foco
 * seja entregue imediatamente no primeiro chunk HTML enquanto a sidebar de histórico faz streaming.
 */
function FocusSidebarStreamSection({
  historyBundlePromise,
  initialActivities,
  initialAllInventoryItems,
  initialDailyFocusGoalMinutes,
  initialTimeZone,
  initialRecordsScope,
  initialSearchQuery,
  initialQueueItemId,
  initialQueueItemTitle,
  filterActivityId,
  hasAvailableBackpackItems,
  className,
  onAddRecord,
  onOptionsClick,
  onEditRecord,
  onSelectActivity,
  onClearSelectedActivity,
  onSyncTodayStats,
  allRecordsRef,
  mutationBridgeRef,
}: FocusSidebarStreamProps) {
  const bundle = use(historyBundlePromise);

  const [activeQueueItemFilter, setActiveQueueItemFilter] = useState<{
    id: string;
    title: string;
  } | null>(() =>
    initialQueueItemId?.trim()
      ? {
          id: initialQueueItemId.trim(),
          title: initialQueueItemTitle.trim() || initialQueueItemId.trim(),
        }
      : null,
  );
  const prevInitialQueueItemIdRef = useRef(initialQueueItemId);
  useEffect(() => {
    if (prevInitialQueueItemIdRef.current === initialQueueItemId) return;
    prevInitialQueueItemIdRef.current = initialQueueItemId;
    setActiveQueueItemFilter(
      initialQueueItemId?.trim()
        ? {
            id: initialQueueItemId.trim(),
            title: initialQueueItemTitle.trim() || initialQueueItemId.trim(),
          }
        : null,
    );
  }, [initialQueueItemId, initialQueueItemTitle]);

  const effectiveQueueItemFilter = !filterActivityId
    ? activeQueueItemFilter
    : null;

  const handleClearQueueItemFilter = useCallback(() => {
    setActiveQueueItemFilter(null);
    removeBrowserQueryParam("queueItemId");
    removeBrowserQueryParam("queueItemTitle");
  }, []);

  const recordsState = useFocusRecordsState({
    initialActivities,
    initialAllInventoryItems,
    initialRecords: bundle.initialRecords,
    initialFilteredActivityPage: bundle.initialFilteredActivityPage,
    initialScopedPage: bundle.initialScopedPage,
    initialQueueItemPage: bundle.initialQueueItemPage,
    activeQueueItemId: effectiveQueueItemFilter?.id ?? null,
    initialRecordsScope,
    initialSummary: bundle.initialSummary,
    initialSummaryActivityId: bundle.initialSummaryActivityId,
    initialTotalRecordsCount: bundle.totalRecordsCount,
    initialHasMoreRecords: bundle.hasMoreRecords,
    initialLoadedRecordsPage: bundle.initialLoadedRecordsPage,
    initialRecordsPageSize: bundle.initialRecordsPageSize,
    initialTimeZone,
    selectedActivityId: filterActivityId,
  });

  const {
    weekOffset,
    handlePrevWeek,
    handleNextWeek,
    handleResetWeek,
    selectedActivity,
    relevantRecords,
    recentRecords,
    metrics,
    todayDurationByActivityId,
    weekDurationByActivityId,
    totalDurationByActivityId,
    weeklyDays,
    totalWeekMinutes,
    weekLabel,
    weekDateRange,
  } = recordsState.analytics;

  useEffect(() => {
    mutationBridgeRef.current = {
      onRecordUpdated: recordsState.handleRecordUpdated,
      onActivityDeleted: recordsState.handleActivityDeleted,
    };
  }, [
    mutationBridgeRef,
    recordsState.handleRecordUpdated,
    recordsState.handleActivityDeleted,
  ]);

  // Mantém a lista completa de registros em ref para o modal manual sem re-renderizar `FocusMain` em paginação
  useEffect(() => {
    allRecordsRef.current = recordsState.selectedDateRecords?.length
      ? mergeUniqueRecords(
          recordsState.allRecords,
          recordsState.selectedDateRecords,
        )
      : recordsState.allRecords;
  }, [
    allRecordsRef,
    recordsState.allRecords,
    recordsState.selectedDateRecords,
  ]);

  const globalTodaySessionsCount =
    recordsState.globalSummary?.todayRecordsCount ??
    (filterActivityId ? null : metrics.todayRecordsCount);
  const globalTodayAverageMinutes =
    recordsState.globalSummary?.todayAverageMinutes ??
    (filterActivityId ? null : metrics.todayAverageMinutes);
  const globalActiveStreakDays =
    recordsState.globalSummary?.activeStreakDays ??
    (filterActivityId ? null : metrics.activeStreakDays);

  useEffect(() => {
    onSyncTodayStats({
      isLoaded: recordsState.hasSummary,
      todayProductiveMinutes: recordsState.todayProductiveMinutes,
      todayRewardableMinutes: recordsState.todayRewardableMinutes,
      todaySessionsCount: globalTodaySessionsCount,
      todayAverageMinutes: globalTodayAverageMinutes,
      activeStreakDays: globalActiveStreakDays,
      todayDurationByActivityId: recordsState.todayDurationByActivityId,
    });
  }, [
    onSyncTodayStats,
    recordsState.hasSummary,
    recordsState.todayProductiveMinutes,
    recordsState.todayRewardableMinutes,
    globalTodaySessionsCount,
    globalTodayAverageMinutes,
    globalActiveStreakDays,
    recordsState.todayDurationByActivityId,
  ]);

  return (
    <FocusSidebarRight
      activities={initialActivities}
      metrics={metrics}
      todayProductiveMinutes={recordsState.todayProductiveMinutes}
      todayRewardableMinutes={recordsState.todayRewardableMinutes}
      todayDurationByActivityId={todayDurationByActivityId}
      weekDurationByActivityId={weekDurationByActivityId}
      totalDurationByActivityId={totalDurationByActivityId}
      dailyFocusGoalMinutes={initialDailyFocusGoalMinutes}
      weeklyDays={weeklyDays}
      totalWeekMinutes={totalWeekMinutes}
      recentRecords={
        effectiveQueueItemFilter
          ? (recordsState.activeQueueItemRecords ?? EMPTY_RECORDS)
          : recentRecords
      }
      searchableRecords={
        effectiveQueueItemFilter
          ? (recordsState.activeQueueItemRecords ?? EMPTY_RECORDS)
          : (recordsState.selectedDateRecords ?? relevantRecords)
      }
      totalRecordsCount={
        effectiveQueueItemFilter
          ? recordsState.activeQueueItemTotalCount
          : recordsState.displayedTotalRecordsCount
      }
      recordsScope={recordsState.recordsScope}
      onRecordsScopeChange={recordsState.setRecordsScope}
      isLoadingRecordsScope={
        effectiveQueueItemFilter
          ? recordsState.isLoadingQueueItem
          : recordsState.isLoadingRecordsScope ||
            recordsState.isLoadingSelectedDate
      }
      selectedDateKey={recordsState.selectedDateKey}
      onSelectDateKey={recordsState.setSelectedDateKey}
      initialSearchQuery={initialSearchQuery}
      queueItemFilterTitle={effectiveQueueItemFilter?.title ?? null}
      onClearQueueItemFilter={handleClearQueueItemFilter}
      isPartialTotalWindow={
        effectiveQueueItemFilter ? false : recordsState.isPartialTotalWindow
      }
      hasMoreRecords={
        effectiveQueueItemFilter
          ? recordsState.activeQueueItemHasMore
          : recordsState.hasMoreRecordsToShow
      }
      isLoadingMoreRecords={recordsState.isLoadingMoreRecords}
      onShowMoreRecords={
        effectiveQueueItemFilter
          ? recordsState.handleShowMoreQueueItemRecords
          : recordsState.handleShowMoreRecords
      }
      weekOffset={weekOffset}
      weekLabel={weekLabel}
      weekDateRange={weekDateRange}
      onPrevWeek={handlePrevWeek}
      onNextWeek={handleNextWeek}
      onResetWeek={handleResetWeek}
      hasAvailableBackpackItems={hasAvailableBackpackItems}
      onAddRecord={onAddRecord}
      onOptionsClick={onOptionsClick}
      onEditRecord={onEditRecord}
      onDeleteRecord={recordsState.handleDeleteRecord}
      onRecordUpdated={recordsState.handleRecordUpdated}
      selectedActivityId={filterActivityId}
      selectedActivityName={selectedActivity?.name}
      onSelectActivity={onSelectActivity}
      onClearSelectedActivity={onClearSelectedActivity}
      className={className}
    />
  );
}

interface FocusContainerProps {
  initialActivities: FocusActivity[];
  initialBackpackItems: InventoryItemResponseDTO[];
  initialAllInventoryItems?: InventoryItemResponseDTO[];
  historyBundlePromise: Promise<FocusInitialHistoryBundle>;
  initialFocusableTasks?: FocusableTaskItem[];
  initialColumnOptions?: FocusColumnOption[];
  initialSelectedActivityId?: string | null;
  initialSelectedItemId?: string | null;
  initialCreateActivity?: boolean;
  initialLinkActivity?: boolean;
  initialFromSource?: string | null;
  initialRecordsScope?: FocusRecordsScope;
  initialSearchQuery?: string;
  initialQueueItemId?: string | null;
  initialQueueItemTitle?: string;
  initialDailyFocusGoalMinutes?: number | null;
  initialTimeZone?: string | null;
  initialIsPremium?: boolean;
  initialExperienceMode?: ExperienceMode;
}

export function FocusContainer(props: FocusContainerProps) {
  return (
    <ExperienceModeFallbackProvider
      mode={props.initialExperienceMode ?? "PRODUCTIVITY"}
    >
      <FocusContainerContent {...props} />
    </ExperienceModeFallbackProvider>
  );
}

const EMPTY_DURATION_MAP: Record<string, number> = {};
const EMPTY_RECORDS: FocusRecord[] = [];

function FocusContainerContent({
  initialActivities,
  initialBackpackItems,
  initialAllInventoryItems = [],
  historyBundlePromise,
  initialFocusableTasks = [],
  initialColumnOptions = [],
  initialSelectedActivityId = null,
  initialSelectedItemId = null,
  initialCreateActivity = false,
  initialLinkActivity = false,
  initialFromSource = null,
  initialRecordsScope = "ALL",
  initialSearchQuery = "",
  initialQueueItemId = null,
  initialQueueItemTitle = "",
  initialDailyFocusGoalMinutes = null,
  initialTimeZone = null,
  initialIsPremium = false,
}: FocusContainerProps) {
  const t = useTranslations("focus.container");
  const { isGamified } = useExperienceMode();
  const router = useRouter();
  const isPremium = useResolvedIsPremium(initialIsPremium);
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const effectiveTimeZone = storeTimeZone ?? initialTimeZone;
  const isCompactFocusLayout = useMediaQuery("(max-width: 1279px)", false);
  useIdlePreload(preloadFocusContainerModalChunks);

  const [focusableTasks, setFocusableTasks] = useState<FocusableTaskItem[]>(
    initialFocusableTasks,
  );

  useEffect(() => {
    setFocusableTasks(initialFocusableTasks);
  }, [initialFocusableTasks]);

  // Na virada do dia, zera `todayFocusMinutes` das tarefas focáveis para não exibir foco de ontem em Diárias
  useMidnightRollover(effectiveTimeZone, () => {
    setFocusableTasks((prev) =>
      prev.some((task) => (task.todayFocusMinutes ?? 0) > 0)
        ? prev.map((task) =>
            (task.todayFocusMinutes ?? 0) > 0
              ? { ...task, todayFocusMinutes: 0 }
              : task,
          )
        : prev,
    );
  });

  // Caso tenha ocorrido reordenação/movimentação via `/api/tasks/move`, aguarda o PUT em voo
  // e atualiza a lista de tarefas focáveis ao retornar para `/focus` dentro da janela de Router Cache.
  useBoardStaleRefresh({ scope: "focus" });

  const handleTaskCompletedFromFocus = useCallback((taskId: string) => {
    setFocusableTasks((prev) => prev.filter((task) => task.id !== taskId));
  }, []);

  const handleTaskFocusRecordedFromFocus = useCallback(
    (
      taskId: string,
      durationMinutes: number,
      cycles: number,
      todayDurationMinutes?: number,
      activityId?: string,
    ) => {
      if (
        durationMinutes === 0 &&
        cycles === 0 &&
        (todayDurationMinutes ?? 0) === 0 &&
        !activityId
      ) {
        return;
      }
      const effectiveTodayDelta =
        todayDurationMinutes !== undefined
          ? todayDurationMinutes
          : durationMinutes;
      const recordedAtIso = activityId ? new Date().toISOString() : undefined;
      setFocusableTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? {
                ...task,
                totalFocusMinutes: Math.max(
                  0,
                  (task.totalFocusMinutes ?? 0) + durationMinutes,
                ),
                todayFocusMinutes: Math.max(
                  0,
                  (task.todayFocusMinutes ?? 0) + effectiveTodayDelta,
                ),
                focusCyclesCount: Math.max(
                  0,
                  (task.focusCyclesCount ?? 0) + cycles,
                ),
                ...(activityId && recordedAtIso
                  ? {
                      lastFocusActivityId: activityId,
                      lastFocusedAt: recordedAtIso,
                      recentFocusedAtByActivityId: {
                        ...task.recentFocusedAtByActivityId,
                        [activityId]: recordedAtIso,
                      },
                    }
                  : {}),
              }
            : task,
        ),
      );
    },
    [],
  );

  useFocusTaskSync({
    onTaskCompleted: handleTaskCompletedFromFocus,
    onFocusRecorded: handleTaskFocusRecordedFromFocus,
  });

  // Filtro explícito de métricas da sidebar direita (desacoplado da seleção de alvo no palco)
  const [filterActivityId, setFilterActivityId] = useState<string | null>(
    () => {
      if (!initialSelectedActivityId) return null;
      const actIndex = initialActivities.findIndex(
        (a) => a.id === initialSelectedActivityId,
      );
      if (actIndex === -1) return null;
      return initialSelectedActivityId;
    },
  );

  // Aba mobile ativa (< xl): "timer" para Timer & Sessão, "metrics" para Métricas & Histórico
  const [mobileTab, setMobileTab] = useState<MobileTab>(() =>
    initialSearchQuery.trim() || initialQueueItemId?.trim()
      ? "metrics"
      : "timer",
  );
  const prevInitialSearchQueryRef = useRef(initialSearchQuery);
  useEffect(() => {
    if (prevInitialSearchQueryRef.current === initialSearchQuery) return;
    prevInitialSearchQueryRef.current = initialSearchQuery;
    if (initialSearchQuery.trim()) {
      setMobileTab("metrics");
    }
  }, [initialSearchQuery]);
  const prevInitialQueueItemIdRef = useRef(initialQueueItemId);
  useEffect(() => {
    if (prevInitialQueueItemIdRef.current === initialQueueItemId) return;
    prevInitialQueueItemIdRef.current = initialQueueItemId;
    if (initialQueueItemId?.trim()) {
      setMobileTab("metrics");
    }
  }, [initialQueueItemId]);

  const { setItemRef: setMobileTabRef, handleKeyDown: handleMobileTabKeyDown } =
    useRovingTabIndex<MobileTab>({
      items: MOBILE_TABS,
      activeKey: mobileTab,
      onActivate: setMobileTab,
    });

  // Estatísticas do dia espelhadas da seção streamed da sidebar para o Palco e Cards
  const [syncedStats, setSyncedStats] = useState<SyncedTodayStats>({
    isLoaded: false,
    todayProductiveMinutes: 0,
    todayRewardableMinutes: 0,
    todaySessionsCount: null,
    todayAverageMinutes: null,
    activeStreakDays: null,
    todayDurationByActivityId: EMPTY_DURATION_MAP,
  });
  const allRecordsRef = useRef<FocusRecord[]>(EMPTY_RECORDS);
  const [manualModalRecords, setManualModalRecords] =
    useState<FocusRecord[]>(EMPTY_RECORDS);
  const mutationBridgeRef = useRef<RecordsMutationBridge>({
    onRecordUpdated: () => {},
    onActivityDeleted: () => {},
  });

  const handleSyncTodayStats = useCallback((stats: SyncedTodayStats) => {
    setSyncedStats((prev) => {
      if (
        prev.isLoaded === stats.isLoaded &&
        prev.todayProductiveMinutes === stats.todayProductiveMinutes &&
        prev.todayRewardableMinutes === stats.todayRewardableMinutes &&
        prev.todaySessionsCount === stats.todaySessionsCount &&
        prev.todayAverageMinutes === stats.todayAverageMinutes &&
        prev.activeStreakDays === stats.activeStreakDays &&
        areDurationMapsEqual(
          prev.todayDurationByActivityId,
          stats.todayDurationByActivityId,
        )
      ) {
        return prev;
      }
      return stats;
    });
  }, []);

  const globalWelcomeStats = useMemo(
    () => ({
      isLoaded: syncedStats.isLoaded,
      todayProductiveMinutes: syncedStats.todayProductiveMinutes,
      todayRewardableMinutes: syncedStats.todayRewardableMinutes,
      todaySessionsCount: syncedStats.todaySessionsCount,
      todayAverageMinutes: syncedStats.todayAverageMinutes,
      activeStreakDays: syncedStats.activeStreakDays,
    }),
    [
      syncedStats.isLoaded,
      syncedStats.todayProductiveMinutes,
      syncedStats.todayRewardableMinutes,
      syncedStats.todaySessionsCount,
      syncedStats.todayAverageMinutes,
      syncedStats.activeStreakDays,
    ],
  );

  const handleNavigateToMetrics = useCallback(() => {
    setMobileTab("metrics");
  }, []);

  const handleRecordUpdated = useCallback((updated: FocusRecord) => {
    mutationBridgeRef.current.onRecordUpdated(updated);
  }, []);

  const handleActivityDeleted = useCallback(
    (activityId: string, deleteHistory: boolean) => {
      mutationBridgeRef.current.onActivityDeleted(activityId, deleteHistory);
    },
    [],
  );

  // Modal centralizado de registro manual e edição
  const [manualRecordModalOpen, setManualRecordModalOpen] = useState(false);
  const [editingFocusRecord, setEditingFocusRecord] =
    useState<FocusRecord | null>(null);
  const [manualInitialActivityId, setManualInitialActivityId] = useState<
    string | undefined
  >();
  const [manualInitialItemId, setManualInitialItemId] = useState<
    string | undefined
  >();

  const clearSelectedBackpackItemRef = useRef<() => void>(() => {});

  const handleSessionSaved = useCallback(() => {
    const currentTarget = useFocusTimerStore.getState().target;
    const savedActivityId =
      currentTarget?.type === "activity" ? currentTarget.id : null;
    setFilterActivityId((prev) => {
      if (prev && prev !== savedActivityId) {
        removeBrowserQueryParam("activityId");
        return null;
      }
      return prev;
    });
    clearSelectedBackpackItemRef.current();
  }, []);

  // Fatia enxuta do timer (protegida contra mismatch de hidratação SSR)
  const timer = useFocusContainerTimerSlice({
    onSessionSaved: handleSessionSaved,
  });

  const targetController = useFocusTargetController({
    initialActivities,
    initialBackpackItems,
    focusableTasks,
    initialSelectedActivityId,
    initialSelectedItemId,
    isPremium,
    isGamified,
    timer,
    filterActivityId,
    setFilterActivityId,
  });

  useEffect(() => {
    clearSelectedBackpackItemRef.current = () => {
      targetController.setSelectedBackpackItemId(null);
    };
  }, [targetController.setSelectedBackpackItemId]);

  const handleOpenManualRecordModal = useCallback(
    (params?: { activityId?: string; itemId?: string }) => {
      setManualModalRecords(allRecordsRef.current);
      setEditingFocusRecord(null);
      setManualInitialActivityId(
        params?.activityId ?? filterActivityId ?? undefined,
      );
      setManualInitialItemId(params?.itemId);
      setManualRecordModalOpen(true);
    },
    [filterActivityId],
  );

  const handleOpenEditRecordModal = useCallback((record: FocusRecord) => {
    if (record.inventoryItemId && record.itemStatus === "DISCARDED") {
      return;
    }
    setManualModalRecords(allRecordsRef.current);
    setManualInitialActivityId(undefined);
    setManualInitialItemId(undefined);
    setEditingFocusRecord(record);
    setManualRecordModalOpen(true);
  }, []);

  const firstAvailableBackpackItemId = useMemo(
    () =>
      initialBackpackItems.find(
        (item) => !isBackpackItemTimeDepleted(item.remainingSeconds),
      )?.inventoryItemId,
    [initialBackpackItems],
  );

  const handleAddRecordSidebar = useCallback(
    (scope?: FocusRecordsScope) => {
      if (scope === "INVENTORY" && firstAvailableBackpackItemId) {
        handleOpenManualRecordModal({ itemId: firstAvailableBackpackItemId });
        return;
      }
      handleOpenManualRecordModal();
    },
    [firstAvailableBackpackItemId, handleOpenManualRecordModal],
  );

  const handleOpenHistoryOptions = useCallback(
    (scope: FocusRecordsScope = "ALL") => {
      router.push(
        scope === "INVENTORY" ? "/history?tab=BACKPACK" : "/history?tab=FOCUS",
      );
    },
    [router],
  );

  const { handleToggleActivityFilter } = targetController;

  const handleClearSelectedActivity = useCallback(() => {
    handleToggleActivityFilter(null);
  }, [handleToggleActivityFilter]);

  const sidebarVisibilityClass = useMemo(
    () =>
      mobileTab === "metrics"
        ? "flex flex-1 w-full xl:flex-none xl:w-auto"
        : "hidden xl:flex",
    [mobileTab],
  );

  return (
    <div className="flex flex-col xl:flex-row h-full w-full overflow-hidden">
      {/* Abas Mobile (< xl) */}
      <div className="xl:hidden flex items-center justify-center p-2.5 bg-surface/65 dark:bg-popover/45 border-b border-neutral-700/75 dark:border-white/9 shrink-0 z-20">
        <div
          role="tablist"
          aria-label={t("tabs.ariaLabel")}
          onKeyDown={handleMobileTabKeyDown}
          className={cn(APP_SEGMENT_CONTAINER, "w-full max-w-sm")}
        >
          <button
            ref={setMobileTabRef("timer")}
            id="focus-mobile-tab-timer"
            type="button"
            role="tab"
            aria-selected={mobileTab === "timer"}
            aria-controls="focus-mobile-panel-timer"
            tabIndex={mobileTab === "timer" ? 0 : -1}
            onClick={() => setMobileTab("timer")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 min-h-9 py-1.5 px-3 rounded-md text-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
              mobileTab === "timer" ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
            )}
          >
            <Timer size={14} aria-hidden="true" />
            <span>{t("tabs.timer")}</span>
            {timer.isActive && (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full motion-safe:animate-pulse shrink-0",
                    mobileTab === "timer"
                      ? "bg-on-primary"
                      : isGamified
                        ? "bg-amber-500 dark:bg-gold"
                        : "bg-info",
                  )}
                />
                <MobileTabLiveTimeBadge isActiveTab={mobileTab === "timer"} />
              </>
            )}
          </button>
          <button
            ref={setMobileTabRef("metrics")}
            id="focus-mobile-tab-metrics"
            type="button"
            role="tab"
            aria-selected={mobileTab === "metrics"}
            aria-controls="focus-mobile-panel-metrics"
            tabIndex={mobileTab === "metrics" ? 0 : -1}
            onClick={() => setMobileTab("metrics")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 min-h-9 py-1.5 px-3 rounded-md text-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
              mobileTab === "metrics"
                ? APP_SEGMENT_ACTIVE
                : APP_SEGMENT_INACTIVE,
            )}
          >
            <BarChart2 size={14} aria-hidden="true" />
            <span>{t("tabs.metrics")}</span>
          </button>
        </div>
      </div>

      {/* Área Central Principal (renderizada imediatamente sem aguardar histórico/resumo) */}
      <div
        id="focus-mobile-panel-timer"
        {...(isCompactFocusLayout
          ? {
              role: "tabpanel" as const,
              "aria-labelledby": "focus-mobile-tab-timer",
            }
          : {})}
        className={cn(
          "flex-1 min-h-0 min-w-0 h-full",
          mobileTab === "timer"
            ? "flex flex-col"
            : "hidden xl:flex xl:flex-col",
        )}
      >
        <FocusMain
          activities={initialActivities}
          backpackItems={initialBackpackItems}
          focusableTasks={focusableTasks}
          columnOptions={initialColumnOptions}
          dailyFocusGoalMinutes={initialDailyFocusGoalMinutes}
          globalStats={globalWelcomeStats}
          todayRewardableMinutes={syncedStats.todayRewardableMinutes}
          todayDurationByActivityId={syncedStats.todayDurationByActivityId}
          isPremium={isPremium}
          selectedActivityId={filterActivityId}
          selectedBackpackItemId={targetController.selectedBackpackItemId}
          onSelectActivity={targetController.handleSelectActivityStage}
          onToggleActivityFilter={targetController.handleToggleActivityFilter}
          onSelectBackpackItem={targetController.handleSelectBackpackItem}
          onStartFocusActivity={targetController.handleStartFocusActivity}
          onStartFocusItem={targetController.handleStartFocusItem}
          onStartFocusTask={targetController.handleStartFocusTask}
          onSwitchLinkedTask={targetController.handleSwitchLinkedTask}
          onNavigateToMetrics={handleNavigateToMetrics}
          onChangeMode={targetController.handleChangeMode}
          onOpenManualRecord={handleOpenManualRecordModal}
          onActivityDeleted={handleActivityDeleted}
          initialCreateActivity={initialCreateActivity}
          initialLinkActivity={initialLinkActivity}
          initialFromSource={initialFromSource}
        />
      </div>

      {/* Sidebar Direita com Streaming via Suspense */}
      <div
        id="focus-mobile-panel-metrics"
        {...(isCompactFocusLayout
          ? {
              role: "tabpanel" as const,
              "aria-labelledby": "focus-mobile-tab-metrics",
            }
          : {})}
        className={cn("min-h-0 h-full", sidebarVisibilityClass)}
      >
        <Suspense
          fallback={
            <FocusSidebarRightSkeleton className="flex flex-1 w-full xl:flex-none" />
          }
        >
          <FocusSidebarStreamSection
            historyBundlePromise={historyBundlePromise}
            initialActivities={initialActivities}
            initialAllInventoryItems={initialAllInventoryItems}
            initialDailyFocusGoalMinutes={initialDailyFocusGoalMinutes}
            initialTimeZone={initialTimeZone}
            initialRecordsScope={initialRecordsScope}
            initialSearchQuery={initialSearchQuery}
            initialQueueItemId={initialQueueItemId}
            initialQueueItemTitle={initialQueueItemTitle}
            filterActivityId={filterActivityId}
            hasAvailableBackpackItems={Boolean(firstAvailableBackpackItemId)}
            className="flex flex-1 w-full xl:flex-none"
            onAddRecord={handleAddRecordSidebar}
            onOptionsClick={handleOpenHistoryOptions}
            onEditRecord={handleOpenEditRecordModal}
            onSelectActivity={handleToggleActivityFilter}
            onClearSelectedActivity={handleClearSelectedActivity}
            onSyncTodayStats={handleSyncTodayStats}
            allRecordsRef={allRecordsRef}
            mutationBridgeRef={mutationBridgeRef}
          />
        </Suspense>
      </div>

      {/* Modal Centralizado de Inserção / Edição de Registro Manual */}
      {manualRecordModalOpen && (
        <FocusManualRecordModal
          isOpen={manualRecordModalOpen}
          onClose={() => {
            setManualRecordModalOpen(false);
            setEditingFocusRecord(null);
            setManualInitialActivityId(undefined);
            setManualInitialItemId(undefined);
          }}
          activities={initialActivities}
          backpackItems={initialBackpackItems}
          allInventoryItems={initialAllInventoryItems}
          focusableTasks={focusableTasks}
          records={manualModalRecords}
          editingRecord={editingFocusRecord}
          initialActivityId={manualInitialActivityId}
          initialItemId={manualInitialItemId}
          onRecordUpdated={handleRecordUpdated}
        />
      )}

      {/* Modal para Confirmação de Troca de Sessão Ativa */}
      {targetController.pendingSwitchTarget !== null && (
        <SwitchFocusTargetModal
          isOpen={targetController.pendingSwitchTarget !== null}
          onClose={() => targetController.setPendingSwitchTarget(null)}
          currentName={timer.target?.name || t("fallbacks.currentSession")}
          newTargetName={
            targetController.pendingSwitchTarget?.type === "activity"
              ? targetController.pendingSwitchTarget.activity?.name ||
                t("fallbacks.newActivity")
              : targetController.pendingSwitchTarget?.type === "item"
                ? targetController.pendingSwitchTarget.item?.rewardName ||
                  t("fallbacks.focusItem")
                : targetController.pendingSwitchTarget?.task?.title ||
                  t("fallbacks.currentSession")
          }
          isCurrentInventory={timer.target?.type === "inventory"}
          isCurrentTask={timer.target?.type === "task"}
          isNewInventory={targetController.pendingSwitchTarget?.type === "item"}
          isNewTask={targetController.pendingSwitchTarget?.type === "task"}
          onTransfer={targetController.handleTransferTarget}
          onSaveAndStartNew={targetController.handleSaveAndStartNew}
          onDiscardAndStartNew={targetController.handleDiscardAndStartNew}
        />
      )}
    </div>
  );
}
