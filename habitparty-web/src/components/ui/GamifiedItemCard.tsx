import { Backpack, Check, Package, Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, type default as React, type ReactNode } from "react";
import {
  CatalogDebtAccruedBadge,
  CatalogDebtCreatedBadge,
  CatalogDebtHardcoreBadge,
  CatalogDebtInterestStrip,
  CatalogDebtPaidSoFarBadge,
  CatalogItemDurationBadge,
  CatalogItemPricePill,
  CatalogItemVariantChips,
  CatalogQueueActionButton,
  CatalogQueueCountBadge,
  CatalogQueuePreviewStrip,
  CatalogSelectedQueueStrip,
} from "@/components/ui/CatalogItemBadges";
import {
  CatalogGoalBadge,
  CatalogPrimaryActionButton,
  CatalogSecondaryActionButton,
  type CatalogSecondaryActionTone,
  CatalogStatusBadge,
  CatalogUtilityActions,
  calculateMissingBalance,
  formatMissingBalanceHint,
  getCatalogItemIconBoxClass,
} from "@/components/ui/CatalogItemShared";
import {
  type CatalogItemRenderContext,
  CatalogItemWrapper,
} from "@/components/ui/CatalogItemWrapper";
import { useCatalogItemInteraction } from "@/hooks/useCatalogItemInteraction";
import type { AppLocale } from "@/i18n/config";
import type {
  CatalogItemVariant,
  DebtInterestResponseDTO,
  MysteryBoxLootItem,
  RewardQueueItemDTO,
} from "@/types/reward";
import { cn } from "@/utils";
import { resolveCatalogTypePresentation } from "@/utils/catalogItemVisuals";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { summarizeCatalogQueue } from "@/utils/rewardQueue";

export interface GamifiedItemCardProps {
  id: string;
  sortableId?: string;
  title: string;
  description?: string;
  iconName?: string;
  type: string;
  packageLevel?: string | null;
  category?: string | null;
  baseDurationMinutes?: number | null;
  remainingSeconds?: number | null;
  quantity?: number;
  ownedQuantity?: number;
  price?: number;
  showMysteryPriceFooter?: boolean;
  isGamified?: boolean;
  variants?: CatalogItemVariant[];
  activeVariantId?: string;
  onSelectVariant?: (variantId: string) => void;
  currentCoins?: number;
  canAfford?: boolean;
  disabledTitle?: string;
  actionLabel: string;
  onAction?: () => void;
  isPartialDebtAction?: boolean;
  secondaryActionLabel?: string;
  secondaryActionTooltip?: string;
  secondaryActionTone?: CatalogSecondaryActionTone;
  secondaryActionIcon?: ReactNode;
  isSecondaryActionLoading?: boolean;
  isPrimaryActionDisabled?: boolean;
  onSecondaryAction?: () => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  dragData?: Record<string, unknown>;
  inUse?: boolean;
  isActiveFocusSession?: boolean;
  isCompleteAction?: boolean;
  isDeleteChecking?: boolean;
  isActionLoading?: boolean;
  isDragDisabled?: boolean;
  lootItems?: MysteryBoxLootItem[];
  statusBadgeSlot?: ReactNode;
  debtInterest?: DebtInterestResponseDTO;
  isHardcoreDebt?: boolean;
  isStoreLocked?: boolean;
  createdAt?: string | null;
  queueItems?: RewardQueueItemDTO[] | null;
  hasQueueItems?: boolean;
  onOpenQueue?: () => void;
  selectedQueueTitle?: string | null;
  selectedQueueUrl?: string | null;
  onSelectQueueItem?: () => void;
  isGoal?: boolean;
  hasGoalVariant?: boolean;
  onToggleGoal?: () => void;
}

interface GamifiedItemCardContentProps extends GamifiedItemCardProps {
  context: CatalogItemRenderContext;
}

