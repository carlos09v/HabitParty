"use client";

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  History,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { PACKAGE_LEVEL_COLOR } from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  getRewardIcon,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

type PastStatusFilter = "ALL" | "CONSUMED" | "DISCARDED";

interface InventoryPastItemsViewProps {
  items: InventoryItemResponseDTO[];
  isLoading: boolean;
  error: string | null;
  isGamified: boolean;
  onRefresh: () => void;
}

export function InventoryPastItemsView({
  items,
  isLoading,
  error,
  isGamified,
  onRefresh,
}: InventoryPastItemsViewProps) {
  const t = useTranslations("inventory.container.pastView");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;
  const [statusFilter, setStatusFilter] = useState<PastStatusFilter>("ALL");

  const counts = useMemo(() => {
    let consumed = 0;
    let discarded = 0;
    for (const item of items) {
      if (item.status === "DISCARDED") {
        discarded += 1;
      } else {
        consumed += 1;
      }
    }
    return { all: items.length, consumed, discarded };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (statusFilter === "ALL") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className={cn(APP_SEGMENT_CONTAINER, "flex-wrap")}>
          {(
            [
              { id: "ALL", label: t("filterAll", { count: counts.all }) },
              {
                id: "CONSUMED",
                label: t("filterConsumed", { count: counts.consumed }),
              },
              {
                id: "DISCARDED",
                label: t("filterDiscarded", { count: counts.discarded }),
              },
            ] as const
          ).map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(pill.id)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap",
                  active ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                )}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={onRefresh}
            className={APP_ACTION_SECONDARY}
          >
            <RefreshCw
              size={12}
              className={cn(isLoading && "motion-safe:animate-spin")}
              aria-hidden="true"
            />
            <span>{t("refresh")}</span>
          </button>

          <Link href="/history?tab=BACKPACK" className={APP_ACTION_GHOST}>
            <History size={12} aria-hidden="true" />
            <span>{t("fullHistoryLink")}</span>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div
          aria-busy="true"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 motion-safe:animate-pulse"
        >
          <span className="sr-only">{t("loading")}</span>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="app-card flex items-start gap-3 p-3.5 rounded-xl border"
            >
              <div className="w-10 h-10 rounded-xl bg-neutral-700/50 dark:bg-white/10 shrink-0" />
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-3/5 rounded bg-neutral-700/60 dark:bg-white/12" />
                  <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/[0.08]" />
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                  <div className="h-4 w-12 rounded bg-neutral-700/35 dark:bg-white/[0.05]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-500/35 bg-danger-500/10 p-4 text-xs text-danger-300"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 rounded-lg bg-danger-500 hover:bg-danger-hover text-white font-bold cursor-pointer transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center gap-2 py-14 px-4 rounded-2xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30">
          <Archive size={28} className="text-neutral-400" aria-hidden="true" />
          <p className="text-sm font-bold text-neutral-200">
            {t("emptyTitle")}
          </p>
          <p className="text-xs text-neutral-400 max-w-md">
            {isGamified
              ? t("emptyDescriptionGamified")
              : t("emptyDescriptionProductivity")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleItems.map((item, idx) => {
            const ItemIcon = getRewardIcon(
              item.rewardIcon,
              item.rewardType ?? "SingleUse",
            );
            const isDiscarded = item.status === "DISCARDED";
            const typeKey = toRewardTypeMessageKey(item.rewardType);
            const pkgKey = toPackageMessageKey(item.rewardPackageLevel);
            const showPkg = pkgKey !== "NONE";
            const durationMins =
              typeof item.remainingSeconds === "number" &&
              item.remainingSeconds > 0
                ? Math.round(item.remainingSeconds / 60)
                : 0;

            return (
              <article
                key={item.inventoryItemId ?? `past-${idx}`}
                className="app-card flex items-start gap-3 p-3.5 rounded-xl border"
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl border flex items-center justify-center shrink-0",
                    isDiscarded
                      ? "bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-400"
                      : "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400",
                  )}
                >
                  <ItemIcon size={18} aria-hidden="true" />
                </div>

                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-neutral-100 truncate">
                      {item.rewardName || t("unnamedItem")}
                    </h3>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-tiny font-semibold shrink-0",
                        isDiscarded
                          ? "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                          : "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      )}
                    >
                      {isDiscarded ? (
                        <Trash2 size={10} aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={10} aria-hidden="true" />
                      )}
                      <span>
                        {isDiscarded
                          ? t("statusDiscarded")
                          : t("statusConsumed")}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-label-g text-neutral-400">
                    <span className="px-1.5 py-0.5 rounded bg-surface/80 dark:bg-white/[0.04] border border-neutral-700/60 dark:border-white/10">
                      {typeKey === "MysteryBox"
                        ? isGamified
                          ? tOptions("types.MysteryBox")
                          : tOptions("types.MysteryBoxProductivity")
                        : tOptions(`types.${typeKey}`)}
                    </span>
                    {showPkg && (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded border text-tiny font-semibold",
                          PACKAGE_LEVEL_COLOR[pkgKey],
                        )}
                      >
                        {tOptions(`packages.${pkgKey}`)}
                      </span>
                    )}
                    {typeKey === "TimeBased" && durationMins > 0 && (
                      <span className="font-mono tabular-nums">
                        {formatFocusMinutes(durationMins)}
                      </span>
                    )}
                    {typeof item.rewardPrice === "number" &&
                      item.rewardPrice > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-gold-ink dark:text-gold tabular-nums ml-auto">
                          <CoinIcon size={11} withGlow={false} />
                          <span>
                            {formatCoins(item.rewardPrice, { locale })}
                          </span>
                        </span>
                      )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
