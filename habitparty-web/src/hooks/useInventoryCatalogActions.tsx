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
  type ConsumeInventoryItemOptions,
  consumeInventoryCouponNow,
  consumeInventoryItem,
  discardInventoryItem,
  returnItemToBackpack,
  sendItemToFocus,
} from "@/actions/inventoryActions";
import { updateRewardQueueItemAction } from "@/actions/rewardActions";
import { buildInventoryContextMenuItems } from "@/components/inventory/inventoryContextMenu";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import { useContextMenu } from "@/hooks/useContextMenu";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type {
  InventoryItem,
  InventoryItemResponseDTO,
  MysteryBoxOpenResult,
} from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import { isNextRedirectError } from "@/utils/authRedirect";
import {
  getInventoryItemActionMeta,
  getPrimaryInventoryItemId,
} from "@/utils/inventoryHelpers";
import { createBuiltInDropDescriptionResolver } from "@/utils/inventoryMapper";
import {
  applyQueueSelectionToInventoryStacks,
  buildOpenedMysteryBoxTransition,
  findLiveMysteryBoxStack,
  getInventoryInFlightKey,
  movePhysicalItemToStatus,
  removePhysicalItemFromStack,
  resolveCouponTimerConflict,
  restorePhysicalItemToAvailable,
  syncQueueItemsAcrossInventoryStacks,
  updateQueueItemCompletedInStacks,
} from "@/utils/inventoryStackMutations";
import { soundEffects } from "@/utils/soundEffects";

function readActiveInventoryTimerSnapshot() {
  const timerState = useFocusTimerStore.getState();
  return {
    timerState,
    activeTimerInventoryId:
      timerState.target?.type === "inventory" ? timerState.target.id : null,
    isTimerBusy: timerState.isActive || timerState.elapsedSeconds > 0,
  };
}

