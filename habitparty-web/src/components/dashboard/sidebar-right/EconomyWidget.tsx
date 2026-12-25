"use client";

import {
  Backpack,
  Check,
  Clock,
  Gift,
  Lock,
  Package,
  Receipt,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getDefaultEconomyBars } from "@/constants/dashboard";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { EconomyWidgetProps } from "@/types/dashboard";
import { cn, formatCoins } from "@/utils";
import { applyOptimisticEconomyDelta } from "@/utils/economy";
import {
  calculateRewardGoalProgress,
  formatCreditsLeisureEquivalence,
} from "@/utils/rewardEconomy";
import { EconomyWeeklyChart } from "./EconomyWeeklyChart";

/**
 * Widget de Economia, Histórico Financeiro e Ponte para Recompensas & Mochila.
 * Client Component (Leaf Node): sincronizado com userStore e optimisticDashboardStore,
 * recalculando proporcionalmente todas as 4 barras em tempo real.
 */
export function EconomyWidget({
  userId,
  balance = 0,
  weeklyEarnings = 0,
  weeklySpent = 0,
  bars = [],
  rewardsBridge,
  timeZone,
}: EconomyWidgetProps) {
  const t = useTranslations("dashboard.sidebarRight.economyWidget");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const isSameStoreUser = useUserStore((s) =>
    userId ? s.user?.id === userId : Boolean(s.user),
  );
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const storeCoins = useUserStore((s) => s.user?.currentCoins);
  const userTimeZone =
    (isSameStoreUser ? storeTimeZone : undefined) ?? timeZone;
  useMidnightRollover(userTimeZone);
  const currentBalance = isSameStoreUser ? (storeCoins ?? balance) : balance;
  const leisureEquivalence =
    !isGamified && currentBalance > 0
      ? formatCreditsLeisureEquivalence(currentBalance)
      : null;

  const fallbackBars = useMemo(() => getDefaultEconomyBars(locale), [locale]);
  const displayBars = bars.length === 4 ? bars : fallbackBars;

  const optimisticTransactions = useOptimisticDashboardStore(
    (s) => s.transactions,
  );

  const {
    bars: liveBars,
    weeklyEarnings: liveWeeklyEarnings,
    weeklySpent: liveWeeklySpent,
  } = useMemo(
    () =>
      applyOptimisticEconomyDelta(
        displayBars,
        weeklyEarnings,
        weeklySpent,
        optimisticTransactions,
      ),
    [displayBars, weeklyEarnings, weeklySpent, optimisticTransactions],
  );

  const liveRedeemableCount = useMemo(() => {
    if (!rewardsBridge) return 0;
    if ((rewardsBridge.hardcoreDebtsCount ?? 0) > 0) return 0;
    if (rewardsBridge.rewardPrices) {
      let count = 0;
      for (const price of rewardsBridge.rewardPrices) {
        if (price <= currentBalance) {
          count += 1;
        }
      }
      return count;
    }
    return rewardsBridge.redeemableCount;
  }, [rewardsBridge, currentBalance]);

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Header com Saldo Dinâmico e Link para o Extrato */}
      <div className="flex items-baseline justify-between w-full gap-2">
        <h3 className="text-body-m font-bold text-neutral-100">{t("title")}</h3>

        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 min-h-6 pointer-coarse:min-h-10 rounded-md px-1.5 py-0.5 -mr-1.5 hover:bg-neutral-50/5 transition-colors cursor-pointer group focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={
            isGamified
              ? t("walletTitleGamified")
              : leisureEquivalence
                ? t("walletTitleProductivityWithLeisure", {
                    duration: leisureEquivalence,
                  })
                : t("walletTitleProductivity")
          }
        >
          <span className="text-label-g text-neutral-400 group-hover:text-neutral-200 transition-colors">
            {t("walletLabel")}
          </span>
          <span className="inline-flex items-center gap-1">
            <CoinIcon size={14} />
            <span
              className={cn(
                "metric-value text-body-m",
                isGamified ? "text-gold-ink dark:text-gold" : "text-info",
              )}
            >
              {formatCoins(currentBalance, { locale })}
            </span>
          </span>
        </Link>
      </div>

      {leisureEquivalence && (
        <div className="flex items-center justify-between gap-2 text-label-g text-neutral-200">
          <span className="inline-flex items-center gap-1.5 font-medium truncate">
            <Clock
              size={12}
              className="text-info shrink-0"
              aria-hidden="true"
            />
            <span>{t("leisureEquivalenceLabel")}</span>
          </span>
          <span className="font-mono font-semibold text-info tabular-nums shrink-0">
            {leisureEquivalence}
          </span>
        </div>
      )}

      <EconomyWeeklyChart
        weeklyEarnings={liveWeeklyEarnings}
        weeklySpent={liveWeeklySpent}
        displayBars={liveBars}
      />

      {/* Ponte rápida para Recompensas & Mochila (fecha o ciclo do produto no Dashboard) */}
      {rewardsBridge && (
        <div className="flex flex-col gap-1.5">
          {(rewardsBridge.activeDebtsCount ?? 0) > 0 && (
            <Link
              href="/rewards"
              className="app-card flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border-danger-500/35 hover:border-danger-500/55 hover:bg-card-hover dark:hover:bg-surface/80 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={
                (rewardsBridge.debtsTomorrowIncrease ?? 0) > 0
                  ? t("activeDebtsLinkTitleWithInterest", {
                      count: rewardsBridge.activeDebtsCount ?? 0,
                      total: formatCoins(
                        rewardsBridge.activeDebtsTotalAmount ?? 0,
                        { locale },
                      ),
                      tomorrow: formatCoins(
                        rewardsBridge.debtsTomorrowIncrease ?? 0,
                        { locale },
                      ),
                    })
                  : t("activeDebtsLinkTitle", {
                      count: rewardsBridge.activeDebtsCount ?? 0,
                      total: formatCoins(
                        rewardsBridge.activeDebtsTotalAmount ?? 0,
                        { locale },
                      ),
                    })
              }
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-danger-500 dark:text-danger-300 flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Receipt size={13} />
                </span>
                <span className="text-label-g font-semibold text-danger-500 dark:text-danger-300 truncate">
                  {t("activeDebtsLabel", {
                    count: rewardsBridge.activeDebtsCount ?? 0,
                  })}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <CoinIcon size={12} />
                <span className="font-mono text-label-g font-bold text-danger-400 dark:text-danger-300 tabular-nums">
                  {formatCoins(rewardsBridge.activeDebtsTotalAmount ?? 0, {
                    locale,
                  })}
                </span>
              </div>
            </Link>
          )}
          {rewardsBridge.goalReward &&
            (() => {
              const goal = rewardsBridge.goalReward;
              const isStoreLocked = (rewardsBridge.hardcoreDebtsCount ?? 0) > 0;
              const {
                price: goalPrice,
                clampedCoins: clampedBalance,
                isReady: isGoalReady,
                percent: goalPercent,
              } = calculateRewardGoalProgress(goal.price, currentBalance);
              const StatusIcon = isStoreLocked
                ? Lock
                : isGoalReady
                  ? Check
                  : Target;
              const statusTextClass = isStoreLocked
                ? "text-danger-400 dark:text-danger-300"
                : isGoalReady
                  ? "text-success-300 dark:text-success-400"
                  : isGamified
                    ? "text-gold-ink dark:text-gold"
                    : "text-primary dark:text-primary-light";
              return (
                <Link
                  href="/rewards"
                  className={cn(
                    "app-card flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-card-hover dark:hover:bg-surface/80 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isStoreLocked
                      ? "border-danger-500/35 hover:border-danger-500/55"
                      : isGoalReady
                        ? "border-success-500/35 hover:border-success-500/55"
                        : isGamified
                          ? "hover:border-gold-warm/45 dark:hover:border-gold/40"
                          : "hover:border-primary/45 dark:hover:border-primary-light/45",
                  )}
                  title={t("goalLinkTitle", {
                    title: goal.title,
                    current: formatCoins(Math.min(clampedBalance, goalPrice), {
                      locale,
                    }),
                    price: formatCoins(goalPrice, { locale }),
                  })}
                >
                  <span
                    className={cn(
                      "flex items-center justify-center shrink-0",
                      isStoreLocked
                        ? "text-danger-500 dark:text-danger-300"
                        : isGoalReady
                          ? "text-success-300 dark:text-success-400"
                          : isGamified
                            ? "text-gold-ink dark:text-gold"
                            : "text-primary dark:text-primary-light",
                    )}
                    aria-hidden="true"
                  >
                    <StatusIcon size={14} />
                  </span>

                  <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-label-g font-semibold text-neutral-100 group-hover:text-neutral-50 transition-colors truncate">
                        {goal.title}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-tiny font-bold tabular-nums shrink-0",
                          statusTextClass,
                        )}
                      >
                        {isStoreLocked
                          ? t("goalLocked")
                          : isGoalReady
                            ? t("goalReady")
                            : `${goalPercent}%`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <ProgressBar
                        decorative
                        percent={goalPercent}
                        className="h-1.5 flex-1 bg-neutral-700/70 dark:bg-white/12"
                        fillClassName={
                          isStoreLocked
                            ? "bg-danger-500 dark:bg-danger-400"
                            : isGoalReady
                              ? "bg-success-500 dark:bg-success-400 colorful:bg-linear-to-r colorful:from-success-500 colorful:to-success-300"
                              : isGamified
                                ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-r colorful:from-amber-500 colorful:to-gold"
                                : "bg-primary dark:bg-primary-light colorful:bg-linear-to-r colorful:from-primary colorful:to-info"
                        }
                      />
                      <span className="inline-flex items-center gap-0.5 font-mono text-tiny text-neutral-300 tabular-nums shrink-0">
                        <CoinIcon size={10} withGlow={false} />
                        {formatCoins(Math.min(clampedBalance, goalPrice), {
                          locale,
                        })}
                        /{formatCoins(goalPrice, { locale })}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })()}
          <div className="grid grid-cols-2 gap-1.5">
            {(() => {
              const hardcoreDebtsCount = rewardsBridge.hardcoreDebtsCount ?? 0;
              const isStoreLocked = hardcoreDebtsCount > 0;
              return (
                <Link
                  href="/rewards"
                  className={cn(
                    "app-card flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg hover:bg-card-hover dark:hover:bg-surface/80 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isStoreLocked
                      ? "border-danger-500/35 hover:border-danger-500/55"
                      : "hover:border-neutral-500/80 dark:hover:border-white/20",
                  )}
                  title={
                    isStoreLocked
                      ? t(
                          isGamified
                            ? "rewardsBridgeHardcoreLockedTitle"
                            : "rewardsBridgeHardcoreLockedTitleProductivity",
                          { count: hardcoreDebtsCount },
                        )
                      : liveRedeemableCount > 0
                        ? t("rewardsBridgeRedeemableTitle", {
                            count: liveRedeemableCount,
                          })
                        : t("rewardsBridgeStoreTitle")
                  }
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isStoreLocked ? (
                      <Lock
                        size={13}
                        className="text-danger-400 dark:text-danger-300 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Gift
                        size={13}
                        className="text-neutral-400 group-hover:text-neutral-200 transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={cn(
                        "text-label-g font-semibold truncate",
                        isStoreLocked
                          ? "text-danger-400 dark:text-danger-300"
                          : "text-neutral-200 group-hover:text-neutral-50",
                      )}
                    >
                      {isStoreLocked
                        ? t("rewardsBridgeLockedLabel")
                        : isGamified
                          ? t("rewardsBridgeStoreLabel")
                          : t("rewardsBridgeStoreLabelProductivity")}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "font-mono text-label-g font-semibold tabular-nums shrink-0",
                      isStoreLocked
                        ? "text-danger-400 dark:text-danger-300"
                        : liveRedeemableCount > 0
                          ? "text-success-300 dark:text-success-400"
                          : "text-neutral-400",
                    )}
                  >
                    {isStoreLocked
                      ? hardcoreDebtsCount
                      : liveRedeemableCount > 0
                        ? liveRedeemableCount
                        : rewardsBridge.totalRewardsCount}
                  </span>
                </Link>
              );
            })()}

            <Link
              href="/inventory"
              className="app-card flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/20 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={t(
                isGamified
                  ? "rewardsBridgeBackpackTitle"
                  : "rewardsBridgeBackpackTitleProductivity",
                {
                  count: rewardsBridge.inventoryAvailableCount,
                },
              )}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {isGamified ? (
                  <Backpack
                    size={13}
                    className="text-neutral-400 group-hover:text-neutral-200 transition-colors shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Package
                    size={13}
                    className="text-neutral-400 group-hover:text-neutral-200 transition-colors shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="text-label-g font-semibold text-neutral-200 group-hover:text-neutral-50 truncate">
                  {isGamified
                    ? t("rewardsBridgeBackpackLabel")
                    : t("rewardsBridgeBackpackLabelProductivity")}
                </span>
              </div>
              <span
                className={cn(
                  "font-mono text-label-g font-semibold tabular-nums shrink-0",
                  rewardsBridge.inventoryAvailableCount > 0
                    ? "text-neutral-100"
                    : "text-neutral-400",
                )}
              >
                {rewardsBridge.inventoryAvailableCount}
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
