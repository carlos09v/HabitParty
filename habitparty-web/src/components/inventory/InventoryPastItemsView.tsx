"use client";

import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  ListChecks,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { Input } from "@/components/ui/Input";
import { PACKAGE_LEVEL_COLOR } from "@/constants/reward";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { ViewMode } from "@/types/ui";
import { cn, formatCoins } from "@/utils";
import { formatDateTime } from "@/utils/date";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  getRewardIcon,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

export type PastStatusFilter = "ALL" | "CONSUMED" | "DISCARDED";

interface InventoryPastItemsViewProps {
  items: InventoryItemResponseDTO[];
  isLoading: boolean;
  error: string | null;
  isGamified: boolean;
  viewMode: ViewMode;
  statusFilter: PastStatusFilter;
  onStatusFilterChange: (next: PastStatusFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  page: number;
  totalPages: number;
  totalElements: number;
  consumedCount: number;
  discardedCount: number;
  onPageChange: (nextPage: number) => void;
  onRefresh: () => void;
}

export function InventoryPastItemsView({
  items,
  isLoading,
  error,
  isGamified,
  viewMode,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  page,
  totalPages,
  totalElements,
  consumedCount,
  discardedCount,
  onPageChange,
  onRefresh,
}: InventoryPastItemsViewProps) {
  const t = useTranslations("inventory.container.pastView");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const { timeFormat } = useTimeFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);

  const allCount = consumedCount + discardedCount;

