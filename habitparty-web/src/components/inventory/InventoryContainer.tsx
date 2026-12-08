"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  AlertTriangle,
  Archive,
  Backpack,
  Crown,
  History,
  Loader2,
  Store,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import {
  listPastInventoryItems,
  reorderInventory,
} from "@/actions/inventoryActions";
import { InventoryCatalogView } from "@/components/inventory/InventoryCatalogView";
import { InventoryPastItemsView } from "@/components/inventory/InventoryPastItemsView";
import { CatalogCapacityPill } from "@/components/ui/CatalogItemShared";
import { ContextMenu } from "@/components/ui/ContextMenu";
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
  InventoryItemResponseDTO,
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

const MysteryBoxRouletteModal = dynamic(
  () =>
    import("@/components/inventory/MysteryBoxRouletteModal").then((mod) => ({
      default: mod.MysteryBoxRouletteModal,
    })),
  {
    ssr: false,
    loading: () => (
      <output
        aria-live="polite"
        className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 backdrop-blur-xs"
      >
        <div className="flex items-center gap-2.5 rounded-xl border border-gold/40 bg-popover px-4 py-3 text-xs font-semibold text-neutral-100 shadow-2xl">
          <Loader2
            size={16}
            className="animate-spin text-gold"
            aria-hidden="true"
          />
          <span>...</span>
        </div>
      </output>
    ),
  },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

function preloadMysteryBoxRouletteChunk() {
  void import("@/components/inventory/MysteryBoxRouletteModal");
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
  const [pastItems, setPastItems] = useState<InventoryItemResponseDTO[]>([]);
  const [hasLoadedPastItems, setHasLoadedPastItems] = useState(false);
  const [isLoadingPastItems, setIsLoadingPastItems] = useState(false);
  const [pastItemsError, setPastItemsError] = useState<string | null>(null);

  const loadPastItems = useCallback(async () => {
    setIsLoadingPastItems(true);
    setPastItemsError(null);
    const res = await listPastInventoryItems();
    if (!res.success) {
      setPastItemsError(res.error || t("loadErrorDescription"));
    } else {
      setPastItems(res.data ?? []);
      setHasLoadedPastItems(true);
    }
    setIsLoadingPastItems(false);
  }, [t]);

  const handleSwitchSection = useCallback(
    (next: "active" | "past") => {
      setViewModeSection(next);
      if (next === "past" && !hasLoadedPastItems && !isLoadingPastItems) {
        void loadPastItems();
      }
    },
    [hasLoadedPastItems, isLoadingPastItems, loadPastItems],
  );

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
    isConfirmingUse,
    handleConfirmUseItem,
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
  } = useInventoryCatalogActions({ items, setItems });

  const filteredItems = useMemo(() => {
    if (!isEffectiveFiltering) {
      return items;
    }

    let result = items.filter((item) => {
      if (!matchesCatalogSearchAndMeta(item.reward, effectiveFilters)) {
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
    const { stats, totalQuantity, primaryTypeFilter } =
      calculateInventoryWelcomeStats(items, locale, isGamified);
    const mappedStats = stats.map((stat) => {
      if (stat.id === "total") {
        return {
          ...stat,
          onClick: isFiltering ? handleClearFilters : undefined,
        };
      }
      if (stat.id === "in_focus") {
        return {
          ...stat,
          active: filters.status === "IN_FOCUS",
          onClick: () => {
            setViewModeSection("active");
            handleFilterChange({
              status: filters.status === "IN_FOCUS" ? "" : "IN_FOCUS",
            });
          },
        };
      }
      if (stat.id === "types") {
        return {
          ...stat,
          active: filters.type === primaryTypeFilter,
          onClick: () => {
            setViewModeSection("active");
            handleFilterChange({
              type: filters.type === primaryTypeFilter ? "" : primaryTypeFilter,
            });
          },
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
        <WelcomeCard storageKey="inventory" stats={welcomeStats} />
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
        <section className="flex-1 min-h-0 flex flex-col gap-4 sm:gap-6 w-full pb-10">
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
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 pointer-coarse:min-h-10 rounded-lg border border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/60 hover:border-gold/45 hover:text-gold text-neutral-300 text-xs font-semibold transition-colors"
                >
                  <History size={14} aria-hidden="true" />
                  <span>{t("quickLinks.history")}</span>
                </Link>

                <Link
                  href="/rewards"
                  className="inline-flex items-center gap-1.5 px-3 py-2 pointer-coarse:min-h-10 rounded-lg bg-gold/15 hover:bg-gold/25 border border-gold/40 text-amber-800 dark:text-gold text-xs font-bold transition-colors"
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

          {isFullCapacity && (
            <output className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-500/30 shrink-0"
                  aria-hidden="true"
                >
                  <Backpack size={13} />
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gold/50 bg-gold/15 text-amber-900 dark:text-gold hover:bg-gold/25 font-bold text-[11px] transition-colors cursor-pointer shrink-0"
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
              className="inline-flex items-center gap-1 p-1 m-0 rounded-xl bg-surface dark:bg-surface/70 border border-neutral-700 dark:border-white/10 shrink-0"
            >
              <button
                type="button"
                aria-pressed={viewModeSection === "active"}
                onClick={() => handleSwitchSection("active")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  viewModeSection === "active"
                    ? "bg-gold text-on-gold font-bold shadow-sm"
                    : "text-neutral-300 hover:text-neutral-50 hover:bg-card/70 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-white/8",
                )}
              >
                <Backpack size={13} aria-hidden="true" />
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
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  viewModeSection === "past"
                    ? "bg-gold text-on-gold font-bold shadow-sm"
                    : "text-neutral-300 hover:text-neutral-50 hover:bg-card/70 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-white/8",
                )}
              >
                <Archive size={13} aria-hidden="true" />
                <span>{t("viewSwitch.past")}</span>
              </button>
            </fieldset>
          </div>

          {viewModeSection === "past" ? (
            <InventoryPastItemsView
              items={pastItems}
              isLoading={isLoadingPastItems}
              error={pastItemsError}
              isGamified={isGamified}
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
              onContextMenu={handleItemContextMenu}
              onClearFilters={handleClearFilters}
            />
          )}
        </section>
      )}

      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeContextMenu}
        items={contextMenuItems}
      />

      {itemToUse && (
        <ConfirmationModal
          isOpen={Boolean(itemToUse)}
          onClose={() => !isConfirmingUse && setItemToUse(null)}
          onConfirm={handleConfirmUseItem}
          title={t("useConfirmModal.title")}
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich("useConfirmModal.description", {
                  title: itemToUse.reward.title,
                  strong: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </span>
              {itemToUse.quantity > 1 && (
                <span className="text-xs text-neutral-400">
                  {t("useConfirmModal.remainingUnitsHint", {
                    remaining: itemToUse.quantity - 1,
                  })}
                </span>
              )}
            </div>
          }
          confirmText={t("useConfirmModal.confirmText")}
          cancelText={t("useConfirmModal.cancelText")}
          variant="default"
          isLoading={isConfirmingUse}
        />
      )}

      {itemToDiscard && (
        <ConfirmationModal
          isOpen={Boolean(itemToDiscard)}
          onClose={() => !isDiscarding && setItemToDiscard(null)}
          onConfirm={handleConfirmDiscard}
          title={
            isGamified
              ? t("discardModal.titleGamified")
              : t("discardModal.titleProductivity")
          }
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich(
                  isGamified
                    ? "discardModal.description"
                    : "discardModal.descriptionProductivity",
                  {
                    title: itemToDiscard.reward.title,
                    strong: (chunks) => (
                      <strong className="text-neutral-100">{chunks}</strong>
                    ),
                  },
                )}
              </span>
              {itemToDiscard.quantity > 1 && (
                <span className="text-xs text-neutral-400">
                  {t("discardModal.remainingUnitsHint", {
                    remaining: itemToDiscard.quantity - 1,
                  })}
                </span>
              )}
            </div>
          }
          confirmText={t("discardModal.confirmText")}
          cancelText={t("discardModal.cancelText")}
          variant="danger"
          isLoading={isDiscarding}
        />
      )}

      {activeReturnConfirm && (
        <ConfirmationModal
          isOpen={Boolean(activeReturnConfirm)}
          onClose={() => !isReturningActive && setActiveReturnConfirm(null)}
          onConfirm={handleConfirmReturnActive}
          title={
            isGamified
              ? t("returnActiveModal.titleGamified")
              : t("returnActiveModal.titleProductivity")
          }
          description={t.rich(
            isGamified
              ? "returnActiveModal.descriptionGamified"
              : "returnActiveModal.descriptionProductivity",
            {
              title: activeReturnConfirm.item.reward.title,
              strong: (chunks) => (
                <strong className="text-neutral-100">{chunks}</strong>
              ),
            },
          )}
          confirmText={t("returnActiveModal.confirmText")}
          cancelText={t("returnActiveModal.cancelText")}
          variant="warning"
          isLoading={isReturningActive}
        />
      )}

      {openingBoxItem && (
        <MysteryBoxRouletteModal
          isOpen={Boolean(openingBoxItem)}
          onClose={handleCloseMysteryBox}
          item={openingBoxItem}
          wonInventoryItem={lastWonInventoryItem}
          remainingBoxesCount={remainingBoxesInOpeningStack}
          remainingBoxIds={remainingBoxIdsInOpeningStack}
          onSuccess={handleMysteryBoxOpened}
          onSendWonToFocus={handleSendToFocus}
          onUseWonItem={handleUseItem}
          onUseWonCouponNow={handleUseCouponNow}
          onOpenNextBox={handleOpenNextMysteryBox}
        />
      )}
    </>
  );
}
