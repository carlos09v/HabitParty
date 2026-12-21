"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { ConsumeInventoryItemOptions } from "@/actions/inventoryActions";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import type { InventoryUseConfirmMode } from "@/hooks/useInventoryCatalogActions";
import type { MysteryBoxBatchOpenEntry } from "@/hooks/useMysteryBoxRoulette";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type {
  InventoryItem,
  InventoryItemResponseDTO,
  MysteryBoxOpenResult,
} from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import {
  getPrimaryInventoryItemId,
  resolvePreferredInFocusItemId,
} from "@/utils/inventoryHelpers";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

const InventoryUseConfirmModal = dynamic(
  () =>
    import("@/components/inventory/InventoryUseConfirmModal").then((mod) => ({
      default: mod.InventoryUseConfirmModal,
    })),
  { ssr: false },
);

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
        className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/75"
      >
        <div className="flex items-center gap-2.5 rounded-xl border border-neutral-700/75 dark:border-white/12 bg-popover px-4 py-3 text-xs font-semibold text-neutral-100 shadow-2xl">
          <Loader2
            size={16}
            className="motion-safe:animate-spin text-primary dark:text-primary-light"
            aria-hidden="true"
          />
          <span>...</span>
        </div>
      </output>
    ),
  },
);

const InventoryQueuePickerModal = dynamic(
  () =>
    import("@/components/inventory/InventoryQueuePickerModal").then((mod) => ({
      default: mod.InventoryQueuePickerModal,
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

export function preloadMysteryBoxRouletteChunk() {
  void import("@/components/inventory/MysteryBoxRouletteModal");
}

interface InventoryModalsHostProps {
  isGamified: boolean;
  contextMenu: {
    isOpen: boolean;
    position: { x: number; y: number };
  };
  onCloseContextMenu: () => void;
  contextMenuItems: ContextMenuItem[];
  itemToUse: InventoryItem | null;
  useConfirmMode: InventoryUseConfirmMode;
  isConfirmingUse: boolean;
  onCloseUseConfirm: () => void;
  onConfirmUseItem: (
    options?: ConsumeInventoryItemOptions,
    latestQueue?: RewardQueueItemDTO[],
  ) => Promise<void>;
  itemToDiscard: InventoryItem | null;
  isDiscarding: boolean;
  onCloseDiscard: () => void;
  onConfirmDiscard: () => Promise<void>;
  activeReturnConfirm: {
    item: InventoryItem;
    physicalItemId: string;
  } | null;
  isReturningActive: boolean;
  onCloseReturnActive: () => void;
  onConfirmReturnActive: () => Promise<void>;
  openingBoxItem: InventoryItem | null;
  lastWonInventoryItem: InventoryItem | null;
  remainingBoxesInOpeningStack: number;
  remainingBoxIdsInOpeningStack: string[];
  onCloseMysteryBox: () => void;
  onMysteryBoxOpened: (
    result: MysteryBoxOpenResult,
    meta?: { consumedBoxItemId?: string },
  ) => void;
  onMysteryBoxBatchOpened?: (entries: MysteryBoxBatchOpenEntry[]) => void;
  onOpenNextMysteryBox: () => void;
  onSendWonToFocus: (item: InventoryItem) => Promise<void>;
  onUseWonItem: (item: InventoryItem) => void;
  onUseWonCouponNow: (item: InventoryItem) => Promise<void>;
  itemForQueuePicker: InventoryItem | null;
  onCloseQueuePicker: () => void;
  onQueuePickerChanged?: (
    rewardId: string,
    latestQueue: RewardQueueItemDTO[],
  ) => void;
  onQueuePickerSelected: (
    updatedDto: InventoryItemResponseDTO,
    latestQueue: RewardQueueItemDTO[],
  ) => void;
}

export function InventoryModalsHost({
  isGamified,
  contextMenu,
  onCloseContextMenu,
  contextMenuItems,
  itemToUse,
  useConfirmMode,
  isConfirmingUse,
  onCloseUseConfirm,
  onConfirmUseItem,
  itemToDiscard,
  isDiscarding,
  onCloseDiscard,
  onConfirmDiscard,
  activeReturnConfirm,
  isReturningActive,
  onCloseReturnActive,
  onConfirmReturnActive,
  openingBoxItem,
  lastWonInventoryItem,
  remainingBoxesInOpeningStack,
  remainingBoxIdsInOpeningStack,
  onCloseMysteryBox,
  onMysteryBoxOpened,
  onMysteryBoxBatchOpened,
  onOpenNextMysteryBox,
  onSendWonToFocus,
  onUseWonItem,
  onUseWonCouponNow,
  itemForQueuePicker,
  onCloseQueuePicker,
  onQueuePickerChanged,
  onQueuePickerSelected,
}: InventoryModalsHostProps) {
  const t = useTranslations("inventory.container");

  return (
    <>
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={onCloseContextMenu}
        items={contextMenuItems}
      />

      {itemToUse && (
        <InventoryUseConfirmModal
          key={itemToUse.id}
          itemToUse={itemToUse}
          mode={useConfirmMode}
          isConfirmingUse={isConfirmingUse}
          onClose={onCloseUseConfirm}
          onConfirm={onConfirmUseItem}
        />
      )}

      {itemToDiscard && (
        <ConfirmationModal
          isOpen={Boolean(itemToDiscard)}
          onClose={() => !isDiscarding && onCloseDiscard()}
          onConfirm={onConfirmDiscard}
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
          onClose={() => !isReturningActive && onCloseReturnActive()}
          onConfirm={onConfirmReturnActive}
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
          onClose={onCloseMysteryBox}
          item={openingBoxItem}
          wonInventoryItem={lastWonInventoryItem}
          remainingBoxesCount={remainingBoxesInOpeningStack}
          remainingBoxIds={remainingBoxIdsInOpeningStack}
          onSuccess={onMysteryBoxOpened}
          onBatchSuccess={onMysteryBoxBatchOpened}
          onSendWonToFocus={onSendWonToFocus}
          onUseWonItem={onUseWonItem}
          onUseWonCouponNow={onUseWonCouponNow}
          onOpenNextBox={onOpenNextMysteryBox}
        />
      )}

      {itemForQueuePicker &&
        itemForQueuePicker.supportsQueue !== false &&
        (itemForQueuePicker.rewardId || itemForQueuePicker.reward.id) && (
          <InventoryQueuePickerModal
            isOpen={Boolean(itemForQueuePicker)}
            onClose={onCloseQueuePicker}
            inventoryItemId={
              itemForQueuePicker.status === "IN_FOCUS"
                ? resolvePreferredInFocusItemId(
                    itemForQueuePicker,
                    (() => {
                      const timer = useFocusTimerStore.getState();
                      return timer.target?.type === "inventory"
                        ? timer.target.id
                        : null;
                    })(),
                  )
                : getPrimaryInventoryItemId(itemForQueuePicker)
            }
            rewardId={
              itemForQueuePicker.rewardId || itemForQueuePicker.reward.id
            }
            itemTitle={itemForQueuePicker.reward.title}
            selectedQueueItemId={itemForQueuePicker.selectedQueueItemId}
            supportsTrackTime={
              toRewardTypeMessageKey(itemForQueuePicker.reward.type) ===
              "TimeBased"
            }
            initialQueueItems={itemForQueuePicker.reward.queueItems}
            onQueueChanged={
              onQueuePickerChanged
                ? (latestQueue) => {
                    const targetRewardId =
                      itemForQueuePicker.rewardId ||
                      itemForQueuePicker.reward.id;
                    if (targetRewardId) {
                      onQueuePickerChanged(targetRewardId, latestQueue);
                    }
                  }
                : undefined
            }
            onSelected={onQueuePickerSelected}
          />
        )}
    </>
  );
}
