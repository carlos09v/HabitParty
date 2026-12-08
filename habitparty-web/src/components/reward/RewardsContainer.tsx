"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  Backpack,
  CheckCircle2,
  Crown,
  History,
  Receipt,
  Sparkles,
  Wallet,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { reorderRewards } from "@/actions/rewardActions";
import { buildRewardContextMenuItems } from "@/components/reward/rewardContextMenu";
import { BaseModal } from "@/components/ui/BaseModal";
import { CatalogCapacityPill } from "@/components/ui/CatalogItemShared";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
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
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  Reward,
  RewardDisplayEntry,
  RewardGroupContext,
} from "@/types/reward";
import type { ExperienceMode, ViewMode } from "@/types/ui";
import { cn, formatCoins } from "@/utils";
import { matchesCatalogSearchAndMeta } from "@/utils/catalogFiltering";
import { calculateRewardWelcomeStats } from "@/utils/catalogMetrics";
import {
  groupRewardsForShowcase,
  isDebtReward,
  summarizeDebtEntries,
} from "@/utils/rewardGrouping";
import {
  buildRewardStarterTemplates,
  RewardsCatalogView,
} from "./RewardsCatalogView";

type RewardQuickTab = "ALL" | "SingleUse" | "TimeBased" | "MysteryBox" | "DEBT";

const RewardFormModal = dynamic(
  () =>
    import("./RewardFormModal").then((mod) => ({
      default: mod.RewardFormModal,
    })),
  { ssr: false },
);

