"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { deleteFocusRecord } from "@/actions/focusActions";
import {
  consumeInventoryCouponNow,
  consumeInventoryItem,
  discardInventoryItem,
  returnItemToBackpack,
  sendItemToFocus,
} from "@/actions/inventoryActions";
import { buildInventoryContextMenuItems } from "@/components/inventory/inventoryContextMenu";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import { useContextMenu } from "@/hooks/useContextMenu";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type { InventoryItem, MysteryBoxOpenResult } from "@/types/inventory";
import { isNextRedirectError } from "@/utils/authRedirect";
import { getInventoryItemActionMeta } from "@/utils/inventoryHelpers";
import { createBuiltInDropDescriptionResolver } from "@/utils/inventoryMapper";
import {
  buildOpenedMysteryBoxTransition,
  findLiveMysteryBoxStack,
  getInventoryInFlightKey,
  movePhysicalItemToStatus,
  removePhysicalItemFromStack,
  resolveCouponTimerConflict,
  restorePhysicalItemToAvailable,
} from "@/utils/inventoryStackMutations";
import { soundEffects } from "@/utils/soundEffects";

interface UseInventoryCatalogActionsParams {
  items: InventoryItem[];
  setItems: Dispatch<SetStateAction<InventoryItem[]>>;
}