  const resolveDurationMins = (item: InventoryItemResponseDTO): number => {
    const secs =
      typeof item.originalDurationSeconds === "number" &&
      item.originalDurationSeconds > 0
        ? item.originalDurationSeconds
        : typeof item.remainingSeconds === "number" && item.remainingSeconds > 0
          ? item.remainingSeconds
          : 0;
    return secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0;
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className={cn(APP_SEGMENT_CONTAINER, "flex-wrap")}>
          {(
            [
              { id: "ALL", label: t("filterAll", { count: allCount }) },
              {
                id: "CONSUMED",
                label: t("filterConsumed", { count: consumedCount }),
              },
              {
                id: "DISCARDED",
                label: t("filterDiscarded", { count: discardedCount }),
              },
            ] as const
          ).map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusFilterChange(pill.id)}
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

        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
          <search className="relative flex items-center flex-1 sm:flex-initial sm:w-56 min-w-40">
            <Search
              size={13}
              className="absolute left-2.5 text-neutral-400 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchAria")}
              compact
              className="pl-8 pr-7 text-xs w-full"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                aria-label={t("clearSearchAria")}
                className="absolute right-1.5 p-1 rounded text-neutral-400 hover:text-neutral-100 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </search>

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
          className={cn(
            "gap-3 motion-safe:animate-pulse",
            viewMode === "list"
              ? "flex flex-col"
              : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
          )}
        >
          <span className="sr-only">{t("loading")}</span>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="app-card flex items-start gap-3 p-3.5 rounded-xl border"
            >
              <div className="size-10 rounded-xl bg-neutral-700/50 dark:bg-white/10 shrink-0" />
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-3/5 rounded bg-neutral-700/60 dark:bg-white/12" />
                  <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/8" />
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/6" />
                  <div className="h-4 w-12 rounded bg-neutral-700/35 dark:bg-white/5" />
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
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center gap-2 py-14 px-4 rounded-2xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30">
          <Archive size={28} className="text-neutral-400" aria-hidden="true" />
          <p className="text-sm font-bold text-neutral-200">
            {searchQuery.trim() ? t("noSearchResultsTitle") : t("emptyTitle")}
          </p>
          <p className="text-xs text-neutral-400 max-w-md">
            {searchQuery.trim()
              ? t("noSearchResultsDescription")
              : isGamified
                ? t("emptyDescriptionGamified")
                : t("emptyDescriptionProductivity")}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => onSearchQueryChange("")}
              className={cn(APP_ACTION_SECONDARY, "mt-1")}
            >
              {t("clearSearch")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            className={cn(
              viewMode === "list"
                ? "flex flex-col gap-2"
                : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3",
            )}
          >
            {items.map((item, idx) => {
              const ItemIcon = getRewardIcon(
                item.rewardIcon,
                item.rewardType ?? "SingleUse",
              );
              const isDiscarded = item.status === "DISCARDED";
              const typeKey = toRewardTypeMessageKey(item.rewardType);
              const pkgKey = toPackageMessageKey(item.rewardPackageLevel);
              const showPkg = pkgKey !== "NONE";
              const durationMins = resolveDurationMins(item);
              const resolvedLabel = item.resolvedAt
                ? formatDateTime(item.resolvedAt, {
                    locale,
                    dateFormat,
                    timeFormat,
                    timeZone: userTimeZone,
                  })
                : null;

              return (
                <article
                  key={item.inventoryItemId ?? `past-${idx}`}
                  className={cn(
                    "app-card rounded-xl border",
                    viewMode === "list"
                      ? "flex flex-wrap sm:flex-nowrap items-center gap-3 px-3.5 py-2.5"
                      : "flex items-start gap-3 p-3.5",
                  )}
                >
                  <div
                    className={cn(
                      "rounded-xl border flex items-center justify-center shrink-0",
                      viewMode === "list" ? "size-9" : "size-10",
                      isDiscarded
                        ? "bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-400"
                        : "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400",
                    )}
                  >
                    <ItemIcon size={18} aria-hidden="true" />
                  </div>

                  <div
                    className={cn(
                      "flex flex-col gap-1 min-w-0 flex-1",
                      viewMode === "list" &&
                        "sm:flex-row sm:items-center sm:justify-between sm:gap-3",
                    )}
                  >
                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-neutral-100 truncate">
                          {item.rewardName || t("unnamedItem")}
                        </h3>
                        {viewMode !== "list" && (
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
                        )}
                      </div>

                      {item.selectedQueueTitle && (
                        <div className="inline-flex items-center gap-1 text-tiny font-medium text-primary dark:text-primary-light min-w-0">
                          <ListChecks
                            size={11}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {item.selectedQueueTitle}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-label-g text-neutral-400">
                        <span className="px-1.5 py-0.5 rounded bg-surface/80 dark:bg-white/4 border border-neutral-700/60 dark:border-white/10">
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
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock size={10} aria-hidden="true" />
                            <span>{formatFocusMinutes(durationMins)}</span>
                          </span>
                        )}
                        {resolvedLabel && (
                          <span className="inline-flex items-center gap-1 font-mono text-tiny tabular-nums text-neutral-400">
                            <CalendarClock size={10} aria-hidden="true" />
                            <span>{resolvedLabel}</span>
                          </span>
                        )}
                        {viewMode !== "list" &&
                          typeof item.rewardPrice === "number" &&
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

                    {viewMode === "list" && (
                      <div className="flex items-center gap-2.5 shrink-0">
                        {typeof item.rewardPrice === "number" &&
                          item.rewardPrice > 0 && (
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-gold-ink dark:text-gold tabular-nums">
                              <CoinIcon size={12} withGlow={false} />
                              <span>
                                {formatCoins(item.rewardPrice, { locale })}
                              </span>
                            </span>
                          )}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-tiny font-semibold shrink-0",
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
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label={t("paginationAria")}
              className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-700/60 dark:border-white/10 text-xs text-neutral-300"
            >
              <span className="font-mono text-label-g text-neutral-400 tabular-nums">
                {t("paginationSummary", {
                  page: page + 1,
                  totalPages,
                  total: totalElements,
                })}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 0 || isLoading}
                  onClick={() => onPageChange(page - 1)}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "px-2.5 py-1 text-xs disabled:opacity-45 disabled:cursor-not-allowed",
                  )}
                >
                  <ChevronLeft size={13} aria-hidden="true" />
                  <span>{t("prevPage")}</span>
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages || isLoading}
                  onClick={() => onPageChange(page + 1)}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "px-2.5 py-1 text-xs disabled:opacity-45 disabled:cursor-not-allowed",
                  )}
                >
                  <span>{t("nextPage")}</span>
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
