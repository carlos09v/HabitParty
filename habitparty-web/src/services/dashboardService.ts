import { cacheLife, cacheTag } from "next/cache";
import { getServerAuthToken, serverApi } from "@/api/server";
import { FREE_ACTIVE_WORKSPACE_LIMIT } from "@/constants/routine";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/request";
import {
  fetchUserFocusRecordsPage,
  getFocusInitialRecords,
  getRawFocusActivities,
} from "@/services/focusService";
import { getRawInventoryItems } from "@/services/inventoryService";
import { getRewardsData } from "@/services/rewardService";
import { fetchAllWorkspacesBoards } from "@/services/taskService";
import { getCurrentUser } from "@/services/userService";
import { resolveActiveWorkspace } from "@/services/workspaceService";
import type {
  DashboardColumnOption,
  DashboardFocusRecordSummary,
  DashboardRewardsBridgeSummary,
  DashboardTransactionSummary,
  DashboardUserSummary,
  DashboardWorkspaceOption,
  TransactionHistoryDTO,
} from "@/types/dashboard";
import type { FocusActivity, FocusRecordResponseDTO } from "@/types/focus";
import type { Reward } from "@/types/reward";
import type { Task } from "@/types/task";
import { getUserTimezoneCookie } from "@/utils/cookies";
import { formatDateParts, parseServerDate } from "@/utils/date";
import { calculateWeeklyTaskEarnings } from "@/utils/economy";
import { mapFocusActivities } from "@/utils/focusMapper";
import { isDebtReward } from "@/utils/rewardGrouping";

export interface DashboardCoreData {
  workspaces: DashboardWorkspaceOption[];
  activeWorkspaceId: string;
  initialTasks: Task[];
  initialColumns: DashboardColumnOption[];
  initialAllColumns: DashboardColumnOption[];
  transactions: DashboardTransactionSummary[];
  /** Mantido apenas no servidor para cálculo streamado do EconomyWidget sem re-serializar no cliente. */
  rawTransactions: TransactionHistoryDTO[];
  userBalance: number;
  focusActivities: FocusActivity[];
  focusRecords: DashboardFocusRecordSummary[];
  user: DashboardUserSummary | null;
  timeZone?: string | null;
  locale: AppLocale;
  hasPartialLoadError?: boolean;
}

export interface DashboardEconomyData {
  weeklyEarnings: number;
  weeklySpent: number;
  bars: ReturnType<typeof calculateWeeklyTaskEarnings>["bars"];
  rewardsBridge: DashboardRewardsBridgeSummary;
}

const DASHBOARD_HISTORY_WINDOW_DAYS = 36;
const DASHBOARD_HISTORY_MAX_PAGES = 10;

function getDashboardHistoryFromIso(): string {
  const cutoff = new Date(
    Date.now() - DASHBOARD_HISTORY_WINDOW_DAYS * 86_400_000,
  );
  return formatDateParts(
    cutoff.getUTCFullYear(),
    cutoff.getUTCMonth(),
    cutoff.getUTCDate(),
  );
}

async function fetchDashboardTransactionsCached(): Promise<
  TransactionHistoryDTO[]
> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("transactions");

  const fromDate = getDashboardHistoryFromIso();
  const { data, error } = await serverApi.GET("/transactions", {
    params: {
      query: {
        tab: "ALL",
        from: fromDate,
        page: 0,
        size: 100,
      },
    },
  });

  if (error || !data) {
    throw new Error("DASHBOARD_TRANSACTIONS_FETCH_FAILED");
  }

  const firstPage = data.content || [];
  const totalPages = Math.min(
    data.totalPages ?? 1,
    DASHBOARD_HISTORY_MAX_PAGES,
  );
  if (totalPages <= 1) {
    return firstPage;
  }

  const extraPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) =>
      serverApi
        .GET("/transactions", {
          params: {
            query: {
              tab: "ALL",
              from: fromDate,
              page: idx + 1,
              size: 100,
            },
          },
        })
        .then((res) => res.data?.content || []),
    ),
  );

  const combined = [...firstPage];
  const seenIds = new Set(
    firstPage.map((tx) => tx.id).filter((id): id is string => Boolean(id)),
  );
  for (const pageItems of extraPages) {
    for (const tx of pageItems) {
      if (tx.id && seenIds.has(tx.id)) continue;
      if (tx.id) seenIds.add(tx.id);
      combined.push(tx);
    }
  }
  return combined;
}