export function useInventoryCatalogActions({
  items,
  setItems,
}: UseInventoryCatalogActionsParams) {
  const router = useRouter();
  const t = useTranslations("inventory.container");
  const tMysteryTiers = useTranslations("rewards.mysteryBox.tiers");
  const { isGamified } = useExperienceMode();

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const {
    activeIds: usingItemIds,
    has: isItemUsing,
    setPending: setItemUsing,
  } = useInFlightSet();
  const {
    activeIds: sendingItemIds,
    has: isItemSending,
    setPending: setItemSending,
  } = useInFlightSet();
  const {
    activeIds: returningItemIds,
    has: isItemReturning,
    setPending: setItemReturning,
  } = useInFlightSet();

  const [openingBoxItem, setOpeningBoxItem] = useState<InventoryItem | null>(
    null,
  );
  const [lastWonInventoryItem, setLastWonInventoryItem] =
    useState<InventoryItem | null>(null);
  const openingBoxItemRef = useRef(openingBoxItem);
  useEffect(() => {
    openingBoxItemRef.current = openingBoxItem;
  }, [openingBoxItem]);

  const [itemToDiscard, setItemToDiscard] = useState<InventoryItem | null>(
    null,
  );
  const [isDiscarding, setIsDiscarding] = useState(false);

  const [itemToUse, setItemToUse] = useState<InventoryItem | null>(null);
  const [isConfirmingUse, setIsConfirmingUse] = useState(false);

  const [activeReturnConfirm, setActiveReturnConfirm] = useState<{
    item: InventoryItem;
    physicalItemId: string;
  } | null>(null);
  const [isReturningActive, setIsReturningActive] = useState(false);

  const {
    contextMenu: rawContextMenu,
    openContextMenu: handleItemContextMenu,
    closeContextMenu,
  } = useContextMenu<InventoryItem>();

  const contextMenu = {
    isOpen: rawContextMenu.isOpen,
    position: rawContextMenu.position,
    item: rawContextMenu.data,
  };

  const resolveDropDescription = useMemo(
    () => createBuiltInDropDescriptionResolver(tMysteryTiers),
    [tMysteryTiers],
  );

  const handleOpenMysteryBox = useCallback((item: InventoryItem) => {
    setLastWonInventoryItem(null);
    setOpeningBoxItem(item);
  }, []);

  const handleCloseMysteryBox = useCallback(() => {
    setOpeningBoxItem(null);
    setLastWonInventoryItem(null);
  }, []);

  const remainingBoxIdsInOpeningStack = useMemo(() => {
    if (!openingBoxItem) return [];
    const liveStack = findLiveMysteryBoxStack(items, openingBoxItem);
    if (!liveStack) return [];
    return liveStack.itemIds?.length
      ? liveStack.itemIds
      : [liveStack.inventoryItemId || liveStack.id];
  }, [items, openingBoxItem]);
  const remainingBoxesInOpeningStack = remainingBoxIdsInOpeningStack.length;

  const handleOpenNextMysteryBox = useCallback(() => {
    if (!openingBoxItem) return;
    const liveStack = findLiveMysteryBoxStack(itemsRef.current, openingBoxItem);
    if (!liveStack || liveStack.quantity <= 0) {
      handleCloseMysteryBox();
      return;
    }
    setLastWonInventoryItem(null);
    setOpeningBoxItem(liveStack);
  }, [openingBoxItem, handleCloseMysteryBox]);

  const handleMysteryBoxOpened = useCallback(
    (result: MysteryBoxOpenResult) => {
      const transition = buildOpenedMysteryBoxTransition({
        result,
        sourceBox: openingBoxItemRef.current,
        getDropDescription: resolveDropDescription,
      });
      if (!transition) return;
      setLastWonInventoryItem(transition.wonItem);
      setItems(transition.applyToStacks);
    },
    [resolveDropDescription, setItems],
  );

  const executeUseItem = useCallback(
    async (item: InventoryItem): Promise<boolean> => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (
        isItemUsing(inFlightKey) ||
        isItemSending(inFlightKey) ||
        isItemReturning(inFlightKey)
      ) {
        return false;
      }
      setItemUsing(inFlightKey, true);
      const targetItemId = item.itemIds?.[0] || item.inventoryItemId || item.id;
      try {
        const res = await consumeInventoryItem(targetItemId);
        if (!res.success) {
          toast.error(res.error || t("toasts.useError"));
          return false;
        }
        const timerState = useFocusTimerStore.getState();
        if (
          timerState.target?.type === "inventory" &&
          timerState.target.id === targetItemId
        ) {
          timerState.resetTarget();
        }
        setItems((prev) =>
          removePhysicalItemFromStack(prev, item.id, targetItemId),
        );
        soundEffects.playTaskCompleteSound();
        toast.success(t("toasts.useSuccess", { title: item.reward.title }));
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(t("toasts.serverError"));
        return false;
      } finally {
        setItemUsing(inFlightKey, false);
      }
    },
    [isItemReturning, isItemSending, isItemUsing, setItemUsing, setItems, t],
  );

  const handleUseItem = useCallback(
    (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (
        isItemUsing(inFlightKey) ||
        isItemSending(inFlightKey) ||
        isItemReturning(inFlightKey)
      ) {
        return;
      }
      const { isDepletedCoupon } = getInventoryItemActionMeta(item);
      if (isDepletedCoupon) {
        void executeUseItem(item);
        return;
      }
      setItemToUse(item);
    },
    [executeUseItem, isItemReturning, isItemSending, isItemUsing],
  );

  const handleConfirmUseItem = useCallback(async () => {
    if (!itemToUse || isConfirmingUse) return;
    setIsConfirmingUse(true);
    try {
      const ok = await executeUseItem(itemToUse);
      if (ok) {
        setItemToUse(null);
      }
    } finally {
      setIsConfirmingUse(false);
    }
  }, [executeUseItem, isConfirmingUse, itemToUse]);

  const handleUseCouponNow = useCallback(
    async (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (
        isItemUsing(inFlightKey) ||
        isItemSending(inFlightKey) ||
        isItemReturning(inFlightKey)
      ) {
        return;
      }

      const timerState = useFocusTimerStore.getState();
      const { chosenId: targetItemId, isBlockedByActiveTimer } =
        resolveCouponTimerConflict(
          item,
          timerState.target?.type === "inventory" ? timerState.target.id : null,
          timerState.isActive || timerState.elapsedSeconds > 0,
        );

      if (isBlockedByActiveTimer) {
        toast.info(t("toasts.useCouponNowActiveTimerBlocked"));
        return;
      }

      const physicalIdx = item.itemIds?.indexOf(targetItemId) ?? 0;
      const physicalOrderIndex =
        item.itemOrderIndexes?.[physicalIdx >= 0 ? physicalIdx : 0] ??
        item.orderIndex ??
        0;

      setItemUsing(inFlightKey, true);
      try {
        const res = await consumeInventoryCouponNow(targetItemId);
        if (!res.success) {
          toast.error(res.error || t("toasts.useCouponNowError"));
          return;
        }

        const latestTimerState = useFocusTimerStore.getState();
        if (
          latestTimerState.target?.type === "inventory" &&
          latestTimerState.target.id === targetItemId
        ) {
          latestTimerState.resetTarget();
        }

        setItems((prev) =>
          removePhysicalItemFromStack(prev, item.id, targetItemId),
        );
        soundEffects.playFocusSessionCompleteSound();
        useUserStore.getState().triggerAchievementCheck();

        const createdRecordId = res.data?.id;
        let undoing = false;

        toast.success(
          t("toasts.useCouponNowSuccess", { title: item.reward.title }),
          {
            duration: 6500,
            action: createdRecordId
              ? {
                  label: t("toasts.undoAction"),
                  onClick: () => {
                    if (undoing) return;
                    undoing = true;
                    void (async () => {
                      try {
                        const undoRes = await deleteFocusRecord(
                          createdRecordId,
                          false,
                          false,
                        );
                        if (!undoRes.success) {
                          undoing = false;
                          toast.error(
                            undoRes.error || t("toasts.undoUseError"),
                          );
                          return;
                        }
                        setItems((prev) =>
                          restorePhysicalItemToAvailable(
                            prev,
                            item,
                            targetItemId,
                            physicalOrderIndex,
                          ),
                        );
                        router.refresh();
                        toast.success(
                          t("toasts.undoUseSuccess", {
                            title: item.reward.title,
                          }),
                        );
                      } catch (undoError) {
                        if (isNextRedirectError(undoError)) return;
                        undoing = false;
                        toast.error(t("toasts.undoUseError"));
                      }
                    })();
                  },
                }
              : undefined,
          },
        );
      } catch (error) {
        if (isNextRedirectError(error)) return;
        toast.error(t("toasts.serverError"));
      } finally {
        setItemUsing(inFlightKey, false);
      }
    },
    [
      isItemReturning,
      isItemSending,
      isItemUsing,
      router,
      setItemUsing,
      setItems,
      t,
    ],
  );

  const handleSendToFocus = useCallback(
    async (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (
        isItemSending(inFlightKey) ||
        isItemUsing(inFlightKey) ||
        isItemReturning(inFlightKey)
      ) {
        return;
      }
      setItemSending(inFlightKey, true);
      const targetItemId = item.itemIds?.[0] || item.inventoryItemId || item.id;
      try {
        const res = await sendItemToFocus(targetItemId);
        if (!res.success) {
          toast.error(res.error || t("toasts.sendToFocusError"));
          return;
        }
        setItems((prev) =>
          movePhysicalItemToStatus(prev, item.id, targetItemId, "IN_FOCUS"),
        );
        soundEffects.playTaskCompleteSound();
        toast.success(
          t("toasts.sendToFocusSuccess", { title: item.reward.title }),
          {
            action: {
              label: t("toasts.goToFocusAction"),
              onClick: () =>
                router.push(`/focus?from=inventory&itemId=${targetItemId}`),
            },
          },
        );
      } catch (error) {
        if (isNextRedirectError(error)) return;
        toast.error(t("toasts.serverError"));
      } finally {
        setItemSending(inFlightKey, false);
      }
    },
    [
      isItemReturning,
      isItemSending,
      isItemUsing,
      router,
      setItemSending,
      setItems,
      t,
    ],
  );

  const executeReturnToBackpack = useCallback(
    async (
      item: InventoryItem,
      physicalItemId: string,
      shouldResetTimer: boolean,
    ) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemReturning(inFlightKey)) return false;
      setItemReturning(inFlightKey, true);
      try {
        const res = await returnItemToBackpack(physicalItemId);
        if (!res.success) {
          toast.error(
            res.error ||
              (isGamified
                ? t("toasts.returnToBackpackErrorGamified")
                : t("toasts.returnToBackpackErrorProductivity")),
          );
          return false;
        }

        if (shouldResetTimer) {
          useFocusTimerStore.getState().resetTarget();
        }

        soundEffects.playTaskCompleteSound();
        toast.success(
          isGamified
            ? t("toasts.returnToBackpackSuccessGamified", {
                title: item.reward.title,
              })
            : t("toasts.returnToBackpackSuccessProductivity", {
                title: item.reward.title,
              }),
        );
        setItems((prev) =>
          movePhysicalItemToStatus(prev, item.id, physicalItemId, "AVAILABLE"),
        );
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(t("toasts.serverError"));
        return false;
      } finally {
        setItemReturning(inFlightKey, false);
      }
    },
    [isGamified, isItemReturning, setItemReturning, setItems, t],
  );

  const handleReturnToBackpack = useCallback(
    async (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemReturning(inFlightKey)) return;

      const timerState = useFocusTimerStore.getState();
      const {
        chosenId,
        isBlockedByActiveTimer,
        isLoadedIdle: shouldResetLoadedIdle,
      } = resolveCouponTimerConflict(
        item,
        timerState.target?.type === "inventory" ? timerState.target.id : null,
        timerState.isActive || timerState.elapsedSeconds > 0,
      );

      if (isBlockedByActiveTimer) {
        setActiveReturnConfirm({ item, physicalItemId: chosenId });
        return;
      }

      await executeReturnToBackpack(item, chosenId, shouldResetLoadedIdle);
    },
    [executeReturnToBackpack, isItemReturning],
  );

  const handleConfirmReturnActive = useCallback(async () => {
    if (!activeReturnConfirm || isReturningActive) return;
    setIsReturningActive(true);
    try {
      const ok = await executeReturnToBackpack(
        activeReturnConfirm.item,
        activeReturnConfirm.physicalItemId,
        true,
      );
      if (ok) {
        setActiveReturnConfirm(null);
      }
    } finally {
      setIsReturningActive(false);
    }
  }, [activeReturnConfirm, executeReturnToBackpack, isReturningActive]);

  const handleConfirmDiscard = useCallback(async () => {
    if (!itemToDiscard || isDiscarding) return;
    const target = itemToDiscard;
    const targetItemId =
      target.itemIds?.[0] || target.inventoryItemId || target.id;

    setIsDiscarding(true);
    try {
      const res = await discardInventoryItem(targetItemId);
      if (!res.success) {
        toast.error(res.error || t("toasts.discardError"));
        return;
      }

      setItems((prev) =>
        removePhysicalItemFromStack(prev, target.id, targetItemId),
      );
      setItemToDiscard(null);
      toast.success(t("toasts.discardSuccess", { title: target.reward.title }));
    } catch (error) {
      if (isNextRedirectError(error)) return;
      toast.error(t("toasts.serverError"));
    } finally {
      setIsDiscarding(false);
    }
  }, [itemToDiscard, isDiscarding, setItems, t]);

  const contextMenuItems: ContextMenuItem[] = useMemo(() => {
    if (!contextMenu.isOpen || !contextMenu.item) return [];
    const timerSnapshot = useFocusTimerStore.getState();
    const activeTimerInventoryId =
      timerSnapshot.target?.type === "inventory"
        ? timerSnapshot.target.id
        : null;
    const isTimerBusy =
      timerSnapshot.isActive || timerSnapshot.elapsedSeconds > 0;

    return buildInventoryContextMenuItems({
      target: contextMenu.item,
      isOpen: contextMenu.isOpen,
      isGamified,
      isDiscarding,
      usingItemIds,
      sendingItemIds,
      returningItemIds,
      activeTimerInventoryId,
      isTimerBusy,
      t,
      onOpenFocus: (physicalItemId) =>
        router.push(`/focus?from=inventory&itemId=${physicalItemId}`),
      onUseItem: handleUseItem,
      onUseCouponNow: handleUseCouponNow,
      onSendToFocus: handleSendToFocus,
      onReturnToBackpack: handleReturnToBackpack,
      onOpenMysteryBox: handleOpenMysteryBox,
      onRequestDiscard: setItemToDiscard,
    });
  }, [
    contextMenu.isOpen,
    contextMenu.item,
    isGamified,
    isDiscarding,
    returningItemIds,
    sendingItemIds,
    usingItemIds,
    t,
    router,
    handleReturnToBackpack,
    handleOpenMysteryBox,
    handleSendToFocus,
    handleUseItem,
    handleUseCouponNow,
  ]);

  return {
    usingItemIds,
    sendingItemIds,
    returningItemIds,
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
    contextMenu,
    closeContextMenu,
    handleItemContextMenu,
    contextMenuItems,
  };
}
