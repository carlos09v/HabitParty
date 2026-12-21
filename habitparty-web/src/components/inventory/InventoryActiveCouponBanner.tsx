"use client";

import { ArrowRight, Check, Pause, Play, Radio } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { useIsClient } from "@/hooks/useIsClient";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { InventoryItem } from "@/types/inventory";
import { cn } from "@/utils";
import {
  formatBackpackItemRemainingTime,
  formatFocusTime,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";

interface InventoryActiveCouponBannerProps {
  items: InventoryItem[];
  isGamified: boolean;
  onCompleteCoupon: (item: InventoryItem) => void;
}

/**
 * Leaf isolado que exibe um banner compacto no `bottomSlot` do WelcomeCard da Mochila
 * quando há um cupom rodando/pausado ao vivo no timer de Foco ou um cupom esgotado
 * pronto para conclusão, evitando re-renderizar a grade ao cada tick do cronômetro.
 */
export const InventoryActiveCouponBanner = memo(
  function InventoryActiveCouponBanner({
    items,
    isGamified,
    onCompleteCoupon,
  }: InventoryActiveCouponBannerProps) {
    const t = useTranslations("inventory.container.activeBanner");
    const router = useRouter();
    const isClient = useIsClient();

    const liveSnapshot = useFocusTimerStore((state) => {
      if (
        !state.isActive ||
        state.target?.type !== "inventory" ||
        !state.target.id
      ) {
        return null;
      }
      return `${state.target.id}|${state.isPaused ? "P" : "R"}|${state.secondsRemaining}`;
    });

    let liveItemId: string | null = null;
    let isRunning = false;
    let liveSeconds = 0;

    if (isClient && liveSnapshot) {
      const [id, flag, secs] = liveSnapshot.split("|");
      liveItemId = id || null;
      isRunning = flag === "R";
      liveSeconds = Number(secs);
    }

    const liveItem = liveItemId
      ? items.find(
          (item) =>
            item.id === liveItemId ||
            item.inventoryItemId === liveItemId ||
            Boolean(item.itemIds?.includes(liveItemId)),
        )
      : undefined;

    const depletedCoupon = !liveItem
      ? items.find(
          (item) =>
            (item.reward.type === "TimeBased" ||
              item.reward.type === "TIME_BASED") &&
            isBackpackItemTimeDepleted(item.remainingSeconds),
        )
      : undefined;

    const targetItem = liveItem ?? depletedCoupon;
    if (!targetItem) {
      return null;
    }

    const isDepleted = !liveItem;
    const focusTargetId =
      liveItemId ||
      targetItem.itemIds?.[0] ||
      targetItem.inventoryItemId ||
      targetItem.id;

    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className={cn(
              "size-8 rounded-lg border flex items-center justify-center shrink-0",
              isDepleted
                ? "bg-emerald-500/15 border-emerald-500/40 text-success-300 dark:text-emerald-300"
                : isRunning
                  ? "bg-emerald-500/15 border-emerald-500/40 text-success-300 dark:text-emerald-300"
                  : isGamified
                    ? "bg-amber-500/12 border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 dark:text-gold"
                    : "bg-sky-500/12 border-sky-500/40 text-sky-700 dark:bg-info/15 dark:border-info/40 dark:text-info",
            )}
            aria-hidden="true"
          >
            {isDepleted ? (
              <Check size={14} />
            ) : (
              <Radio
                size={14}
                className={cn(isRunning && "motion-safe:animate-pulse")}
              />
            )}
          </span>

          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <span className="text-tiny font-bold uppercase tracking-wider text-neutral-400 shrink-0">
                {isDepleted
                  ? t("depletedLabel")
                  : isRunning
                    ? t("runningLabel")
                    : t("pausedLabel")}
              </span>
              <span className="text-xs font-semibold text-neutral-50 truncate">
                {targetItem.reward.title}
              </span>
              {targetItem.selectedQueueTitle && (
                <span className="text-tiny font-medium text-primary dark:text-primary-light truncate">
                  · {targetItem.selectedQueueTitle}
                </span>
              )}
            </div>
            <span className="text-tiny font-mono tabular-nums text-neutral-300">
              {isDepleted
                ? t("depletedHint")
                : Number.isFinite(liveSeconds)
                  ? formatFocusTime(liveSeconds)
                  : formatBackpackItemRemainingTime(
                      targetItem.remainingSeconds ?? 0,
                    )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 justify-end">
          {isDepleted ? (
            <button
              type="button"
              onClick={() => onCompleteCoupon(targetItem)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-success-300 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Check size={12} aria-hidden="true" />
              <span>{t("completeButton")}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => useFocusTimerStore.getState().toggleTimer()}
                aria-label={isRunning ? t("pauseAria") : t("resumeAria")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-neutral-600/80 dark:border-white/15 bg-surface/70 hover:bg-surface-hover dark:bg-white/6 dark:hover:bg-white/10 text-neutral-100 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {isRunning ? (
                  <Pause size={12} aria-hidden="true" />
                ) : (
                  <Play size={12} aria-hidden="true" />
                )}
                <span>{isRunning ? t("pauseButton") : t("resumeButton")}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  router.push(`/focus?from=inventory&itemId=${focusTargetId}`)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-10 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span>{t("goToFocusButton")}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  },
);