export type InventoryUseConfirmMode = "use" | "useNow" | "completeCoupon";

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
  const tMysteryTiersProductivity = useTranslations(
    "rewards.mysteryBox.tiersProductivity",
  );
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

  const isItemBusy = useCallback(
    (inFlightKey: string) =>
      isItemUsing(inFlightKey) ||
      isItemSending(inFlightKey) ||
      isItemReturning(inFlightKey),
    [isItemReturning, isItemSending, isItemUsing],
  );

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
  const [useConfirmMode, setUseConfirmMode] =
    useState<InventoryUseConfirmMode>("use");
  const [isConfirmingUse, setIsConfirmingUse] = useState(false);
  const [itemForQueuePicker, setItemForQueuePicker] =
    useState<InventoryItem | null>(null);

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
    () =>
      createBuiltInDropDescriptionResolver(
        isGamified ? tMysteryTiers : tMysteryTiersProductivity,
      ),
    [isGamified, tMysteryTiers, tMysteryTiersProductivity],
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
      : [getPrimaryInventoryItemId(liveStack)];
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
    (result: MysteryBoxOpenResult, meta?: { consumedBoxItemId?: string }) => {
      const transition = buildOpenedMysteryBoxTransition({
        result,
        sourceBox: openingBoxItemRef.current,
        consumedBoxItemId: meta?.consumedBoxItemId,
        getDropDescription: resolveDropDescription,
      });
      if (!transition) return;
      setLastWonInventoryItem(transition.wonItem);
      setItems(transition.applyToStacks);
    },
    [resolveDropDescription, setItems],
  );

  const handleMysteryBoxBatchOpened = useCallback(
    (
      entries: Array<{
        result: MysteryBoxOpenResult;
        consumedBoxItemId: string;
      }>,
    ) => {
      if (entries.length === 0) return;
      const sourceBox = openingBoxItemRef.current;
      const transitions = entries
        .map((entry) =>
          buildOpenedMysteryBoxTransition({
            result: entry.result,
            sourceBox,
            consumedBoxItemId: entry.consumedBoxItemId,
            getDropDescription: resolveDropDescription,
          }),
        )
        .filter((t): t is NonNullable<typeof t> => t !== null);
      if (transitions.length === 0) return;
      setLastWonInventoryItem(null);
      setItems((prev) =>
        transitions.reduce((acc, tr) => tr.applyToStacks(acc), prev),
      );
    },
    [resolveDropDescription, setItems],
  );

  const executeUseItem = useCallback(
    async (
      item: InventoryItem,
      consumeOptions?: ConsumeInventoryItemOptions,
    ): Promise<boolean> => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemBusy(inFlightKey)) {
        return false;
      }
      setItemUsing(inFlightKey, true);
      const targetItemId = getPrimaryInventoryItemId(item);
      try {
        const res = await consumeInventoryItem(targetItemId, consumeOptions);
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
        setItems((prev) => {
          const removed = removePhysicalItemFromStack(
            prev,
            item.id,
            targetItemId,
          );
          if (consumeOptions?.markQueueItemCompleted) {
            const completedId =
              consumeOptions.queueItemId || item.selectedQueueItemId;
            if (completedId) {
              return updateQueueItemCompletedInStacks(
                removed,
                completedId,
                true,
              );
            }
          }
          return removed;
        });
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
    [isItemBusy, setItemUsing, setItems, t],
  );

  const openUseConfirmModal = useCallback(
    (item: InventoryItem, mode: InventoryUseConfirmMode) => {
      setUseConfirmMode(mode);
      setItemToUse(item);
    },
    [],
  );

  const handleUseItem = useCallback(
    (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemBusy(inFlightKey)) {
        return;
      }
      const { isDepletedCoupon } = getInventoryItemActionMeta(item);
      const hasQueueContext =
        item.supportsQueue !== false &&
        Boolean(
          item.selectedQueueItemId || (item.reward.queueItems?.length ?? 0) > 0,
        );
      if (isDepletedCoupon && !hasQueueContext) {
        void executeUseItem(item);
        return;
      }
      openUseConfirmModal(item, isDepletedCoupon ? "completeCoupon" : "use");
    },
    [executeUseItem, isItemBusy, openUseConfirmModal],
  );

  const executeUseCouponNow = useCallback(
    async (
      item: InventoryItem,
      options?: ConsumeInventoryItemOptions,
      latestQueue?: RewardQueueItemDTO[],
    ) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemBusy(inFlightKey)) {
        return false;
      }

      const { activeTimerInventoryId, isTimerBusy } =
        readActiveInventoryTimerSnapshot();
      const { chosenId: targetItemId, isBlockedByActiveTimer } =
        resolveCouponTimerConflict(item, activeTimerInventoryId, isTimerBusy);

      if (isBlockedByActiveTimer) {
        toast.info(t("toasts.useCouponNowActiveTimerBlocked"));
        return false;
      }

      const physicalIdx = item.itemIds?.indexOf(targetItemId) ?? 0;
      const physicalOrderIndex =
        item.itemOrderIndexes?.[physicalIdx >= 0 ? physicalIdx : 0] ??
        item.orderIndex ??
        0;

      setItemUsing(inFlightKey, true);
      try {
        const shouldInvalidateRewards = Boolean(
          options?.markQueueItemCompleted ||
            options?.queueItemId ||
            item.selectedQueueItemId,
        );
        const res = await consumeInventoryCouponNow(targetItemId, options, {
          includeRewards: shouldInvalidateRewards,
        });
        if (!res.success) {
          toast.error(res.error || t("toasts.useCouponNowError"));
          return false;
        }

        const latestTimerState = useFocusTimerStore.getState();
        if (
          latestTimerState.target?.type === "inventory" &&
          latestTimerState.target.id === targetItemId
        ) {
          latestTimerState.resetTarget();
        }

        const createdRecordId = res.data?.id;
        const completedQueueItemId = res.data?.completedQueueItemId ?? null;
        const optimisticCompletedId =
          completedQueueItemId ??
          (options?.markQueueItemCompleted
            ? (options.queueItemId ?? item.selectedQueueItemId ?? null)
            : null);
        const queueLookup = latestQueue ?? item.reward.queueItems;
        const matchedSelectedQueue = options?.queueItemId
          ? queueLookup?.find((q) => q.id === options.queueItemId)
          : undefined;
        const restorableItem: InventoryItem = options?.clearQueueItem
          ? {
              ...item,
              selectedQueueItemId: null,
              selectedQueueTitle: null,
              selectedQueueUrl: null,
            }
          : options?.queueItemId
            ? {
                ...item,
                selectedQueueItemId: options.queueItemId,
                selectedQueueTitle:
                  matchedSelectedQueue?.title ??
                  item.selectedQueueTitle ??
                  null,
                selectedQueueUrl:
                  matchedSelectedQueue?.url ?? item.selectedQueueUrl ?? null,
              }
            : item;

        setItems((prev) => {
          const removed = removePhysicalItemFromStack(
            prev,
            item.id,
            targetItemId,
          );
          return optimisticCompletedId
            ? updateQueueItemCompletedInStacks(
                removed,
                optimisticCompletedId,
                true,
              )
            : removed;
        });
        soundEffects.playFocusSessionCompleteSound();
        useUserStore.getState().triggerAchievementCheck();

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
                        let revertedQueueItemId: string | null = null;
                        if (completedQueueItemId) {
                          const revertRes = await updateRewardQueueItemAction(
                            completedQueueItemId,
                            { completed: false },
                          );
                          if (revertRes.success) {
                            revertedQueueItemId = completedQueueItemId;
                          }
                        }
                        setItems((prev) => {
                          const restored = restorePhysicalItemToAvailable(
                            prev,
                            restorableItem,
                            targetItemId,
                            physicalOrderIndex,
                          );
                          return revertedQueueItemId
                            ? updateQueueItemCompletedInStacks(
                                restored,
                                revertedQueueItemId,
                                false,
                              )
                            : restored;
                        });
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
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(t("toasts.serverError"));
        return false;
      } finally {
        setItemUsing(inFlightKey, false);
      }
    },
    [isItemBusy, router, setItemUsing, setItems, t],
  );

  const handleUseCouponNow = useCallback(
    async (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemBusy(inFlightKey)) {
        return;
      }

      const { activeTimerInventoryId, isTimerBusy } =
        readActiveInventoryTimerSnapshot();
      const { isBlockedByActiveTimer } = resolveCouponTimerConflict(
        item,
        activeTimerInventoryId,
        isTimerBusy,
      );
      if (isBlockedByActiveTimer) {
        toast.info(t("toasts.useCouponNowActiveTimerBlocked"));
        return;
      }

      openUseConfirmModal(item, "useNow");
    },
    [isItemBusy, openUseConfirmModal, t],
  );

  const handleOpenQueuePicker = useCallback((item: InventoryItem) => {
    if (item.supportsQueue === false) return;
    setItemForQueuePicker(item);
  }, []);

  const handleQueueItemsUpdated = useCallback(
    (targetRewardId: string, latestQueue: RewardQueueItemDTO[]) => {
      setItems((prev) =>
        syncQueueItemsAcrossInventoryStacks(prev, targetRewardId, latestQueue),
      );
    },
    [setItems],
  );

  const handleQueuePickerSelected = useCallback(
    (
      updatedDto: InventoryItemResponseDTO,
      latestQueue: RewardQueueItemDTO[],
    ) => {
      setItems((prev) =>
        applyQueueSelectionToInventoryStacks(prev, updatedDto, latestQueue),
      );
      toast.success(
        updatedDto.selectedQueueTitle
          ? t("toasts.queueSelectedSuccess", {
              title: updatedDto.selectedQueueTitle,
            })
          : t("toasts.queueClearedSuccess"),
      );
    },
    [setItems, t],
  );

  const handleConfirmUseItem = useCallback(
    async (
      options?: ConsumeInventoryItemOptions,
      latestQueue?: RewardQueueItemDTO[],
    ) => {
      if (!itemToUse || isConfirmingUse) return;
      setIsConfirmingUse(true);
      try {
        const ok =
          useConfirmMode === "useNow"
            ? await executeUseCouponNow(itemToUse, options, latestQueue)
            : await executeUseItem(itemToUse, options);
        if (ok) {
          setItemToUse(null);
        }
      } finally {
        setIsConfirmingUse(false);
      }
    },
    [
      executeUseCouponNow,
      executeUseItem,
      isConfirmingUse,
      itemToUse,
      useConfirmMode,
    ],
  );

  const handleSendToFocus = useCallback(
    async (item: InventoryItem) => {
      const inFlightKey = getInventoryInFlightKey(item);
      if (isItemBusy(inFlightKey)) {
        return;
      }
      setItemSending(inFlightKey, true);
      const targetItemId = getPrimaryInventoryItemId(item);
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
    [isItemBusy, router, setItemSending, setItems, t],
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

      const { activeTimerInventoryId, isTimerBusy } =
        readActiveInventoryTimerSnapshot();
      const {
        chosenId,
        isBlockedByActiveTimer,
        isLoadedIdle: shouldResetLoadedIdle,
      } = resolveCouponTimerConflict(item, activeTimerInventoryId, isTimerBusy);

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
    const targetItemId = getPrimaryInventoryItemId(target);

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
    const { activeTimerInventoryId, isTimerBusy } =
      readActiveInventoryTimerSnapshot();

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
      onSelectQueueItem: handleOpenQueuePicker,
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
    handleOpenQueuePicker,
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
    contextMenu,
    closeContextMenu,
    handleItemContextMenu,
    contextMenuItems,
  };
}
