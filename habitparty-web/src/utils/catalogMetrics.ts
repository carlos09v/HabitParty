import {
  Backpack,
  CheckCircle2,
  CheckSquare,
  Coins,
  Flame,
  Gift,
  ListTodo,
  Lock,
  Package,
  ShieldAlert,
  Store,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import type { AppLocale } from "@/i18n/config";
import { getUtilityTranslator } from "@/i18n/utilityTranslator";
import type { FocusableTaskItem } from "@/types/focus";
import type {
  InventoryItem,
  InventoryItemResponseDTO,
} from "@/types/inventory";
import type { Reward, RewardDisplayEntry } from "@/types/reward";
import type { BoardColumn, Task } from "@/types/task";
import type { WelcomeCardStat } from "@/types/ui";
import { formatCoins } from "@/utils/economy";
import { getDailyFocusYieldInfo } from "@/utils/focusDailyYield";
import {
  formatBackpackItemRemainingTime,
  formatFocusMinutes,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";
import { isRestDayDailyFocusableTask } from "@/utils/focusTaskOrdering";
import { formatCreditsLeisureEquivalence } from "@/utils/rewardEconomy";
import { groupRewardsForShowcase, isDebtReward } from "@/utils/rewardGrouping";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";
import { isTaskConsideredDone } from "@/utils/taskMapper";

/**
 * Calcula as estatísticas do WelcomeCard para a tela de Recompensas (Loja).
 * Aceita entradas já agrupadas para evitar recomputar `groupRewardsForShowcase`.
 * Dívidas descartáveis não entram na contagem de cards regulares da vitrine (alinhando com o contador X/12).
 */
export function calculateRewardWelcomeStats(
  rewardsOrEntries: Reward[] | RewardDisplayEntry[],
  currentCoins: number,
  locale: AppLocale = "pt-BR",
  isGamified = false,
): {
  stats: WelcomeCardStat[];
  redeemableCount: number;
} {
  const t = getUtilityTranslator(locale, "catalog.rewards");
  const groupedEntries: RewardDisplayEntry[] =
    rewardsOrEntries.length > 0 && "variants" in rewardsOrEntries[0]
      ? (rewardsOrEntries as RewardDisplayEntry[])
      : groupRewardsForShowcase(rewardsOrEntries as Reward[]);
  let regularShowcaseCount = 0;
  let redeemableCount = 0;
  let hardcoreDebtsCount = 0;
  let timeBasedCount = 0;
  let singleUseCount = 0;
  let mysteryCount = 0;
  let groupedPackagesCount = 0;

  for (const entry of groupedEntries) {
    if (isDebtReward(entry.primaryReward)) {
      if (entry.primaryReward.hardcoreModeEnabled) {
        hardcoreDebtsCount++;
      }
      continue;
    }
    regularShowcaseCount++;
    if (entry.variants.some((v) => v.price <= currentCoins)) {
      redeemableCount++;
    }
    if (entry.variants.length > 1) {
      groupedPackagesCount += entry.variants.length;
    }
    const typeKey = toRewardTypeMessageKey(entry.primaryReward.type);
    if (typeKey === "TimeBased") {
      timeBasedCount++;
    } else if (typeKey === "SingleUse") {
      singleUseCount++;
    } else if (typeKey === "MysteryBox") {
      mysteryCount++;
    }
  }

  const isStoreLockedByHardcore = hardcoreDebtsCount > 0;
  if (isStoreLockedByHardcore) {
    redeemableCount = 0;
  }

  const breakdownParts: string[] = [];
  if (timeBasedCount > 0) {
    breakdownParts.push(t("voucherCount", { count: timeBasedCount }));
  }
  if (singleUseCount > 0) {
    breakdownParts.push(t("singleUseCount", { count: singleUseCount }));
  }
  if (mysteryCount > 0) {
    breakdownParts.push(
      isGamified
        ? t("boxCount", { count: mysteryCount })
        : t("breakDrawCount", { count: mysteryCount }),
    );
  }
  if (groupedPackagesCount > 0) {
    breakdownParts.push(t("packagesCount", { count: groupedPackagesCount }));
  }
  const hint =
    breakdownParts.length > 0 ? breakdownParts.join(" • ") : t("noOptions");

  const currencyLabel = isGamified ? t("coinsCurrency") : t("creditsCurrency");

  const stats: WelcomeCardStat[] = [
    {
      id: "balance",
      label: t("balanceLabel"),
      value: `${formatCoins(currentCoins, { locale })} ${currencyLabel}`,
      icon: Coins,
      variant: isGamified ? "gold" : "info",
      hint:
        !isGamified && currentCoins > 0
          ? t("earnedLeisure", {
              equivalence: formatCreditsLeisureEquivalence(currentCoins),
            })
          : t("availableToRedeem"),
    },
    {
      id: "redeemable",
      label: t("redeemableLabel"),
      value: isStoreLockedByHardcore
        ? t("storeLockedValue")
        : t("cardsCount", { count: redeemableCount }),
      icon: isStoreLockedByHardcore ? Lock : Gift,
      variant: isStoreLockedByHardcore
        ? "warning"
        : redeemableCount > 0
          ? "success"
          : "default",
      hint: isStoreLockedByHardcore
        ? t(isGamified ? "storeLockedHint" : "storeLockedHintProductivity", {
            count: hardcoreDebtsCount,
          })
        : redeemableCount > 0
          ? t("withinReach")
          : isGamified
            ? t("earnMoreCoins")
            : t("earnMoreCredits"),
    },
    {
      id: "showcase",
      label: t("showcaseLabel"),
      value: t("cardsCount", { count: regularShowcaseCount }),
      icon: Store,
      variant: "primary",
      hint,
    },
  ];

  return { stats, redeemableCount };
}

/**
 * Calcula as estatísticas do WelcomeCard para a tela de Inventário (Mochila).
 * Prioriza métricas exclusivas que não duplicam os filtros nem a pílula de capacidade:
 * Tempo de lazer guardado, status no Palco de Foco / cupons prontos p/ concluir e
 * caixas lacradas ou valor guardado em moedas/créditos.
 */
export function calculateInventoryWelcomeStats(
  items: InventoryItem[],
  locale: AppLocale = "pt-BR",
  isGamified = false,
): {
  stats: WelcomeCardStat[];
  totalQuantity: number;
  inFocusCount: number;
  depletedCount: number;
} {
  const t = getUtilityTranslator(locale, "catalog.inventory");
  let totalQuantity = 0;
  let inFocusCount = 0;
  let singleUseCount = 0;
  let couponCount = 0;
  let mysteryCount = 0;
  let depletedCount = 0;
  let totalRemainingSeconds = 0;
  let totalStoredValue = 0;

  for (const item of items) {
    const qty = item.quantity || 1;
    totalQuantity += qty;
    if (item.status === "IN_FOCUS") {
      inFocusCount += qty;
    }
    const price = item.reward?.price ?? 0;
    if (price > 0) {
      totalStoredValue += price * qty;
    }
    if (item.reward?.type) {
      const rewardTypeKey = toRewardTypeMessageKey(item.reward.type);
      if (rewardTypeKey === "SingleUse") {
        singleUseCount += qty;
      } else if (rewardTypeKey === "TimeBased") {
        couponCount += qty;
        const unitSeconds =
          typeof item.remainingSeconds === "number"
            ? Math.max(0, item.remainingSeconds)
            : (item.reward.baseDurationMinutes ?? 0) * 60;
        if (unitSeconds <= 1) {
          depletedCount += qty;
        } else {
          totalRemainingSeconds += unitSeconds * qty;
        }
      } else if (rewardTypeKey === "MysteryBox") {
        mysteryCount += qty;
      }
    }
  }

  // Ordena pelo tipo realmente predominante (em vez de fixar SingleUse)
  const countsByType: Array<{
    type: "SingleUse" | "TimeBased" | "MysteryBox";
    count: number;
    label: string;
  }> = [
    {
      type: "TimeBased" as const,
      count: couponCount,
      label: t("voucherCount", { count: couponCount }),
    },
    {
      type: "SingleUse" as const,
      count: singleUseCount,
      label: t("singleUseCount", { count: singleUseCount }),
    },
    {
      type: "MysteryBox" as const,
      count: mysteryCount,
      label: isGamified
        ? t("boxCount", { count: mysteryCount })
        : t("breakDrawCount", { count: mysteryCount }),
    },
  ];
  countsByType.sort((a, b) => b.count - a.count);

  const leisureTimeFormatted =
    totalRemainingSeconds > 0
      ? formatBackpackItemRemainingTime(totalRemainingSeconds, locale)
      : "0m";
  const currencyLabel = isGamified ? t("coinsUnit") : t("creditsUnit");

  const breakdownHintParts = countsByType
    .filter((entry) => entry.count > 0)
    .map((entry) => entry.label);

  const thirdStat: WelcomeCardStat =
    mysteryCount > 0
      ? {
          id: "mystery",
          label: isGamified ? t("sealedBoxesLabel") : t("pendingDrawsLabel"),
          value: isGamified
            ? t("boxCount", { count: mysteryCount })
            : t("breakDrawCount", { count: mysteryCount }),
          icon: Gift,
          variant: isGamified ? "gold" : "info",
          hint:
            totalStoredValue > 0
              ? t("storedValueHint", {
                  value: `${formatCoins(totalStoredValue, { locale })} ${currencyLabel}`,
                })
              : t("readyToOpenHint"),
        }
      : {
          id: "value",
          label: t("storedValueLabel"),
          value: `${formatCoins(totalStoredValue, { locale })} ${currencyLabel}`,
          icon: Coins,
          variant: isGamified ? "gold" : "info",
          hint:
            breakdownHintParts.length > 0
              ? breakdownHintParts.join(" • ")
              : t("emptyInventoryHint"),
        };

  const stats: WelcomeCardStat[] = [
    {
      id: "leisure_time",
      label: t("leisureTimeLabel"),
      value: leisureTimeFormatted,
      icon: Timer,
      variant: totalRemainingSeconds > 0 ? "success" : "default",
      hint:
        couponCount > 0
          ? t("voucherCount", { count: couponCount })
          : t("noCouponsHint"),
    },
    {
      id: "in_focus",
      label: t("activeInFocus"),
      value:
        depletedCount > 0 && inFocusCount === 0
          ? t("readyToCompleteCount", { count: depletedCount })
          : t("itemCount", { count: inFocusCount }),
      icon: depletedCount > 0 ? CheckCircle2 : Flame,
      variant:
        depletedCount > 0
          ? "success"
          : inFocusCount > 0
            ? isGamified
              ? "gold"
              : "info"
            : "default",
      hint:
        depletedCount > 0
          ? t("readyToCompleteHint", { count: depletedCount })
          : inFocusCount > 0
            ? t("onFocusStage")
            : t("noItemsInFocus"),
    },
    thirdStat,
  ];

  return {
    stats,
    totalQuantity,
    inFocusCount,
    depletedCount,
  };
}

/**
 * Calcula as estatísticas do WelcomeCard para a tela de Tarefas (Quadro Kanban).
 * Suporta diretamente a lista de colunas para agregação em passagem única sem alocar arrays intermediários.
 */
export function calculateTasksWelcomeStats(
  columnsOrTasks: BoardColumn[] | Task[],
  columnsCount?: number,
  locale: AppLocale = "pt-BR",
  isGamified = false,
): {
  stats: WelcomeCardStat[];
  completedCount: number;
  habitsCount: number;
  percent: number;
} {
  const t = getUtilityTranslator(locale, "catalog.tasks");
  let totalTasks = 0;
  let completedCount = 0;
  let habitsCount = 0;
  let resolvedColumnsCount = columnsCount ?? 0;

  if (columnsOrTasks.length > 0 && "tasks" in columnsOrTasks[0]) {
    const cols = columnsOrTasks as BoardColumn[];
    resolvedColumnsCount = cols.length;
    for (const col of cols) {
      for (const tTask of col.tasks) {
        totalTasks++;
        if (isTaskConsideredDone(tTask)) completedCount++;
        if ((tTask.type || "").toLowerCase() === "habit") habitsCount++;
      }
      totalTasks += col.archivedTotalCount ?? 0;
      completedCount += col.archivedCompletedCount ?? 0;
    }
  } else {
    const tasks = columnsOrTasks as Task[];
    totalTasks = tasks.length;
    for (const tTask of tasks) {
      if (isTaskConsideredDone(tTask)) completedCount++;
      if ((tTask.type || "").toLowerCase() === "habit") habitsCount++;
    }
  }

  const percent =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  const stats: WelcomeCardStat[] = [
    {
      label: t("boardLabel"),
      value: t("taskCount", { count: totalTasks }),
      icon: CheckSquare,
      variant: "info",
      hint: t("columnCount", { count: resolvedColumnsCount }),
    },
    {
      label: t("completedLabel"),
      value: t("doneCount", { count: completedCount }),
      icon: CheckCircle2,
      variant: completedCount > 0 ? "success" : "default",
      hint: totalTasks > 0 ? t("percentCompleted", { percent }) : t("noTasks"),
    },
    {
      label: t("activeHabitsLabel"),
      value: t("habitCount", { count: habitsCount }),
      icon: Flame,
      variant: isGamified ? "gold" : "info",
      hint: t("dailyConsistency"),
    },
  ];

  return { stats, completedCount, habitsCount, percent };
}

export interface FocusWelcomeStatsInput {
  backpackItems: InventoryItemResponseDTO[];
  focusableTasks: FocusableTaskItem[];
  locale?: AppLocale;
  isGamified?: boolean;
  dailyFocusGoalMinutes?: number | null;
  globalStats?: {
    isLoaded: boolean;
    todayProductiveMinutes: number;
    todayRewardableMinutes: number;
    todaySessionsCount: number | null;
    todayAverageMinutes: number | null;
    activeStreakDays: number | null;
  };
}

/**
 * Calcula estatísticas globais, exclusivas e acionáveis para o WelcomeCard de Foco,
 * evitando duplicar o contador de Atividades ou os cards da sidebar direita.
 */
export function calculateFocusWelcomeStats({
  backpackItems = [],
  focusableTasks = [],
  locale = "pt-BR",
  isGamified = false,
  dailyFocusGoalMinutes = null,
  globalStats,
}: FocusWelcomeStatsInput): WelcomeCardStat[] {
  const t = getUtilityTranslator(locale, "catalog.focus");
  const isLoaded = Boolean(globalStats?.isLoaded);
  const todayMinutes = Math.max(
    0,
    Math.round(globalStats?.todayProductiveMinutes ?? 0),
  );
  const todayRewardableMinutes = Math.max(
    0,
    Math.round(globalStats?.todayRewardableMinutes ?? todayMinutes),
  );
  const hasGoal =
    typeof dailyFocusGoalMinutes === "number" && dailyFocusGoalMinutes > 0;
  const activeStreakDays = globalStats?.activeStreakDays ?? null;
  const todaySessionsCount = globalStats?.todaySessionsCount ?? null;
  const todayAverageMinutes = globalStats?.todayAverageMinutes ?? null;

  // 1. Meta Diária (global) ou Constância / Ofensiva (quando sem meta)
  let firstStat: WelcomeCardStat;
  if (!isLoaded) {
    firstStat = {
      id: "goal_or_streak",
      label: hasGoal ? t("dailyGoalLabel") : t("streakLabel"),
      value: "—",
      icon: hasGoal ? Target : Flame,
      variant: "default",
      hint: t("loadingStatsHint"),
    };
  } else if (hasGoal) {
    const goalMinutes = dailyFocusGoalMinutes;
    const percent = Math.min(
      100,
      Math.round((todayMinutes / goalMinutes) * 100),
    );
    const isReached = todayMinutes >= goalMinutes;
    const remainingMinutes = Math.max(0, goalMinutes - todayMinutes);
    firstStat = {
      id: "goal_or_streak",
      label: t("dailyGoalLabel"),
      value: `${percent}%`,
      icon: isReached ? CheckCircle2 : Target,
      variant: isReached ? "success" : percent > 0 ? "info" : "default",
      hint: isReached
        ? t("dailyGoalReachedHint", { goal: formatFocusMinutes(goalMinutes) })
        : t("dailyGoalRemainingHint", {
            current: formatFocusMinutes(todayMinutes),
            remaining: formatFocusMinutes(remainingMinutes),
          }),
    };
  } else if (activeStreakDays !== null) {
    firstStat = {
      id: "goal_or_streak",
      label: t("streakLabel"),
      value:
        activeStreakDays > 0
          ? t("streakDaysValue", { count: activeStreakDays })
          : t("streakStartValue"),
      icon: Flame,
      variant:
        activeStreakDays > 0 ? (isGamified ? "gold" : "info") : "default",
      hint:
        activeStreakDays > 0 ? t("setGoalOptionalHint") : t("streakEmptyHint"),
    };
  } else {
    firstStat = {
      id: "goal_or_streak",
      label: t("focusTodayLabel"),
      value: formatFocusMinutes(todayMinutes),
      icon: Timer,
      variant: todayMinutes > 0 ? "success" : "default",
      hint: t("setGoalOptionalHint"),
    };
  }

  // 2. Rendimento Diário (Gamified) ou Limite/Ritmo do Dia (Productivity)
  let secondStat: WelcomeCardStat;
  if (!isLoaded) {
    secondStat = {
      id: "yield_or_pace",
      label: isGamified ? t("dailyYieldLabel") : t("dailyPaceLabel"),
      value: "—",
      icon: isGamified ? Zap : Timer,
      variant: "default",
      hint: t("loadingStatsHint"),
    };
  } else {
    const yieldInfo = getDailyFocusYieldInfo(todayRewardableMinutes);
    if (isGamified) {
      const nextPercent =
        yieldInfo.tierPercent === 100
          ? 50
          : yieldInfo.tierPercent === 50
            ? 25
            : 0;
      secondStat = {
        id: "yield_or_pace",
        label: t("dailyYieldLabel"),
        value:
          yieldInfo.tierPercent === 0
            ? t("yieldCappedValue")
            : t("yieldRateValue", { percent: yieldInfo.tierPercent }),
        icon: yieldInfo.tierPercent === 0 ? ShieldAlert : Zap,
        variant:
          yieldInfo.tierPercent === 100
            ? "success"
            : yieldInfo.tierPercent > 0
              ? "warning"
              : "default",
        hint:
          yieldInfo.tierPercent === 0
            ? t("yieldCappedHint")
            : nextPercent > 0
              ? t("yieldRemainingHint", {
                  time: formatFocusMinutes(
                    yieldInfo.currentTierMinutesRemaining,
                  ),
                  next: nextPercent,
                })
              : t("yieldUntilZeroHint", {
                  time: formatFocusMinutes(yieldInfo.minutesUntilZero),
                }),
      };
    } else if (yieldInfo.tierPercent < 100) {
      secondStat = {
        id: "yield_or_pace",
        label: t("dailyCreditsLimitLabel"),
        value:
          yieldInfo.tierPercent === 0
            ? t("yieldCappedValue")
            : t("yieldRateValue", { percent: yieldInfo.tierPercent }),
        icon: yieldInfo.tierPercent === 0 ? ShieldAlert : Zap,
        variant: yieldInfo.tierPercent > 0 ? "warning" : "default",
        hint:
          yieldInfo.tierPercent === 0
            ? t("yieldCappedHintProductivity")
            : t("yieldUntilZeroHintProductivity", {
                time: formatFocusMinutes(yieldInfo.minutesUntilZero),
              }),
      };
    } else if (
      todaySessionsCount !== null &&
      todaySessionsCount > 0 &&
      todayAverageMinutes !== null &&
      todayAverageMinutes > 0
    ) {
      secondStat = {
        id: "yield_or_pace",
        label: t("dailyPaceLabel"),
        value: t("avgPerSessionValue", {
          time: formatFocusMinutes(todayAverageMinutes),
        }),
        icon: Timer,
        variant: "info",
        hint: t("sessionsToday", { count: todaySessionsCount }),
      };
    } else {
      secondStat = {
        id: "yield_or_pace",
        label: t("dailyPaceLabel"),
        value: t("fullBonusWindowValue", {
          time: formatFocusMinutes(yieldInfo.currentTierMinutesRemaining),
        }),
        icon: Timer,
        variant: "primary",
        hint: t("fullBonusWindowHint"),
      };
    }
  }

  // 3. Cupons/Pausas no Palco (com saldo total ou alerta de pronto p/ concluir) ou Tarefas p/ Foco
  let thirdStat: WelcomeCardStat;
  if (backpackItems.length > 0) {
    let depletedCount = 0;
    let totalRemainingSeconds = 0;
    for (const item of backpackItems) {
      if (isBackpackItemTimeDepleted(item.remainingSeconds)) {
        depletedCount += 1;
      } else if (
        typeof item.remainingSeconds === "number" &&
        item.remainingSeconds > 1
      ) {
        totalRemainingSeconds += item.remainingSeconds;
      }
    }
    if (depletedCount > 0) {
      thirdStat = {
        id: "stage_coupons",
        label: isGamified ? t("stageLeisureLabel") : t("stageBreaksLabel"),
        value: t("readyToCompleteCount", { count: depletedCount }),
        icon: CheckCircle2,
        variant: "success",
        hint: t("readyToCompleteHint", { count: depletedCount }),
      };
    } else {
      thirdStat = {
        id: "stage_coupons",
        label: isGamified ? t("stageLeisureLabel") : t("stageBreaksLabel"),
        value:
          totalRemainingSeconds > 0
            ? formatBackpackItemRemainingTime(totalRemainingSeconds, locale)
            : t("itemCount", { count: backpackItems.length }),
        icon: isGamified ? Backpack : Package,
        variant: isGamified ? "gold" : "info",
        hint: t("stageCouponsCountHint", { count: backpackItems.length }),
      };
    }
  } else {
    let activeTasksCount = 0;
    let dueTodayCount = 0;
    for (const task of focusableTasks) {
      if (isRestDayDailyFocusableTask(task)) continue;
      activeTasksCount += 1;
      if (task.dueToday || task.overdue) {
        dueTodayCount += 1;
      }
    }
    thirdStat = {
      id: "tasks_for_focus",
      label: t("tasksForFocusLabel"),
      value: t("taskCount", { count: activeTasksCount }),
      icon: ListTodo,
      variant:
        dueTodayCount > 0
          ? "info"
          : activeTasksCount > 0
            ? "primary"
            : "default",
      hint:
        dueTodayCount > 0
          ? t("tasksDueTodayHint", { count: dueTodayCount })
          : activeTasksCount > 0
            ? t("tasksPickToLinkHint")
            : t("tasksEmptyHint"),
    };
  }

  return [firstStat, secondStat, thirdStat];
}