const DebtPartialPaymentModal = dynamic(
  () =>
    import("./DebtPartialPaymentModal").then((mod) => ({
      default: mod.DebtPartialPaymentModal,
    })),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

function preloadRewardModalChunks() {
  void import("./RewardFormModal");
}

interface RewardsContainerProps {
  initialRewards: Reward[];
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

  // Quando há dívida Hardcore ativa, compras comuns estão travadas — desativa filtro "Com saldo suficiente"
  useEffect(() => {
    if (hasHardcoreDebt && onlyAffordable) {
      setOnlyAffordable(false);
    }
  }, [hasHardcoreDebt, onlyAffordable]);

  const effectiveOnlyAffordable = onlyAffordable && !hasHardcoreDebt;
  const coinFilterLimit = effectiveOnlyAffordable ? resolvedCoins : null;

  // Filtra entradas já agrupadas preservando a identidade do grupo e ordena grupos completos após filtragem
  const displayedEntries = useMemo(() => {
    if (!isEffectiveFiltering && coinFilterLimit === null) {
      return allGroupedEntries;
    }

    const filteredEntries: RewardDisplayEntry[] = [];
    for (const entry of allGroupedEntries) {
      const matchingVariants = entry.variants.filter((variant) => {
        if (!matchesCatalogSearchAndMeta(variant, effectiveFilters)) {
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
        const minA = Math.min(...a.variants.map((v) => v.price));
        const minB = Math.min(...b.variants.map((v) => v.price));
        return minA - minB;
      }
      if (effectiveFilters.sortBy === "price-desc") {
        const maxA = Math.max(...a.variants.map((v) => v.price));
        const maxB = Math.max(...b.variants.map((v) => v.price));
        return maxB - maxA;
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
      onDelete: handleDeleteFromContextMenu,
      onDeleteGroup: handleDeleteGroupFromContextMenu,
    });
  }, [
    contextMenu.isOpen,
    contextMenu.reward,
    contextMenu.groupContext,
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
  ]);

  return (
    <>
      <WelcomeCard storageKey="rewards" stats={welcomeStats} />

      <section className="flex-1 min-h-0 flex flex-col gap-6 w-full pb-10">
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
          ]}
          onDropdownChange={(id, value) => handleFilterChange({ [id]: value })}
          onClearDropdowns={handleClearAllFilters}
          extraActiveFiltersCount={effectiveOnlyAffordable ? 1 : 0}
          mobileExtraFilters={
            !hasHardcoreDebt ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-700/80 dark:border-white/10 bg-surface/60 px-3 py-2.5">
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
                  "hidden md:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer shrink-0 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  effectiveOnlyAffordable
                    ? "border-emerald-500/45 bg-emerald-500/15 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/25 font-bold"
                    : "border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/60 text-neutral-300 hover:border-emerald-500/40 hover:text-success-300 dark:hover:text-emerald-300",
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
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-body-s font-semibold transition-colors shrink-0 select-none",
                  isDebtLimitReached
                    ? "border-neutral-700 bg-surface dark:bg-neutral-800/40 text-neutral-400 cursor-not-allowed"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-800 hover:bg-rose-500/20 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25 cursor-pointer",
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
                    "flex items-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-body-s font-bold transition-colors shrink-0 select-none",
                    isPremium
                      ? "border-neutral-700 bg-surface dark:bg-neutral-800/40 text-neutral-400 cursor-not-allowed"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 hover:border-amber-600 dark:border-gold/40 dark:bg-gold/15 dark:text-gold dark:hover:bg-gold/25 dark:hover:border-gold shadow-glow-gold-xs cursor-pointer",
                  )}
                >
                  <Crown
                    size={15}
                    className={isPremium ? undefined : "fill-gold/20"}
                  />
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/60 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 hover:border-gold/50 hover:text-gold transition-colors cursor-pointer"
              >
                <Sparkles
                  size={13}
                  className="text-gold shrink-0"
                  aria-hidden="true"
                />
                <span>{t("quickLinks.templatesButton")}</span>
              </button>
            )}

            <Link
              href="/inventory"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors tabular-nums",
                isBackpackFull
                  ? "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 font-bold"
                  : isBackpackNearFull
                    ? "border-amber-500/35 bg-amber-500/10 text-gold-ink dark:text-amber-300 hover:bg-amber-500/20"
                    : "border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/60 text-neutral-300 hover:border-primary/40 hover:text-neutral-100",
              )}
            >
              <Backpack size={13} className="shrink-0" aria-hidden="true" />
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/60 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 hover:border-primary/40 hover:text-neutral-100 transition-colors"
            >
              <History size={13} className="shrink-0" aria-hidden="true" />
              <span>{t("quickLinks.history")}</span>
            </Link>
          </div>
        </div>

        <RewardsCatalogView
          entries={displayedEntries}
          precomputedSummary={
            displayedEntries === allGroupedEntries ? allDebtSummary : undefined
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
          onContextMenu={handleContextMenu}
          onAddProduct={handleAddProduct}
          onSelectStarterTemplate={handleOpenTemplateDraft}
          onClearFilters={handleClearAllFilters}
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

      {/* Context Menu flutuante */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeContextMenu}
        items={contextMenuItems}
      />

      {/* Modal de Formulário (Criação / Edição / Edição em Grupo com Lazy Loading) */}
      {isFormModalOpen && (
        <RewardFormModal
          isOpen={isFormModalOpen}
          rewardToEdit={editingReward}
          groupToEdit={editingGroup}
          prefillDraft={prefillDraft}
          existingRewards={rewards}
          restrictToDebtOnly={
            isCardLimitReached &&
            !editingReward &&
            !editingGroup &&
            prefillDraft?.category === "Dívida"
          }
          isDebtLimitReached={isDebtLimitReached}
          onSuccess={handleRewardSuccess}
          onGroupSuccess={handleRewardGroupSuccess}
          onClose={handleCloseFormModal}
        />
      )}

      {/* Modal de Confirmação para Excluir Recompensa / Pacote Individual */}
      {rewardToDelete && (
        <ConfirmationModal
          isOpen={Boolean(rewardToDelete)}
          title={t("deleteModal.title")}
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich("deleteModal.description", {
                  title: rewardToDelete.reward.title,
                  bold: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </span>
              {rewardToDelete.isCheckingHistory && (
                <span className="text-tiny text-neutral-400">
                  {t("deleteModal.checkingHistory")}
                </span>
              )}
            </div>
          }
          confirmText={t("deleteModal.confirmText")}
          cancelText={t("deleteModal.cancelText")}
          variant="danger"
          isLoading={isDeleting}
          confirmDisabled={Boolean(rewardToDelete.isCheckingHistory)}
          checkboxLabel={
            rewardToDelete.hasHistory
              ? t("deleteModal.deleteHistoryLabel")
              : undefined
          }
          checkboxHint={
            rewardToDelete.hasHistory
              ? t(
                  isGamified
                    ? "deleteModal.deleteHistoryHint"
                    : "deleteModal.deleteHistoryHintProductivity",
                )
              : undefined
          }
          checkboxChecked={deleteRewardHistory}
          onCheckboxChange={setDeleteRewardHistory}
          onClose={() => !isDeleting && setRewardToDelete(null)}
          onConfirm={handleConfirmDeleteReward}
        />
      )}

      {/* Modal de Confirmação para Excluir Card Agrupado Inteiro */}
      {groupToDelete && (
        <ConfirmationModal
          isOpen={Boolean(groupToDelete)}
          title={t("deleteGroupModal.title")}
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich("deleteGroupModal.description", {
                  title: groupToDelete.displayTitle,
                  count: groupToDelete.variants.length,
                  bold: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </span>
              {groupToDelete.isCheckingHistory && (
                <span className="text-tiny text-neutral-400">
                  {t("deleteModal.checkingHistory")}
                </span>
              )}
            </div>
          }
          confirmText={t("deleteGroupModal.confirmText")}
          cancelText={t("deleteGroupModal.cancelText")}
          variant="danger"
          isLoading={isDeleting}
          confirmDisabled={Boolean(groupToDelete.isCheckingHistory)}
          checkboxLabel={
            groupToDelete.hasHistory
              ? t("deleteModal.deleteHistoryLabel")
              : undefined
          }
          checkboxHint={
            groupToDelete.hasHistory
              ? t(
                  isGamified
                    ? "deleteModal.deleteHistoryHint"
                    : "deleteModal.deleteHistoryHintProductivity",
                )
              : undefined
          }
          checkboxChecked={deleteGroupHistory}
          onCheckboxChange={setDeleteGroupHistory}
          onClose={() => !isDeleting && setGroupToDelete(null)}
          onConfirm={handleConfirmDeleteGroup}
        />
      )}

      {/* Modal de Fricção Inteligente (Opt A): alerta ao comprar recompensa com dívidas pendentes */}
      {pendingPurchaseWithDebtWarning && (
        <ConfirmationModal
          isOpen={Boolean(pendingPurchaseWithDebtWarning)}
          title={t("debtPriorityModal.title")}
          description={
            <div className="flex flex-col gap-2">
              <p>
                {t.rich(
                  isGamified
                    ? "debtPriorityModal.description"
                    : "debtPriorityModal.descriptionProductivity",
                  {
                    count: activeDebtsCount,
                    total: formatCoins(activeDebtsTotal, { locale }),
                    rewardTitle: pendingPurchaseWithDebtWarning.title,
                    bold: (chunks) => (
                      <strong className="text-neutral-100">{chunks}</strong>
                    ),
                  },
                )}
              </p>
              {activeDebtsTomorrowIncrease > 0 && (
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5 tabular-nums">
                  {t(
                    isGamified
                      ? "debtPriorityModal.tomorrowIncreaseAlert"
                      : "debtPriorityModal.tomorrowIncreaseAlertProductivity",
                    {
                      amount: formatCoins(activeDebtsTomorrowIncrease, {
                        locale,
                      }),
                    },
                  )}
                </p>
              )}
              {affordableDebtTitle && cheapestAffordableDebt && (
                <div className="flex flex-col gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2">
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {t.rich(
                      isGamified
                        ? "debtPriorityModal.canPayNowHint"
                        : "debtPriorityModal.canPayNowHintProductivity",
                      {
                        debtTitle: affordableDebtTitle,
                        bold: (chunks) => (
                          <strong className="text-neutral-100">{chunks}</strong>
                        ),
                      },
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void confirmPayCheapestDebt(cheapestAffordableDebt);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 self-start px-3 py-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <CheckCircle2
                      size={13}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {t("debtPriorityModal.payCheapestNowButton", {
                        title: cheapestAffordableDebt.title,
                        amount: formatCoins(cheapestAffordableDebt.price, {
                          locale,
                        }),
                      })}
                    </span>
                  </button>
                </div>
              )}
            </div>
          }
          confirmText={
            isGamified
              ? t("debtPriorityModal.confirmText")
              : t("debtPriorityModal.confirmTextProductivity")
          }
          cancelText={t("debtPriorityModal.cancelText")}
          variant="warning"
          onClose={dismissDebtPurchaseWarning}
          onConfirm={() => {
            void confirmPurchaseDespiteDebts();
          }}
        />
      )}

      {/* Modal rápido de Modelos Sugeridos (acessível mesmo com catálogo preenchido) */}
      {isTemplatesModalOpen && (
        <BaseModal
          isOpen={isTemplatesModalOpen}
          onClose={() => setIsTemplatesModalOpen(false)}
          title={t("quickLinks.templatesModalTitle")}
          description={t("quickLinks.templatesModalDescription")}
          headerIcon={<Sparkles size={18} className="text-gold" />}
          maxWidth="max-w-md"
        >
          <div className="flex flex-col gap-2 pt-1">
            {starterTemplates.map((tpl) => {
              const TplIcon = tpl.icon;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setIsTemplatesModalOpen(false);
                    handleOpenTemplateDraft(tpl.draft);
                  }}
                  className="flex items-center justify-between gap-3 w-full px-3.5 py-3 rounded-xl border border-neutral-700 dark:border-white/15 bg-card dark:bg-surface/80 hover:border-gold/55 hover:bg-gold/5 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-gold/10 border border-gold/25 text-gold shrink-0"
                      aria-hidden="true"
                    >
                      <TplIcon size={17} />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-neutral-100 truncate">
                        {tpl.label}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {tpl.meta}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </BaseModal>
      )}

      {/* Modal de Abatimento Parcial de Dívida */}
      {debtToPayPartial && (
        <DebtPartialPaymentModal
          isOpen={Boolean(debtToPayPartial)}
          reward={debtToPayPartial}
          currentCoins={resolvedCoins}
          isGamified={isGamified}
          isSubmitting={isPayingPartial}
          onClose={handleClosePartialPayment}
          onConfirm={handleConfirmPartialPayment}
        />
      )}
    </>
  );
}
