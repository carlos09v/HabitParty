"use client";

import { Check, Loader2, Lock, Target, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { AppLocale } from "@/i18n/config";
import type { Reward } from "@/types/reward";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { calculateRewardGoalProgress } from "@/utils/rewardEconomy";
import { toPackageMessageKey } from "@/utils/rewardMapper";

interface RewardGoalBannerProps {
  reward: Reward;
  currentCoins: number;
  isGamified: boolean;
  isLockedByDebt?: boolean;
  isBackpackFull?: boolean;
  backpackFullTooltip?: string;
  isRedeeming?: boolean;
  isUpdatingGoal?: boolean;
  onRedeem: (reward: Reward) => void;
  onFocusVariant?: () => void;
  onClearGoal: () => void;
}

export function RewardGoalBanner({
  reward,
  currentCoins,
  isGamified,
  isLockedByDebt = false,
  isBackpackFull = false,
  backpackFullTooltip,
  isRedeeming = false,
  isUpdatingGoal = false,
  onRedeem,
  onFocusVariant,
  onClearGoal,
}: RewardGoalBannerProps) {
  const t = useTranslations("rewards.container.goalBanner");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;

  const { price, clampedCoins, isReady, missingAmount, percent } =
    calculateRewardGoalProgress(reward.price, currentCoins);

  const pkgKey = toPackageMessageKey(reward.packageLevel);
  const tierLabel = pkgKey !== "NONE" ? tOptions(`packages.${pkgKey}`) : null;
  const durationLabel = reward.baseDurationMinutes
    ? formatFocusMinutes(reward.baseDurationMinutes)
    : null;
  const hasDurationInTitle = durationLabel
    ? (() => {
        const compactTitle = reward.title.replace(/\s+/g, "").toLowerCase();
        const compactDuration = durationLabel.replace(/\s+/g, "").toLowerCase();
        if (compactTitle.includes(compactDuration)) return true;
        const mins = reward.baseDurationMinutes;
        return Boolean(
          mins &&
            (new RegExp(`\\b${mins}\\s*min`, "i").test(reward.title) ||
              (mins % 60 === 0 &&
                new RegExp(`\\b${mins / 60}\\s*h`, "i").test(reward.title))),
        );
      })()
    : false;
  const metaParts = [tierLabel, hasDurationInTitle ? null : durationLabel]
    .filter(Boolean)
    .join(" · ");

  const canRedeemNow = isReady && !isLockedByDebt && !isBackpackFull;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 min-w-0">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          className={cn(
            "size-8 rounded-lg border flex items-center justify-center shrink-0",
            isReady && !isLockedByDebt
              ? "bg-emerald-500/15 border-emerald-500/40 text-success-300 dark:text-emerald-300"
              : isGamified
                ? "bg-amber-500/12 border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 dark:text-gold"
                : "bg-primary/12 border-primary/35 text-primary dark:bg-primary/20 dark:border-primary-light/35 dark:text-primary-light",
          )}
          aria-hidden="true"
        >
          {isLockedByDebt ? (
            <Lock size={14} />
          ) : isReady ? (
            <Check size={14} />
          ) : (
            <Target size={14} />
          )}
        </span>

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="text-tiny font-bold uppercase tracking-wider text-neutral-400 shrink-0">
              {t("label")}
            </span>
            <span className="text-xs font-semibold text-neutral-50 truncate">
              {reward.title}
            </span>
            {metaParts && (
              <span className="text-tiny font-medium text-neutral-400 shrink-0">
                · {metaParts}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 min-w-0">
            <ProgressBar
              decorative
              percent={percent}
              className="h-1.5 flex-1 bg-neutral-700/70 dark:bg-white/10"
              fillClassName={
                isReady && !isLockedByDebt
                  ? "bg-emerald-500 dark:bg-emerald-400"
                  : isGamified
                    ? "bg-amber-500 dark:bg-gold"
                    : "bg-primary dark:bg-primary-light"
              }
            />
            <span className="inline-flex items-center gap-1 font-mono text-tiny font-semibold tabular-nums shrink-0 text-neutral-200">
              <CoinIcon size={11} withGlow={false} />
              <span>
                {formatCoins(Math.min(clampedCoins, price), { locale })} /{" "}
                {formatCoins(price, { locale })}
              </span>
              <span
                className={cn(
                  "ml-0.5",
                  isReady && !isLockedByDebt
                    ? "text-success-300 dark:text-emerald-400"
                    : "text-neutral-400",
                )}
              >
                ({percent}%)
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 justify-between sm:justify-end">
        {isLockedByDebt ? (
          <span className="text-tiny font-semibold text-danger-500 dark:text-rose-300 truncate">
            {t("lockedByDebt")}
          </span>
        ) : isReady ? (
          <button
            type="button"
            disabled={!canRedeemNow || isRedeeming}
            title={isBackpackFull ? backpackFullTooltip : undefined}
            onClick={() => onRedeem(reward)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-success-300 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {isRedeeming ? (
              <Loader2
                size={12}
                className="motion-safe:animate-spin shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Check size={12} className="shrink-0" aria-hidden="true" />
            )}
            <span>{t("redeemButton")}</span>
          </button>
        ) : (
          <span className="text-tiny font-medium text-neutral-400 whitespace-nowrap">
            {t(isGamified ? "missingGamified" : "missingProductivity", {
              amount: formatCoins(missingAmount, { locale }),
            })}
          </span>
        )}

        {onFocusVariant && !isReady && (
          <button
            type="button"
            onClick={onFocusVariant}
            className="inline-flex items-center px-2.5 py-1 pointer-coarse:min-h-10 rounded-lg border border-neutral-600/80 dark:border-white/15 bg-surface/70 hover:bg-surface-hover dark:bg-white/6 dark:hover:bg-white/10 text-neutral-200 text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("selectTierButton")}
          </button>
        )}

        <button
          type="button"
          disabled={isUpdatingGoal}
          onClick={onClearGoal}
          title={t("clearTitle")}
          aria-label={t("clearAria")}
          className="size-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg border border-transparent text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {isUpdatingGoal ? (
            <Loader2
              size={13}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <X size={14} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
