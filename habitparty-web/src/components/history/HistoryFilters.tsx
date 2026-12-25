"use client";

import {
  Download,
  EyeOff,
  Loader2,
  Package,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { DatePicker } from "@/components/ui/DatePicker";
import { FilterBar } from "@/components/ui/FilterBar";
import { Select } from "@/components/ui/Select";
import {
  DEFAULT_HISTORY_PAGE_SIZE,
  DIRECTION_OPTIONS,
  EVENT_TYPE_FILTER_OPTIONS,
  HISTORY_PAGE_SIZE_OPTIONS,
  HISTORY_TABS,
  PERIOD_OPTIONS,
  REWARD_CATEGORY_FILTER_OPTIONS,
  REWARD_TYPE_FILTER_OPTIONS,
  SORT_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from "@/constants/history";
import { useDebouncedUrlSearch } from "@/hooks/useDebouncedUrlSearch";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  HistoryDirectionFilter,
  HistoryEventTypeFilter,
  HistoryPeriodFilter,
  HistoryRewardCategoryFilter,
  HistoryRewardTypeFilter,
  HistorySortOption,
  HistoryStatusFilter,
  HistoryTabId,
} from "@/types/history";
import { cn } from "@/utils/cn";
import { getTodayDateString } from "@/utils/date";
import { downloadBlob } from "@/utils/download";
import { getCachedNumberFormat } from "@/utils/economy";
import {
  buildHistoryBackendParams,
  buildHistoryHref,
  countActiveAdvancedFilters,
  hasActiveHistoryFilters,
  type NormalizedHistoryQuery,
  REWARD_FILTER_EVENT_TYPES,
} from "@/utils/historyUtils";

interface HistoryFiltersProps {
  query: NormalizedHistoryQuery;
  totalElements?: number;
}

export function HistoryFilters({ query, totalElements }: HistoryFiltersProps) {
  const t = useTranslations("history.filters");
  const tUtils = useTranslations("history.utils");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const router = useRouter();
  const pathname = usePathname();

  const [optimisticQuery, setOptimisticQuery] =
    useState<NormalizedHistoryQuery>(query);
  const [isCustomPeriodDraft, setIsCustomPeriodDraft] = useState(
    () => query.period === "CUSTOM" && !query.from && !query.to,
  );
  const [showAdvanced, setShowAdvanced] = useState(
    () => countActiveAdvancedFilters(query) > 0 || query.period === "CUSTOM",
  );
  const [isExporting, setIsExporting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prevServerAdvancedCountRef = useRef(countActiveAdvancedFilters(query));

  const latestQueryRef = useRef<NormalizedHistoryQuery>(optimisticQuery);

  const navigateWithQuery = (next: NormalizedHistoryQuery) => {
    setOptimisticQuery(next);
    latestQueryRef.current = next;
    const href = buildHistoryHref(pathname, { ...next, page: 1 });
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  };

  const { searchInput, setSearchInput, cancel, reset } = useDebouncedUrlSearch({
    currentSearch: query.search,
    onDebouncedChange: (trimmed) => {
      const rawLiveTag =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("tag")
          : null;
      const liveTag = rawLiveTag?.trim() ?? "";
      const next: NormalizedHistoryQuery = {
        ...latestQueryRef.current,
        tag: liveTag,
        search: trimmed,
        page: 1,
      };
      navigateWithQuery(next);
    },
  });

  useEffect(() => {
    latestQueryRef.current = {
      ...optimisticQuery,
      search: searchInput,
    };
  }, [optimisticQuery, searchInput]);

  useEffect(() => {
    setOptimisticQuery(query);
    if (query.period !== "CUSTOM" || query.from || query.to) {
      setIsCustomPeriodDraft(false);
    }
    const nextAdvancedCount = countActiveAdvancedFilters(query);
    // Só abre automaticamente quando filtros avançados passam de 0 -> >0 (ex.: navegação externa/URL);
    // nunca fecha o painel à força enquanto o usuário está interagindo nele.
    if (nextAdvancedCount > 0 && prevServerAdvancedCountRef.current === 0) {
      setShowAdvanced(true);
    }
    prevServerAdvancedCountRef.current = nextAdvancedCount;
  }, [query]);

  const localizedPeriodOptions = useMemo(
    () =>
      PERIOD_OPTIONS.map((opt) => ({
        value: opt.value,
        label: t(`periods.${opt.value}`),
      })),
    [t],
  );

  const localizedDirectionOptions = useMemo(
    () =>
      DIRECTION_OPTIONS.map((opt) => ({
        value: opt.value,
        label: t(`directions.${opt.value}`),
      })),
    [t],
  );

  const localizedSortOptions = useMemo(
    () =>
      SORT_OPTIONS.map((opt) => ({
        value: opt.value,
        label: t(`sorts.${opt.value}`),
      })),
    [t],
  );

  const localizedPageSizeOptions = useMemo(
    () =>
      HISTORY_PAGE_SIZE_OPTIONS.map((size) => ({
        value: String(size),
        label: t("pageSizeOption", { size }),
      })),
    [t],
  );

  const localizedRewardTypeOptions = useMemo(
    () =>
      REWARD_TYPE_FILTER_OPTIONS.map((opt) => ({
        value: opt.value,
        label:
          opt.value === "ALL"
            ? t("rewardTypes.ALL")
            : opt.value === "MISTERY_BOX"
              ? isGamified
                ? tUtils("rewardTypes.MISTERY_BOX_GAMIFIED")
                : tUtils("rewardTypes.MISTERY_BOX_PRODUCTIVITY")
              : tUtils(`rewardTypes.${opt.value}`),
      })),
    [t, tUtils, isGamified],
  );

  const localizedRewardCategoryOptions = useMemo(
    () =>
      REWARD_CATEGORY_FILTER_OPTIONS.map((opt) => ({
        value: opt.value,
        label:
          opt.value === "ALL" || opt.value === "CONSTRUCTIVE"
            ? t(`rewardCategories.${opt.value}`)
            : tUtils(`rewardCategories.${opt.value}`),
      })),
    [t, tUtils],
  );

  const localizedEventTypeOptions = useMemo(
    () =>
      EVENT_TYPE_FILTER_OPTIONS.map((opt) => {
        if (opt.value === "ALL" || opt.value === "PENALTIES") {
          return { value: opt.value, label: t(`eventTypes.${opt.value}`) };
        }
        const prodKey =
          `transactionTypes.${opt.value}_PRODUCTIVITY` as Parameters<
            typeof tUtils.has
          >[0];
        const baseKey = `transactionTypes.${opt.value}` as Parameters<
          typeof tUtils.has
        >[0];
        const label =
          !isGamified && tUtils.has(prodKey)
            ? tUtils(prodKey as Parameters<typeof tUtils>[0])
            : tUtils.has(baseKey)
              ? tUtils(baseKey as Parameters<typeof tUtils>[0])
              : opt.value;
        return { value: opt.value, label };
      }),
    [t, tUtils, isGamified],
  );

  const localizedStatusOptions = useMemo(
    () =>
      STATUS_FILTER_OPTIONS.map((opt) => ({
        value: opt.value,
        label: t(`statuses.${opt.value}`),
      })),
    [t],
  );

  const isHiddenView = optimisticQuery.visibility === "HIDDEN";
  const isBackpackTab = optimisticQuery.tab === "BACKPACK";
  const isRewardEventType = REWARD_FILTER_EVENT_TYPES.has(
    optimisticQuery.eventType,
  );
  const showRewardFiltersInContextRow =
    optimisticQuery.tab === "SHOPPING" && optimisticQuery.eventType === "ALL";
  const showRewardFiltersInAdvanced =
    (optimisticQuery.tab === "ALL" && optimisticQuery.eventType === "ALL") ||
    isRewardEventType;
  const showCustomRangePickers =
    isCustomPeriodDraft || optimisticQuery.period === "CUSTOM";
  const displayedPeriodValue: HistoryPeriodFilter = isCustomPeriodDraft
    ? "CUSTOM"
    : optimisticQuery.period;

  const applyFilterPatch = (patch: Partial<NormalizedHistoryQuery>) => {
    cancel();
    const base: NormalizedHistoryQuery = {
      ...optimisticQuery,
      search: searchInput,
    };
    const next: NormalizedHistoryQuery = {
      ...base,
      ...patch,
      search: patch.search !== undefined ? patch.search : base.search.trim(),
      page: 1,
    };
    if (patch.period && patch.period !== "CUSTOM") {
      next.from = "";
      next.to = "";
      setIsCustomPeriodDraft(false);
    }
    navigateWithQuery(next);
  };

  const handleCustomDateChange = (field: "from" | "to", value: string) => {
    const nextFrom = field === "from" ? value : optimisticQuery.from;
    const nextTo = field === "to" ? value : optimisticQuery.to;
    if (!nextFrom && !nextTo) {
      setIsCustomPeriodDraft(false);
      applyFilterPatch({ period: "ALL", from: "", to: "" });
      return;
    }
    setIsCustomPeriodDraft(false);
    applyFilterPatch({
      period: "CUSTOM",
      from: nextFrom,
      to: nextTo,
    });
  };

  const handleTabChange = (tabId: HistoryTabId) => {
    if (tabId === optimisticQuery.tab) return;
    const allowRewardFilters = tabId === "ALL" || tabId === "SHOPPING";
    applyFilterPatch({
      tab: tabId,
      ...(optimisticQuery.eventType !== "ALL" ? { eventType: "ALL" } : {}),
      ...(tabId !== "ALL" ? { includeOperational: false } : {}),
      ...(tabId === "BACKPACK" ? { direction: "ALL" } : {}),
      ...(!allowRewardFilters
        ? { rewardType: "ALL", rewardCategory: "ALL" }
        : {}),
    });
  };

  // Ativação manual (MWG tabs): setas movem apenas o foco para não disparar router.replace/fetch nas abas intermediárias; Enter/Espaço ativam via onClick
  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const count = HISTORY_TABS.length;
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % count;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + count) % count;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = count - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      tabButtonRefs.current[nextIndex]?.focus();
    }
  };

  const handlePeriodChange = (val: string) => {
    const nextPeriod = (val as HistoryPeriodFilter) || "ALL";
    if (nextPeriod === displayedPeriodValue) return;
    if (nextPeriod === "CUSTOM") {
      setShowAdvanced(true);
      // Abre os seletores de data sem disparar fetch RSC imediato com hoje..hoje
      if (!optimisticQuery.from && !optimisticQuery.to) {
        setIsCustomPeriodDraft(true);
      } else {
        applyFilterPatch({ period: "CUSTOM" });
      }
      return;
    }
    setIsCustomPeriodDraft(false);
    applyFilterPatch({ period: nextPeriod, from: "", to: "" });
  };

  const handleClearAll = () => {
    reset("");
    setIsCustomPeriodDraft(false);
    setShowAdvanced(false);
    navigateWithQuery({
      tab: "ALL",
      period: "ALL",
      from: "",
      to: "",
      search: "",
      direction: "ALL",
      sort: "NEWEST",
      rewardType: "ALL",
      rewardCategory: "ALL",
      includeOperational: false,
      tag: "",
      eventType: "ALL",
      status: "ALL",
      visibility: isHiddenView ? "HIDDEN" : "VISIBLE",
      page: 1,
      size: DEFAULT_HISTORY_PAGE_SIZE,
    });
  };

  const handleToggleVisibility = () => {
    applyFilterPatch({
      visibility: isHiddenView ? "VISIBLE" : "HIDDEN",
      includeOperational: false,
    });
  };

  const handleToggleIncludeOperational = () => {
    const nextValue = !optimisticQuery.includeOperational;
    applyFilterPatch({
      includeOperational: nextValue,
      ...(nextValue
        ? {
            ...(optimisticQuery.direction !== "ALL"
              ? { direction: "ALL" as const }
              : {}),
            ...(optimisticQuery.rewardType !== "ALL"
              ? { rewardType: "ALL" as const }
              : {}),
            ...(optimisticQuery.rewardCategory !== "ALL"
              ? { rewardCategory: "ALL" as const }
              : {}),
            ...(optimisticQuery.eventType !== "ALL"
              ? { eventType: "ALL" as const }
              : {}),
          }
        : {}),
    });
  };

  const handleExportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const current: NormalizedHistoryQuery = {
        ...optimisticQuery,
        search: searchInput.trim(),
      };
      const params = buildHistoryBackendParams(current, {
        omitVisibility: true,
      });

      const qs = params.toString();
      const response = await fetch(
        `/api/transactions/export${qs ? `?${qs}` : ""}`,
        { method: "GET" },
      );

      if (response.status === 401) {
        const { redirectToSessionExpiredSignIn } = await import(
          "@/utils/authRedirect"
        );
        redirectToSessionExpiredSignIn();
        return;
      }

      if (!response.ok) {
        let message = t("toasts.exportError");
        try {
          const errJson = await response.json();
          if (errJson?.error) message = String(errJson.error);
        } catch {
          // Mantém mensagem padrão
        }
        toast.error(message);
        return;
      }

      const maxRowsRaw = response.headers.get("X-Export-Max-Rows");
      const maxRows = maxRowsRaw ? Number.parseInt(maxRowsRaw, 10) : null;

      const csvBlob = await response.blob();
      const dateStr = getTodayDateString(new Date(), userTimeZone);
      const tabSuffix =
        current.tab !== "ALL" ? `_${current.tab.toLowerCase()}` : "";
      const periodSuffix =
        current.period !== "ALL" ? `_${current.period.toLowerCase()}` : "";
      const prefix = t("csvFilenamePrefix");

      downloadBlob(
        csvBlob,
        `${prefix}${tabSuffix}${periodSuffix}_${dateStr}.csv`,
      );

      if (
        maxRows !== null &&
        Number.isFinite(maxRows) &&
        typeof totalElements === "number" &&
        totalElements > maxRows
      ) {
        const numberFmt = getCachedNumberFormat(locale);
        toast.warning(
          t("toasts.exportTruncated", {
            maxRows: numberFmt.format(maxRows),
            total: numberFmt.format(totalElements),
          }),
          { duration: 7000 },
        );
      } else {
        toast.success(t("toasts.exportSuccess"));
      }
    } catch {
      toast.error(t("toasts.saveFileError"));
    } finally {
      setIsExporting(false);
    }
  };

  const effectiveQuery: NormalizedHistoryQuery = {
    ...optimisticQuery,
    search: searchInput,
  };
  const activeFilters =
    hasActiveHistoryFilters({ ...effectiveQuery, visibility: "VISIBLE" }) ||
    optimisticQuery.sort !== "NEWEST" ||
    optimisticQuery.size !== DEFAULT_HISTORY_PAGE_SIZE;

  const advancedCount = countActiveAdvancedFilters(optimisticQuery);

  const collapsedAdvancedChips: Array<{
    key: string;
    label: string;
    onRemove: () => void;
  }> = [];

  if (!showAdvanced && advancedCount > 0) {
    if (
      optimisticQuery.period === "CUSTOM" &&
      (optimisticQuery.from || optimisticQuery.to)
    ) {
      const rangeText = [optimisticQuery.from, optimisticQuery.to]
        .filter(Boolean)
        .join(" → ");
      collapsedAdvancedChips.push({
        key: "custom-period",
        label: `${t("periods.CUSTOM")}: ${rangeText}`,
        onRemove: () => applyFilterPatch({ period: "ALL", from: "", to: "" }),
      });
    }

    if (optimisticQuery.direction !== "ALL") {
      collapsedAdvancedChips.push({
        key: "direction",
        label: t(`directions.${optimisticQuery.direction}`),
        onRemove: () => applyFilterPatch({ direction: "ALL" }),
      });
    }

    if (optimisticQuery.eventType !== "ALL") {
      const etLabel =
        localizedEventTypeOptions.find(
          (o) => o.value === optimisticQuery.eventType,
        )?.label ?? optimisticQuery.eventType;
      collapsedAdvancedChips.push({
        key: "eventType",
        label: `${t("eventTypeLabel")}: ${etLabel}`,
        onRemove: () => applyFilterPatch({ eventType: "ALL" }),
      });
    }

    if (optimisticQuery.status !== "ALL") {
      collapsedAdvancedChips.push({
        key: "status",
        label: `${t("statusLabel")}: ${t(`statuses.${optimisticQuery.status}`)}`,
        onRemove: () => applyFilterPatch({ status: "ALL" }),
      });
    }

    if (optimisticQuery.sort !== "NEWEST") {
      collapsedAdvancedChips.push({
        key: "sort",
        label: `${t("sortLabel")}: ${t(`sorts.${optimisticQuery.sort}`)}`,
        onRemove: () => applyFilterPatch({ sort: "NEWEST" }),
      });
    }

    if (optimisticQuery.size !== DEFAULT_HISTORY_PAGE_SIZE) {
      collapsedAdvancedChips.push({
        key: "size",
        label: t("pageSizeOption", { size: optimisticQuery.size }),
        onRemove: () => applyFilterPatch({ size: DEFAULT_HISTORY_PAGE_SIZE }),
      });
    }
  }

  const rewardFilterControls = (
    <>
      <div className="flex flex-col gap-1 min-w-40">
        <span className="text-label-g font-semibold text-neutral-300">
          {t("rewardTypeLabel")}
        </span>
        <Select
          variant="filter"
          size="md"
          active={optimisticQuery.rewardType !== "ALL"}
          options={localizedRewardTypeOptions}
          value={optimisticQuery.rewardType}
          onChange={(val) => {
            const nextRewardType = (val as HistoryRewardTypeFilter) || "ALL";
            applyFilterPatch({
              rewardType: nextRewardType,
              ...(optimisticQuery.eventType === "ALL" &&
              optimisticQuery.tab === "ALL" &&
              nextRewardType !== "ALL"
                ? { tab: "SHOPPING" as const, includeOperational: false }
                : {}),
            });
          }}
          aria-label={t("rewardTypeAria")}
          className="w-full"
        />
      </div>

      <div className="flex flex-col gap-1 min-w-44">
        <span className="text-label-g font-semibold text-neutral-300">
          {t("rewardCategoryLabel")}
        </span>
        <Select
          variant="filter"
          size="md"
          active={optimisticQuery.rewardCategory !== "ALL"}
          options={localizedRewardCategoryOptions}
          value={optimisticQuery.rewardCategory}
          onChange={(val) => {
            const nextRewardCategory =
              (val as HistoryRewardCategoryFilter) || "ALL";
            applyFilterPatch({
              rewardCategory: nextRewardCategory,
              ...(optimisticQuery.eventType === "ALL" &&
              optimisticQuery.tab === "ALL" &&
              nextRewardCategory !== "ALL"
                ? { tab: "SHOPPING" as const, includeOperational: false }
                : {}),
            });
          }}
          aria-label={t("rewardCategoryAria")}
          className="w-full"
        />
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-2.5">
      <FilterBar
        search={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: t("searchPlaceholder"),
        }}
        leftActions={
          <div
            role="tablist"
            aria-label={t("tabsAria")}
            className={cn(
              APP_SEGMENT_CONTAINER,
              "shrink-0 overflow-x-auto max-w-full custom-scrollbar",
            )}
          >
            {HISTORY_TABS.map((tab, idx) => {
              const isActive = optimisticQuery.tab === tab.id;
              const tabLabel =
                tab.id === "BACKPACK"
                  ? isGamified
                    ? t("tabs.BACKPACK_GAMIFIED")
                    : t("tabs.BACKPACK_PRODUCTIVITY")
                  : tab.id === "SHOPPING"
                    ? isGamified
                      ? t("tabs.SHOPPING_GAMIFIED")
                      : t("tabs.SHOPPING_PRODUCTIVITY")
                    : t(`tabs.${tab.id}`);

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabButtonRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleTabChange(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs transition-colors duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                  )}
                >
                  {tabLabel}
                </button>
              );
            })}
          </div>
        }
        middleActions={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-semibold text-neutral-300 hidden sm:inline">
                {t("periodLabel")}
              </span>
              <Select
                variant="filter"
                size="sm"
                active={displayedPeriodValue !== "ALL"}
                options={localizedPeriodOptions}
                value={displayedPeriodValue}
                onChange={handlePeriodChange}
                aria-label={t("periodAria")}
                className="w-36 sm:w-44"
              />
            </div>

            {optimisticQuery.tab === "ALL" && !isHiddenView && (
              <button
                type="button"
                role="switch"
                aria-checked={optimisticQuery.includeOperational}
                onClick={handleToggleIncludeOperational}
                title={
                  isGamified
                    ? t("includeOperationalTitleGamified")
                    : t("includeOperationalTitleProductivity")
                }
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  optimisticQuery.includeOperational
                    ? "border-primary/45 bg-primary/12 text-primary dark:border-primary-light/45 dark:bg-primary/25 dark:text-primary-light"
                    : "border-neutral-700/75 dark:border-white/15 bg-card dark:bg-surface/60 text-neutral-300 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30",
                )}
              >
                <Package size={13} aria-hidden="true" className="shrink-0" />
                <span className="whitespace-nowrap">
                  {isGamified
                    ? t("includeOperationalLabelGamified")
                    : t("includeOperationalLabelProductivity")}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors",
                    optimisticQuery.includeOperational
                      ? "bg-primary dark:bg-primary-light"
                      : "bg-neutral-600/80 dark:bg-white/20",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-2.5 w-2.5 rounded-full bg-white transition-transform motion-reduce:transition-none",
                      optimisticQuery.includeOperational
                        ? "translate-x-3"
                        : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                showAdvanced || advancedCount > 0
                  ? "border-primary/45 bg-primary/12 text-primary dark:border-primary-light/45 dark:bg-primary/25 dark:text-primary-light font-semibold"
                  : "border-neutral-700/75 dark:border-white/15 bg-card dark:bg-surface/60 text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30 font-medium",
              )}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              <span>{t("advancedToggle")}</span>
              {advancedCount > 0 && (
                <span className="px-1.5 py-0.5 min-w-4 rounded-full bg-primary text-on-primary text-tiny font-mono font-semibold tabular-nums leading-none inline-flex items-center justify-center">
                  {advancedCount}
                </span>
              )}
            </button>

            {activeFilters && (
              <button
                type="button"
                onClick={handleClearAll}
                className={APP_ACTION_GHOST}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{t("clearAll")}</span>
              </button>
            )}

            <output
              aria-live="polite"
              className="inline-flex items-center text-primary dark:text-primary-light"
            >
              {isPending && (
                <>
                  <Loader2
                    size={14}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{t("updatingStatus")}</span>
                </>
              )}
            </output>
          </div>
        }
        rightActions={
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleVisibility}
              aria-pressed={isHiddenView}
              title={
                isHiddenView ? t("backToStatementTitle") : t("viewHiddenTitle")
              }
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isHiddenView
                  ? "border-primary/45 bg-primary/12 text-primary dark:border-primary-light/45 dark:bg-primary/25 dark:text-primary-light font-semibold"
                  : "border-neutral-700/75 dark:border-white/15 bg-card dark:bg-surface/60 text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30 font-medium",
              )}
            >
              <EyeOff size={13} aria-hidden="true" />
              <span className="hidden sm:inline">
                {isHiddenView ? t("backToStatement") : t("viewHiddenButton")}
              </span>
              <span className="sm:hidden">
                {isHiddenView
                  ? t("backToStatementShort")
                  : t("viewHiddenShort")}
              </span>
            </button>

            {!isHiddenView && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={isExporting}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "whitespace-nowrap shrink-0",
                )}
                title={t("exportButtonTitle")}
              >
                {isExporting ? (
                  <Loader2
                    size={14}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Download size={14} aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isExporting ? t("exporting") : t("exportCsvButton")}
                </span>
                <span className="sm:hidden">
                  {isExporting ? t("exporting") : t("exportCsvShort")}
                </span>
              </button>
            )}
          </div>
        }
      />

      {showRewardFiltersInContextRow && (
        <div className="app-card flex flex-wrap items-end gap-3 p-3 rounded-xl">
          {rewardFilterControls}
        </div>
      )}

      {(optimisticQuery.tag || collapsedAdvancedChips.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {optimisticQuery.tag && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-primary/10 dark:bg-primary/18 border border-primary/30 dark:border-primary-light/30 text-xs font-semibold text-primary dark:text-primary-light">
              <span>#{optimisticQuery.tag}</span>
              <button
                type="button"
                onClick={() => applyFilterPatch({ tag: "" })}
                aria-label={t("removeFilterAria", {
                  label: `#${optimisticQuery.tag}`,
                })}
                className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded hover:bg-primary/15 dark:hover:bg-primary/30 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          )}
          {collapsedAdvancedChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-primary/10 dark:bg-primary/18 border border-primary/30 dark:border-primary-light/30 text-xs font-semibold text-primary dark:text-primary-light"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={t("removeFilterAria", { label: chip.label })}
                className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded hover:bg-primary/15 dark:hover:bg-primary/30 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {showAdvanced && (
        <div className="app-card flex flex-wrap items-end gap-3 p-3 rounded-xl animate-in fade-in duration-150">
          {showCustomRangePickers && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-end gap-2 flex-wrap">
                <div className="w-40">
                  <DatePicker
                    id="history-date-from"
                    label={t("dateFromLabel")}
                    value={optimisticQuery.from}
                    maxDate={optimisticQuery.to || undefined}
                    onChange={(val) => handleCustomDateChange("from", val)}
                    allowClear
                    compact
                  />
                </div>
                <div className="w-40">
                  <DatePicker
                    id="history-date-to"
                    label={t("dateToLabel")}
                    value={optimisticQuery.to}
                    minDate={optimisticQuery.from || undefined}
                    onChange={(val) => handleCustomDateChange("to", val)}
                    allowClear
                    compact
                  />
                </div>
              </div>
              {isCustomPeriodDraft && (
                <p className="text-label-g text-neutral-400">
                  {t("customRangePendingHint")}
                </p>
              )}
            </div>
          )}

          {showRewardFiltersInAdvanced && rewardFilterControls}

          <div className="flex flex-col gap-1 min-w-44">
            <span className="text-label-g font-semibold text-neutral-300">
              {t("eventTypeLabel")}
            </span>
            <Select
              variant="filter"
              size="md"
              active={optimisticQuery.eventType !== "ALL"}
              options={localizedEventTypeOptions}
              value={optimisticQuery.eventType}
              onChange={(val) => {
                const nextEventType = (val as HistoryEventTypeFilter) || "ALL";
                const preservesRewardFilters =
                  nextEventType === "ALL" ||
                  REWARD_FILTER_EVENT_TYPES.has(nextEventType);
                applyFilterPatch({
                  eventType: nextEventType,
                  ...(nextEventType !== "ALL"
                    ? {
                        tab: "ALL" as const,
                        includeOperational: false,
                        ...(!preservesRewardFilters
                          ? { rewardType: "ALL", rewardCategory: "ALL" }
                          : {}),
                      }
                    : {}),
                });
              }}
              aria-label={t("eventTypeAria")}
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-36">
            <span className="text-label-g font-semibold text-neutral-300">
              {t("statusLabel")}
            </span>
            <Select
              variant="filter"
              size="md"
              active={optimisticQuery.status !== "ALL"}
              options={localizedStatusOptions}
              value={optimisticQuery.status}
              onChange={(val) =>
                applyFilterPatch({
                  status: (val as HistoryStatusFilter) || "ALL",
                })
              }
              aria-label={t("statusAria")}
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-36">
            <span className="text-label-g font-semibold text-neutral-300">
              {t("directionLabel")}
            </span>
            <Select
              variant="filter"
              size="md"
              active={optimisticQuery.direction !== "ALL"}
              options={localizedDirectionOptions}
              value={isBackpackTab ? "ALL" : optimisticQuery.direction}
              disabled={isBackpackTab}
              onChange={(val) => {
                const nextDirection = (val as HistoryDirectionFilter) || "ALL";
                applyFilterPatch({
                  direction: nextDirection,
                  ...(optimisticQuery.tab === "ALL" &&
                  nextDirection !== "ALL" &&
                  optimisticQuery.includeOperational
                    ? { includeOperational: false }
                    : {}),
                });
              }}
              aria-label={t("directionAria")}
              className="w-full"
            />
            {isBackpackTab && (
              <span className="text-tiny text-neutral-400 leading-tight">
                {isGamified
                  ? t("directionDisabledBackpack")
                  : t("directionDisabledBackpackProductivity")}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1 min-w-36">
            <span className="text-label-g font-semibold text-neutral-300">
              {t("sortLabel")}
            </span>
            <Select
              variant="filter"
              size="md"
              active={optimisticQuery.sort !== "NEWEST"}
              options={localizedSortOptions}
              value={optimisticQuery.sort}
              onChange={(val) =>
                applyFilterPatch({
                  sort: (val as HistorySortOption) || "NEWEST",
                })
              }
              aria-label={t("sortAria")}
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-28">
            <span className="text-label-g font-semibold text-neutral-300">
              {t("pageSizeLabel")}
            </span>
            <Select
              variant="filter"
              size="md"
              active={optimisticQuery.size !== DEFAULT_HISTORY_PAGE_SIZE}
              options={localizedPageSizeOptions}
              value={String(optimisticQuery.size)}
              onChange={(val) => {
                const parsed = Number.parseInt(val, 10);
                if (Number.isFinite(parsed)) {
                  applyFilterPatch({ size: parsed });
                }
              }}
              aria-label={t("pageSizeAria")}
              className="w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
