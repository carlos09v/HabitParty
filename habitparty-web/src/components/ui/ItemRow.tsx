import { Backpack, GripVertical, Package, Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, type default as React, type ReactNode } from "react";
import {
  CatalogDebtCreatedBadge,
  CatalogDebtHardcoreBadge,
  CatalogDebtInterestStrip,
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
  CatalogPinnedBadge,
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
import { CATALOG_ROW_GRID_CLASS } from "@/utils/catalogLayout";
import { summarizeCatalogQueue } from "@/utils/rewardQueue";

export interface ItemRowProps {
  id: string;
  sortableId?: string;
  title: string;
  description?: string;
  type: string;
  packageLevel?: string | null;
  category?: string | null;
  iconName?: string;
  baseDurationMinutes?: number | null;
  remainingSeconds?: number | null;
  quantity?: number;
  ownedQuantity?: number;
  price?: number;
  currentCoins?: number;
  showMysteryPriceFooter?: boolean;
  isGamified?: boolean;
  variants?: CatalogItemVariant[];
  activeVariantId?: string;
  onSelectVariant?: (variantId: string) => void;
  canAfford?: boolean;
  disabled?: boolean;
  disabledTitle?: string;
  actionLabel: string;
  onAction: () => void;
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

interface ItemRowContentProps extends ItemRowProps {
  context: CatalogItemRenderContext;
}

function ItemRowContent({
  id,
  title,
  description,
  baseDurationMinutes,
  remainingSeconds,
  quantity,
  ownedQuantity,
  price,
  currentCoins,
  isGamified = true,
  variants,
  activeVariantId,
  onSelectVariant,
  canAfford: canAffordProp,
  disabled = false,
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
}: ItemRowContentProps) {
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
    packageIconTheme,
    isFocusNavigate,
  } = visuals;

  const {
    setRootRef,
    dragStyle,
    isDragging,
    dragHandleProps,
    rootInteractionProps,
  } = useCatalogItemInteraction<HTMLLIElement>({
    sortable,
    isDragDisabled,
    onDoubleClick,
    onContextMenu,
  });

  const canAfford = canAffordProp ?? !disabled;
  const isDebtCategory = visuals.isDebt;
  const { TypeIcon, typeLabel } = resolveCatalogTypePresentation(
    { isMystery, typeKey, typeMeta },
    isGamified,
    t,
  );

  const missingCoins =
    typeof price === "number" &&
    price > 0 &&
    typeof currentCoins === "number" &&
    !canAfford &&
    currentCoins < price
      ? calculateMissingBalance(price, currentCoins)
      : 0;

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

  return (
    <li
      ref={setRootRef}
      style={dragStyle}
      {...rootInteractionProps}
      className={cn(
        "relative rounded-xl border transition-colors duration-150 group overflow-hidden",
        inUse
          ? isGamified
            ? "border-amber-500/50 bg-amber-500/5 dark:border-gold/45 dark:bg-gold/6"
            : "border-sky-600/50 bg-sky-500/5 dark:border-info/45 dark:bg-info/6"
          : isDebtCategory
            ? "border-rose-500/40 bg-rose-500/4 dark:border-rose-500/40 dark:bg-rose-500/6 hover:border-rose-500/60"
            : hasGoalVariant || isGoal
              ? isGamified
                ? "app-card border-amber-500/55 bg-amber-500/4 dark:border-gold/50 dark:bg-gold/5 hover:border-amber-500/75 dark:hover:border-gold/70"
                : "app-card border-primary/50 bg-primary/4 dark:border-primary-light/45 dark:bg-primary/8 hover:border-primary/70 dark:hover:border-primary-light/65"
              : "app-card hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/20",
        "flex flex-col gap-2.5 p-3 sm:p-3.5 @4xl:py-2.5",
        CATALOG_ROW_GRID_CLASS,
        onDoubleClick && "cursor-pointer",
        isDeleteChecking && "opacity-75 pointer-events-none cursor-wait",
        isDragging &&
          "transition-none! opacity-80 border-primary/60 dark:border-primary-light/60 shadow-xl z-50",
      )}
    >
      {/* Coluna 1: Grip (ou Pin fixo apenas para Dívida) + Ícone + [Qtd] + Título/Descrição */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "w-6 items-center justify-center shrink-0",
              !isDebtCategory && !dragHandleProps ? "hidden @4xl:flex" : "flex",
            )}
          >
            {isDebtCategory ? (
              <CatalogPinnedBadge variant="row" />
            ) : !dragHandleProps ? (
              <span className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <button
                type="button"
                {...dragHandleProps}
                onDoubleClick={(e) => e.stopPropagation()}
                aria-label={t("reorderItemAria", { title })}
                title={t("reorderItemAria", { title })}
                className="inline-flex items-center justify-center size-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md text-neutral-400 group-hover:text-neutral-200 hover:bg-neutral-50/6 transition-colors cursor-grab active:cursor-grabbing touch-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <GripVertical size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className={cn(
              "rounded-xl border flex items-center justify-center transition-colors duration-150 shrink-0 size-9 @4xl:size-10",
              getCatalogItemIconBoxClass(typeKey, packageIconTheme),
            )}
          >
            <RewardIcon
              size={19}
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
            <span className="font-mono font-semibold text-neutral-300 shrink-0 tabular-nums text-xs">
              {quantity}x
            </span>
          )}

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3
                className={cn(
                  "font-semibold text-neutral-50 truncate transition-colors leading-tight text-body-s",
                  isDebtCategory
                    ? "group-hover:text-rose-700 dark:group-hover:text-rose-300"
                    : "group-hover:text-primary dark:group-hover:text-primary-light",
                )}
              >
                {title}
              </h3>
              {(isGoal || hasGoalVariant) && !isDebtCategory && (
                <CatalogGoalBadge
                  isGoal={isGoal}
                  isGamified={isGamified}
                  label={t("goalBadge")}
                  otherTierTooltip={t("goalOtherTierTooltip")}
                />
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
                  <OwnedIcon
                    size={10}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span>{ownedQuantity}x</span>
                </span>
              )}
            </div>
            {description && description.trim() !== "" && (
              <p className="text-neutral-400 truncate mt-0.5 leading-tight text-xs">
                {description}
              </p>
            )}
            {variants && variants.length > 1 && onSelectVariant && (
              <CatalogItemVariantChips
                variants={variants}
                activeVariantId={activeVariantId ?? id}
                onSelectVariant={onSelectVariant}
                variant="row"
                disabled={isActionLoading}
                className="mt-1"
              />
            )}
            {showQueueStrip && (
              <CatalogSelectedQueueStrip
                selectedQueueTitle={selectedQueueTitle}
                selectedQueueUrl={selectedQueueUrl}
                onSelectQueueItem={onSelectQueueItem}
                variant="row"
              />
            )}
            {!showQueueStrip && onOpenQueue && nextPendingQueueItem && (
              <CatalogQueuePreviewStrip
                nextTitle={nextPendingQueueItem.title}
                nextUrl={nextPendingQueueItem.url}
                nextTrackedSeconds={nextPendingQueueItem.trackedSeconds}
                onOpenQueue={onOpenQueue}
                variant="row"
              />
            )}
          </div>
        </div>

        {/* Preço visível no topo direito apenas abaixo de @4xl */}
        {typeof price === "number" && (
          <div className="flex @4xl:hidden shrink-0">
            <CatalogItemPricePill
              price={price}
              originalPrice={
                isDebtCategory ? debtInterest?.principalPrice : undefined
              }
              size="sm"
              canAfford={canAfford && !isStoreLocked}
              isGamified={isGamified}
              variant={isDebtCategory ? "debt" : "default"}
            />
          </div>
        )}
      </div>

      {/* Container de Metadados */}
      <div className="flex items-center gap-1.5 flex-wrap pl-0 min-[380px]:pl-6 @4xl:pl-0 @4xl:contents">
        {/* Coluna 2: Badge de Status + Tipo */}
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <CatalogStatusBadge
            variant="row"
            statusBadgeSlot={statusBadgeSlot}
            inUse={inUse}
            isGamified={isGamified}
          />
          {isDebtCategory ? (
            <>
              <span className="text-tiny font-bold border truncate inline-flex items-center gap-1 leading-none shrink-0 px-2 py-0.5 rounded-md bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300">
                <Receipt size={11} className="shrink-0" aria-hidden="true" />
                <span>{t("categories.DEBT")}</span>
              </span>
              {isHardcoreDebt && (
                <CatalogDebtHardcoreBadge isGamified={isGamified} />
              )}
              {createdAt && (
                <CatalogDebtCreatedBadge createdAt={createdAt} variant="row" />
              )}
            </>
          ) : (
            <>
              <span
                className={cn(
                  "text-tiny font-medium border truncate inline-flex items-center gap-1 leading-none shrink-0 px-2 py-0.5 rounded-md",
                  typeMeta?.color ||
                    "text-neutral-200 bg-surface/80 border-neutral-700/75 dark:bg-white/10 dark:border-white/20",
                )}
              >
                {TypeIcon && (
                  <TypeIcon size={11} className="shrink-0" aria-hidden="true" />
                )}
                <span>{typeLabel}</span>
              </span>
              {!onOpenQueue &&
                (queueItems?.length ?? 0) > 0 &&
                queueSummary && (
                  <CatalogQueueCountBadge
                    queueCount={queueTotalCount}
                    pendingCount={queuePendingCount}
                    nextQueueItemTitle={queueSummary.nextPending?.title ?? null}
                    variant="row"
                  />
                )}
            </>
          )}
        </div>

        {/* Coluna 3: Pacote (Raridade) & Categoria */}
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {hasValidPackage && (
            <span
              className={cn(
                "text-tiny font-semibold border truncate rounded-sm px-2 py-0.5",
                packageBadgeColor,
              )}
            >
              {t(`packages.${packageMessageKey}`)}
            </span>
          )}
          {hasValidCategory && !isDebtCategory && (
            <span className="text-tiny font-medium border truncate rounded-sm px-2 py-0.5 bg-surface/80 border-neutral-700/80 dark:bg-white/10 dark:border-white/10 text-neutral-300">
              {t(`categories.${categoryMessageKey}`)}
            </span>
          )}
          {isDebtCategory &&
            (debtInterest ? (
              <CatalogDebtInterestStrip
                debtInterest={debtInterest}
                isGamified={isGamified}
                variant="row"
              />
            ) : (
              <span className="hidden @4xl:inline text-neutral-500 text-xs">
                −
              </span>
            ))}
        </div>

        {/* Coluna 4: Duração */}
        <div className="flex items-center gap-1.5 text-neutral-300 min-w-0">
          {typeKey === "TimeBased" ||
          remainingSeconds !== undefined ||
          (isDebtCategory && Boolean(baseDurationMinutes)) ? (
            remainingSeconds !== undefined && remainingSeconds !== null ? (
              <CatalogItemDurationBadge
                remainingSeconds={remainingSeconds}
                variant="inline"
                isGamified={isGamified}
              />
            ) : baseDurationMinutes ? (
              <CatalogItemDurationBadge
                baseDurationMinutes={baseDurationMinutes}
                variant="pill"
                tone={isDebtCategory ? "debt" : "default"}
                isGamified={isGamified}
              />
            ) : (
              <span className="text-neutral-400 truncate text-label-g">
                {t("couponDurationFallback")}
              </span>
            )
          ) : isDebtCategory ? (
            <span className="text-rose-700/85 dark:text-rose-300/85 font-medium truncate text-label-g">
              {t("debtPayoffDuration")}
            </span>
          ) : (
            <span className="text-neutral-400 truncate text-label-g">
              {isMystery ? t("mysteryDrawDuration") : t("instantUseDuration")}
            </span>
          )}
        </div>
      </div>

      {/* Coluna 5: Preço (Desktop) + Hint de moedas faltantes + Botão de Ação */}
      <div
        className={cn(
          "flex flex-col items-end justify-center gap-0.5 pt-1 @4xl:pt-0 border-t @4xl:border-t-0 shrink-0",
          isDebtCategory
            ? "border-rose-500/20 dark:border-rose-400/15"
            : "border-neutral-700/75 dark:border-white/8",
        )}
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-1.5 sm:gap-2 w-full">
          {typeof price === "number" && (
            <div className="hidden @4xl:flex">
              <CatalogItemPricePill
                price={price}
                originalPrice={
                  isDebtCategory ? debtInterest?.principalPrice : undefined
                }
                size="md"
                canAfford={canAfford && !isStoreLocked}
                isGamified={isGamified}
                variant={isDebtCategory ? "debt" : "default"}
              />
            </div>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <CatalogSecondaryActionButton
              variant="row"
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
              variant="row"
              title={title}
              queueCount={queueTotalCount}
              pendingCount={queuePendingCount}
              nextQueueItemTitle={nextPendingQueueItem?.title ?? null}
              disabled={isDeleteChecking}
              onClick={onOpenQueue}
            />
          )}

          <CatalogPrimaryActionButton
            variant="row"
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

          <CatalogUtilityActions
            variant="row"
            mysteryPopover={mysteryPopover}
            isGamified={isGamified}
            isDeleteChecking={isDeleteChecking}
            isGoal={isGoal}
            onToggleGoal={onToggleGoal}
            onContextMenu={onContextMenu}
          />
        </div>

        {missingCoins > 0 && (
          <span className="font-mono text-tiny font-medium text-neutral-400 tabular-nums pr-1">
            {formatMissingBalanceHint(missingCoins, isGamified, locale, t)}
          </span>
        )}
      </div>

      {mysteryPopover?.portalNode}
    </li>
  );
}

/**
 * Linha de lista reordenável e memoizada para Vitrine (Rewards) e Mochila (Inventory).
 */
export const ItemRow = memo(function ItemRow(props: ItemRowProps) {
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
      render={(context) => <ItemRowContent {...props} context={context} />}
    />
  );
});

export {
  ItemRowHeader,
  type ItemRowHeaderProps,
} from "./ItemRowHeader";
