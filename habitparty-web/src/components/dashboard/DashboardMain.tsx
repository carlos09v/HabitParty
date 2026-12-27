"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DashboardDailyBriefing } from "@/components/dashboard/DashboardDailyBriefing";
import { DashboardListSummary } from "@/components/dashboard/DashboardListSummary";
import { DashboardOnboardingGuide } from "@/components/dashboard/DashboardOnboardingGuide";
import { useDashboardSharedData } from "@/components/dashboard/DashboardSharedDataProvider";
import { DashboardTasksPanel } from "@/components/dashboard/DashboardTasksPanel";
import { MAX_COLUMNS_PREMIUM, MAX_VISIBLE_COLUMNS } from "@/constants/routine";
import { useBoardStaleRefresh } from "@/hooks/useBoardStaleRefresh";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useMergedOptimisticTransactions } from "@/hooks/useMergedOptimisticTransactions";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useIsSameStoreUser } from "@/hooks/useResolvedUser";
import { useSyncWorkspaceSwitchReset } from "@/hooks/useSyncWorkspaceSwitchReset";
import { useDashboardFilterStore } from "@/store/dashboardFilterStore";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  DashboardColumnOption,
  DashboardFocusRecordSummary,
  DashboardMainProps,
  DashboardTransactionSummary,
  DashboardWorkspaceOption,
} from "@/types/dashboard";
import type { FocusActivity } from "@/types/focus";
import type { Task } from "@/types/task";
import { getTodayDateString } from "@/utils";
import {
  getFirstName,
  hasCompletedTaskInTransactionsToday,
} from "@/utils/dashboardMetrics";
import { scrollToDashboardTasksPanel } from "@/utils/dashboardScroll";
import {
  buildReadOnlySets,
  isTaskInReadOnlyScope,
  resetTaskOnMidnightRollover,
} from "@/utils/taskMapper";
import {
  replaceUrlSearchParams,
  setActiveWorkspaceCookie,
} from "@/utils/urlParams";

const EMPTY_TASKS: Task[] = [];
const EMPTY_WORKSPACES: DashboardWorkspaceOption[] = [];
const EMPTY_COLUMNS: DashboardColumnOption[] = [];
const EMPTY_TRANSACTIONS: DashboardTransactionSummary[] = [];
const EMPTY_FOCUS_ACTIVITIES: FocusActivity[] = [];
const EMPTY_FOCUS_RECORDS: DashboardFocusRecordSummary[] = [];

/**
 * Painel Principal do Dashboard (Escopo Global Multi-Ambiente).
 * - Trocar workspace no WorkspaceSwitcher atualiza instantaneamente `DashboardListSummary`
 *   em 0ms a partir de `allColumnsState` em memória (sem RouteLoading em tela cheia).
 * - Computa `readOnlySets` uma única vez e compartilha com Briefing, TasksPanel e TaskTable.
 */
