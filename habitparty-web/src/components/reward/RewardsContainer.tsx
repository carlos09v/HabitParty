"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  Backpack,
  Crown,
  History,
  LayoutTemplate,
  Package,
  Receipt,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { reorderRewards } from "@/actions/rewardActions";
import { RewardGoalBanner } from "@/components/reward/RewardGoalBanner";
import {
  preloadRewardModalChunks,
  RewardsModalsHost,
} from "@/components/reward/RewardsModalsHost";
import { buildRewardContextMenuItems } from "@/components/reward/rewardContextMenu";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import {
  CatalogCapacityPill,
  CatalogLoadErrorBanner,
} from "@/components/ui/CatalogItemShared";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import { FilterBar } from "@/components/ui/FilterBar";
import {
  type FilterTabOption,
  FilterTabStrip,
} from "@/components/ui/FilterTabStrip";
import { PrimaryActionButton } from "@/components/ui/PrimaryActionButton";
import { Switch } from "@/components/ui/Switch";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import {
  FREE_INVENTORY_CAPACITY,
  PREMIUM_INVENTORY_CAPACITY,
} from "@/constants/inventory";
import {
  FREE_MAX_REWARD_CARDS,
  MAX_ACTIVE_DEBT_CARDS,
  PREMIUM_MAX_REWARD_CARDS,
  REWARD_SORT_VALUES,
} from "@/constants/reward";
import { useCatalogPageControls } from "@/hooks/useCatalogPageControls";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useReorderableList } from "@/hooks/useReorderableList";
import { useRewardCatalogActions } from "@/hooks/useRewardCatalogActions";
import { useRewardQueueModal } from "@/hooks/useRewardQueueModal";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  Reward,
  RewardDisplayEntry,
  RewardGroupContext,
} from "@/types/reward";
import type { ExperienceMode, ViewMode } from "@/types/ui";
import { cn } from "@/utils";
import { matchesCatalogSearchAndMeta } from "@/utils/catalogFiltering";
import { calculateRewardWelcomeStats } from "@/utils/catalogMetrics";
import {
  groupRewardsForShowcase,
  isDebtReward,
  resolveDefaultEntryVariant,
  summarizeDebtEntries,
} from "@/utils/rewardGrouping";
import {
  buildRewardStarterTemplates,
  RewardsCatalogView,
} from "./RewardsCatalogView";

function getEntryExtremePrice(
  entry: RewardDisplayEntry,
  mode: "min" | "max",
): number {
  let result = entry.variants[0]?.price ?? 0;
  for (let i = 1; i < entry.variants.length; i += 1) {
    const price = entry.variants[i].price;
    if (mode === "min" ? price < result : price > result) {
      result = price;
    }
  }
  return result;
}

type RewardQuickTab = "ALL" | "SingleUse" | "TimeBased" | "MysteryBox" | "DEBT";

interface RewardsContainerProps {
  initialRewards: Reward[];
  initialLoadError?: boolean;
  initialOwnedCounts?: Record<string, number>;
  initialBackpackCount?: number;
  initialCoins?: number;
  initialIsPremium?: boolean;
  initialExperienceMode?: ExperienceMode;
  initialViewMode?: ViewMode;
  initialOpenCreate?: boolean;
}

export function RewardsContainer({
  initialRewards,
  initialLoadError = false,
  initialOwnedCounts = {},
  initialBackpackCount = 0,
  initialCoins = 0,
  initialIsPremium = false,
  initialExperienceMode = "PRODUCTIVITY",
  initialViewMode,
  initialOpenCreate = false,
}: RewardsContainerProps) {
  return (
    <ExperienceModeFallbackProvider mode={initialExperienceMode}>
      <RewardsContainerContent
        initialRewards={initialRewards}
        initialLoadError={initialLoadError}
        initialOwnedCounts={initialOwnedCounts}
        initialBackpackCount={initialBackpackCount}
        initialCoins={initialCoins}
        initialIsPremium={initialIsPremium}
        initialExperienceMode={initialExperienceMode}
        initialViewMode={initialViewMode}
        initialOpenCreate={initialOpenCreate}
      />
    </ExperienceModeFallbackProvider>
  );
}