async function getDashboardFocusRecords(): Promise<FocusRecordResponseDTO[]> {
  const firstPage = await fetchUserFocusRecordsPage(0, 100, "PRODUCTIVE");
  if (!firstPage) return [];

  const records = [...firstPage.records];
  if (!firstPage.hasMore) {
    return records;
  }

  const cutoffMs = Date.now() - DASHBOARD_HISTORY_WINDOW_DAYS * 86_400_000;
  const seenIds = new Set(
    records.map((rec) => rec.id).filter((id): id is string => Boolean(id)),
  );

  const isOldestBeforeCutoff = (batch: FocusRecordResponseDTO[]): boolean => {
    const oldest = batch[batch.length - 1];
    const rawTs = oldest?.endTime || oldest?.startTime;
    if (!rawTs) return true;
    const parsed = parseServerDate(rawTs);
    return !parsed || parsed.getTime() < cutoffMs;
  };

  if (isOldestBeforeCutoff(firstPage.records)) {
    return records;
  }

  const FOCUS_RECORDS_BATCH_SIZE = 3;
  for (
    let startPage = 1;
    startPage < DASHBOARD_HISTORY_MAX_PAGES;
    startPage += FOCUS_RECORDS_BATCH_SIZE
  ) {
    const pageNumbers: number[] = [];
    for (
      let offset = 0;
      offset < FOCUS_RECORDS_BATCH_SIZE &&
      startPage + offset < DASHBOARD_HISTORY_MAX_PAGES;
      offset += 1
    ) {
      pageNumbers.push(startPage + offset);
    }

    const batchResults = await Promise.all(
      pageNumbers.map((page) =>
        fetchUserFocusRecordsPage(page, 100, "PRODUCTIVE"),
      ),
    );

    let shouldStop = false;
    for (const nextPage of batchResults) {
      if (!nextPage || nextPage.records.length === 0) {
        shouldStop = true;
        break;
      }
      for (const rec of nextPage.records) {
        if (rec.id && seenIds.has(rec.id)) continue;
        if (rec.id) seenIds.add(rec.id);
        records.push(rec);
      }
      if (!nextPage.hasMore || isOldestBeforeCutoff(nextPage.records)) {
        shouldStop = true;
        break;
      }
    }

    if (shouldStop) {
      break;
    }
  }

  return records;
}

async function getDashboardTransactionsWithStatus(): Promise<{
  transactions: TransactionHistoryDTO[];
  error: boolean;
}> {
  const token = await getServerAuthToken();
  if (!token) {
    return { transactions: [], error: false };
  }

  try {
    const transactions = await fetchDashboardTransactionsCached();
    return { transactions, error: false };
  } catch (err) {
    console.error("[DashboardService:getDashboardTransactions]", err);
    return { transactions: [], error: true };
  }
}

export async function getDashboardTransactions(): Promise<
  TransactionHistoryDTO[]
> {
  const { transactions } = await getDashboardTransactionsWithStatus();
  return transactions;
}

/**
 * Busca os dados essenciais (Core) do painel principal do Dashboard sem bloquear
 * o TTFB/LCP com consultas secundárias da barra direita (amigos, recompensas, inventário).
 */
