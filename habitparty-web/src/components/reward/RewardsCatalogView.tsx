import type {
  DragEndEvent,
  SensorDescriptor,
  SensorOptions,
} from "@dnd-kit/core";
import {
  Backpack,
  CheckCircle2,
  Coffee,
  Crown,
  Gamepad2,
  Loader2,
  Lock,
  Package,
  Plus,
  SearchX,
  Store,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { type MouseEvent, useMemo } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { CatalogEmptyState } from "@/components/ui/CatalogEmptyState";
import { CatalogGridListShell } from "@/components/ui/CatalogGridListShell";
import type { RewardPrefillDraft } from "@/hooks/useRewardCatalogActions";
import type { AppLocale } from "@/i18n/config";
import type {
  Reward,
  RewardDisplayEntry,
  RewardGroupContext,
} from "@/types/reward";
import type { ViewMode } from "@/types/ui";
import { cn, formatCoins } from "@/utils";
import {
  extractRewardGroupBaseTitle,
  summarizeDebtEntries,
} from "@/utils/rewardGrouping";
import { RewardCard, RewardItemRow } from "./RewardCard";

export interface RewardStarterTemplate {
  id: string;
  icon: typeof Coffee;
  label: string;
  meta: string;
  draft: RewardPrefillDraft;
}

export function buildRewardStarterTemplates(
  t: ReturnType<typeof useTranslations<"rewards.container">>,
  isGamified: boolean,
): RewardStarterTemplate[] {
  return [
    {
      id: "coffee",
      icon: Coffee,
      label: t("empty.templates.coffeeTitle"),
      meta: t("empty.templates.coffeeMeta"),
      draft: {
        title: t("empty.templates.coffeeTitle"),
        category: "Bem-estar",
        type: "SingleUse",
        icon: "coffee",
        price: 3,
        suggestedPackageLevel: "Básico",
      },
    },
    {
      id: "gaming",
      icon: Gamepad2,
      label: t("empty.templates.gamingTitle"),
      meta: t("empty.templates.gamingMeta"),
      draft: {
        title: extractRewardGroupBaseTitle(t("empty.templates.gamingTitle")),
        category: "Entretenimento",
        type: "TimeBased",
        icon: "gamepad",
        baseDurationMinutes: 30,
        suggestedPackageLevel: "Básico",
      },
    },
    {
      id: "box",
      icon: Package,
      label: isGamified
        ? t("empty.templates.boxTitleGamified")
        : t("empty.templates.boxTitleProductivity"),
      meta: t("empty.templates.boxMeta"),
      draft: {
        title: isGamified
          ? t("empty.templates.boxTitleGamified")
          : t("empty.templates.boxTitleProductivity"),
        category: "Sorte",
        type: "MysteryBox",
        icon: "mystery_box",
        price: 5,
        suggestedPackageLevel: "Básico",
      },
    },
  ];
}

interface RewardsCatalogViewProps {
  entries: RewardDisplayEntry[];
  precomputedSummary?: ReturnType<typeof summarizeDebtEntries>;
  fullGroupById?: ReadonlyMap<string, RewardGroupContext>;
  totalVisibleRewardsCount: number;
  viewMode: ViewMode;
  isGamified: boolean;
  isReorderDisabled?: boolean;
  sortBy?: string;
  currentCoins?: number;
  ownedCountByRewardId?: Readonly<Record<string, number>>;
  deletingRewardIds?: Set<string>;
  redeemingRewardIds?: Set<string>;
  selectedVariantByGroup?: Record<string, string>;
  onSelectVariant?: (groupId: string, variantId: string) => void;
  sensors: SensorDescriptor<SensorOptions>[];
  onDragEnd: (event: DragEndEvent) => void;
  onBuy: (reward: Reward) => void;
  onPayPartial?: (reward: Reward) => void;
  onEdit: (reward: Reward, groupContext?: RewardGroupContext) => void;
  onOpenQueue?: (reward: Reward, groupContext?: RewardGroupContext) => void;
  onContextMenu: (
    e: MouseEvent,
    reward: Reward,
    groupContext?: RewardGroupContext,
  ) => void;
  onAddProduct: () => void;
  starterTemplates?: RewardStarterTemplate[];
  onSelectStarterTemplate?: (draft: RewardPrefillDraft) => void;
  onClearFilters: () => void;
  onSetGoal?: (reward: Reward) => void;
  onClearGoal?: () => void;
  hasHardcoreDebt?: boolean;
  hardcoreDebtsCount?: number;
  isBackpackFull?: boolean;
  backpackCount?: number;
  maxBackpackCapacity?: number;
  isPremium?: boolean;
  onOpenUpgradeModal?: () => void;
  cheapestAffordableDebt?: Reward | null;
}

export function RewardsCatalogView({
  entries,
  precomputedSummary,
  fullGroupById,
  totalVisibleRewardsCount,
  viewMode,
  isGamified,
  isReorderDisabled = false,
  sortBy,
  currentCoins,
  ownedCountByRewardId,
  deletingRewardIds,
  redeemingRewardIds,
  selectedVariantByGroup,
  onSelectVariant,
  sensors,
  onDragEnd,
  onBuy,
  onPayPartial,
  onEdit,
  onOpenQueue,
  onContextMenu,
  onAddProduct,
  starterTemplates: starterTemplatesProp,
  onSelectStarterTemplate,
  onClearFilters,
  onSetGoal,
  onClearGoal,
  hasHardcoreDebt = false,
  hardcoreDebtsCount = 0,
  isBackpackFull = false,
  backpackCount = 0,
  maxBackpackCapacity = 20,
  isPremium = false,
  onOpenUpgradeModal,
  cheapestAffordableDebt,
}: RewardsCatalogViewProps) {
  const t = useTranslations("rewards.container");
  const locale = useLocale() as AppLocale;

  const {
    debtEntries,
    debtIds,
    debtTotalAmount,
    debtTomorrowIncrease,
    regularEntries,
    sortableItemIds,
  } = useMemo(
    () => precomputedSummary ?? summarizeDebtEntries(entries),
    [precomputedSummary, entries],
  );

  const storeLockReason = hasHardcoreDebt
    ? isGamified
      ? t("hardcoreLock.buttonTooltip")
      : t("hardcoreLock.buttonTooltipProductivity")
    : isBackpackFull
      ? isGamified
        ? t("backpackFull.buttonTooltipGamified")
        : t("backpackFull.buttonTooltipProductivity")
      : undefined;
  const isStoreBlocked = hasHardcoreDebt || isBackpackFull;
  const isPayingCheapestDebt = Boolean(
    cheapestAffordableDebt &&
      redeemingRewardIds?.has(cheapestAffordableDebt.id),
  );

  const starterTemplates = useMemo(
    () => starterTemplatesProp ?? buildRewardStarterTemplates(t, isGamified),
    [starterTemplatesProp, isGamified, t],
  );

  const InventoryIcon = isGamified ? Backpack : Package;

  if (entries.length === 0) {
    const isStoreEmpty = totalVisibleRewardsCount === 0;
    return (
      <div className="flex flex-col gap-2.5 w-full pb-8">
        <CatalogEmptyState
          icon={isStoreEmpty ? Store : SearchX}
          title={
            isStoreEmpty
              ? t("empty.showcaseEmptyTitle")
              : t("empty.noResultsTitle")
          }
          description={
            isStoreEmpty
              ? isGamified
                ? t("empty.showcaseEmptyDescription")
                : t("empty.showcaseEmptyDescriptionProductivity")
              : t("empty.noResultsDescription")
          }
          action={
            isStoreEmpty ? (
              <div className="flex flex-col items-center gap-3 w-full">
                <button
                  type="button"
                  onClick={onAddProduct}
                  className={cn(APP_ACTION_PRIMARY, "px-4 py-2 text-xs")}
                >
                  <Plus size={15} className="stroke-3" aria-hidden="true" />
                  <span>{t("empty.createFirstReward")}</span>
                </button>
                {onSelectStarterTemplate && (
                  <div className="flex flex-col items-center gap-1.5 pt-1">
                    <span className="text-label-g font-medium text-neutral-400">
                      {t("empty.templatesHint")}
                    </span>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {starterTemplates.map((tpl) => {
                        const TplIcon = tpl.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => onSelectStarterTemplate(tpl.draft)}
                            className={APP_ACTION_SECONDARY}
                          >
                            <TplIcon
                              size={13}
                              className="text-primary dark:text-primary-light shrink-0"
                              aria-hidden="true"
                            />
                            <span>{tpl.label}</span>
                            <span className="font-mono text-tiny text-neutral-400 font-normal tabular-nums">
                              ({tpl.meta})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onClearFilters}
                className={APP_ACTION_SECONDARY}
              >
                <span>{t("empty.clearFilters")}</span>
              </button>
            )
          }
        />
      </div>
    );
  }

  const effectiveDragDisabled = isReorderDisabled || regularEntries.length <= 1;

  const renderRewardEntry = (entry: RewardDisplayEntry, isDebt: boolean) => {
    const hasVariants = entry.variants.length > 1;
    const selectedVariantId = selectedVariantByGroup?.[entry.groupId];
    const defaultVariant =
      hasVariants && sortBy === "price-desc"
        ? entry.variants.reduce((best, curr) =>
            curr.price > best.price ? curr : best,
          )
        : entry.primaryReward;
    const reward =
      hasVariants && selectedVariantId
        ? (entry.variants.find((v) => v.id === selectedVariantId) ??
          defaultVariant)
        : defaultVariant;

    const fullGroupContext = fullGroupById?.get(entry.groupId);
    const isDeleteChecking = Boolean(deletingRewardIds?.has(reward.id));
    const isRedeeming = Boolean(redeemingRewardIds?.has(reward.id));
    const ownedQuantity = ownedCountByRewardId?.[reward.id] ?? 0;

    // Clamping currentCoins ao preço do item evita re-renders de cards já compráveis quando saldo sobe
    const clampedCoins =
      typeof currentCoins === "number"
        ? Math.min(currentCoins, reward.price)
        : undefined;
    const canAfford =
      typeof currentCoins === "number" ? currentCoins >= reward.price : true;

    const sharedProps = {
      groupId: entry.groupId,
      reward,
      displayTitle: entry.displayTitle,
      variants: hasVariants ? entry.variants : undefined,
      fullGroupContext,
      activeVariantId: reward.id,
      onSelectVariant: hasVariants ? onSelectVariant : undefined,
      onBuy,
      onPayPartial: isDebt ? onPayPartial : undefined,
      onEdit,
      onOpenQueue: !isDebt ? onOpenQueue : undefined,
      onContextMenu,
      currentCoins: clampedCoins,
      canAfford,
      ownedQuantity,
      isGamified,
      isDeleteChecking,
      isRedeeming,
      isReorderDisabled: isDebt || effectiveDragDisabled,
      isStoreLocked: !isDebt && isStoreBlocked,
      storeLockReason: !isDebt ? storeLockReason : undefined,
      hasGoalVariant:
        !isDebt && entry.variants.some((variant) => Boolean(variant.isGoal)),
      onSetGoal: !isDebt ? onSetGoal : undefined,
      onClearGoal: !isDebt ? onClearGoal : undefined,
    };

    if (viewMode !== "list") {
      return <RewardCard key={entry.groupId} {...sharedProps} />;
    }

    return <RewardItemRow key={entry.groupId} {...sharedProps} />;
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      {debtEntries.length > 0 && (
        <section
          aria-labelledby="rewards-debts-heading"
          className={cn(
            "flex flex-col gap-3 w-full",
            regularEntries.length === 0 && "pb-8",
          )}
        >
          <AppSectionHeader
            title={t("sections.debtsTitle")}
            titleId="rewards-debts-heading"
            actions={
              <div className="flex items-center gap-2 flex-wrap">
                {debtTotalAmount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-label-g font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                    <span>
                      {t(
                        isGamified
                          ? "sections.debtsTotalSummary"
                          : "sections.debtsTotalSummaryProductivity",
                        {
                          total: formatCoins(debtTotalAmount, { locale }),
                        },
                      )}
                    </span>
                    {debtTomorrowIncrease > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-500/12 border border-rose-500/30 text-rose-800 dark:text-rose-200 font-mono text-tiny font-semibold">
                        <TrendingUp
                          size={10}
                          className="shrink-0"
                          aria-hidden="true"
                        />
                        {t("sections.debtsTomorrowIncrease", {
                          amount: formatCoins(debtTomorrowIncrease, { locale }),
                        })}
                      </span>
                    )}
                  </span>
                )}
                <p className="text-label-g font-medium text-neutral-400">
                  {t("sections.debtsHint")}
                </p>
                {cheapestAffordableDebt && (
                  <button
                    type="button"
                    disabled={isPayingCheapestDebt}
                    onClick={() => onBuy(cheapestAffordableDebt)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {isPayingCheapestDebt ? (
                      <Loader2
                        size={12}
                        className="motion-safe:animate-spin shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        size={12}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate max-w-44">
                      {t("sections.payCheapestDebtButton", {
                        title: cheapestAffordableDebt.title,
                        amount: formatCoins(cheapestAffordableDebt.price, {
                          locale,
                        }),
                      })}
                    </span>
                  </button>
                )}
              </div>
            }
          >
            <span
              className={cn(
                APP_SECTION_COUNT,
                "text-rose-700 dark:text-rose-300",
              )}
            >
              {debtEntries.length}
            </span>
          </AppSectionHeader>

          <CatalogGridListShell
            itemIds={debtIds}
            viewMode={viewMode}
            headerMode="reward"
            listAriaLabel={t("sections.debtsListAria")}
            disableDnd={true}
            hideHeader={false}
            bottomPaddingClassName="pb-0"
          >
            {debtEntries.map((entry) => renderRewardEntry(entry, true))}
          </CatalogGridListShell>
        </section>
      )}

      {regularEntries.length > 0 && (
        <section
          aria-labelledby={
            debtEntries.length > 0 ? "rewards-showcase-heading" : undefined
          }
          className="flex flex-col gap-3 w-full"
        >
          {debtEntries.length > 0 && (
            <AppSectionHeader
              title={t("sections.showcaseTitle")}
              titleId="rewards-showcase-heading"
            >
              <span className={APP_SECTION_COUNT}>{regularEntries.length}</span>
            </AppSectionHeader>
          )}

          {hasHardcoreDebt && (
            <output className="app-card flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-danger-500/35 bg-danger-500/[0.08] text-danger-500 dark:text-rose-300 text-xs">
              <Lock size={14} className="shrink-0" aria-hidden="true" />
              <span className="font-medium leading-snug">
                {t(
                  isGamified
                    ? "hardcoreLock.banner"
                    : "hardcoreLock.bannerProductivity",
                  { count: hardcoreDebtsCount },
                )}
              </span>
            </output>
          )}

          {isBackpackFull && (
            <output className="app-card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-amber-500/40 bg-amber-500/[0.08] text-gold-ink dark:text-amber-300 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <InventoryIcon
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="font-medium leading-snug">
                  {t(
                    isGamified
                      ? "backpackFull.bannerGamified"
                      : "backpackFull.bannerProductivity",
                    {
                      current: backpackCount,
                      max: maxBackpackCapacity,
                    },
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link href="/inventory" className={APP_ACTION_SECONDARY}>
                  <span>
                    {t(
                      isGamified
                        ? "backpackFull.freeSpaceLinkGamified"
                        : "backpackFull.freeSpaceLinkProductivity",
                    )}
                  </span>
                </Link>
                {!isPremium && onOpenUpgradeModal && (
                  <button
                    type="button"
                    onClick={onOpenUpgradeModal}
                    className={APP_ACTION_VIP}
                  >
                    <Crown size={12} aria-hidden="true" />
                    <span>{t("backpackFull.upgradeCta")}</span>
                  </button>
                )}
              </div>
            </output>
          )}

          <CatalogGridListShell
            dndContextId="rewards-dnd-context"
            itemIds={sortableItemIds}
            viewMode={viewMode}
            headerMode="reward"
            listAriaLabel={t("sections.showcaseListAria")}
            disableDnd={effectiveDragDisabled}
            hideHeader={debtEntries.length > 0}
            sensors={sensors}
            onDragEnd={onDragEnd}
          >
            {regularEntries.map((entry) => renderRewardEntry(entry, false))}
          </CatalogGridListShell>
        </section>
      )}
    </div>
  );
}