function RewardsContainerContent({
  initialRewards,
  initialLoadError = false,
  initialOwnedCounts = {},
  initialBackpackCount = 0,
  initialCoins = 0,
  initialIsPremium = false,
  initialExperienceMode = "PRODUCTIVITY",
  initialViewMode,
  initialOpenCreate = false,
}: RewardsContainerProps) {
  const t = useTranslations("rewards.container");
  const tOptions = useTranslations("rewards.options");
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
    storageKey: "rewards",
    initialViewMode,
    initialIsPremium,
    initialExperienceMode,
  });
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  // Invalida a tag "rewards" (além de tarefas/usuário) automaticamente ao cruzar a meia-noite no fuso do usuário
  useMidnightRollover(userTimeZone);
  useIdlePreload(preloadRewardModalChunks);

  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [backpackCount, setBackpackCount] = useState(initialBackpackCount);
  const [ownedCountByRewardId, setOwnedCountByRewardId] =
    useState<Record<string, number>>(initialOwnedCounts);
  const initialOwnedCountsRef = useRef(initialOwnedCounts);
  const [selectedVariantByGroup, setSelectedVariantByGroup] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    setBackpackCount(initialBackpackCount);
  }, [initialBackpackCount]);

  useEffect(() => {
    initialOwnedCountsRef.current = initialOwnedCounts;
    setOwnedCountByRewardId(initialOwnedCounts);
  }, [initialOwnedCounts]);

  const maxBackpackCapacity = isPremium
    ? PREMIUM_INVENTORY_CAPACITY
    : FREE_INVENTORY_CAPACITY;
  const isBackpackFull = backpackCount >= maxBackpackCapacity;
  const isBackpackNearFull =
    !isBackpackFull && backpackCount >= Math.ceil(maxBackpackCapacity * 0.85);

  const getOwnedCountsSnapshot = useCallback(
    () => initialOwnedCountsRef.current,
    [],
  );

  const handleRewardBought = useCallback(
    (reward: Reward, snapshotBeforeBuy?: Readonly<Record<string, number>>) => {
      // Só incrementa otimisticamente se o RSC ainda não tiver reidratado `initialOwnedCounts`
      if (
        snapshotBeforeBuy !== undefined &&
        initialOwnedCountsRef.current !== snapshotBeforeBuy
      ) {
        return;
      }
      setOwnedCountByRewardId((prev) => ({
        ...prev,
        [reward.id]: (prev[reward.id] ?? 0) + 1,
      }));
      setBackpackCount((prev) => prev + 1);
    },
    [],
  );

  const handleClearAllFilters = useCallback(() => {
    handleClearFilters();
    setOnlyAffordable(false);
  }, [handleClearFilters]);

  const resolveGroupedRewardOrder = useCallback(
    (activeId: string, overId: string, currentItems: Reward[]) => {
      const currentEntries = groupRewardsForShowcase(currentItems);
      const debtEntries = currentEntries.filter((entry) =>
        isDebtReward(entry.primaryReward),
      );
      const regularEntries = currentEntries.filter(
        (entry) => !isDebtReward(entry.primaryReward),
      );
      const oldIdx = regularEntries.findIndex(
        (entry) => entry.groupId === activeId,
      );
      const newIdx = regularEntries.findIndex(
        (entry) => entry.groupId === overId,
      );
      if (oldIdx === -1 || newIdx === -1) return null;
      return [
        ...debtEntries,
        ...arrayMove(regularEntries, oldIdx, newIdx),
      ].flatMap((entry) => entry.variants);
    },
    [],
  );

  const {
    items: rewards,
    setItems: setRewards,
    sensors,
    handleDragEnd,
  } = useReorderableList<Reward>({
    initialItems: initialRewards,
    onReorderServerAction: reorderRewards,
    isFiltering: isFiltering || onlyAffordable,
    resolveDragReorder: resolveGroupedRewardOrder,
  });

  const {
    queueModalTarget,
    handleOpenQueueModal,
    closeQueueModal,
    handleQueueChanged,
  } = useRewardQueueModal({ setRewards });

  const {
    currentCoins,
    contextMenu,
    closeContextMenu,
    handleContextMenu,
    handleEditReward,
    handleEditFromContextMenu,
    handleDuplicateFromContextMenu,
    handleAddPackageFromContextMenu,
    handleDeleteFromContextMenu,
    handleDeleteGroupFromContextMenu,
    checkingDeleteRewardIds,
    rewardToDelete,
    setRewardToDelete,
    deleteRewardHistory,
    setDeleteRewardHistory,
    handleConfirmDeleteReward,
    groupToDelete,
    setGroupToDelete,
    deleteGroupHistory,
    setDeleteGroupHistory,
    handleConfirmDeleteGroup,
    isFormModalOpen,
    editingReward,
    editingGroup,
    prefillDraft,
    handleAddProduct,
    handleOpenTemplateDraft,
    handleAddDebt,
    handleCloseFormModal,
    handleRewardSuccess,
    handleRewardGroupSuccess,
    isDeleting,
    redeemingRewardIds,
    handleBuy,
    pendingPurchaseWithDebtWarning,
    dismissDebtPurchaseWarning,
    confirmPurchaseDespiteDebts,
    confirmPayCheapestDebt,
    debtToPayPartial,
    isPayingPartial,
    handleOpenPartialPayment,
    handleClosePartialPayment,
    handlePayPartialFromContextMenu,
    handleConfirmPartialPayment,
    isUpdatingGoal,
    handleSetGoal,
    handleClearGoal,
    handleSetGoalFromContextMenu,
    handleClearGoalFromContextMenu,
  } = useRewardCatalogActions({
    rewards,
    setRewards,
    fallbackCoins: initialCoins,
    isBackpackFull,
    getOwnedCountsSnapshot,
    onRewardBought: handleRewardBought,
  });

  const handledInitialOpenCreateRef = useRef(false);

  const handleSelectVariant = useCallback(
    (groupId: string, variantId: string) => {
      setSelectedVariantByGroup((prev) => ({
        ...prev,
        [groupId]: variantId,
      }));
    },
    [],
  );

  const sortOptions = useMemo(
    () =>
      REWARD_SORT_VALUES.map((value) => ({
        value,
        label: tOptions(`sort.${value || "default"}`),
      })),
    [tOptions],
  );

  const resolvedCoins = currentCoins ?? initialCoins;

  const allGroupedEntries = useMemo(
    () => groupRewardsForShowcase(rewards),
    [rewards],
  );

  const fullGroupById = useMemo(() => {
    const map = new Map<string, RewardGroupContext>();
    for (const entry of allGroupedEntries) {
      if (entry.variants.length > 1) {
        map.set(entry.groupId, {
          groupId: entry.groupId,
          displayTitle: entry.displayTitle,
          variants: entry.variants,
        });
      }
    }
    return map;
  }, [allGroupedEntries]);

  // Dívidas descartáveis possuem cota implícita independente e não consomem o limite regular de cards
  const allDebtSummary = useMemo(
    () => summarizeDebtEntries(allGroupedEntries, resolvedCoins),
    [allGroupedEntries, resolvedCoins],
  );
  const {
    activeDebtsCount,
    hardcoreDebtsCount,
    debtTotalAmount: activeDebtsTotal,
    debtTomorrowIncrease: activeDebtsTomorrowIncrease,
    cheapestAffordableDebt,
    totalShowcaseCards,
  } = allDebtSummary;
  const affordableDebtTitle = cheapestAffordableDebt?.title ?? null;
  const hasHardcoreDebt = hardcoreDebtsCount > 0;
  const isDebtLimitReached = activeDebtsCount >= MAX_ACTIVE_DEBT_CARDS;
  const maxRewardCards = isPremium
    ? PREMIUM_MAX_REWARD_CARDS
    : FREE_MAX_REWARD_CARDS;
  const isCardLimitReached = totalShowcaseCards >= maxRewardCards;
  const planName = isPremium ? t("planPremium") : t("planFree");

  useEffect(() => {
    if (!initialOpenCreate || handledInitialOpenCreateRef.current) return;
    handledInitialOpenCreateRef.current = true;
    if (isCardLimitReached) {
      if (!isPremium) {
        openUpgradeModal();
      }
    } else {
      handleAddProduct();
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("create")) {
        url.searchParams.delete("create");
        window.history.replaceState(
          null,
          "",
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    }
  }, [
    initialOpenCreate,
    isCardLimitReached,
    isPremium,
    openUpgradeModal,
    handleAddProduct,
  ]);

  // Quando há dívida Hardcore ativa, compras comuns estão travadas — desativa filtro diretamente ao salvar sem useEffect extra
  const effectiveOnlyAffordable = onlyAffordable && !hasHardcoreDebt;
  const coinFilterLimit = effectiveOnlyAffordable ? resolvedCoins : null;

  const handleRewardSuccessWithFilterSync = useCallback(
    (saved: Reward | Reward[]) => {
      const savedList = Array.isArray(saved) ? saved : [saved];
      if (
        savedList.some(
          (reward) =>
            isDebtReward(reward) && Boolean(reward.hardcoreModeEnabled),
        )
      ) {
        setOnlyAffordable(false);
      }
      handleRewardSuccess(saved);
    },
    [handleRewardSuccess],
  );

  // Filtra entradas já agrupadas preservando a identidade do grupo e ordena grupos completos após filtragem
  const displayedEntries = useMemo(() => {
    if (!isEffectiveFiltering && coinFilterLimit === null) {
      return allGroupedEntries;
    }

    const filteredEntries: RewardDisplayEntry[] = [];
    for (const entry of allGroupedEntries) {
      const matchingVariants = entry.variants.filter((variant) => {
        const extraSearchTexts = variant.queueItems?.map((q) => q.title);
        if (
          !matchesCatalogSearchAndMeta(
            { ...variant, extraSearchTexts },
            effectiveFilters,
          )
        ) {
          return false;
        }
        if (coinFilterLimit !== null && variant.price > coinFilterLimit) {
          return false;
        }
        return true;
      });

      if (matchingVariants.length === 0) continue;

      filteredEntries.push({
        groupId: entry.groupId,
        displayTitle: entry.displayTitle,
        primaryReward: matchingVariants[0],
        variants: matchingVariants,
      });
    }

    if (!effectiveFilters.sortBy) {
      return filteredEntries;
    }

    const debts = filteredEntries.filter((e) => isDebtReward(e.primaryReward));
    const regulars = filteredEntries.filter(
      (e) => !isDebtReward(e.primaryReward),
    );

    const compareEntries = (a: RewardDisplayEntry, b: RewardDisplayEntry) => {
      if (effectiveFilters.sortBy === "price-asc") {
        return getEntryExtremePrice(a, "min") - getEntryExtremePrice(b, "min");
      }
      if (effectiveFilters.sortBy === "price-desc") {
        return getEntryExtremePrice(b, "max") - getEntryExtremePrice(a, "max");
      }
      if (effectiveFilters.sortBy === "name") {
        return a.displayTitle.localeCompare(b.displayTitle, locale);
      }
      return 0;
    };

    return [...debts.sort(compareEntries), ...regulars.sort(compareEntries)];
  }, [
    allGroupedEntries,
    isEffectiveFiltering,
    effectiveFilters,
    coinFilterLimit,
    locale,
  ]);

  const welcomeStats = useMemo(() => {
    const { stats, redeemableCount } = calculateRewardWelcomeStats(
      allGroupedEntries,
      resolvedCoins,
      locale,
      isGamified,
    );
    return stats.map((stat) => {
      if (stat.id === "redeemable") {
        return {
          ...stat,
          active: effectiveOnlyAffordable,
          onClick:
            !hasHardcoreDebt && (redeemableCount > 0 || effectiveOnlyAffordable)
              ? () => setOnlyAffordable((prev) => !prev)
              : undefined,
        };
      }
      if (stat.id === "showcase") {
        return {
          ...stat,
          onClick:
            isFiltering || effectiveOnlyAffordable
              ? handleClearAllFilters
              : undefined,
        };
      }
      return stat;
    });
  }, [
    allGroupedEntries,
    resolvedCoins,
    locale,
    isGamified,
    hasHardcoreDebt,
    effectiveOnlyAffordable,
    isFiltering,
    handleClearAllFilters,
  ]);

  const starterTemplates = useMemo(
    () => buildRewardStarterTemplates(t, isGamified),
    [isGamified, t],
  );

  const activeRewardTab: RewardQuickTab =
    filters.category === "Dívida"
      ? "DEBT"
      : filters.type === "SingleUse" ||
          filters.type === "TimeBased" ||
          filters.type === "MysteryBox"
        ? filters.type
        : "ALL";

  const rewardTabOptions = useMemo<FilterTabOption<RewardQuickTab>[]>(() => {
    const base: FilterTabOption<RewardQuickTab>[] = [
      { id: "ALL", label: t("tabs.all") },
      { id: "SingleUse", label: t("tabs.SingleUse") },
      { id: "TimeBased", label: t("tabs.TimeBased") },
      {
        id: "MysteryBox",
        label: isGamified
          ? t("tabs.MysteryBox")
          : t("tabs.MysteryBoxProductivity"),
      },
    ];
    if (activeDebtsCount > 0 || activeRewardTab === "DEBT") {
      base.push({
        id: "DEBT",
        label: t("tabs.debt", { count: activeDebtsCount }),
      });
    }
    return base;
  }, [activeDebtsCount, activeRewardTab, isGamified, t]);

  const handleRewardTabChange = useCallback(
    (tab: RewardQuickTab) => {
      if (tab === "ALL") {
        handleFilterChange({
          type: "",
          category: filters.category === "Dívida" ? "" : filters.category,
        });
        return;
      }
      if (tab === "DEBT") {
        handleFilterChange({
          type: "",
          category: "Dívida",
        });
        return;
      }
      handleFilterChange({
        type: tab,
        category: filters.category === "Dívida" ? "" : filters.category,
      });
    },
    [filters.category, handleFilterChange],
  );

  const activeGoalReward = useMemo(
    () => rewards.find((r) => !isDebtReward(r) && Boolean(r.isGoal)) ?? null,
    [rewards],
  );

  const activeGoalGroupInfo = useMemo(() => {
    if (!activeGoalReward) return null;
    for (const entry of allGroupedEntries) {
      if (entry.variants.some((v) => v.id === activeGoalReward.id)) {
        const isGrouped = entry.variants.length > 1;
        const defaultVariant = resolveDefaultEntryVariant(
          entry,
          filters.sortBy,
        );
        return {
          groupId: entry.groupId,
          defaultVariantId: defaultVariant.id,
          isGrouped,
        };
      }
    }
    return null;
  }, [activeGoalReward, allGroupedEntries, filters.sortBy]);

  const contextMenuItems = useMemo<ContextMenuItem[]>(() => {
    if (!contextMenu.isOpen || !contextMenu.reward) return [];
    return buildRewardContextMenuItems({
      reward: contextMenu.reward,
      groupContext: contextMenu.groupContext,
      resolvedCoins,
      isGamified,
      isCardLimitReached,
      t,
      formatPackageLabel: (pkgKey) => tOptions(`packages.${pkgKey}`),
      onEdit: handleEditFromContextMenu,
      onDuplicate: handleDuplicateFromContextMenu,
      onAddPackage: handleAddPackageFromContextMenu,
      onPayPartial: handlePayPartialFromContextMenu,
      onSetGoal: handleSetGoalFromContextMenu,
      onClearGoal: handleClearGoalFromContextMenu,
      onOpenQueue:
        contextMenu.reward && !isDebtReward(contextMenu.reward)
          ? () => {
              const target = contextMenu.reward;
              const grp = contextMenu.groupContext;
              closeContextMenu();
              if (target) {
                handleOpenQueueModal(target, grp);
              }
            }
          : undefined,
      onDelete: handleDeleteFromContextMenu,
      onDeleteGroup: handleDeleteGroupFromContextMenu,
    });
  }, [
    contextMenu.isOpen,
    contextMenu.reward,
    contextMenu.groupContext,
    closeContextMenu,
    handleOpenQueueModal,
    resolvedCoins,
    isGamified,
    isCardLimitReached,
    t,
    tOptions,
    handleEditFromContextMenu,
    handleDuplicateFromContextMenu,
    handleAddPackageFromContextMenu,
    handlePayPartialFromContextMenu,
    handleDeleteFromContextMenu,
    handleDeleteGroupFromContextMenu,
    handleSetGoalFromContextMenu,
    handleClearGoalFromContextMenu,
  ]);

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
        id: "category",
        label: t("filters.category"),
        options: categoryOptions,
        value: filters.category,
      },
      {
        id: "type",
        label: t("filters.type"),
        options: typeOptions,
        value: filters.type,
      },
      {
        id: "packageLevel",
        label: t("filters.packageLevel"),
        options: packageOptions,
        value: filters.packageLevel || "",
      },
      {
        id: "sortBy",
        label: t("filters.sortBy"),
        options: sortOptions,
        value: filters.sortBy || "",
      },
    ],
    [
      t,
      categoryOptions,
      typeOptions,
      packageOptions,
      sortOptions,
      filters.category,
      filters.type,
      filters.packageLevel,
      filters.sortBy,
    ],
  );
  const handleCloseDeleteReward = useCallback(
    () => setRewardToDelete(null),
    [setRewardToDelete],
  );
  const handleCloseDeleteGroup = useCallback(
    () => setGroupToDelete(null),
    [setGroupToDelete],
  );
  const handleCloseTemplatesModal = useCallback(
    () => setIsTemplatesModalOpen(false),
    [],
  );

  const InventoryIcon = isGamified ? Backpack : Package;

  return (
    <>
      {!initialLoadError && (
        <WelcomeCard
          storageKey="rewards"
          stats={welcomeStats}
          bottomSlot={
            activeGoalReward ? (
              <RewardGoalBanner
                reward={activeGoalReward}
                currentCoins={resolvedCoins}
                isGamified={isGamified}
                isLockedByDebt={hasHardcoreDebt}
                isBackpackFull={isBackpackFull}
                backpackFullTooltip={
                  isBackpackFull
                    ? isGamified
                      ? t("backpackFull.buttonTooltipGamified")
                      : t("backpackFull.buttonTooltipProductivity")
                    : undefined
                }
                isRedeeming={redeemingRewardIds.has(activeGoalReward.id)}
                isUpdatingGoal={isUpdatingGoal}
                onRedeem={handleBuy}
                onFocusVariant={
                  activeGoalGroupInfo?.isGrouped &&
                  (selectedVariantByGroup[activeGoalGroupInfo.groupId] ??
                    activeGoalGroupInfo.defaultVariantId) !==
                    activeGoalReward.id
                    ? () =>
                        handleSelectVariant(
                          activeGoalGroupInfo.groupId,
                          activeGoalReward.id,
                        )
                    : undefined
                }
                onClearGoal={handleClearGoal}
              />
            ) : undefined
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
          <FilterBar
            search={searchConfig}
            viewMode={viewModeConfig}
            dropdownFilters={dropdownFiltersConfig}
            onDropdownChange={handleDropdownChange}
            onClearDropdowns={handleClearAllFilters}
            extraActiveFiltersCount={effectiveOnlyAffordable ? 1 : 0}
            mobileExtraFilters={
              !hasHardcoreDebt ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/12 bg-surface/65 dark:bg-white/4 px-3 py-2.5">
                  <label
                    htmlFor="mobile-filter-affordable"
                    className="text-xs font-semibold text-neutral-100 cursor-pointer"
                  >
                    {t("filters.affordableActive")}
                  </label>
                  <Switch
                    id="mobile-filter-affordable"
                    checked={effectiveOnlyAffordable}
                    onCheckedChange={setOnlyAffordable}
                    aria-label={t("filters.affordableActive")}
                  />
                </div>
              ) : undefined
            }
            middleActions={
              !hasHardcoreDebt ? (
                <button
                  type="button"
                  aria-pressed={effectiveOnlyAffordable}
                  onClick={() => setOnlyAffordable((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 pointer-coarse:min-h-9 text-xs font-semibold transition-colors cursor-pointer shrink-0 select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    effectiveOnlyAffordable
                      ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                      : "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30",
                  )}
                >
                  <Wallet size={13} aria-hidden="true" />
                  <span>{t("filters.affordableActive")}</span>
                </button>
              ) : undefined
            }
            rightActions={
              <div className="flex items-center gap-2 flex-wrap">
                <CatalogCapacityPill
                  current={totalShowcaseCards}
                  max={maxRewardCards}
                  isPremium={isPremium}
                  isWarning={isCardLimitReached}
                  title={
                    isCardLimitReached
                      ? t("limitReachedTitle", {
                          current: totalShowcaseCards,
                          max: maxRewardCards,
                          plan: planName,
                        })
                      : t("limitUsedTitle", {
                          current: totalShowcaseCards,
                          max: maxRewardCards,
                        })
                  }
                />

                <button
                  type="button"
                  onClick={isDebtLimitReached ? undefined : handleAddDebt}
                  disabled={isDebtLimitReached}
                  title={
                    isDebtLimitReached
                      ? t("debtLimitReachedTitle", {
                          max: MAX_ACTIVE_DEBT_CARDS,
                        })
                      : t("addDebtTitle")
                  }
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-body-s font-semibold transition-colors shrink-0 select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isDebtLimitReached
                      ? "border-neutral-700/75 bg-surface dark:bg-white/4 text-neutral-400 cursor-not-allowed opacity-60"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-800 hover:bg-rose-500/18 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25 cursor-pointer",
                  )}
                >
                  <Receipt size={14} aria-hidden="true" />
                  <span>{t("addDebtButton")}</span>
                </button>

                {isCardLimitReached ? (
                  <button
                    type="button"
                    onClick={isPremium ? undefined : openUpgradeModal}
                    disabled={isPremium}
                    title={
                      isPremium
                        ? t("maxLimitReachedTitle", { max: maxRewardCards })
                        : t("upgradeLimitTitle")
                    }
                    className={cn(
                      isPremium ? APP_ACTION_SECONDARY : APP_ACTION_VIP,
                      "px-3.5 py-2.5 text-body-s shrink-0",
                    )}
                  >
                    <Crown size={15} aria-hidden="true" />
                    <span>
                      {isPremium
                        ? t("limitReachedShort")
                        : t("upgradeLimitButton")}
                    </span>
                  </button>
                ) : (
                  <PrimaryActionButton
                    label={
                      isGamified ? t("addProduct") : t("addProductProductivity")
                    }
                    onClick={handleAddProduct}
                  />
                )}
              </div>
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <FilterTabStrip
              options={rewardTabOptions}
              value={activeRewardTab}
              onChange={handleRewardTabChange}
              ariaLabel={t("tabs.ariaLabel")}
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              {rewards.length > 0 && !isCardLimitReached && (
                <button
                  type="button"
                  onClick={() => setIsTemplatesModalOpen(true)}
                  className={APP_ACTION_SECONDARY}
                >
                  <LayoutTemplate
                    size={13}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t("quickLinks.templatesButton")}</span>
                </button>
              )}

              <Link
                href="/inventory"
                className={cn(
                  isBackpackFull
                    ? "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors border-amber-500/45 bg-amber-500/12 text-gold-ink dark:text-amber-300 hover:bg-amber-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    : isBackpackNearFull
                      ? "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors border-amber-500/35 bg-amber-500/8 text-gold-ink dark:text-amber-300 hover:bg-amber-500/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      : APP_ACTION_SECONDARY,
                  "tabular-nums",
                )}
              >
                <InventoryIcon
                  size={13}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {isGamified
                    ? t("quickLinks.backpackGamified", {
                        current: backpackCount,
                        max: maxBackpackCapacity,
                      })
                    : t("quickLinks.backpackProductivity", {
                        current: backpackCount,
                        max: maxBackpackCapacity,
                      })}
                </span>
              </Link>

              <Link
                href="/history?tab=SHOPPING"
                className={APP_ACTION_SECONDARY}
              >
                <History size={13} className="shrink-0" aria-hidden="true" />
                <span>{t("quickLinks.history")}</span>
              </Link>
            </div>
          </div>

          <RewardsCatalogView
            entries={displayedEntries}
            precomputedSummary={
              displayedEntries === allGroupedEntries
                ? allDebtSummary
                : undefined
            }
            fullGroupById={fullGroupById}
            totalVisibleRewardsCount={rewards.length}
            viewMode={viewMode}
            isGamified={isGamified}
            isReorderDisabled={isFiltering || effectiveOnlyAffordable}
            sortBy={filters.sortBy}
            currentCoins={resolvedCoins}
            ownedCountByRewardId={ownedCountByRewardId}
            deletingRewardIds={checkingDeleteRewardIds}
            redeemingRewardIds={redeemingRewardIds}
            selectedVariantByGroup={selectedVariantByGroup}
            onSelectVariant={handleSelectVariant}
            sensors={sensors}
            onDragEnd={handleDragEnd}
            onBuy={handleBuy}
            onPayPartial={handleOpenPartialPayment}
            onEdit={handleEditReward}
            onOpenQueue={handleOpenQueueModal}
            onContextMenu={handleContextMenu}
            onAddProduct={handleAddProduct}
            starterTemplates={starterTemplates}
            onSelectStarterTemplate={handleOpenTemplateDraft}
            onClearFilters={handleClearAllFilters}
            onSetGoal={handleSetGoal}
            onClearGoal={handleClearGoal}
            hasHardcoreDebt={hasHardcoreDebt}
            hardcoreDebtsCount={hardcoreDebtsCount}
            isBackpackFull={isBackpackFull}
            backpackCount={backpackCount}
            maxBackpackCapacity={maxBackpackCapacity}
            isPremium={isPremium}
            onOpenUpgradeModal={openUpgradeModal}
            cheapestAffordableDebt={cheapestAffordableDebt}
          />
        </section>
      )}

      <RewardsModalsHost
        locale={locale}
        isGamified={isGamified}
        rewards={rewards}
        resolvedCoins={resolvedCoins}
        isCardLimitReached={isCardLimitReached}
        isDebtLimitReached={isDebtLimitReached}
        isDeleting={isDeleting}
        contextMenu={contextMenu}
        closeContextMenu={closeContextMenu}
        contextMenuItems={contextMenuItems}
        isFormModalOpen={isFormModalOpen}
        editingReward={editingReward}
        editingGroup={editingGroup}
        prefillDraft={prefillDraft}
        onRewardSuccess={handleRewardSuccessWithFilterSync}
        onRewardGroupSuccess={handleRewardGroupSuccess}
        onCloseFormModal={handleCloseFormModal}
        queueModalTarget={queueModalTarget}
        onCloseQueueModal={closeQueueModal}
        onOpenQueueModal={handleOpenQueueModal}
        onQueueChanged={handleQueueChanged}
        rewardToDelete={rewardToDelete}
        deleteRewardHistory={deleteRewardHistory}
        setDeleteRewardHistory={setDeleteRewardHistory}
        onCloseDeleteReward={handleCloseDeleteReward}
        onConfirmDeleteReward={handleConfirmDeleteReward}
        groupToDelete={groupToDelete}
        deleteGroupHistory={deleteGroupHistory}
        setDeleteGroupHistory={setDeleteGroupHistory}
        onCloseDeleteGroup={handleCloseDeleteGroup}
        onConfirmDeleteGroup={handleConfirmDeleteGroup}
        pendingPurchaseWithDebtWarning={pendingPurchaseWithDebtWarning}
        activeDebtsCount={activeDebtsCount}
        activeDebtsTotal={activeDebtsTotal}
        activeDebtsTomorrowIncrease={activeDebtsTomorrowIncrease}
        affordableDebtTitle={affordableDebtTitle}
        cheapestAffordableDebt={cheapestAffordableDebt}
        onPayCheapestDebt={confirmPayCheapestDebt}
        onDismissDebtPurchaseWarning={dismissDebtPurchaseWarning}
        onConfirmPurchaseDespiteDebts={confirmPurchaseDespiteDebts}
        isTemplatesModalOpen={isTemplatesModalOpen}
        onCloseTemplatesModal={handleCloseTemplatesModal}
        starterTemplates={starterTemplates}
        onSelectStarterTemplate={handleOpenTemplateDraft}
        debtToPayPartial={debtToPayPartial}
        isPayingPartial={isPayingPartial}
        onClosePartialPayment={handleClosePartialPayment}
        onConfirmPartialPayment={handleConfirmPartialPayment}
      />
    </>
  );
}