export async function getDashboardCoreData(
  requestedWorkspaceId?: string,
): Promise<DashboardCoreData | null> {
  const [
    allBoards,
    user,
    transactionsResult,
    rawFocusActivities,
    rawFocusRecords,
    locale,
    cookieTimeZone,
  ] = await Promise.all([
    fetchAllWorkspacesBoards(),
    getCurrentUser(),
    getDashboardTransactionsWithStatus(),
    getRawFocusActivities(),
    getDashboardFocusRecords(),
    getRequestLocale(),
    getUserTimezoneCookie(),
  ]);
  const rawTransactions = transactionsResult.transactions;

  const isPremium = user?.isPremium ?? false;
  const workspacesFromBoards = allBoards.map((board) => ({
    id: board.workspaceId,
    name: board.workspaceName,
  }));

  const { activeWorkspaceId } = resolveActiveWorkspace(
    workspacesFromBoards,
    requestedWorkspaceId,
  );

  if (!activeWorkspaceId) {
    return null;
  }

  const resolvedTimeZone = user?.timezone ?? cookieTimeZone;
  const focusActivities: FocusActivity[] = mapFocusActivities(
    rawFocusActivities,
    locale,
  );

  // Dashboard carrega apenas registros PRODUCTIVE e envia campos enxutos (sem precisar de inventoryItems)
  const focusRecords = await getFocusInitialRecords(
    focusActivities,
    rawFocusRecords,
    [],
    resolvedTimeZone,
  );

  const readOnlyWorkspaceIds = new Set<string>();
  const workspaceOptions: DashboardWorkspaceOption[] = allBoards.map(
    (board, index) => {
      const isReadOnly = !isPremium && index >= FREE_ACTIVE_WORKSPACE_LIMIT;
      if (isReadOnly) {
        readOnlyWorkspaceIds.add(board.workspaceId);
      }
      return {
        id: board.workspaceId,
        name: board.workspaceName,
        isReadOnly,
      };
    },
  );

  const allColumnsWithReadOnly: DashboardColumnOption[] = allBoards.flatMap(
    (board) => {
      const wsReadOnly = readOnlyWorkspaceIds.has(board.workspaceId);
      return board.summaries.map((summary) => ({
        ...summary,
        isReadOnly: wsReadOnly,
      }));
    },
  );

  const initialColumns: DashboardColumnOption[] = allColumnsWithReadOnly.filter(
    (col) => col.workspaceId === activeWorkspaceId,
  );
  const initialAllColumns: DashboardColumnOption[] = allColumnsWithReadOnly;
  const initialTasks: Task[] = allBoards.flatMap((b) =>
    b.columns.flatMap((c) => c.tasks),
  );

  const userBalance = user?.currentCoins ?? 0;

  const transactionSummaries: DashboardTransactionSummary[] =
    rawTransactions.map((tx) => ({
      id: tx.id,
      createdAt: tx.createdAt,
      transactionType: tx.transactionType,
      xpAmount: tx.xpAmount,
    }));

  const focusRecordSummaries: DashboardFocusRecordSummary[] = focusRecords.map(
    (rec) => ({
      id: rec.id,
      focusActivityId: rec.focusActivityId,
      inventoryItemId: rec.inventoryItemId,
      startTime: rec.startTime,
      endTime: rec.endTime,
      durationMinutes: rec.durationMinutes,
    }),
  );

  const userSummary: DashboardUserSummary | null = user
    ? {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        emailVerified: user.emailVerified,
        isPremium: user.isPremium,
        timezone: user.timezone,
        currentStreak: user.currentStreak,
        streakRecovery: user.streakRecovery,
        dailyFocusGoalMinutes: user.dailyFocusGoalMinutes,
        totalXp: user.totalXp,
        currentCoins: user.currentCoins,
        experienceMode: user.experienceMode,
        onboardingGuide: user.onboardingGuide,
      }
    : null;

  return {
    workspaces: workspaceOptions,
    activeWorkspaceId,
    initialTasks,
    initialColumns,
    initialAllColumns,
    transactions: transactionSummaries,
    rawTransactions,
    userBalance,
    focusActivities,
    focusRecords: focusRecordSummaries,
    user: userSummary,
    timeZone: resolvedTimeZone,
    locale,
    hasPartialLoadError: transactionsResult.error,
  };
}

export interface DashboardActiveDebtsSummary {
  activeDebtsCount: number;
  hardcoreDebtsCount: number;
  activeDebtsTotalAmount: number;
  debtsTomorrowIncrease: number;
}

