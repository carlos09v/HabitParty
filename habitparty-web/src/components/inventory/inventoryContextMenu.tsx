import {
  CheckCircle2,
  Flame,
  ListChecks,
  PackageOpen,
  Trash2,
  Undo2,
  Zap,
} from "lucide-react";
import type { useTranslations } from "next-intl";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import type { InventoryItem } from "@/types/inventory";
import {
  getInventoryItemActionMeta,
  resolvePreferredInFocusItemId,
} from "@/utils/inventoryHelpers";
import {
  getInventoryInFlightKey,
  resolveCouponTimerConflict,
} from "@/utils/inventoryStackMutations";

export interface BuildInventoryContextMenuParams {
  target: InventoryItem | null;
  isOpen: boolean;
  isGamified: boolean;
  isDiscarding: boolean;
  usingItemIds: ReadonlySet<string>;
  sendingItemIds: ReadonlySet<string>;
  returningItemIds: ReadonlySet<string>;
  activeTimerInventoryId: string | null;
  isTimerBusy: boolean;
  t: ReturnType<typeof useTranslations<"inventory.container">>;
  onOpenFocus: (physicalItemId: string) => void;
  onUseItem: (item: InventoryItem) => void;
  onUseCouponNow: (item: InventoryItem) => void;
  onSendToFocus: (item: InventoryItem) => void;
  onReturnToBackpack: (item: InventoryItem) => void;
  onOpenMysteryBox: (item: InventoryItem) => void;
  onSelectQueueItem?: (item: InventoryItem) => void;
  onRequestDiscard: (item: InventoryItem) => void;
}

export function buildInventoryContextMenuItems({
  target,
  isOpen,
  isGamified,
  isDiscarding,
  usingItemIds,
  sendingItemIds,
  returningItemIds,
  activeTimerInventoryId,
  isTimerBusy,
  t,
  onOpenFocus,
  onUseItem,
  onUseCouponNow,
  onSendToFocus,
  onReturnToBackpack,
  onOpenMysteryBox,
  onSelectQueueItem,
  onRequestDiscard,
}: BuildInventoryContextMenuParams): ContextMenuItem[] {
  if (!isOpen || !target) return [];

  const { isInFocus, isDepletedCoupon, isMystery, isCoupon } =
    getInventoryItemActionMeta(target);
  const targetInFlightKey = getInventoryInFlightKey(target);
  const targetBusy =
    usingItemIds.has(targetInFlightKey) ||
    sendingItemIds.has(targetInFlightKey) ||
    returningItemIds.has(targetInFlightKey) ||
    isDiscarding;

  const queueSelectAction: ContextMenuItem | null =
    target.supportsQueue !== false &&
    !isMystery &&
    !isDepletedCoupon &&
    onSelectQueueItem
      ? {
          label: t("contextMenu.selectQueueItem"),
          icon: <ListChecks size={15} />,
          disabled: targetBusy,
          onClick: () => onSelectQueueItem(target),
        }
      : null;

  if (isInFocus) {
    if (isDepletedCoupon) {
      return [
        {
          label: t("contextMenu.completeCoupon"),
          icon: <CheckCircle2 size={15} />,
          disabled: targetBusy,
          onClick: () => onUseItem(target),
        },
      ];
    }

    const primaryPhysicalId = resolvePreferredInFocusItemId(
      target,
      activeTimerInventoryId,
    );
    const { isBlockedByActiveTimer: isUseRemainingBlocked } =
      resolveCouponTimerConflict(target, activeTimerInventoryId, isTimerBusy);

    return [
      {
        label: t("contextMenu.openInFocus"),
        icon: <Flame size={15} />,
        onClick: () => onOpenFocus(primaryPhysicalId),
      },
      {
        label: t("contextMenu.useRemainingNow"),
        title: isUseRemainingBlocked
          ? t("toasts.useCouponNowActiveTimerBlocked")
          : undefined,
        icon: <Zap size={15} />,
        disabled: targetBusy || isUseRemainingBlocked,
        onClick: () => onUseCouponNow(target),
      },
      {
        label: isGamified
          ? t("contextMenu.returnToBackpackGamified")
          : t("contextMenu.returnToBackpackProductivity"),
        icon: <Undo2 size={15} />,
        disabled: targetBusy,
        onClick: () => onReturnToBackpack(target),
      },
      ...(queueSelectAction ? [queueSelectAction] : []),
    ];
  }

  const actions: ContextMenuItem[] = [];

  if (isDepletedCoupon) {
    actions.push({
      label: t("contextMenu.completeCoupon"),
      icon: <CheckCircle2 size={15} />,
      disabled: targetBusy,
      onClick: () => onUseItem(target),
    });
  } else if (isMystery) {
    actions.push({
      label: isGamified
        ? t("contextMenu.openMysteryBox")
        : t("contextMenu.openMysteryBoxProductivity"),
      icon: <PackageOpen size={15} />,
      disabled: targetBusy,
      onClick: () => onOpenMysteryBox(target),
    });
  } else if (isCoupon) {
    actions.push(
      {
        label: t("contextMenu.sendToFocus"),
        icon: <Flame size={15} />,
        disabled: targetBusy,
        onClick: () => onSendToFocus(target),
      },
      {
        label: t("contextMenu.useImmediately"),
        icon: <Zap size={15} />,
        disabled: targetBusy,
        onClick: () => onUseCouponNow(target),
      },
    );
  } else {
    actions.push({
      label: t("contextMenu.useItem"),
      icon: <Zap size={15} />,
      disabled: targetBusy,
      onClick: () => onUseItem(target),
    });
  }

  if (queueSelectAction) {
    actions.push(queueSelectAction);
  }

  actions.push({
    label: t("contextMenu.discardItem"),
    icon: <Trash2 size={15} />,
    variant: "destructive",
    disabled: targetBusy,
    onClick: () => onRequestDiscard(target),
  });

  return actions;
}
