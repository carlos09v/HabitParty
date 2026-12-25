"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  Archive,
  Backpack,
  History,
  Loader2,
  Package,
  Store,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { reorderInventory } from "@/actions/inventoryActions";
import { InventoryActiveCouponBanner } from "@/components/inventory/InventoryActiveCouponBanner";
import { InventoryCatalogView } from "@/components/inventory/InventoryCatalogView";
import {
  InventoryModalsHost,
  preloadMysteryBoxRouletteChunk,
} from "@/components/inventory/InventoryModalsHost";
import {
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import {
  BackpackFullBanner,
  CatalogCapacityPill,
  CatalogLoadErrorBanner,
} from "@/components/ui/CatalogItemShared";
import { FilterBar } from "@/components/ui/FilterBar";
import {
  type FilterTabOption,
  FilterTabStrip,
} from "@/components/ui/FilterTabStrip";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import {
  FREE_INVENTORY_CAPACITY,
  PREMIUM_INVENTORY_CAPACITY,
} from "@/constants/inventory";
import { useCatalogPageControls } from "@/hooks/useCatalogPageControls";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import { useInventoryCatalogActions } from "@/hooks/useInventoryCatalogActions";
import { usePastInventoryItems } from "@/hooks/usePastInventoryItems";
import { useReorderableList } from "@/hooks/useReorderableList";
import { useUIStore } from "@/store/uiStore";
import type { InventoryItem } from "@/types/inventory";
import type { ExperienceMode, SelectOption, ViewMode } from "@/types/ui";
import { cn } from "@/utils";
import { matchesCatalogSearchAndMeta } from "@/utils/catalogFiltering";
import { calculateInventoryWelcomeStats } from "@/utils/catalogMetrics";
import {
  getInventoryItemActionMeta,
  getInventorySectionKey,
} from "@/utils/inventoryHelpers";
import {
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

const InventoryPastItemsView = dynamic(
  () =>
    import("@/components/inventory/InventoryPastItemsView").then((mod) => ({
      default: mod.InventoryPastItemsView,
    })),
  {
    ssr: false,
    loading: () => (
      <div
        aria-busy="true"
        className="flex items-center justify-center gap-2 py-12 text-xs text-neutral-400"
      >
        <Loader2
          size={15}
          className="motion-safe:animate-spin"
          aria-hidden="true"
        />
        <span>...</span>
      </div>
    ),
  },
);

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
  const {
    pastStatusFilter,
    pastSearchQuery,
    pastPage,
    pastPageData,
    isLoadingPastItems,
    pastItemsError,
    setPastPage,
    handleStatusFilterChange,
    handleSearchQueryChange,
    handleRefresh: handleRefreshPastItems,
  } = usePastInventoryItems({
    enabled: viewModeSection === "past",
    loadErrorFallback: t("loadErrorDescription"),
  });

  const handleSwitchSection = useCallback((next: "active" | "past") => {
    setViewModeSection(next);
  }, []);

  const resolveInventoryStackOrder = useCallback(
    (activeId: string, overId: string, currentItems: InventoryItem[]) => {
      const activeIdx = currentItems.findIndex((i) => i.id === activeId);
      const overIdx = currentItems.findIndex((i) => i.id === overId);
      if (activeIdx === -1 || overIdx === -1) return null;

      const targetSection = getInventorySectionKey(currentItems[activeIdx]);
      if (getInventorySectionKey(currentItems[overIdx]) !== targetSection) {
        return null;
      }

      // Coleta apenas os slots e orderIndex pertencentes à seção arrastada,
      // mantendo outras seções completamente intactas ao reordenar.
      const sectionIndices: number[] = [];
      const sectionStacks: InventoryItem[] = [];
      const sectionOrderPool: number[] = [];
      let fallbackOrder = 0;

      for (let i = 0; i < currentItems.length; i += 1) {
        const stack = currentItems[i];
        const ids = stack.itemIds?.length ? stack.itemIds : [stack.id];
        if (getInventorySectionKey(stack) === targetSection) {
          sectionIndices.push(i);
          sectionStacks.push(stack);
          ids.forEach((_, idx) => {
            sectionOrderPool.push(
              stack.itemOrderIndexes?.[idx] ??
                stack.orderIndex ??
                fallbackOrder,
            );
            fallbackOrder += 1;
          });
        } else {
          fallbackOrder += ids.length;
        }
      }

      const oldPos = sectionStacks.findIndex((s) => s.id === activeId);
      const newPos = sectionStacks.findIndex((s) => s.id === overId);
      if (oldPos === -1 || newPos === -1) return null;

      sectionOrderPool.sort((a, b) => a - b);
      // Garante índices únicos caso o backend tenha retornado valores repetidos
      for (let i = 1; i < sectionOrderPool.length; i += 1) {
        if (sectionOrderPool[i] <= sectionOrderPool[i - 1]) {
          sectionOrderPool[i] = sectionOrderPool[i - 1] + 1;
        }
      }

      const reorderedSection = arrayMove(sectionStacks, oldPos, newPos);
      let cursor = 0;
      const reindexedSection = reorderedSection.map((stack) => {
        const count = stack.itemIds?.length || 1;
        const nextOrderIndexes = sectionOrderPool.slice(cursor, cursor + count);
        cursor += count;
        return {
          ...stack,
          orderIndex: nextOrderIndexes[0] ?? stack.orderIndex,
          itemOrderIndexes: nextOrderIndexes,
        };
      });

      const nextItems = [...currentItems];
      sectionIndices.forEach((globalIdx, localIdx) => {
        nextItems[globalIdx] = reindexedSection[localIdx];
      });
      return nextItems;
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

      const expandedUpdates: { itemId: string; newIndex: number }[] = [];
      for (const stack of context.nextItems) {
        const ids = stack.itemIds?.length ? stack.itemIds : [stack.id];
        ids.forEach((itemId, idx) => {
          const nextOrder =
            stack.itemOrderIndexes?.[idx] ?? stack.orderIndex ?? idx;
          if (prevOrderByPhysicalId.get(itemId) !== nextOrder) {
            expandedUpdates.push({ itemId, newIndex: nextOrder });
          }
        });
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

  const hasMysteryBox = useMemo(
    () =>
      items.some(
        (item) => toRewardTypeMessageKey(item.reward.type) === "MysteryBox",
      ),
    [items],
  );
  useIdlePreload(preloadMysteryBoxRouletteChunk, 1200, hasMysteryBox);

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
    handleMysteryBoxBatchOpened,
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

    const result = items.filter((item) => {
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

      if (effectiveFilters.status) {
        if (effectiveFilters.status === "IN_FOCUS") {
          if (item.status !== "IN_FOCUS") return false;
        } else if (effectiveFilters.status === "DEPLETED") {
          if (!getInventoryItemActionMeta(item).isDepletedCoupon) return false;
        } else if (item.status === "IN_FOCUS") {
          return false;
        }
      }

      return true;
    });

    if (effectiveFilters.sortBy === "quantity-desc") {
      result.sort((a, b) => b.quantity - a.quantity);
    } else if (effectiveFilters.sortBy === "remaining-asc") {
      result.sort(
        (a, b) => getRemainingSecondsForSort(a) - getRemainingSecondsForSort(b),
      );
    } else if (effectiveFilters.sortBy === "rarity-desc") {
      result.sort((a, b) => {
        const rankA =
          RARITY_SORT_RANK[toPackageMessageKey(a.reward.packageLevel)] ?? 0;
        const rankB =
          RARITY_SORT_RANK[toPackageMessageKey(b.reward.packageLevel)] ?? 0;
        if (rankB !== rankA) return rankB - rankA;
        return (b.reward.price ?? 0) - (a.reward.price ?? 0);
      });
    } else if (effectiveFilters.sortBy === "price-desc") {
      result.sort((a, b) => (b.reward.price ?? 0) - (a.reward.price ?? 0));
    } else if (effectiveFilters.sortBy === "name") {
      result.sort((a, b) =>
        a.reward.title.localeCompare(b.reward.title, locale),
      );
    }

    return result;
  }, [items, isEffectiveFiltering, effectiveFilters, locale]);

  const { welcomeStats, totalPhysicalItems, depletedCount } = useMemo(() => {
    const {
      stats,
      totalQuantity,
      inFocusCount,
      depletedCount: nextDepletedCount,
    } = calculateInventoryWelcomeStats(items, locale, isGamified);
    const shouldShowDepletedCoupons =
      nextDepletedCount > 0 && inFocusCount === 0;
    const mappedStats = stats.map((stat) => {
      if (stat.id === "leisure_time") {
        const isActive = filters.type === "TimeBased";
        return {
          ...stat,
          active: isActive,
          onClick: () => {
            setViewModeSection("active");
            handleFilterChange({
              type: isActive ? "" : "TimeBased",
              ...(filters.status === "DEPLETED" ? { status: "" } : {}),
            });
          },
        };
      }
      if (stat.id === "in_focus") {
        const isActive = shouldShowDepletedCoupons
          ? filters.status === "DEPLETED"
          : filters.status === "IN_FOCUS";
        return {
          ...stat,
          active: isActive,
          onClick: () => {
            setViewModeSection("active");
            if (shouldShowDepletedCoupons) {
              handleFilterChange(
                isActive ? { status: "" } : { status: "DEPLETED", type: "" },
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
    return {
      welcomeStats: mappedStats,
      totalPhysicalItems: totalQuantity,
      depletedCount: nextDepletedCount,
    };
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

  const effectiveStatusOptions = useMemo<SelectOption[]>(
    () =>
      depletedCount > 0 || filters.status === "DEPLETED"
        ? [
            ...statusOptions,
            { label: t("filters.statusDepleted"), value: "DEPLETED" },
          ]
        : statusOptions,
    [depletedCount, filters.status, statusOptions, t],
  );

  const handleSearchChange = useCallback(
    (v: string) => handleFilterChange({ search: v }),
    [handleFilterChange],
  );
  const handleDropdownChange = useCallback(
    (id: string, value: string) => handleFilterChange({ [id]: value }),
    [handleFilterChange],
  );
  const searchConfig = useMemo(
    () => ({ value: filters.search, onChange: handleSearchChange }),
    [filters.search, handleSearchChange],
  );
  const viewModeConfig = useMemo(
    () => ({ value: viewMode, onChange: setViewMode }),
    [viewMode, setViewMode],
  );
  const dropdownFiltersConfig = useMemo(
    () => [
      {
        id: "status",
        label: t("filters.statusLabel"),
        options: effectiveStatusOptions,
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
    ],
    [
      t,
      effectiveStatusOptions,
      filters.status,
      filters.category,
      filters.type,
      filters.packageLevel,
      filters.sortBy,
      categoryOptions,
      typeOptions,
      packageOptions,
      sortOptions,
    ],
  );
  const handleCloseUseConfirm = useCallback(
    () => setItemToUse(null),
    [setItemToUse],
  );
  const handleCloseDiscard = useCallback(
    () => setItemToDiscard(null),
    [setItemToDiscard],
  );
  const handleCloseReturnActive = useCallback(
    () => setActiveReturnConfirm(null),
    [setActiveReturnConfirm],
  );
  const handleCloseQueuePicker = useCallback(
    () => setItemForQueuePicker(null),
    [setItemForQueuePicker],
  );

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
        <CatalogLoadErrorBanner
          title={t("loadErrorTitle")}
          description={t("loadErrorDescription")}
          retryLabel={t("retryButton")}
        />
      ) : (
        <section className="flex-1 min-h-0 flex flex-col gap-3.5 sm:gap-4 w-full pb-10">
          {viewModeSection === "active" && (
            <FilterBar
              search={searchConfig}
              viewMode={viewModeConfig}
              dropdownFilters={dropdownFiltersConfig}
              onDropdownChange={handleDropdownChange}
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
            <BackpackFullBanner
              isGamified={isGamified}
              boxedIcon
              message={t(
                isGamified
                  ? "fullBanner.messageGamified"
                  : "fullBanner.messageProductivity",
                {
                  current: totalPhysicalItems,
                  max: maxCapacity,
                },
              )}
              isPremium={isPremium}
              upgradeLabel={t("fullBanner.upgradeCta")}
              onOpenUpgradeModal={openUpgradeModal}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {viewModeSection === "active" && (
              <FilterTabStrip
                options={inventoryTabOptions}
                value={activeQuickTab}
                onChange={handleQuickTabChange}
                ariaLabel={t("tabs.ariaLabel")}
              />
            )}

            <fieldset
              aria-label={t("viewSwitch.ariaLabel")}
              className={cn(APP_SEGMENT_CONTAINER, "m-0 shrink-0 ml-auto")}
            >
              <button
                type="button"
                aria-pressed={viewModeSection === "active"}
                onClick={() => handleSwitchSection("active")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-9 rounded-md text-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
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
                  "inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-9 rounded-md text-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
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
              onViewModeChange={setViewMode}
              statusFilter={pastStatusFilter}
              onStatusFilterChange={handleStatusFilterChange}
              searchQuery={pastSearchQuery}
              onSearchQueryChange={handleSearchQueryChange}
              page={pastPageData?.page ?? pastPage}
              totalPages={pastPageData?.totalPages ?? 0}
              totalElements={pastPageData?.totalElements ?? 0}
              consumedCount={pastPageData?.consumedCount ?? 0}
              discardedCount={pastPageData?.discardedCount ?? 0}
              onPageChange={setPastPage}
              onRefresh={handleRefreshPastItems}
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
        onCloseUseConfirm={handleCloseUseConfirm}
        onConfirmUseItem={handleConfirmUseItem}
        itemToDiscard={itemToDiscard}
        isDiscarding={isDiscarding}
        onCloseDiscard={handleCloseDiscard}
        onConfirmDiscard={handleConfirmDiscard}
        activeReturnConfirm={activeReturnConfirm}
        isReturningActive={isReturningActive}
        onCloseReturnActive={handleCloseReturnActive}
        onConfirmReturnActive={handleConfirmReturnActive}
        openingBoxItem={openingBoxItem}
        lastWonInventoryItem={lastWonInventoryItem}
        remainingBoxesInOpeningStack={remainingBoxesInOpeningStack}
        remainingBoxIdsInOpeningStack={remainingBoxIdsInOpeningStack}
        onCloseMysteryBox={handleCloseMysteryBox}
        onMysteryBoxOpened={handleMysteryBoxOpened}
        onMysteryBoxBatchOpened={handleMysteryBoxBatchOpened}
        onOpenNextMysteryBox={handleOpenNextMysteryBox}
        onSendWonToFocus={handleSendToFocus}
        onUseWonItem={handleUseItem}
        onUseWonCouponNow={handleUseCouponNow}
        itemForQueuePicker={itemForQueuePicker}
        onCloseQueuePicker={handleCloseQueuePicker}
        onQueuePickerChanged={handleQueueItemsUpdated}
        onQueuePickerSelected={handleQueuePickerSelected}
      />
    </>
  );
}