export function DashboardMain({
  workspaces = EMPTY_WORKSPACES,
  activeWorkspaceId,
  initialAllColumns = EMPTY_COLUMNS,
  initialVisibleColumnIds,
  user = null,
  timeZone,
  debtAlertSlot,
}: DashboardMainProps) {
  const sharedData = useDashboardSharedData();
  const initialTasks = sharedData?.initialTasks ?? EMPTY_TASKS;
  const transactions = sharedData?.transactions ?? EMPTY_TRANSACTIONS;
  const focusActivities = sharedData?.focusActivities ?? EMPTY_FOCUS_ACTIVITIES;
  const focusRecords = sharedData?.focusRecords ?? EMPTY_FOCUS_RECORDS;

  const t = useTranslations("dashboard.dailyBriefing");
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const tasksRef = useLatestRef(tasks);
  const [allColumnsState, setAllColumnsState] =
    useState<DashboardColumnOption[]>(initialAllColumns);

  const searchParams = useSearchParams();

  // Caso tenha ocorrido reordenação via `/api/tasks/move` na tela de Tasks dentro da janela
  // de cache do cliente, aguarda o PUT em voo e sincroniza o Dashboard uma única vez.
  useBoardStaleRefresh({ scope: "dashboard" });

  // Hidrata preferências persistidas do Dashboard pós-montagem (evita divergência SSR/CSR)
  const hydrateDashboardPreferences = useDashboardFilterStore(
    (s) => s.hydratePreferences,
  );
  useEffect(() => {
    hydrateDashboardPreferences();
  }, [hydrateDashboardPreferences]);
  const urlWorkspaceId = searchParams.get("workspaceId") || undefined;
  const storeActiveWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const [syncedUrlWorkspaceId, setSyncedUrlWorkspaceId] = useState<
    string | undefined
  >(undefined);

  const validUrlWorkspaceId = useMemo(
    () =>
      urlWorkspaceId && workspaces.some((w) => w.id === urlWorkspaceId)
        ? urlWorkspaceId
        : undefined,
    [urlWorkspaceId, workspaces],
  );

  const validServerWorkspaceId = useMemo(
    () =>
      activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId)
        ? activeWorkspaceId
        : undefined,
    [activeWorkspaceId, workspaces],
  );

  const validStoreWorkspaceId = useMemo(
    () =>
      storeActiveWorkspaceId &&
      workspaces.some((w) => w.id === storeActiveWorkspaceId)
        ? storeActiveWorkspaceId
        : undefined,
    [storeActiveWorkspaceId, workspaces],
  );

  const effectiveWorkspaceId = useMemo(() => {
    if (validUrlWorkspaceId && syncedUrlWorkspaceId !== validUrlWorkspaceId) {
      return validUrlWorkspaceId;
    }
    if (validStoreWorkspaceId) {
      return validStoreWorkspaceId;
    }
    return validUrlWorkspaceId ?? validServerWorkspaceId ?? activeWorkspaceId;
  }, [
    validUrlWorkspaceId,
    syncedUrlWorkspaceId,
    validStoreWorkspaceId,
    validServerWorkspaceId,
    activeWorkspaceId,
  ]);

  // Mantém limpeza de isSwitchingWorkspace usando o workspace efetivo (evita spinner travado ao trocar no Dashboard)
  useSyncWorkspaceSwitchReset(effectiveWorkspaceId, workspaces);

  useEffect(() => {
    // Somente `?workspaceId=` explícito na URL pode sobrescrever um ambiente já válido na store;
    // impede que um payload RSC cacheado antigo (sem query param) reverta a escolha do usuário.
    if (validUrlWorkspaceId && syncedUrlWorkspaceId !== validUrlWorkspaceId) {
      setSyncedUrlWorkspaceId(validUrlWorkspaceId);
      if (
        useWorkspaceStore.getState().activeWorkspaceId !== validUrlWorkspaceId
      ) {
        useWorkspaceStore.getState().setActiveWorkspaceId(validUrlWorkspaceId);
      }
      setActiveWorkspaceCookie(validUrlWorkspaceId);
      return;
    }

    if (!validStoreWorkspaceId && validServerWorkspaceId) {
      if (
        useWorkspaceStore.getState().activeWorkspaceId !==
        validServerWorkspaceId
      ) {
        useWorkspaceStore
          .getState()
          .setActiveWorkspaceId(validServerWorkspaceId);
      }
    }
  }, [
    validUrlWorkspaceId,
    syncedUrlWorkspaceId,
    validStoreWorkspaceId,
    validServerWorkspaceId,
  ]);

  const isSameStoreUser = useIsSameStoreUser(user?.id);
  const storeUserTimezone = useUserStore((s) => s.user?.timezone);
  const syncTodayStreakMetrics = useUserStore((s) => s.syncTodayStreakMetrics);
  const userTimezone = isSameStoreUser
    ? (storeUserTimezone ?? user?.timezone ?? timeZone)
    : (user?.timezone ?? timeZone ?? storeUserTimezone);

  useEffect(() => {
    const quotaTask = initialTasks.find(
      (t) => typeof t.hardcoreBonusQuotaUsedToday === "number",
    );
    if (
      quotaTask &&
      typeof quotaTask.hardcoreBonusQuotaUsedToday === "number"
    ) {
      useOptimisticDashboardStore.getState().setHardcoreBonusQuota({
        usedToday: quotaTask.hardcoreBonusQuotaUsedToday,
        limit: quotaTask.hardcoreBonusQuotaLimit,
        dateKey: getTodayDateString(new Date(), userTimezone),
      });
    }
  }, [initialTasks, userTimezone]);

  useMidnightRollover(userTimezone, () => {
    useOptimisticDashboardStore
      .getState()
      .resetHardcoreBonusQuotaForNewDay(
        getTodayDateString(new Date(), userTimezone),
      );
    setTasks((prev) =>
      prev.map((task) => resetTaskOnMidnightRollover(task, userTimezone)),
    );
  });

  useEffect(() => {
    setTasks((prev) => {
      const optState = useOptimisticDashboardStore.getState();
      const deletedSet = new Set(optState.deletedTaskIds);
      const inFlightSet = new Set(optState.inFlightTaskIds);
      const initialTaskIds = new Set(initialTasks.map((item) => item.id));
      const pendingTempTasks = prev.filter(
        (item) =>
          item.id.startsWith("temp-") &&
          !deletedSet.has(item.id) &&
          !initialTaskIds.has(item.id),
      );

      if (
        inFlightSet.size === 0 &&
        deletedSet.size === 0 &&
        pendingTempTasks.length === 0
      ) {
        return initialTasks;
      }

      const prevById = new Map(prev.map((item) => [item.id, item]));
      const reconciledServerTasks = initialTasks
        .filter((item) => !deletedSet.has(item.id))
        .map((item) =>
          inFlightSet.has(item.id) ? (prevById.get(item.id) ?? item) : item,
        );

      return pendingTempTasks.length > 0
        ? [...pendingTempTasks, ...reconciledServerTasks]
        : reconciledServerTasks;
    });
  }, [initialTasks]);

  useEffect(() => {
    setAllColumnsState(initialAllColumns);
  }, [initialAllColumns]);

  const streakRevertedDate = useOptimisticDashboardStore(
    (s) => s.streakRevertedDate,
  );
  const clearOptimisticDashboard = useOptimisticDashboardStore((s) => s.clear);
  const prevTransactionsRef = useRef(transactions);
  const userTimezoneRef = useLatestRef(userTimezone);

  // Limpa transações/deltas otimistas somente quando chegam novas transações do servidor (não na hidratação do fuso)
  useIsomorphicLayoutEffect(() => {
    if (prevTransactionsRef.current === transactions) return;
    prevTransactionsRef.current = transactions;
    const optState = useOptimisticDashboardStore.getState();
    const tz = userTimezoneRef.current;
    const todayIso = getTodayDateString(new Date(), tz);
    const serverStillShowsTodayCompletion =
      optState.streakRevertedDate === todayIso &&
      hasCompletedTaskInTransactionsToday(transactions, new Date(), tz);
    clearOptimisticDashboard({
      preserveInFlight: true,
      preserveStreakReverted: serverStillShowsTodayCompletion,
    });
  }, [transactions, clearOptimisticDashboard, userTimezoneRef]);

  useEffect(() => {
    return () => {
      clearOptimisticDashboard({
        preserveInFlight: true,
        preserveStreakReverted: true,
      });
    };
  }, [clearOptimisticDashboard]);

  const mergedTransactions = useMergedOptimisticTransactions(transactions);

  useEffect(() => {
    const todayIso = getTodayDateString(new Date(), userTimezone);
    if (streakRevertedDate === todayIso) return;
    if (
      hasCompletedTaskInTransactionsToday(
        mergedTransactions,
        new Date(),
        userTimezone,
      )
    ) {
      const userState = useUserStore.getState();
      const todayFocusMinutes =
        userState.todayMetricsDate === todayIso
          ? userState.todayFocusMinutes
          : 0;
      syncTodayStreakMetrics(todayIso, true, todayFocusMinutes);
    }
  }, [
    mergedTransactions,
    syncTodayStreakMetrics,
    streakRevertedDate,
    userTimezone,
  ]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === effectiveWorkspaceId),
    [workspaces, effectiveWorkspaceId],
  );
  const activeWorkspaceName = activeWorkspace?.name ?? "";
  const isActiveWorkspaceReadOnly = Boolean(activeWorkspace?.isReadOnly);

  const activeWorkspaceColumns = useMemo(
    () =>
      allColumnsState.filter((col) => col.workspaceId === effectiveWorkspaceId),
    [allColumnsState, effectiveWorkspaceId],
  );

  const setActiveWorkspaceColumns: React.Dispatch<
    React.SetStateAction<DashboardColumnOption[]>
  > = useCallback(
    (updater) => {
      setAllColumnsState((prevAll) => {
        const currentActive = prevAll.filter(
          (col) => col.workspaceId === effectiveWorkspaceId,
        );
        const nextActive =
          typeof updater === "function" ? updater(currentActive) : updater;
        const normalizedActive = nextActive.map((col) => ({
          ...col,
          workspaceId: col.workspaceId ?? effectiveWorkspaceId,
          workspaceName: col.workspaceName ?? activeWorkspaceName,
          isReadOnly: col.isReadOnly ?? isActiveWorkspaceReadOnly,
        }));
        const firstActiveIdx = prevAll.findIndex(
          (col) => col.workspaceId === effectiveWorkspaceId,
        );
        if (firstActiveIdx === -1) {
          return [...prevAll, ...normalizedActive];
        }
        const before = prevAll
          .slice(0, firstActiveIdx)
          .filter((col) => col.workspaceId !== effectiveWorkspaceId);
        const after = prevAll
          .slice(firstActiveIdx)
          .filter((col) => col.workspaceId !== effectiveWorkspaceId);
        return [...before, ...normalizedActive, ...after];
      });
    },
    [effectiveWorkspaceId, activeWorkspaceName, isActiveWorkspaceReadOnly],
  );

  const activeFilteredColumnId = useDashboardFilterStore(
    (s) => s.advancedFilters.columnId,
  );
  const setAdvancedFilters = useDashboardFilterStore(
    (s) => s.setAdvancedFilters,
  );

  const handleColumnDeleted = useCallback(
    (deletedColumnId: string) => {
      const focusStore = useFocusTimerStore.getState();
      const optimisticStore = useOptimisticDashboardStore.getState();
      for (const task of tasksRef.current) {
        if (task.columnId === deletedColumnId) {
          focusStore.handleExternalTaskRemovedOrCompleted(task.id);
          optimisticStore.markTaskDeleted(task.id);
        }
      }
      setTasks((prev) =>
        prev.filter((task) => task.columnId !== deletedColumnId),
      );
      setAdvancedFilters((prev) =>
        prev.columnId === deletedColumnId ? { ...prev, columnId: "all" } : prev,
      );
    },
    [setAdvancedFilters, tasksRef],
  );

  const [createColumnTrigger, setCreateColumnTrigger] = useState(0);
  const urlRecoverStreak = searchParams.get("recoverStreak") === "1";
  const [openRecoveryTrigger, setOpenRecoveryTrigger] = useState(0);

  useEffect(() => {
    if (!urlRecoverStreak) return;
    setOpenRecoveryTrigger((prev) => prev + 1);
    replaceUrlSearchParams((params) => {
      params.delete("recoverStreak");
    });
  }, [urlRecoverStreak]);

  const handleColumnMoved = useCallback(
    (
      columnId: string,
      targetWorkspaceId: string,
      targetWorkspaceName: string,
    ) => {
      const targetIsReadOnly = Boolean(
        workspaces.find((ws) => ws.id === targetWorkspaceId)?.isReadOnly,
      );

      setAllColumnsState((prev) =>
        prev.map((col) =>
          col.id === columnId
            ? {
                ...col,
                workspaceId: targetWorkspaceId,
                workspaceName: targetWorkspaceName,
                isReadOnly: targetIsReadOnly,
              }
            : col,
        ),
      );

      setTasks((prev) =>
        prev.map((task) =>
          task.columnId === columnId
            ? {
                ...task,
                workspaceId: targetWorkspaceId,
                workspaceName: targetWorkspaceName,
              }
            : task,
        ),
      );
    },
    [workspaces],
  );

  const columnFilterOriginWorkspaceRef = useRef<{
    columnId: string;
    previousWorkspaceId: string;
    appliedWorkspaceId: string;
  } | null>(null);

  const handleFilterByColumn = useCallback(
    (columnId: string, workspaceId?: string) => {
      setAdvancedFilters((prev) => {
        const isSame = prev.columnId === columnId;
        if (isSame) {
          const origin = columnFilterOriginWorkspaceRef.current;
          const shouldRestoreWorkspace =
            origin !== null &&
            origin.columnId === columnId &&
            prev.workspaceId === origin.appliedWorkspaceId;
          columnFilterOriginWorkspaceRef.current = null;
          return {
            ...prev,
            workspaceId: shouldRestoreWorkspace
              ? origin.previousWorkspaceId
              : prev.workspaceId,
            columnId: "all",
          };
        }

        const nextWorkspaceId = workspaceId || prev.workspaceId;
        if (workspaceId && workspaceId !== prev.workspaceId) {
          columnFilterOriginWorkspaceRef.current = {
            columnId,
            previousWorkspaceId: prev.workspaceId,
            appliedWorkspaceId: nextWorkspaceId,
          };
        } else {
          columnFilterOriginWorkspaceRef.current = null;
        }
        return {
          ...prev,
          workspaceId: nextWorkspaceId,
          columnId,
        };
      });
      scrollToDashboardTasksPanel();
    },
    [setAdvancedFilters],
  );

  const isPremium = user?.isPremium ?? false;
  const maxColumns = isPremium ? MAX_COLUMNS_PREMIUM : MAX_VISIBLE_COLUMNS;
  const { isGamified } = useExperienceMode();

  // Reaproveita readOnlySets pré-computados pelo provider enquanto allColumnsState não mutou localmente
  const computedReadOnlySets = useMemo(() => {
    if (sharedData && allColumnsState === sharedData.allColumns) {
      return {
        readOnlyWorkspaceIds: sharedData.readOnlyWorkspaceIds,
        readOnlyColumnIds: sharedData.readOnlyColumnIds,
      };
    }
    return buildReadOnlySets(workspaces, allColumnsState);
  }, [sharedData, workspaces, allColumnsState]);
  const { readOnlyWorkspaceIds, readOnlyColumnIds } = computedReadOnlySets;

  const defaultWritableColumnId = useMemo(
    () =>
      activeWorkspaceColumns.find((col) => !col.isReadOnly && col.id)?.id ||
      allColumnsState.find((col) => !col.isReadOnly && col.id)?.id ||
      activeWorkspaceColumns[0]?.id,
    [activeWorkspaceColumns, allColumnsState],
  );

  const hasWritableColumns = useMemo(
    () =>
      allColumnsState.some((col) => col.id && !readOnlyColumnIds.has(col.id)),
    [allColumnsState, readOnlyColumnIds],
  );

  const briefingTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !isTaskInReadOnlyScope(task, readOnlyWorkspaceIds, readOnlyColumnIds),
      ),
    [tasks, readOnlyWorkspaceIds, readOnlyColumnIds],
  );

  const defaultName = isGamified
    ? t("defaultNameGamified")
    : t("defaultNameProductivity");
  const firstName = getFirstName(user?.fullName, user?.username, defaultName);

  const handleCreateFirstColumn = useCallback(() => {
    setCreateColumnTrigger((n) => n + 1);
  }, []);

  return (
    <div className="@container flex-1 min-w-0 flex flex-col overflow-y-auto custom-scrollbar transition-[padding,gap] duration-200 p-3.5 sm:p-4 md:px-5 md:py-3.5 pb-24 xl:pb-3.5 gap-3 sm:gap-3.5">
      {/* Resumo Diário do Jogador (HUD com Metas e Foco Hoje) */}
      <DashboardDailyBriefing
        userId={user?.id}
        firstName={firstName}
        streak={user?.currentStreak ?? 0}
        streakRecovery={user?.streakRecovery ?? null}
        tasks={briefingTasks}
        transactions={mergedTransactions}
        focusRecords={focusRecords}
        timezone={userTimezone}
        dailyFocusGoalMinutes={user?.dailyFocusGoalMinutes ?? null}
        userXp={user?.totalXp ?? 0}
        userCoins={user?.currentCoins ?? 0}
        debtAlertSlot={debtAlertSlot}
        openRecoveryTrigger={openRecoveryTrigger}
      />

      {/* Guia leve "Primeiros Passos" para novos usuários (hidratado no SSR, 0 CLS) */}
      <DashboardOnboardingGuide
        user={user}
        tasks={briefingTasks}
        transactions={mergedTransactions}
        focusRecords={focusRecords}
        hasColumns={hasWritableColumns}
        onCreateFirstColumn={handleCreateFirstColumn}
      />

      {/* Seção: Resumo de Listas (atualiza instantaneamente ao trocar workspace) */}
      <DashboardListSummary
        initialVisibleColumnIds={
          effectiveWorkspaceId === activeWorkspaceId
            ? initialVisibleColumnIds
            : undefined
        }
        columns={activeWorkspaceColumns}
        onColumnsChange={setActiveWorkspaceColumns}
        onColumnDeleted={handleColumnDeleted}
        workspaces={workspaces}
        onColumnMoved={handleColumnMoved}
        onFilterByColumn={handleFilterByColumn}
        activeFilteredColumnId={
          activeFilteredColumnId !== "all" ? activeFilteredColumnId : undefined
        }
        createColumnTrigger={createColumnTrigger}
        maxColumns={maxColumns}
        activeWorkspaceId={effectiveWorkspaceId}
        activeWorkspaceName={
          workspaces.length > 1 ? activeWorkspaceName : undefined
        }
        isReadOnly={isActiveWorkspaceReadOnly}
        isPremium={isPremium}
        tasks={tasks}
        focusActivities={focusActivities}
      />

      {/* Seção: Filtros de Tarefas e Tabela com Paginação */}
      <DashboardTasksPanel
        tasks={tasks}
        onTasksChange={setTasks}
        columns={allColumnsState}
        workspaces={workspaces}
        hasColumns={allColumnsState.length > 0}
        hasWritableColumns={hasWritableColumns}
        onCreateFirstColumn={handleCreateFirstColumn}
        defaultColumnId={defaultWritableColumnId}
        isReadOnly={isActiveWorkspaceReadOnly}
        isPremium={isPremium}
        readOnlyWorkspaceIds={readOnlyWorkspaceIds}
        readOnlyColumnIds={readOnlyColumnIds}
        focusActivities={focusActivities}
        timeZone={userTimezone}
      />
    </div>
  );
}
