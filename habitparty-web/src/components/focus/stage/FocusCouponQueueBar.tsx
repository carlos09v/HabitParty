"use client";

import { Check, ExternalLink, ListChecks, SkipForward } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { selectInventoryQueueItemAction } from "@/actions/inventoryActions";
import {
  getRewardQueueAction,
  updateRewardQueueItemAction,
} from "@/actions/rewardActions";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import { getNextPendingQueueItem } from "@/utils/rewardQueue";
import { toSafeExternalUrl } from "@/utils/url";

const InventoryQueuePickerModal = dynamic(
  () =>
    import("@/components/inventory/InventoryQueuePickerModal").then((mod) => ({
      default: mod.InventoryQueuePickerModal,
    })),
  { ssr: false },
);

interface QueueOverride {
  selectedQueueItemId?: string | null;
  selectedQueueTitle?: string | null;
  selectedQueueUrl?: string | null;
}

interface FocusCouponQueueBarProps {
  targetId?: string | null;
  targetName?: string | null;
  backpackItems: InventoryItemResponseDTO[];
}

export function FocusCouponQueueBar({
  targetId,
  targetName,
  backpackItems,
}: FocusCouponQueueBarProps) {
  const t = useTranslations("focus.hero");
  const router = useRouter();
  const [isQueuePickerOpen, setIsQueuePickerOpen] = useState(false);
  const [queueOverrideByItemId, setQueueOverrideByItemId] = useState<
    Record<string, QueueOverride>
  >({});
  const [completedQueueIds, setCompletedQueueIds] = useState<
    Record<string, boolean>
  >({});
  const [activeRewardQueueState, setActiveRewardQueueState] = useState<{
    rewardId: string;
    items: RewardQueueItemDTO[];
  } | null>(null);
  const [isCompletingQueueItem, setIsCompletingQueueItem] = useState(false);
  const [isSelectingNextQueueItem, setIsSelectingNextQueueItem] =
    useState(false);

  const activeBackpackItem = useMemo(() => {
    if (!targetId) return null;
    const base = backpackItems.find(
      (item) => item.inventoryItemId === targetId,
    );
    if (!base) return null;
    const override = queueOverrideByItemId[targetId];
    return override ? { ...base, ...override } : base;
  }, [backpackItems, queueOverrideByItemId, targetId]);

  const activeQueueSafeUrl = toSafeExternalUrl(
    activeBackpackItem?.selectedQueueUrl,
  );
  const activeQueueItemId = activeBackpackItem?.selectedQueueItemId ?? null;
  const activeRewardId = activeBackpackItem?.rewardId ?? null;
  const activeQueueCompleted = Boolean(
    activeQueueItemId && completedQueueIds[activeQueueItemId],
  );

  const activeRewardQueue = useMemo(
    () =>
      activeRewardId && activeRewardQueueState?.rewardId === activeRewardId
        ? activeRewardQueueState.items
        : [],
    [activeRewardId, activeRewardQueueState],
  );
  const nextPendingQueueItem = useMemo(
    () => getNextPendingQueueItem(activeRewardQueue),
    [activeRewardQueue],
  );

  useEffect(() => {
    if (!activeRewardId) return;
    let cancelled = false;
    void getRewardQueueAction(activeRewardId).then((res) => {
      if (cancelled || !res.success || !res.data) return;
      const queueItems = res.data;
      setActiveRewardQueueState({
        rewardId: activeRewardId,
        items: queueItems,
      });
      setCompletedQueueIds((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const q of queueItems) {
          const completedVal = Boolean(q.completed);
          if (next[q.id] !== completedVal) {
            next[q.id] = completedVal;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [activeRewardId]);

  if (!activeBackpackItem?.rewardId) {
    return null;
  }

  const handleMarkCompleted = () => {
    if (!activeQueueItemId) return;
    void (async () => {
      setIsCompletingQueueItem(true);
      try {
        const res = await updateRewardQueueItemAction(activeQueueItemId, {
          completed: true,
        });
        if (!res.success) {
          toast.error(res.error || t("couponQueueCompleteError"));
          return;
        }
        setCompletedQueueIds((prev) => ({
          ...prev,
          [activeQueueItemId]: true,
        }));
        setActiveRewardQueueState((prev) =>
          prev && prev.rewardId === activeRewardId
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.id === activeQueueItemId
                    ? { ...item, completed: true }
                    : item,
                ),
              }
            : prev,
        );
        toast.success(t("couponQueueCompletedToast"));
        router.refresh();
      } finally {
        setIsCompletingQueueItem(false);
      }
    })();
  };

  const handleSelectNextPending = () => {
    const invId = activeBackpackItem.inventoryItemId;
    if (!invId || !nextPendingQueueItem) return;
    void (async () => {
      setIsSelectingNextQueueItem(true);
      try {
        const res = await selectInventoryQueueItemAction(
          invId,
          nextPendingQueueItem.id,
        );
        if (!res.success) {
          toast.error(res.error || t("couponQueuePickNextError"));
          return;
        }
        setQueueOverrideByItemId((prev) => ({
          ...prev,
          [invId]: {
            selectedQueueItemId:
              res.data?.selectedQueueItemId ?? nextPendingQueueItem.id,
            selectedQueueTitle:
              res.data?.selectedQueueTitle ?? nextPendingQueueItem.title,
            selectedQueueUrl:
              res.data?.selectedQueueUrl ?? nextPendingQueueItem.url ?? null,
          },
        }));
        toast.success(
          t("couponQueueSelectedToast", {
            title: res.data?.selectedQueueTitle ?? nextPendingQueueItem.title,
          }),
        );
        router.refresh();
      } finally {
        setIsSelectingNextQueueItem(false);
      }
    })();
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary/[0.06] dark:bg-primary/10 min-w-0 lg:col-span-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <ListChecks
            size={13}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
          {activeBackpackItem.selectedQueueTitle ? (
            <span className="text-xs font-semibold text-neutral-100 truncate">
              {activeBackpackItem.selectedQueueTitle}
            </span>
          ) : (
            <span className="text-xs text-neutral-400 truncate">
              {t("couponQueueEmpty")}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {activeQueueSafeUrl && (
            <a
              href={activeQueueSafeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-primary/35 bg-primary/15 text-primary dark:text-primary-light hover:bg-primary/25 text-label-g font-semibold transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ExternalLink size={11} aria-hidden="true" />
              <span>{t("couponQueueOpenLink")}</span>
            </a>
          )}
          {activeQueueItemId && !activeQueueCompleted && (
            <button
              type="button"
              disabled={isCompletingQueueItem || isSelectingNextQueueItem}
              onClick={handleMarkCompleted}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-500/40 bg-emerald-500/12 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/20 text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Check size={11} aria-hidden="true" />
              <span>{t("couponQueueMarkDone")}</span>
            </button>
          )}
          {activeBackpackItem.inventoryItemId &&
            nextPendingQueueItem &&
            nextPendingQueueItem.id !== activeQueueItemId &&
            (!activeQueueItemId || activeQueueCompleted) && (
              <button
                type="button"
                disabled={isSelectingNextQueueItem || isCompletingQueueItem}
                onClick={handleSelectNextPending}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-primary/40 bg-primary/12 text-primary dark:text-primary-light hover:bg-primary/20 text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 max-w-[180px] outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                title={nextPendingQueueItem.title}
              >
                <SkipForward
                  size={11}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {t("couponQueuePickNext", {
                    title: nextPendingQueueItem.title,
                  })}
                </span>
              </button>
            )}
          <button
            type="button"
            onClick={() => setIsQueuePickerOpen(true)}
            className="px-2 py-1 rounded-md border border-neutral-700/80 dark:border-white/15 bg-card dark:bg-surface/70 text-neutral-200 hover:border-primary/40 hover:text-neutral-50 text-label-g font-semibold transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {activeBackpackItem.selectedQueueTitle
              ? t("couponQueueChange")
              : t("couponQueuePick")}
          </button>
        </div>
      </div>

      {activeBackpackItem.inventoryItemId && activeBackpackItem.rewardId && (
        <InventoryQueuePickerModal
          isOpen={isQueuePickerOpen}
          onClose={() => setIsQueuePickerOpen(false)}
          inventoryItemId={activeBackpackItem.inventoryItemId}
          rewardId={activeBackpackItem.rewardId}
          itemTitle={activeBackpackItem.rewardName || targetName || ""}
          selectedQueueItemId={activeBackpackItem.selectedQueueItemId}
          onSelected={(updatedDto, latestQueue) => {
            if (activeBackpackItem.rewardId) {
              setActiveRewardQueueState({
                rewardId: activeBackpackItem.rewardId,
                items: latestQueue,
              });
            }
            setCompletedQueueIds((prev) => {
              const next = { ...prev };
              for (const q of latestQueue) {
                next[q.id] = Boolean(q.completed);
              }
              return next;
            });
            if (updatedDto.inventoryItemId) {
              setQueueOverrideByItemId((prev) => ({
                ...prev,
                [updatedDto.inventoryItemId as string]: {
                  selectedQueueItemId: updatedDto.selectedQueueItemId ?? null,
                  selectedQueueTitle: updatedDto.selectedQueueTitle ?? null,
                  selectedQueueUrl: updatedDto.selectedQueueUrl ?? null,
                },
              }));
            }
            toast.success(
              updatedDto.selectedQueueTitle
                ? t("couponQueueSelectedToast", {
                    title: updatedDto.selectedQueueTitle,
                  })
                : t("couponQueueClearedToast"),
            );
            router.refresh();
          }}
        />
      )}
    </>
  );
}
