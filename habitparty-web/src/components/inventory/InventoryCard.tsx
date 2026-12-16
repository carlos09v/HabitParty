import { Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { InventoryLiveStatusBadge } from "@/components/inventory/InventoryLiveStatusBadge";
import { GamifiedItemCard } from "@/components/ui/GamifiedItemCard";
import { ItemRow } from "@/components/ui/ItemRow";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { InventoryCardProps } from "@/types/inventory";
import {
  executeInventoryItemAction,
  getInventoryItemActionMeta,
  resolveInventoryItemLoadingState,
} from "@/utils/inventoryHelpers";

const QUICK_USE_ICON = (
  <Zap size={12} className="shrink-0" aria-hidden="true" />
);

function useInventoryItemCardPresentation(
  {
    item,
    isGamified = true,
    isReorderDisabled = false,
    onOpenFocus,
    onUse,
    onUseCouponNow,
    onSendToFocus,
    onOpenMysteryBox,
    onSelectQueueItem,
    onContextMenu,
    isUsing = false,
    isSendingToFocus = false,
    isReturning = false,
  }: InventoryCardProps,
  variant: "card" | "row",
) {
  const t = useTranslations("inventory.card");

  const meta = useMemo(
    () =>
      getInventoryItemActionMeta(item, {
        openInFocus: t("openInFocus"),
        completeCoupon: t("completeCoupon"),
        openBox: isGamified ? t("openBox") : t("openBoxProductivity"),
        sendToFocus: t("sendToFocus"),
        use: t("use"),
      }),
    [item, isGamified, t],
  );

  const { isPrimaryLoading, isSecondaryLoading } =
    resolveInventoryItemLoadingState(meta, {
      isUsing,
      isSendingToFocus,
      isReturning,
    });

  const handleAction = useCallback(() => {
    const timerTarget = useFocusTimerStore.getState().target;
    const activeTimerInventoryId =
      timerTarget?.type === "inventory" ? timerTarget.id : null;
    executeInventoryItemAction(item, {
      onOpenFocus: (itemId) => onOpenFocus?.(itemId),
      onOpenMysteryBox,
      onSendToFocus,
      onUse,
      activeTimerInventoryId,
    });
  }, [item, onOpenFocus, onOpenMysteryBox, onSendToFocus, onUse]);

  const showQuickUseCouponAction =
    meta.isCoupon &&
    !meta.isInFocus &&
    !meta.isDepletedCoupon &&
    Boolean(onUseCouponNow);

  const handleUseCouponNow = useCallback(() => {
    onUseCouponNow?.(item);
  }, [onUseCouponNow, item]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      onContextMenu?.(e, item);
    },
    [onContextMenu, item],
  );

  const dragData = useMemo(
    () => ({ type: "InventoryItem" as const, item }),
    [item],
  );

  const stackIds = useMemo(
    () => (item.itemIds?.length ? item.itemIds : [item.id]),
    [item.itemIds, item.id],
  );

  const reward = item.reward;
  const isActivelyInFocus = meta.isInFocus && !meta.isDepletedCoupon;
  const supportsQueuePicker = Boolean(
    item.supportsQueue !== false &&
      !meta.isMystery &&
      !meta.isDepletedCoupon &&
      onSelectQueueItem,
  );
  const handleSelectQueue = useCallback(() => {
    onSelectQueueItem?.(item);
  }, [item, onSelectQueueItem]);

  const statusBadgeSlot = useMemo(
    () =>
      isActivelyInFocus ? (
        <InventoryLiveStatusBadge
          itemIds={stackIds}
          variant={variant}
          isGamified={isGamified}
        />
      ) : undefined,
    [isActivelyInFocus, isGamified, stackIds, variant],
  );

  return {
    id: item.id,
    title: reward.title,
    description: reward.description,
    iconName: reward.icon,
    type: reward.type,
    packageLevel: reward.packageLevel,
    category: reward.category,
    baseDurationMinutes: reward.baseDurationMinutes,
    remainingSeconds: item.remainingSeconds,
    quantity: item.quantity,
    isGamified,
    showMysteryPriceFooter: false,
    inUse: isActivelyInFocus,
    isActiveFocusSession: isActivelyInFocus,
    isCompleteAction: meta.isDepletedCoupon,
    isActionLoading: isPrimaryLoading,
    isDragDisabled: isReorderDisabled,
    actionLabel: meta.actionLabel,
    onAction: handleAction,
    secondaryActionLabel: showQuickUseCouponAction
      ? variant === "row"
        ? t("useNow")
        : t("useNowShort")
      : undefined,
    secondaryActionTooltip: showQuickUseCouponAction
      ? t("useNowTooltip")
      : undefined,
    secondaryActionTone: showQuickUseCouponAction
      ? ("subtle" as const)
      : undefined,
    secondaryActionIcon: showQuickUseCouponAction ? QUICK_USE_ICON : undefined,
    isSecondaryActionLoading: isSecondaryLoading,
    onSecondaryAction: showQuickUseCouponAction
      ? handleUseCouponNow
      : undefined,
    onContextMenu: handleContextMenu,
    dragData,
    lootItems: reward.lootItems,
    statusBadgeSlot,
    hasQueueItems: (item.reward.queueItems?.length ?? 0) > 0,
    selectedQueueTitle: !meta.isMystery ? item.selectedQueueTitle : undefined,
    selectedQueueUrl: !meta.isMystery ? item.selectedQueueUrl : undefined,
    onSelectQueueItem: supportsQueuePicker ? handleSelectQueue : undefined,
  };
}

export const InventoryCard = memo(function InventoryCard(
  props: InventoryCardProps,
) {
  const sharedItemProps = useInventoryItemCardPresentation(props, "card");
  return <GamifiedItemCard {...sharedItemProps} />;
});

export const InventoryItemRow = memo(function InventoryItemRow(
  props: InventoryCardProps,
) {
  const sharedItemProps = useInventoryItemCardPresentation(props, "row");
  return <ItemRow {...sharedItemProps} />;
});
