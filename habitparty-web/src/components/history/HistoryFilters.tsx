"use client";

import {
  Download,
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
import { DatePicker } from "@/components/ui/DatePicker";
import { FilterBar } from "@/components/ui/FilterBar";
import { Select } from "@/components/ui/Select";
import {
  DEFAULT_HISTORY_PAGE_SIZE,
  DIRECTION_OPTIONS,
  HISTORY_PAGE_SIZE_OPTIONS,
  HISTORY_TABS,
  PERIOD_OPTIONS,
  REWARD_CATEGORY_FILTER_OPTIONS,
  REWARD_TYPE_FILTER_OPTIONS,
  SORT_OPTIONS,
} from "@/constants/history";
import { useDebouncedUrlSearch } from "@/hooks/useDebouncedUrlSearch";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  HistoryDirectionFilter,
  HistoryPeriodFilter,
  HistoryRewardCategoryFilter,
  HistoryRewardTypeFilter,
  HistorySortOption,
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
      const next: NormalizedHistoryQuery = {
        ...latestQueryRef.current,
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

  const isBackpackTab = optimisticQuery.tab === "BACKPACK";
  const showRewardFiltersInContextRow = optimisticQuery.tab === "SHOPPING";
  const showRewardFiltersInAdvanced = optimisticQuery.tab === "ALL";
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
      page: 1,
      size: DEFAULT_HISTORY_PAGE_SIZE,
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
      const params = buildHistoryBackendParams(current);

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
    hasActiveHistoryFilters(effectiveQuery) ||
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

    if (optimisticQuery.tab === "ALL" && optimisticQuery.rewardType !== "ALL") {
      const rtLabel =
        localizedRewardTypeOptions.find(
          (o) => o.value === optimisticQuery.rewardType,
        )?.label ?? optimisticQuery.rewardType;
      collapsedAdvancedChips.push({
        key: "rewardType",
        label: `${t("rewardTypeLabel")}: ${rtLabel}`,
        onRemove: () => applyFilterPatch({ rewardType: "ALL" }),
      });
    }

    if (
      optimisticQuery.tab === "ALL" &&
      optimisticQuery.rewardCategory !== "ALL"
    ) {
      const rcLabel =
        localizedRewardCategoryOptions.find(
          (o) => o.value === optimisticQuery.rewardCategory,
        )?.label ?? optimisticQuery.rewardCategory;
      collapsedAdvancedChips.push({
        key: "rewardCategory",
        label: `${t("rewardCategoryLabel")}: ${rcLabel}`,
        onRemove: () => applyFilterPatch({ rewardCategory: "ALL" }),
      });
    }
  }

  const rewardFilterControls = (
    <>
      <div className="flex flex-col gap-1 min-w-40">
        <span className="text-tiny font-semibold text-neutral-400">
          {t("rewardTypeLabel")}
        </span>
        <Select
          options={localizedRewardTypeOptions}
          value={optimisticQuery.rewardType}
          onChange={(val) => {
            const nextRewardType = (val as HistoryRewardTypeFilter) || "ALL";
            applyFilterPatch({
              rewardType: nextRewardType,
              ...(optimisticQuery.tab === "ALL" &&
              nextRewardType !== "ALL" &&
              optimisticQuery.includeOperational
                ? { includeOperational: false }
                : {}),
            });
          }}
          aria-label={t("rewardTypeAria")}
          compact
          triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
        />
      </div>

      <div className="flex flex-col gap-1 min-w-44">
        <span className="text-tiny font-semibold text-neutral-400">
          {t("rewardCategoryLabel")}
        </span>
        <Select
          options={localizedRewardCategoryOptions}
          value={optimisticQuery.rewardCategory}
          onChange={(val) => {
            const nextRewardCategory =
              (val as HistoryRewardCategoryFilter) || "ALL";
            applyFilterPatch({
              rewardCategory: nextRewardCategory,
              ...(optimisticQuery.tab === "ALL" &&
              nextRewardCategory !== "ALL" &&
              optimisticQuery.includeOperational
                ? { includeOperational: false }
                : {}),
            });
          }}
          aria-label={t("rewardCategoryAria")}
          compact
          triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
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
            className="flex items-center gap-1 p-1 rounded-xl bg-surface dark:bg-surface/60 border border-neutral-700 dark:border-white/10 shrink-0 overflow-x-auto max-w-full"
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
                    "relative px-3 rounded-lg font-semibold transition-colors cursor-pointer select-none whitespace-nowrap py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isActive
                      ? "bg-gold text-on-gold shadow-xs font-bold after:content-[''] after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-0.5 after:rounded-full after:bg-on-gold/70 forced-colors:outline-2 forced-colors:outline-solid forced-colors:outline-[Highlight]"
                      : "text-neutral-300 hover:text-neutral-50 hover:bg-card dark:hover:bg-white/5",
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
              <span className="text-xs font-semibold text-neutral-400 hidden sm:inline">
                {t("periodLabel")}
              </span>
              <Select
                options={localizedPeriodOptions}
                value={displayedPeriodValue}
                onChange={handlePeriodChange}
                aria-label={t("periodAria")}
                compact
                className="w-36 sm:w-44"
                triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
              />
            </div>

            {optimisticQuery.tab === "ALL" && (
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
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  optimisticQuery.includeOperational
                    ? "border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:border-cyan-400/45 dark:bg-cyan-400/15 dark:text-cyan-200"
                    : "border-neutral-600 dark:border-white/15 bg-card dark:bg-surface text-neutral-300 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/25",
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
                      ? "bg-cyan-600 dark:bg-cyan-400"
                      : "bg-neutral-600/80 dark:bg-white/20",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-2.5 w-2.5 rounded-full bg-white shadow-xs transition-transform",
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
                "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                showAdvanced || advancedCount > 0
                  ? "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:border-gold/45 dark:bg-gold/15 dark:text-gold"
                  : "border-neutral-600 dark:border-white/15 bg-card dark:bg-surface text-neutral-200 hover:border-neutral-500 dark:hover:border-white/25",
              )}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              <span>{t("advancedToggle")}</span>
              {advancedCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-gold text-on-gold text-[10px] font-black inline-flex items-center justify-center">
                  {advancedCount}
                </span>
              )}
            </button>

            {activeFilters && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-300 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{t("clearAll")}</span>
              </button>
            )}

            <output
              aria-live="polite"
              className="inline-flex items-center text-gold-ink dark:text-gold"
            >
              {isPending && (
                <>
                  <Loader2
                    size={14}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{t("updatingStatus")}</span>
                </>
              )}
            </output>
          </div>
        }
        rightActions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExporting}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-800 hover:bg-gold hover:text-on-gold dark:border-gold/40 dark:bg-gold/15 dark:text-gold transition-colors font-bold flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed shrink-0 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm"
            title={t("exportButtonTitle")}
          >
            {isExporting ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={16} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isExporting ? t("exporting") : t("exportCsvButton")}
            </span>
            <span className="sm:hidden">
              {isExporting ? t("exporting") : t("exportCsvShort")}
            </span>
          </button>
        }
      />

      {showRewardFiltersInContextRow && (
        <div className="flex flex-wrap items-end gap-3 p-2.5 rounded-xl bg-card/60 dark:bg-surface/35 border border-neutral-700/80 dark:border-white/10">
          {rewardFilterControls}
        </div>
      )}

      {collapsedAdvancedChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {collapsedAdvancedChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-amber-500/10 dark:bg-gold/10 border border-amber-500/30 dark:border-gold/30 text-xs font-semibold text-gold-ink dark:text-gold"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={t("removeFilterAria", { label: chip.label })}
                className="p-0.5 rounded hover:bg-amber-500/20 dark:hover:bg-gold/20 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {showAdvanced && (
        <div className="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-card/70 dark:bg-surface/40 border border-neutral-700 dark:border-white/10 animate-in fade-in duration-150">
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
                <p className="text-[11px] text-neutral-400">
                  {t("customRangePendingHint")}
                </p>
              )}
            </div>
          )}

          {showRewardFiltersInAdvanced && rewardFilterControls}

          <div className="flex flex-col gap-1 min-w-36">
            <span className="text-tiny font-semibold text-neutral-400">
              {t("directionLabel")}
            </span>
            <Select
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
              compact
              triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
            />
            {isBackpackTab && (
              <span className="text-[10px] text-neutral-400 leading-tight">
                {isGamified
                  ? t("directionDisabledBackpack")
                  : t("directionDisabledBackpackProductivity")}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1 min-w-36">
            <span className="text-tiny font-semibold text-neutral-400">
              {t("sortLabel")}
            </span>
            <Select
              options={localizedSortOptions}
              value={optimisticQuery.sort}
              onChange={(val) =>
                applyFilterPatch({
                  sort: (val as HistorySortOption) || "NEWEST",
                })
              }
              aria-label={t("sortAria")}
              compact
              triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-28">
            <span className="text-tiny font-semibold text-neutral-400">
              {t("pageSizeLabel")}
            </span>
            <Select
              options={localizedPageSizeOptions}
              value={String(optimisticQuery.size)}
              onChange={(val) => {
                const parsed = Number.parseInt(val, 10);
                if (Number.isFinite(parsed)) {
                  applyFilterPatch({ size: parsed });
                }
              }}
              aria-label={t("pageSizeAria")}
              compact
              triggerClassName="py-1.5 text-xs bg-card dark:bg-surface border-neutral-600 dark:border-white/15"
            />
          </div>
        </div>
      )}
    </div>
  );
}