function summarizeActiveDebts(rewards: Reward[]): DashboardActiveDebtsSummary {
  let activeDebtsCount = 0;
  let hardcoreDebtsCount = 0;
  let activeDebtsTotalAmount = 0;
  let debtsTomorrowIncrease = 0;

  for (const reward of rewards) {
    if (!isDebtReward(reward)) continue;
    activeDebtsCount += 1;
    activeDebtsTotalAmount += reward.price ?? 0;
    if (reward.hardcoreModeEnabled) {
      hardcoreDebtsCount += 1;
    }
    const interest = reward.debtInterest;
    if (interest && !interest.capped && !interest.inGracePeriod) {
      debtsTomorrowIncrease += interest.nextIncrementAmount ?? 0;
    }
  }

  return {
    activeDebtsCount,
    hardcoreDebtsCount,
    activeDebtsTotalAmount: Math.round(activeDebtsTotalAmount * 100) / 100,
    debtsTomorrowIncrease: Math.round(debtsTomorrowIncrease * 100) / 100,
  };
}

/**
 * Busca apenas o resumo de dívidas ativas a partir de `getRewardsData` (deduped via `'use cache: private'`).
 */
export async function getDashboardActiveDebtsSummary(): Promise<DashboardActiveDebtsSummary> {
  const rewardsData = await getRewardsData();
  return summarizeActiveDebts(rewardsData?.rewards ?? []);
}

/**
 * Busca os dados do widget de Economia (Recompensas + Mochila + barras de 4 semanas)
 * de forma isolada para streaming via `<Suspense>` no rail direito.
 */
export async function getDashboardEconomyData({
  userBalance,
  rawTransactions,
  locale,
  timeZone,
}: {
  userBalance: number;
  rawTransactions: TransactionHistoryDTO[];
  locale: AppLocale;
  timeZone?: string | null;
}): Promise<DashboardEconomyData> {
  const [rewardsData, inventoryItems] = await Promise.all([
    getRewardsData(),
    getRawInventoryItems(),
  ]);

  const allRewards = rewardsData?.rewards ?? [];
  const debtSummary = summarizeActiveDebts(allRewards);
  let totalRewardsCount = 0;
  let redeemableCount = 0;
  const rewardPrices: number[] = [];
  let goalReward: DashboardRewardsBridgeSummary["goalReward"] = null;
  for (const reward of allRewards) {
    if (isDebtReward(reward)) {
      continue;
    }
    totalRewardsCount += 1;
    rewardPrices.push(reward.price);
    if (reward.price <= userBalance) {
      redeemableCount += 1;
    }
    if (!goalReward && reward.isGoal) {
      goalReward = {
        id: reward.id,
        title: reward.title,
        price: reward.price,
        packageLevel: reward.packageLevel ?? null,
        baseDurationMinutes: reward.baseDurationMinutes ?? null,
        icon: reward.icon ?? null,
        type: reward.type,
      };
    }
  }
  if (debtSummary.hardcoreDebtsCount > 0) {
    redeemableCount = 0;
  }

  let inventoryAvailableCount = 0;
  for (const item of inventoryItems) {
    if (item.status === "AVAILABLE" || item.status === "IN_FOCUS") {
      inventoryAvailableCount += 1;
    }
  }

  const rewardsBridge: DashboardRewardsBridgeSummary = {
    redeemableCount,
    rewardPrices: debtSummary.hardcoreDebtsCount > 0 ? [] : rewardPrices,
    totalRewardsCount,
    inventoryAvailableCount,
    hardcoreDebtsCount: debtSummary.hardcoreDebtsCount,
    activeDebtsCount: debtSummary.activeDebtsCount,
    activeDebtsTotalAmount: debtSummary.activeDebtsTotalAmount,
    debtsTomorrowIncrease: debtSummary.debtsTomorrowIncrease,
    goalReward,
  };

  const { bars, currentWeekEarnings, currentWeekSpent } =
    calculateWeeklyTaskEarnings(rawTransactions, new Date(), locale, timeZone);

  return {
    weeklyEarnings: currentWeekEarnings,
    weeklySpent: currentWeekSpent,
    bars,
    rewardsBridge,
  };
}