function GamifiedItemCardContent({
  id,
  title,
  description,
  baseDurationMinutes,
  remainingSeconds,
  quantity,
  ownedQuantity,
  price,
  isGamified = true,
  variants,
  activeVariantId,
  onSelectVariant,
  currentCoins,
  canAfford = true,
  disabledTitle,
  actionLabel,
  onAction,
  isPartialDebtAction = false,
  secondaryActionLabel,
  secondaryActionTooltip,
  secondaryActionTone = "debt",
  secondaryActionIcon,
  isSecondaryActionLoading = false,
  isPrimaryActionDisabled = false,
  onSecondaryAction,
  onDoubleClick,
  onContextMenu,
  inUse = false,
  isCompleteAction = false,
  isDeleteChecking = false,
  isActionLoading = false,
  statusBadgeSlot,
  debtInterest,
  isHardcoreDebt = false,
  isStoreLocked = false,
  createdAt,
  queueItems,
  hasQueueItems,
  onOpenQueue,
  selectedQueueTitle,
  selectedQueueUrl,
  onSelectQueueItem,
  isGoal = false,
  hasGoalVariant = false,
  onToggleGoal,
  context,
}: GamifiedItemCardContentProps) {
  const t = useTranslations("ui.itemCatalog");
  const locale = useLocale() as AppLocale;
  const { visuals, sortable, isDragDisabled, mysteryPopover } = context;
  const {
    typeKey,
    typeMeta,
    RewardIcon,
    isMystery,
    hasValidPackage,
    hasValidCategory,
    packageMessageKey,
    categoryMessageKey,
    packageBadgeColor,
    packageBorderClass,
    packageIconTheme,
    isFocusNavigate,
  } = visuals;

  const {
    setRootRef,
    dragStyle,
    isDragging,
    dragHandleProps,
    rootInteractionProps,
  } = useCatalogItemInteraction<HTMLElement>({
    sortable,
    mysteryPopover,
    isDragDisabled,
    onDoubleClick,
    onContextMenu,
  });

  const trimmedDescription = description?.trim() ?? "";
  const selectableVariants =
    variants && variants.length > 1 && onSelectVariant
      ? { variants, onSelect: onSelectVariant }
      : null;
  const hasMultipleVariants = Boolean(variants && variants.length > 1);

  const showStoreProgress =
    typeof price === "number" && price > 0 && typeof currentCoins === "number";

  const clampedCoins = showStoreProgress ? Math.max(0, currentCoins) : 0;
  const isProgressComplete =
    showStoreProgress && canAfford && clampedCoins >= price;
  const missingCoins =
    showStoreProgress && !isProgressComplete
      ? calculateMissingBalance(price, clampedCoins)
      : 0;
  const progressPercent = showStoreProgress
    ? isProgressComplete
      ? 100
      : clampedCoins <= 0
        ? 0
        : Math.min(99, Math.max(4, Math.round((clampedCoins / price) * 100)))
    : 0;

  const showInlineDurationInType =
    typeKey === "TimeBased" &&
    Boolean(baseDurationMinutes) &&
    remainingSeconds === undefined &&
    !hasMultipleVariants;

  const isDebtCategory = visuals.isDebt;
  const showSubtleCategory = hasValidCategory && !isDebtCategory;

  const fallbackDescription =
    !trimmedDescription && !hasMultipleVariants
      ? isDebtCategory
        ? t("fallbackDescriptions.debt")
        : isMystery
          ? isGamified
            ? t("fallbackDescriptions.mystery")
            : t("fallbackDescriptions.mysteryProductivity")
          : typeKey === "TimeBased"
            ? inUse
              ? t("fallbackDescriptions.timeBasedActive")
              : t("fallbackDescriptions.timeBased")
            : t("fallbackDescriptions.singleUse")
      : "";

  const displayDescription = trimmedDescription || fallbackDescription;
  const { TypeIcon, typeLabel } = resolveCatalogTypePresentation(
    { isMystery, typeKey, typeMeta },
    isGamified,
    t,
  );

  const OwnedIcon = isGamified ? Backpack : Package;
  const {
    queueSummary,
    queueTotalCount,
    queuePendingCount,
    nextPendingQueueItem,
    showQueueStrip,
  } = summarizeCatalogQueue({
    isDebtCategory,
    queueItems,
    hasOpenQueue: Boolean(onOpenQueue),
    selectedQueueTitle,
    hasSelectQueueItem: Boolean(onSelectQueueItem),
    hasQueueItems,
  });
  const showQueuePreview = Boolean(
    !showQueueStrip && onOpenQueue && nextPendingQueueItem,
  );
  const hasZone2Content = Boolean(
    displayDescription ||
      selectableVariants ||
      showQueueStrip ||
      showQueuePreview,
  );

  return (
    <article
      ref={setRootRef}
      style={dragStyle}
      {...rootInteractionProps}
      className={cn(
        "app-card catalog-subgrid-card @container/card relative rounded-xl transition-colors duration-150 group overflow-hidden p-3.5",
        inUse
          ? isGamified
            ? "border-amber-500/50 bg-amber-500/5 dark:border-gold/45 dark:bg-gold/6"
            : "border-sky-600/50 bg-sky-500/5 dark:border-info/45 dark:bg-info/6"
          : isDebtCategory
            ? "border-rose-500/45 hover:border-rose-500/70 bg-rose-500/4 dark:border-rose-500/45 dark:hover:border-rose-400/70 dark:bg-rose-500/6"
            : hasGoalVariant || isGoal
              ? isGamified
                ? "border-amber-500/60 bg-amber-500/4 dark:border-gold/55 dark:bg-gold/5 hover:border-amber-500/80 dark:hover:border-gold/75"
                : "border-primary/55 bg-primary/4 dark:border-primary-light/50 dark:bg-primary/8 hover:border-primary/75 dark:hover:border-primary-light/70"
              : packageBorderClass ||
                "hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/20 colorful:hover:border-primary/45 colorful:dark:hover:border-primary-light/40",
        onDoubleClick && "cursor-pointer",
        isDeleteChecking && "opacity-75 pointer-events-none cursor-wait",
        isDragging &&
          "transition-none! opacity-80 border-primary/60 dark:border-primary-light/60 shadow-xl z-50",
      )}
    >
      {/* ZONA 1: Cabeçalho limpo */}
      <header
        className={cn(
          "flex items-start w-full min-w-0",
          typeof quantity === "number" ? "gap-3" : "gap-2.5",
        )}
      >
        <div
          className={cn(
            "relative shrink-0",
            typeof quantity === "number" && "pb-1.5",
          )}
        >
          <div
            className={cn(
              "rounded-xl border flex items-center justify-center transition-colors duration-150 size-9",
              getCatalogItemIconBoxClass(typeKey, packageIconTheme),
            )}
          >
            <RewardIcon
              size={18}
              className={
                isMystery && !packageIconTheme
                  ? isGamified
                    ? "text-gold-ink dark:text-amber-400"
                    : "text-sky-700 dark:text-info"
                  : undefined
              }
              aria-hidden="true"
            />
          </div>

          {typeof quantity === "number" && (
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 px-1.5 py-px rounded-md bg-popover border border-neutral-600/80 dark:border-white/20 text-neutral-50 font-mono text-tiny font-semibold leading-tight tabular-nums whitespace-nowrap">
              {quantity}x
            </span>
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0 gap-1">
          <div className="flex items-start justify-between gap-1.5 w-full min-w-0">
            <h3
              className={cn(
                "font-semibold text-neutral-50 truncate min-w-0 flex-1 transition-colors leading-snug pt-0.5 text-body-s",
                isDebtCategory
                  ? "group-hover:text-rose-700 dark:group-hover:text-rose-300"
                  : "group-hover:text-primary dark:group-hover:text-primary-light",
              )}
              title={title}
            >
              {title}
            </h3>

            {(isDebtCategory ||
              dragHandleProps ||
              mysteryPopover ||
              onToggleGoal ||
              onContextMenu ||
              isDeleteChecking) && (
              <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-0.5">
                <CatalogUtilityActions
                  variant="card"
                  showPin={isDebtCategory}
                  dragHandleProps={dragHandleProps}
                  dragHandleTitle={title}
                  mysteryPopover={mysteryPopover}
                  isGamified={isGamified}
                  isDeleteChecking={isDeleteChecking}
                  isGoal={isGoal}
                  onToggleGoal={onToggleGoal}
                  onContextMenu={onContextMenu}
                />
              </div>
            )}
          </div>

          {/* Sub-linha de metadados */}
          <div className="flex items-center gap-1.5 flex-wrap min-w-0 min-h-5 py-px">
            <CatalogStatusBadge
              variant="card"
              statusBadgeSlot={statusBadgeSlot}
              inUse={inUse}
              isGamified={isGamified}
            />

            {(isGoal || hasGoalVariant) && !isDebtCategory && (
              <CatalogGoalBadge
                isGoal={isGoal}
                isGamified={isGamified}
                label={t("goalBadge")}
                otherTierTooltip={t("goalOtherTierTooltip")}
              />
            )}

            {!isDebtCategory && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 border font-medium shrink-0 whitespace-nowrap text-tiny px-1.5 py-0.5 leading-none rounded-md",
                  typeMeta?.color ||
                    "text-neutral-200 bg-surface/80 border-neutral-700/75 dark:bg-white/10 dark:border-white/20",
                )}
              >
                {TypeIcon && (
                  <TypeIcon size={10} className="shrink-0" aria-hidden="true" />
                )}
                <span
                  className={
                    showInlineDurationInType && baseDurationMinutes
                      ? "tabular-nums"
                      : undefined
                  }
                >
                  {typeLabel}
                  {showInlineDurationInType && baseDurationMinutes
                    ? ` · ${formatFocusMinutes(baseDurationMinutes)}`
                    : ""}
                </span>
              </span>
            )}

            {hasValidPackage && (
              <span
                className={cn(
                  "inline-flex items-center font-semibold rounded-md border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap",
                  packageBadgeColor,
                )}
              >
                {t(`packages.${packageMessageKey}`)}
              </span>
            )}

            {typeof ownedQuantity === "number" && ownedQuantity > 0 && (
              <span
                className="inline-flex items-center gap-1 font-mono font-semibold rounded-md border border-sky-500/35 bg-sky-500/12 text-sky-700 dark:border-info/35 dark:bg-info/15 dark:text-info text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap tabular-nums"
                title={
                  isGamified
                    ? t("ownedInBackpackTooltip", { count: ownedQuantity })
                    : t("ownedInInventoryTooltip", { count: ownedQuantity })
                }
              >
                <OwnedIcon size={10} className="shrink-0" aria-hidden="true" />
                <span>
                  {isGamified
                    ? t("ownedInBackpack", { count: ownedQuantity })
                    : t("ownedInInventory", { count: ownedQuantity })}
                </span>
              </span>
            )}

            {isDebtCategory && (
              <span className="inline-flex items-center gap-1 font-bold rounded-md border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300 tabular-nums">
                <Receipt size={10} className="shrink-0" aria-hidden="true" />
                <span>
                  {t("categories.DEBT")}
                  {baseDurationMinutes
                    ? ` · ${formatFocusMinutes(baseDurationMinutes)}`
                    : ""}
                </span>
              </span>
            )}

            {isDebtCategory && isHardcoreDebt && (
              <CatalogDebtHardcoreBadge isGamified={isGamified} />
            )}

            {isDebtCategory &&
              debtInterest &&
              (debtInterest.accruedInterest ?? 0) > 0 && (
                <CatalogDebtAccruedBadge
                  accruedInterest={debtInterest.accruedInterest ?? 0}
                  isGamified={isGamified}
                />
              )}

            {isDebtCategory &&
              debtInterest &&
              (debtInterest.totalPaidSoFar ?? 0) > 0 && (
                <CatalogDebtPaidSoFarBadge
                  totalPaidSoFar={debtInterest.totalPaidSoFar ?? 0}
                />
              )}

            {isDebtCategory && createdAt && (
              <CatalogDebtCreatedBadge createdAt={createdAt} variant="card" />
            )}

            {!isDebtCategory &&
              !onOpenQueue &&
              (queueItems?.length ?? 0) > 0 &&
              queueSummary && (
                <CatalogQueueCountBadge
                  queueCount={queueTotalCount}
                  pendingCount={queuePendingCount}
                  nextQueueItemTitle={queueSummary.nextPending?.title ?? null}
                  variant="card"
                />
              )}

            {showSubtleCategory && (
              <span className="text-tiny leading-none text-neutral-400 font-medium min-w-0 truncate">
                · {t(`categories.${categoryMessageKey}`)}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ZONA 2: Descrição + Seletor de Pacotes + Item da Fila selecionado (único filho na linha 2 do subgrid) */}
      {hasZone2Content && (
        <div className="catalog-card-content flex flex-col gap-2 min-w-0">
          {displayDescription && (
            <p
              className={cn(
                "leading-snug line-clamp-2 text-xs",
                trimmedDescription !== ""
                  ? "text-neutral-300"
                  : "text-neutral-400",
              )}
            >
              {displayDescription}
            </p>
          )}
          {selectableVariants && (
            <CatalogItemVariantChips
              variants={selectableVariants.variants}
              activeVariantId={activeVariantId ?? id}
              onSelectVariant={selectableVariants.onSelect}
              disabled={isActionLoading}
            />
          )}
          {showQueueStrip && (
            <CatalogSelectedQueueStrip
              selectedQueueTitle={selectedQueueTitle}
              selectedQueueUrl={selectedQueueUrl}
              onSelectQueueItem={onSelectQueueItem}
              variant="card"
            />
          )}
          {showQueuePreview && onOpenQueue && nextPendingQueueItem && (
            <CatalogQueuePreviewStrip
              nextTitle={nextPendingQueueItem.title}
              nextUrl={nextPendingQueueItem.url}
              nextTrackedSeconds={nextPendingQueueItem.trackedSeconds}
              onOpenQueue={onOpenQueue}
              variant="card"
            />
          )}
        </div>
      )}

      {/* ZONA 3: Rodapé */}
      <footer
        className={cn(
          "flex flex-col gap-1.5 pt-2 border-t w-full",
          isDebtCategory
            ? "border-rose-500/20 dark:border-rose-400/15"
            : "border-neutral-700/80 dark:border-white/10",
        )}
      >
        {isDebtCategory && debtInterest && (
          <CatalogDebtInterestStrip
            debtInterest={debtInterest}
            isGamified={isGamified}
            variant="card"
          />
        )}

        {showStoreProgress && (
          <div className="flex flex-col gap-1 w-full">
            <div
              className={cn(
                "flex items-center justify-between gap-2 text-tiny",
                isProgressComplete
                  ? "font-semibold text-success-300 dark:text-emerald-400"
                  : "font-medium text-neutral-400",
              )}
            >
              <span className="inline-flex items-center gap-1 min-w-0">
                {isProgressComplete && (
                  <Check size={10} className="shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {isProgressComplete
                    ? t("readyToRedeemHint")
                    : formatMissingBalanceHint(
                        missingCoins,
                        isGamified,
                        locale,
                        t,
                      )}
                </span>
              </span>
              <span className="font-mono font-semibold tabular-nums shrink-0">
                {progressPercent}%
              </span>
            </div>
            <div
              className="h-1.5 w-full rounded-full bg-neutral-800/80 dark:bg-white/10 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className={cn(
                  "h-full rounded-full transition-[width,background-color] duration-300",
                  isProgressComplete
                    ? "bg-emerald-500 dark:bg-emerald-400"
                    : isDebtCategory
                      ? "bg-rose-500"
                      : isGamified
                        ? "bg-amber-500 dark:bg-gold"
                        : "bg-info",
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center min-w-0 max-w-full">
            {typeof price === "number" ? (
              <CatalogItemPricePill
                price={price}
                originalPrice={
                  isDebtCategory ? debtInterest?.principalPrice : undefined
                }
                canAfford={canAfford && !isStoreLocked}
                isGamified={isGamified}
                variant={isDebtCategory ? "debt" : "default"}
              />
            ) : remainingSeconds !== undefined && remainingSeconds !== null ? (
              <CatalogItemDurationBadge
                remainingSeconds={remainingSeconds}
                variant="pill"
                isGamified={isGamified}
              />
            ) : baseDurationMinutes ? (
              <CatalogItemDurationBadge
                baseDurationMinutes={baseDurationMinutes}
                variant="pill"
                isGamified={isGamified}
              />
            ) : (
              <span className="text-neutral-400 font-medium truncate text-tiny">
                {inUse
                  ? t("statuses.activeSession")
                  : isMystery
                    ? isGamified
                      ? t("statuses.sealedBox")
                      : t("statuses.sealedBoxProductivity")
                    : t("statuses.available")}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto max-w-full">
            {secondaryActionLabel && onSecondaryAction && (
              <CatalogSecondaryActionButton
                variant="card"
                label={secondaryActionLabel}
                title={title}
                tooltip={secondaryActionTooltip}
                tone={secondaryActionTone}
                icon={secondaryActionIcon}
                isLoading={isSecondaryActionLoading}
                disabled={isActionLoading}
                onClick={onSecondaryAction}
              />
            )}

            {!isDebtCategory && onOpenQueue && (
              <CatalogQueueActionButton
                variant="card"
                title={title}
                queueCount={queueTotalCount}
                pendingCount={queuePendingCount}
                nextQueueItemTitle={nextPendingQueueItem?.title ?? null}
                disabled={isDeleteChecking}
                onClick={onOpenQueue}
              />
            )}

            <CatalogPrimaryActionButton
              variant="card"
              actionLabel={actionLabel}
              title={title}
              price={price}
              disabledTitle={disabledTitle}
              canAfford={isPartialDebtAction ? true : canAfford}
              isLocked={isStoreLocked}
              inUse={inUse}
              isFocusNavigate={isFocusNavigate}
              isCompleteAction={isCompleteAction}
              isDebtCategory={isDebtCategory}
              isPartialDebtAction={isPartialDebtAction}
              isGamified={isGamified}
              isActionLoading={isActionLoading}
              isDisabled={isPrimaryActionDisabled || isSecondaryActionLoading}
              onAction={onAction}
            />
          </div>
        </div>
      </footer>

      {mysteryPopover?.portalNode}
    </article>
  );
}

/**
 * Card unificado e memoizado para itens da Vitrine (Rewards) e da Mochila (Inventory).
 */
export const GamifiedItemCard = memo(function GamifiedItemCard(
  props: GamifiedItemCardProps,
) {
  return (
    <CatalogItemWrapper
      id={props.id}
      sortableId={props.sortableId}
      type={props.type}
      iconName={props.iconName}
      packageLevel={props.packageLevel}
      category={props.category}
      price={props.price}
      showMysteryPriceFooter={props.showMysteryPriceFooter}
      isGamified={props.isGamified}
      isActiveFocusSession={props.isActiveFocusSession}
      isDragDisabled={props.isDragDisabled}
      dragData={props.dragData}
      lootItems={props.lootItems}
      render={(context) => (
        <GamifiedItemCardContent {...props} context={context} />
      )}
    />
  );
});
