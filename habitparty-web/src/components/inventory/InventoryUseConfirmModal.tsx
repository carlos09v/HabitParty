"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { ConsumeInventoryItemOptions } from "@/actions/inventoryActions";
import { getRewardQueueAction } from "@/actions/rewardActions";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { InventoryUseConfirmMode } from "@/hooks/useInventoryCatalogActions";
import type { InventoryItem } from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import { formatDurationMinSec } from "@/utils/focusFormatters";
import { getNextPendingQueueItem } from "@/utils/rewardQueue";

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

interface InventoryUseConfirmModalProps {
  itemToUse: InventoryItem;
  mode: InventoryUseConfirmMode;
  isConfirmingUse: boolean;
  onClose: () => void;
  onConfirm: (
    options?: ConsumeInventoryItemOptions,
    latestQueue?: RewardQueueItemDTO[],
  ) => Promise<void>;
}

export function InventoryUseConfirmModal({
  itemToUse,
  mode,
  isConfirmingUse,
  onClose,
  onConfirm,
}: InventoryUseConfirmModalProps) {
  const t = useTranslations("inventory.container");
  const [selectedQueueItemId, setSelectedQueueItemId] = useState<string>(
    () => itemToUse.selectedQueueItemId ?? "",
  );
  const [markQueueCompleted, setMarkQueueCompleted] = useState(false);
  const [customNote, setCustomNote] = useState("");
  const [queueOptions, setQueueOptions] = useState<RewardQueueItemDTO[]>(
    () => itemToUse.reward.queueItems ?? [],
  );
  const selectedQueueItemIdRef = useRef(selectedQueueItemId);
  useEffect(() => {
    selectedQueueItemIdRef.current = selectedQueueItemId;
  }, [selectedQueueItemId]);

  useEffect(() => {
    if (itemToUse.supportsQueue === false) return;
    const targetRewardId = itemToUse.rewardId || itemToUse.reward.id;
    if (!targetRewardId) return;

    let cancelled = false;
    void getRewardQueueAction(targetRewardId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) {
        const fetchedQueue = res.data;
        setQueueOptions(fetchedQueue);
        const currentSelected = selectedQueueItemIdRef.current;
        if (
          currentSelected &&
          !fetchedQueue.some((q) => q.id === currentSelected)
        ) {
          setSelectedQueueItemId("");
          setMarkQueueCompleted(false);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [itemToUse.supportsQueue, itemToUse.rewardId, itemToUse.reward.id]);

  const useConfirmTitleKey =
    mode === "useNow"
      ? "useConfirmModal.titleUseNow"
      : mode === "completeCoupon"
        ? "useConfirmModal.titleCompleteCoupon"
        : "useConfirmModal.title";
  const useConfirmDescKey =
    mode === "useNow"
      ? "useConfirmModal.descriptionUseNow"
      : mode === "completeCoupon"
        ? "useConfirmModal.descriptionCompleteCoupon"
        : "useConfirmModal.description";
  const useConfirmBtnKey =
    mode === "useNow"
      ? "useConfirmModal.confirmTextUseNow"
      : mode === "completeCoupon"
        ? "useConfirmModal.confirmTextCompleteCoupon"
        : "useConfirmModal.confirmText";

  const nextPendingSuggestion = !selectedQueueItemId
    ? getNextPendingQueueItem(queueOptions)
    : null;

  const handleConfirm = async () => {
    const options: ConsumeInventoryItemOptions = {};
    if (selectedQueueItemId) {
      options.queueItemId = selectedQueueItemId;
      options.markQueueItemCompleted = markQueueCompleted;
    } else if (itemToUse.selectedQueueItemId) {
      options.clearQueueItem = true;
    }
    const trimmedNote = customNote.trim();
    if (trimmedNote) {
      options.customNote = trimmedNote;
    }
    await onConfirm(
      Object.keys(options).length > 0 ? options : undefined,
      queueOptions,
    );
  };

  return (
    <ConfirmationModal
      isOpen
      onClose={() => !isConfirmingUse && onClose()}
      onConfirm={handleConfirm}
      title={t(useConfirmTitleKey)}
      description={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span>
              {t.rich(useConfirmDescKey, {
                title: itemToUse.reward.title,
                strong: (chunks) => (
                  <strong className="text-neutral-100">{chunks}</strong>
                ),
              })}
            </span>
            {itemToUse.quantity > 1 && (
              <span className="text-xs text-neutral-400">
                {t("useConfirmModal.remainingUnitsHint", {
                  remaining: itemToUse.quantity - 1,
                })}
              </span>
            )}
          </div>

          {(queueOptions.length > 0 || itemToUse.selectedQueueTitle) && (
            <div className="flex flex-col gap-1.5 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label
                  htmlFor="use-confirm-queue-select"
                  className="text-tiny font-semibold text-neutral-300"
                >
                  {t("useConfirmModal.queueSelectLabel")}
                </label>
                {nextPendingSuggestion && (
                  <button
                    type="button"
                    disabled={isConfirmingUse}
                    onClick={() =>
                      setSelectedQueueItemId(nextPendingSuggestion.id)
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-primary/40 bg-primary/12 text-tiny font-semibold text-primary dark:text-primary-light hover:bg-primary/20 transition-colors cursor-pointer disabled:opacity-50 max-w-full"
                  >
                    <span className="truncate">
                      {t("useConfirmModal.useNextSuggestionBtn", {
                        title: nextPendingSuggestion.title,
                      })}
                    </span>
                  </button>
                )}
              </div>
              <Select
                id="use-confirm-queue-select"
                value={selectedQueueItemId}
                onChange={(val) => {
                  setSelectedQueueItemId(val);
                  if (!val) setMarkQueueCompleted(false);
                }}
                options={[
                  {
                    value: "",
                    label: t("useConfirmModal.queueNoneOption"),
                  },
                  ...queueOptions.map((q) => {
                    const durationSuffix =
                      (q.trackedSeconds ?? 0) > 0
                        ? ` (${formatDurationMinSec(q.trackedSeconds ?? 0)})`
                        : "";
                    return {
                      value: q.id,
                      label: `${q.completed ? "✓ " : ""}${q.title}${durationSuffix}`,
                    };
                  }),
                  ...(itemToUse.selectedQueueItemId &&
                  !queueOptions.some(
                    (q) => q.id === itemToUse.selectedQueueItemId,
                  )
                    ? [
                        {
                          value: itemToUse.selectedQueueItemId,
                          label:
                            itemToUse.selectedQueueTitle ??
                            itemToUse.selectedQueueItemId,
                        },
                      ]
                    : []),
                ]}
                compact
                disabled={isConfirmingUse}
                className="w-full"
              />
            </div>
          )}

          <div className="flex flex-col gap-1 text-left">
            <label
              htmlFor="use-confirm-custom-note"
              className="text-tiny font-semibold text-neutral-300"
            >
              {t("useConfirmModal.customNoteLabel")}
            </label>
            <Input
              id="use-confirm-custom-note"
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value.slice(0, 500))}
              placeholder={t("useConfirmModal.customNotePlaceholder")}
              maxLength={500}
              compact
              disabled={isConfirmingUse}
              className="text-xs"
            />
          </div>
        </div>
      }
      checkboxLabel={
        selectedQueueItemId
          ? t("useConfirmModal.markQueueCompletedLabel")
          : undefined
      }
      checkboxHint={
        selectedQueueItemId
          ? t("useConfirmModal.markQueueCompletedHint")
          : undefined
      }
      checkboxChecked={markQueueCompleted}
      onCheckboxChange={setMarkQueueCompleted}
      confirmText={t(useConfirmBtnKey)}
      cancelText={t("useConfirmModal.cancelText")}
      variant="default"
      isLoading={isConfirmingUse}
    />
  );
}
