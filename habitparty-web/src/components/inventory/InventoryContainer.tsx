"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  AlertTriangle,
  Archive,
  Backpack,
  Crown,
  History,
  Package,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  listPastInventoryItems,
  reorderInventory,
} from "@/actions/inventoryActions";
import { InventoryActiveCouponBanner } from "@/components/inventory/InventoryActiveCouponBanner";
import { InventoryCatalogView } from "@/components/inventory/InventoryCatalogView";
import {
  InventoryModalsHost,
  preloadMysteryBoxRouletteChunk,
} from "@/components/inventory/InventoryModalsHost";
import {
  InventoryPastItemsView,
  type PastStatusFilter,
} from "@/components/inventory/InventoryPastItemsView";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { CatalogCapacityPill } from "@/components/ui/CatalogItemShared";
import { FilterBar } from "@/components/ui/FilterBar";
import {
  type FilterTabOption,
  FilterTabStrip,
} from "@/components/ui/FilterTabStrip";
import { RetryRefreshButton } from "@/components/ui/RetryRefreshButton";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import {
  FREE_INVENTORY_CAPACITY,
  PREMIUM_INVENTORY_CAPACITY,
} from "@/constants/inventory";
import { useCatalogPageControls } from "@/hooks/useCatalogPageControls";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import { useInventoryCatalogActions } from "@/hooks/useInventoryCatalogActions";
import { useReorderableList } from "@/hooks/useReorderableList";
import { useUIStore } from "@/store/uiStore";
import type {
  InventoryItem,
  InventoryPastPageResponseDTO,
} from "@/types/inventory";
import type { ExperienceMode, SelectOption, ViewMode } from "@/types/ui";
import { cn } from "@/utils";
import { matchesCatalogSearchAndMeta } from "@/utils/catalogFiltering";
import { calculateInventoryWelcomeStats } from "@/utils/catalogMetrics";
import {
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

type InventoryQuickTab =
  | "ALL"
  | "IN_FOCUS"
  | "SingleUse"
  | "TimeBased"
  | "MysteryBox";

const RARITY_SORT_RANK: Record<string, number> = {
  LEGENDARY: 4,
  EPIC: 3,
  PREMIUM: 2,
  BASIC: 1,
  NONE: 0,
};

function getRemainingSecondsForSort(item: InventoryItem): number {
  if (toRewardTypeMessageKey(item.reward.type) !== "TimeBased") {
    return Number.POSITIVE_INFINITY;
  }
  if (typeof item.remainingSeconds === "number") {
    return item.remainingSeconds;
  }
  return (item.reward.baseDurationMinutes ?? 0) * 60;
}

interface InventoryContainerProps {
  initialItems: InventoryItem[];
  initialLoadError?: boolean;
  initialIsPremium?: boolean;
  initialExperienceMode?: ExperienceMode;
  initialViewMode?: ViewMode;
}

export function InventoryContainer({
  initialItems,
  initialLoadError = false,
  initialIsPremium = false,
  initialExperienceMode = "PRODUCTIVITY",
  initialViewMode,
}: InventoryContainerProps) {
  return (
    <ExperienceModeFallbackProvider mode={initialExperienceMode}>
      <InventoryContainerContent
        initialItems={initialItems}
        initialLoadError={initialLoadError}
        initialIsPremium={initialIsPremium}
        initialExperienceMode={initialExperienceMode}
        initialViewMode={initialViewMode}
      />
    </ExperienceModeFallbackProvider>
  );
}

function InventoryContainerContent({
  initialItems,
  initialLoadError = false,
  initialIsPremium = false,
  initialExperienceMode = "PRODUCTIVITY",
  initialViewMode,
}: InventoryContainerProps) {
  const t = useTranslations("inventory.container");
  const {
    locale,
    isGamified,
    isPremium,
    viewMode,
    setViewMode,
    filters,
    effectiveFilters,
    isFiltering,
    isEffectiveFiltering,
    handleFilterChange,
    handleClearFilters,
    categoryOptions,
    typeOptions,
    packageOptions,
  } = useCatalogPageControls({
    storageKey: "inventory",
    initialViewMode,
    initialIsPremium,
    initialExperienceMode,
  });

  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const [viewModeSection, setViewModeSection] = useState<"active" | "past">(
    "active",
  );
  const [pastStatusFilter, setPastStatusFilter] =
    useState<PastStatusFilter>("ALL");
  const [pastSearchQuery, setPastSearchQuery] = useState("");
  const [pastPage, setPastPage] = useState(0);
  const [pastPageData, setPastPageData] =
    useState<InventoryPastPageResponseDTO | null>(null);
  const [isLoadingPastItems, setIsLoadingPastItems] = useState(false);
  const [pastItemsError, setPastItemsError] = useState<string | null>(null);
  const pastRequestSeqRef = useRef(0);

  const loadPastItems = useCallback(
    async (opts?: {
      status?: PastStatusFilter;
      search?: string;
      page?: number;
    }) => {
      const targetStatus = opts?.status ?? pastStatusFilter;
      const targetSearch = opts?.search ?? pastSearchQuery;
      const targetPage = opts?.page ?? pastPage;
      const reqSeq = ++pastRequestSeqRef.current;

      setIsLoadingPastItems(true);
      setPastItemsError(null);
      try {
        const res = await listPastInventoryItems({
          status: targetStatus,
          search: targetSearch,
          page: targetPage,
          size: 24,
        });
        if (reqSeq !== pastRequestSeqRef.current) return;
        if (!res.success || !res.data) {
          setPastItemsError(
            (!res.success && res.error) || t("loadErrorDescription"),
          );
        } else {
          setPastPageData(res.data);
        }
      } catch {
        if (reqSeq !== pastRequestSeqRef.current) return;
        setPastItemsError(t("loadErrorDescription"));
      } finally {
        if (reqSeq === pastRequestSeqRef.current) {
          setIsLoadingPastItems(false);
        }
      }
    },
    [pastPage, pastSearchQuery, pastStatusFilter, t],
  );

  useEffect(() => {
    if (viewModeSection !== "past") return;
    const timer = window.setTimeout(
      () => {
        void loadPastItems({
          status: pastStatusFilter,
          search: pastSearchQuery,
          page: pastPage,
        });
      },
      pastSearchQuery ? 250 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [
    viewModeSection,
    pastStatusFilter,
    pastSearchQuery,
    pastPage,
    loadPastItems,
  ]);

  const handleSwitchSection = useCallback((next: "active" | "past") => {
    setViewModeSection(next);
  }, []);

  const hasMysteryBox = initialItems.some(
    (item) => toRewardTypeMessageKey(item.reward.type) === "MysteryBox",
  );
  useIdlePreload(preloadMysteryBoxRouletteChunk, 1200, hasMysteryBox);

  const resolveInventoryStackOrder = useCallback(
    (activeId: string, overId: string, currentItems: InventoryItem[]) => {
      const oldIndex = currentItems.findIndex((i) => i.id === activeId);
      const newIndex = currentItems.findIndex((i) => i.id === overId);
      if (oldIndex === -1 || newIndex === -1) return null;

      const moved = arrayMove(currentItems, oldIndex, newIndex);
      let flatIndex = 0;
      return moved.map((stack) => {
        const count = stack.itemIds?.length || 1;
        const nextOrderIndexes = Array.from(
          { length: count },
          () => flatIndex++,
        );
        return {
          ...stack,
          orderIndex: nextOrderIndexes[0] ?? stack.orderIndex,
          itemOrderIndexes: nextOrderIndexes,
        };
      });
    },
    [],
  );

  const handleReorderInventory = useCallback(
    async (
      _updates: { id: string; newIndex: number }[],
      context: { previousItems: InventoryItem[]; nextItems: InventoryItem[] },
    ) => {
      const prevOrderByPhysicalId = new Map<string, number>();
      for (const stack of context.previousItems) {
        const ids = stack.itemIds?.length ? stack.itemIds : [stack.id];
        ids.forEach((itemId, idx) => {
          prevOrderByPhysicalId.set(
            itemId,
            stack.itemOrderIndexes?.[idx] ?? stack.orderIndex ?? -1,
          );
        });
      }

      let flatIndex = 0;
      const expandedUpdates: { itemId: string; newIndex: number }[] = [];
      for (const stack of context.nextItems) {
        const ids = stack.itemIds?.length ? stack.itemIds : [stack.id];
        for (const itemId of ids) {
          if (prevOrderByPhysicalId.get(itemId) !== flatIndex) {
            expandedUpdates.push({ itemId, newIndex: flatIndex });
          }
          flatIndex += 1;
        }
      }

      if (expandedUpdates.length === 0) {
        return { success: true as const };
      }
      return reorderInventory(expandedUpdates);
    },
    [],
  );

  const { items, setItems, sensors, handleDragEnd } =
    useReorderableList<InventoryItem>({
      initialItems,
      onReorderServerAction: handleReorderInventory,
      isFiltering,
      onlyChangedOrderIndex: false,
      resolveDragReorder: resolveInventoryStackOrder,
    });

  const statusOptions = useMemo<SelectOption[]>(
    () => [
      { label: t("filters.statusAll"), value: "" },
      { label: t("filters.statusAvailable"), value: "AVAILABLE" },
      { label: t("filters.statusInFocus"), value: "IN_FOCUS" },
    ],
    [t],
  );

  const sortOptions = useMemo<SelectOption[]>(
    () => [
      { label: t("filters.sortDefault"), value: "" },
      { label: t("filters.sortQuantityDesc"), value: "quantity-desc" },
      { label: t("filters.sortRemainingAsc"), value: "remaining-asc" },
      { label: t("filters.sortRarityDesc"), value: "rarity-desc" },
      { label: t("filters.sortPriceDesc"), value: "price-desc" },
      { label: t("filters.sortName"), value: "name" },
    ],
    [t],
  );

  const {
    openingBoxItem,
    lastWonInventoryItem,
    remainingBoxesInOpeningStack,
    remainingBoxIdsInOpeningStack,
    handleOpenMysteryBox,
    handleOpenNextMysteryBox,
    handleCloseMysteryBox,
    handleMysteryBoxOpened,
    itemToDiscard,
    setItemToDiscard,
    isDiscarding,
    handleConfirmDiscard,
    itemToUse,
    setItemToUse,
    useConfirmMode,
    isConfirmingUse,
    handleConfirmUseItem,
    itemForQueuePicker,
    setItemForQueuePicker,
    handleOpenQueuePicker,
    handleQueueItemsUpdated,
    handleQueuePickerSelected,
    activeReturnConfirm,
    setActiveReturnConfirm,
    isReturningActive,
    handleConfirmReturnActive,
    handleUseItem,
    handleUseCouponNow,
    handleSendToFocus,
    usingItemIds,
    sendingItemIds,
    returningItemIds,
    contextMenu,
    closeContextMenu,
    handleItemContextMenu,
    contextMenuItems,
  } = useInventoryCatalogActions({
    items,
    setItems,
  });

  const filteredItems = useMemo(() => {
    if (!isEffectiveFiltering) {
      return items;
    }

    let result = items.filter((item) => {
      const extraSearchTexts = [
        item.selectedQueueTitle,
        ...(item.reward.queueItems?.map((q) => q.title) ?? []),
      ];
      if (
        !matchesCatalogSearchAndMeta(
          { ...item.reward, extraSearchTexts },
          effectiveFilters,
        )
      ) {
        return false;
      }

      if (
        effectiveFilters.status &&
        (effectiveFilters.status === "IN_FOCUS"
          ? item.status !== "IN_FOCUS"
          : item.status === "IN_FOCUS")
      ) {
        return false;
      }

      return true;
    });

    if (effectiveFilters.sortBy === "quantity-desc") {
      result = [...result].sort((a, b) => b.quantity - a.quantity);
    } else if (effectiveFilters.sortBy === "remaining-asc") {
      result = [...result].sort(
        (a, b) => getRemainingSecondsForSort(a) - getRemainingSecondsForSort(b),
      );
    } else if (effectiveFilters.sortBy === "rarity-desc") {
      result = [...result].sort((a, b) => {
        const rankA =
          RARITY_SORT_RANK[toPackageMessageKey(a.reward.packageLevel)] ?? 0;
        const rankB =
          RARITY_SORT_RANK[toPackageMessageKey(b.reward.packageLevel)] ?? 0;
        if (rankB !== rankA) return rankB - rankA;
        return (b.reward.price ?? 0) - (a.reward.price ?? 0);
      });
    } else if (effectiveFilters.sortBy === "price-desc") {
      result = [...result].sort(
        (a, b) => (b.reward.price ?? 0) - (a.reward.price ?? 0),
      );
    } else if (effectiveFilters.sortBy === "name") {
      result = [...result].sort((a, b) =>
        a.reward.title.localeCompare(b.reward.title, locale),
      );
    }

    return result;
  }, [items, isEffectiveFiltering, effectiveFilters, locale]);

  const { welcomeStats, totalPhysicalItems } = useMemo(() => {
    const { stats, totalQuantity, inFocusCount, depletedCount } =
      calculateInventoryWelcomeStats(items, locale, isGamified);
    const shouldShowDepletedCoupons = depletedCount > 0 && inFocusCount === 0;
    const mappedStats = stats.map((stat) => {
      if (stat.id === "leisure_time") {
        return {
          ...stat,
          active: filters.type === "TimeBased" && !shouldShowDepletedCoupons,
          onClick: () => {
            setViewModeSection("active");
            handleFilterChange({
              type: filters.type === "TimeBased" ? "" : "TimeBased",
            });
          },
        };
      }
      if (stat.id === "in_focus") {
        const isActive = shouldShowDepletedCoupons
          ? filters.status === "AVAILABLE" && filters.type === "TimeBased"
          : filters.status === "IN_FOCUS";
        return {
          ...stat,
          active: isActive,
          onClick: () => {
            setViewModeSection("active");
            if (shouldShowDepletedCoupons) {
              handleFilterChange(
                isActive
                  ? { status: "", type: "" }
                  : { status: "AVAILABLE", type: "TimeBased" },
              );
              return;
            }
            handleFilterChange({
              status: filters.status === "IN_FOCUS" ? "" : "IN_FOCUS",
            });
          },
        };
      }
      if (stat.id === "mystery") {
        return {
          ...stat,
          active: filters.type === "MysteryBox",
          onClick: () => {
            setViewModeSection("active");
            handleFilterChange({
              type: filters.type === "MysteryBox" ? "" : "MysteryBox",
            });
          },
        };
      }
      if (stat.id === "value") {
        return {
          ...stat,
          onClick: isFiltering ? handleClearFilters : undefined,
        };
      }
      return stat;
    });
    return { welcomeStats: mappedStats, totalPhysicalItems: totalQuantity };
  }, [
    items,
    locale,
    isGamified,
    isFiltering,
    filters.status,
    filters.type,
    handleFilterChange,
    handleClearFilters,
  ]);

  const maxCapacity = isPremium
    ? PREMIUM_INVENTORY_CAPACITY
    : FREE_INVENTORY_CAPACITY;
  const isFullCapacity = totalPhysicalItems >= maxCapacity;
  const isNearCapacity = totalPhysicalItems >= Math.floor(maxCapacity * 0.9);

  const activeQuickTab: InventoryQuickTab =
    filters.status === "IN_FOCUS"
      ? "IN_FOCUS"
      : filters.type === "SingleUse" ||
          filters.type === "TimeBased" ||
          filters.type === "MysteryBox"
        ? filters.type
        : "ALL";

  const inventoryTabOptions = useMemo<FilterTabOption<InventoryQuickTab>[]>(
    () => [
      { id: "ALL", label: t("tabs.all") },
      { id: "IN_FOCUS", label: t("tabs.inFocus") },
      { id: "SingleUse", label: t("tabs.SingleUse") },
      { id: "TimeBased", label: t("tabs.TimeBased") },
      {
        id: "MysteryBox",
        label: isGamified
          ? t("tabs.MysteryBox")
          : t("tabs.MysteryBoxProductivity"),
      },
    ],
    [isGamified, t],
  );

  const handleQuickTabChange = useCallback(
    (tab: InventoryQuickTab) => {
      if (tab === "ALL") {
        handleFilterChange({ status: "", type: "" });
        return;
      }
      if (tab === "IN_FOCUS") {
        handleFilterChange({ status: "IN_FOCUS", type: "" });
        return;
      }
      handleFilterChange({
        status: filters.status === "IN_FOCUS" ? "" : filters.status,
        type: tab,
      });
    },
    [filters.status, handleFilterChange],
  );

  return (
    <>
      {!initialLoadError && (
        <WelcomeCard
          storageKey="inventory"
          stats={welcomeStats}
          bottomSlot={
            <InventoryActiveCouponBanner
              items={items}
              isGamified={isGamified}
              onCompleteCoupon={handleUseItem}
            />
          }
        />
      )}

      {initialLoadError ? (
        <section className="flex-1 min-h-0 flex flex-col gap-4 w-full pb-10">
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-danger-500/35 bg-danger-500/10 p-4 text-xs text-danger-300"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={16}
                aria-hidden="true"
                className="shrink-0 mt-0.5"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-bold">{t("loadErrorTitle")}</span>
                <span className="opacity-90">{t("loadErrorDescription")}</span>
              </div>
            </div>
            <RetryRefreshButton
              label={t("retryButton")}
              iconSize={14}
              className="px-3 py-1.5 rounded-lg bg-danger-500 hover:bg-danger-hover text-white font-bold shrink-0 transition-colors"
            />
          </div>
        </section>
      ) : (
        <section className="flex-1 min-h-0 flex flex-col gap-3.5 sm:gap-4 w-full pb-10">
          {viewModeSection === "active" && (
            <FilterBar
              search={{
                value: filters.search,
                onChange: (v) => handleFilterChange({ search: v }),
              }}
              viewMode={{
                value: viewMode,
                onChange: setViewMode,
              }}
              dropdownFilters={[
                {
                  id: "status",
                  label: t("filters.statusLabel"),
                  options: statusOptions,
                  value: filters.status || "",
                },
                {
                  id: "category",
                  label: t("filters.categoryLabel"),
                  options: categoryOptions,
                  value: filters.category || "",
                },
                {
                  id: "type",
                  label: t("filters.typeLabel"),
                  options: typeOptions,
                  value: filters.type,
                },
                {
                  id: "packageLevel",
                  label: t("filters.packageLabel"),
                  options: packageOptions,
                  value: filters.packageLevel || "",
                },
                {
                  id: "sortBy",
                  label: t("filters.sortLabel"),
                  options: sortOptions,
                  value: filters.sortBy || "",
                },
              ]}
              onDropdownChange={(id, value) =>
                handleFilterChange({ [id]: value })
              }
              onClearDropdowns={handleClearFilters}
              rightActions={
                <div className="flex items-center gap-2 flex-wrap">
                  <CatalogCapacityPill
                    current={totalPhysicalItems}
                    max={maxCapacity}
                    isPremium={isPremium}
                    isWarning={isNearCapacity}
                    title={t("capacityTitle", {
                      current: totalPhysicalItems,
                      max: maxCapacity,
                    })}
                  />

                  <Link
                    href="/history?tab=BACKPACK"
                    className={cn(
                      APP_ACTION_SECONDARY,
                      "pointer-coarse:min-h-10",
                    )}
                  >
                    <History size={14} aria-hidden="true" />
                    <span>{t("quickLinks.history")}</span>
                  </Link>

                  <Link
                    href="/rewards"
                    className={cn(
                      APP_ACTION_SECONDARY,
                      "pointer-coarse:min-h-10",
                    )}
                  >
                    <Store size={14} aria-hidden="true" />
                    <span>
                      {isGamified
                        ? t("quickLinks.storeGamified")
                        : t("quickLinks.storeProductivity")}
                    </span>
                  </Link>
                </div>
              }
            />
          )}

          {isFullCapacity && (
            <output className="app-card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-amber-500/40 bg-amber-500/[0.08] text-gold-ink dark:text-amber-300 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-500/12 border border-amber-500/25 shrink-0"
                  aria-hidden="true"
                >
                  {isGamified ? <Backpack size={13} /> : <Package size={13} />}
                </span>
                <span className="font-medium leading-snug">
                  {t(
                    isGamified
                      ? "fullBanner.messageGamified"
                      : "fullBanner.messageProductivity",
                    {
                      current: totalPhysicalItems,
                      max: maxCapacity,
                    },
                  )}
                </span>
              </div>
              {!isPremium && (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className={cn(APP_ACTION_VIP, "shrink-0")}
                >
                  <Crown size={12} aria-hidden="true" />
                  <span>{t("fullBanner.upgradeCta")}</span>
                </button>
              )}
            </output>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {viewModeSection === "active" ? (
              <FilterTabStrip
                options={inventoryTabOptions}
                value={activeQuickTab}
                onChange={handleQuickTabChange}
                ariaLabel={t("tabs.ariaLabel")}
              />
            ) : (
              <div />
            )}

            <fieldset
              aria-label={t("viewSwitch.ariaLabel")}
              className={cn(APP_SEGMENT_CONTAINER, "m-0 shrink-0")}
            >
              <button
                type="button"
                aria-pressed={viewModeSection === "active"}
                onClick={() => handleSwitchSection("active")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                  viewModeSection === "active"
                    ? APP_SEGMENT_ACTIVE
                    : APP_SEGMENT_INACTIVE,
                )}
              >
                {isGamified ? (
                  <Backpack size={13} aria-hidden="true" />
                ) : (
                  <Package size={13} aria-hidden="true" />
                )}
                <span>
                  {isGamified
                    ? t("viewSwitch.activeGamified")
                    : t("viewSwitch.activeProductivity")}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={viewModeSection === "past"}
                onClick={() => handleSwitchSection("past")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                  viewModeSection === "past"
                    ? APP_SEGMENT_ACTIVE
                    : APP_SEGMENT_INACTIVE,
                )}
              >
                <Archive size={13} aria-hidden="true" />
                <span>{t("viewSwitch.past")}</span>
              </button>
            </fieldset>
          </div>

          {viewModeSection === "past" ? (
            <InventoryPastItemsView
              items={pastPageData?.items ?? []}
              isLoading={isLoadingPastItems}
              error={pastItemsError}
              isGamified={isGamified}
              viewMode={viewMode}
              statusFilter={pastStatusFilter}
              onStatusFilterChange={(next) => {
                setPastStatusFilter(next);
                setPastPage(0);
              }}
              searchQuery={pastSearchQuery}
              onSearchQueryChange={(next) => {
                setPastSearchQuery(next);
                setPastPage(0);
              }}
              page={pastPageData?.page ?? pastPage}
              totalPages={pastPageData?.totalPages ?? 0}
              totalElements={pastPageData?.totalElements ?? 0}
              consumedCount={pastPageData?.consumedCount ?? 0}
              discardedCount={pastPageData?.discardedCount ?? 0}
              onPageChange={setPastPage}
              onRefresh={() => {
                void loadPastItems();
              }}
            />
          ) : (
            <InventoryCatalogView
              filteredItems={filteredItems}
              totalItemsCount={items.length}
              viewMode={viewMode}
              isGamified={isGamified}
              isReorderDisabled={isFiltering}
              sensors={sensors}
              onDragEnd={handleDragEnd}
              onUse={handleUseItem}
              onUseCouponNow={handleUseCouponNow}
              onSendToFocus={handleSendToFocus}
              usingItemIds={usingItemIds}
              sendingItemIds={sendingItemIds}
              returningItemIds={returningItemIds}
              onOpenMysteryBox={handleOpenMysteryBox}
              onSelectQueueItem={handleOpenQueuePicker}
              onContextMenu={handleItemContextMenu}
              onClearFilters={handleClearFilters}
            />
          )}
        </section>
      )}

      <InventoryModalsHost
        isGamified={isGamified}
        contextMenu={contextMenu}
        onCloseContextMenu={closeContextMenu}
        contextMenuItems={contextMenuItems}
        itemToUse={itemToUse}
        useConfirmMode={useConfirmMode}
        isConfirmingUse={isConfirmingUse}
        onCloseUseConfirm={() => setItemToUse(null)}
        onConfirmUseItem={handleConfirmUseItem}
        itemToDiscard={itemToDiscard}
        isDiscarding={isDiscarding}
        onCloseDiscard={() => setItemToDiscard(null)}
        onConfirmDiscard={handleConfirmDiscard}
        activeReturnConfirm={activeReturnConfirm}
        isReturningActive={isReturningActive}
        onCloseReturnActive={() => setActiveReturnConfirm(null)}
        onConfirmReturnActive={handleConfirmReturnActive}
        openingBoxItem={openingBoxItem}
        lastWonInventoryItem={lastWonInventoryItem}
        remainingBoxesInOpeningStack={remainingBoxesInOpeningStack}
        remainingBoxIdsInOpeningStack={remainingBoxIdsInOpeningStack}
        onCloseMysteryBox={handleCloseMysteryBox}
        onMysteryBoxOpened={handleMysteryBoxOpened}
        onOpenNextMysteryBox={handleOpenNextMysteryBox}
        onSendWonToFocus={handleSendToFocus}
        onUseWonItem={handleUseItem}
        onUseWonCouponNow={handleUseCouponNow}
        itemForQueuePicker={itemForQueuePicker}
        onCloseQueuePicker={() => setItemForQueuePicker(null)}
        onQueuePickerChanged={handleQueueItemsUpdated}
        onQueuePickerSelected={handleQueuePickerSelected}
      />
    </>
  );
}
