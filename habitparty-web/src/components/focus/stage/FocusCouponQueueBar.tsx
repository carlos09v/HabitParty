"use client";

import { Check, ExternalLink, ListChecks, SkipForward } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { selectInventoryQueueItemAction } from "@/actions/inventoryActions";
import {
  getRewardQueueAction,
  updateRewardQueueItemAction,
} from "@/actions/rewardActions";
import {
  buildFocusQueueDrillDownHref,
  RewardQueueTrackTimeBadge,
  RewardTrackTimeToggleButton,
} from "@/components/reward/RewardQueueTrackTimeControls";
import { registerFocusSessionSavedCallback } from "@/store/focus/focusTimerState";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import { formatDurationMinSec } from "@/utils/focusFormatters";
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
  const [isEnablingTrackTime, setIsEnablingTrackTime] = useState(false);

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
  const activeQueueItem = useMemo(
    () =>
      activeQueueItemId
        ? (activeRewardQueue.find((item) => item.id === activeQueueItemId) ??
          null)
        : null,
    [activeQueueItemId, activeRewardQueue],
  );
  const supportsTrackTime =
    !activeBackpackItem?.rewardType ||
    activeBackpackItem.rewardType === "TIME_BASED";
  const nextPendingQueueItem = useMemo(
    () => getNextPendingQueueItem(activeRewardQueue),
    [activeRewardQueue],
  );

  const syncQueueState = useCallback(
    (rewardIdToSync: string, queueItems: RewardQueueItemDTO[]) => {
      setActiveRewardQueueState({
        rewardId: rewardIdToSync,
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
    },
    [],
  );

  useEffect(() => {
    if (!activeRewardId) return;
    let cancelled = false;
    const refreshQueue = () => {
      void getRewardQueueAction(activeRewardId).then((res) => {
        if (cancelled || !res.success || !res.data) return;
        syncQueueState(activeRewardId, res.data);
      });
    };
    refreshQueue();
    const unsubscribe = registerFocusSessionSavedCallback(refreshQueue);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeRewardId, syncQueueState]);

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
        const updatedItem = res.data;
        const trackedSeconds =
          updatedItem?.trackedSeconds ?? activeQueueItem?.trackedSeconds ?? 0;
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
                    ? (updatedItem ?? { ...item, completed: true })
                    : item,
                ),
              }
            : prev,
        );
        toast.success(
          trackedSeconds > 0
            ? t("couponQueueCompletedTrackedToast", {
                duration: formatDurationMinSec(trackedSeconds),
              })
            : t("couponQueueCompletedToast"),
        );
        router.refresh();
      } finally {
        setIsCompletingQueueItem(false);
      }
    })();
  };

  const handleEnableTrackTime = () => {
    if (
      !activeQueueItem ||
      activeQueueItem.trackTime ||
      activeQueueItem.completed ||
      !supportsTrackTime ||
      isEnablingTrackTime
    ) {
      return;
    }
    void (async () => {
      setIsEnablingTrackTime(true);
      try {
        const res = await updateRewardQueueItemAction(activeQueueItem.id, {
          trackTime: true,
        });
        if (!res.success || !res.data) {
          toast.error(
            (!res.success && res.error) || t("couponQueueTrackTimeError"),
          );
          return;
        }
        const updatedItem = res.data;
        setActiveRewardQueueState((prev) =>
          prev && prev.rewardId === activeRewardId
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.id === updatedItem.id ? updatedItem : item,
                ),
              }
            : prev,
        );
        toast.success(
          t("couponQueueTrackTimeEnabledToast", { title: updatedItem.title }),
        );
        router.refresh();
      } finally {
        setIsEnablingTrackTime(false);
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
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary/6 dark:bg-primary/10 min-w-0 lg:col-span-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <ListChecks
            size={13}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
          {activeBackpackItem.selectedQueueTitle ? (
            <>
              <span className="text-xs font-semibold text-neutral-100 truncate">
                {activeBackpackItem.selectedQueueTitle}
              </span>
              {activeQueueItem && (
                <RewardQueueTrackTimeBadge
                  trackTime={activeQueueItem.trackTime}
                  trackedSeconds={activeQueueItem.trackedSeconds}
                  completed={activeQueueCompleted}
                  supportsTrackTime={supportsTrackTime}
                  activeLabel={t("couponQueueActiveTag")}
                  activeTitle={t("couponQueueActiveTitle")}
                  trackedTitle={
                    (activeQueueItem.trackedSeconds ?? 0) > 0
                      ? t("couponQueueTrackedTitle", {
                          duration: formatDurationMinSec(
                            activeQueueItem.trackedSeconds ?? 0,
                          ),
                        })
                      : undefined
                  }
                  drillDownHref={
                    (activeQueueItem.trackedSeconds ?? 0) > 0
                      ? buildFocusQueueDrillDownHref(activeQueueItem.title)
                      : undefined
                  }
                  drillDownAriaLabel={
                    (activeQueueItem.trackedSeconds ?? 0) > 0
                      ? t("couponQueueDrillDownAria", {
                          title: activeQueueItem.title,
                          duration: formatDurationMinSec(
                            activeQueueItem.trackedSeconds ?? 0,
                          ),
                        })
                      : undefined
                  }
                />
              )}
              {activeQueueItem &&
                !activeQueueItem.trackTime &&
                !activeQueueCompleted &&
                supportsTrackTime && (
                  <RewardTrackTimeToggleButton
                    variant="pill"
                    compact
                    pressed={false}
                    disabled={isEnablingTrackTime || isCompletingQueueItem}
                    onToggle={handleEnableTrackTime}
                    label={t("couponQueueTrackTimeLabel")}
                    ariaLabel={t("couponQueueTrackTimeAria", {
                      title: activeQueueItem.title,
                    })}
                    title={t("couponQueueTrackTimeTitle")}
                  />
                )}
            </>
          ) : (
            <span className="text-xs text-neutral-400 truncate">
              {t("couponQueueEmpty")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {activeQueueSafeUrl && (
            <a
              href={activeQueueSafeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 pointer-coarse:min-h-9 rounded-md border border-primary/35 bg-primary/15 text-primary dark:text-primary-light hover:bg-primary/25 text-label-g font-semibold transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
              className="inline-flex items-center gap-1 px-2 py-1 pointer-coarse:min-h-9 rounded-md border border-emerald-500/40 bg-emerald-500/12 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/20 text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
                className="inline-flex items-center gap-1 px-2 py-1 pointer-coarse:min-h-9 rounded-md border border-primary/40 bg-primary/12 text-primary dark:text-primary-light hover:bg-primary/20 text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 max-w-[180px] outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
            className="inline-flex items-center px-2 py-1 pointer-coarse:min-h-9 rounded-md border border-neutral-700/80 dark:border-white/15 bg-card dark:bg-surface/70 text-neutral-200 hover:border-primary/40 hover:text-neutral-50 text-label-g font-semibold transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {activeBackpackItem.selectedQueueTitle
              ? t("couponQueueChange")
              : t("couponQueuePick")}
          </button>
        </div>
      </div>

      {isQueuePickerOpen &&
        activeBackpackItem.inventoryItemId &&
        activeBackpackItem.rewardId && (
          <InventoryQueuePickerModal
            isOpen={isQueuePickerOpen}
            onClose={() => setIsQueuePickerOpen(false)}
            inventoryItemId={activeBackpackItem.inventoryItemId}
            rewardId={activeBackpackItem.rewardId}
            itemTitle={activeBackpackItem.rewardName || targetName || ""}
            supportsTrackTime={supportsTrackTime}
            selectedQueueItemId={activeBackpackItem.selectedQueueItemId}
            initialQueueItems={
              activeRewardQueue.length > 0 ? activeRewardQueue : undefined
            }
            onQueueChanged={(latestQueue) => {
              if (activeBackpackItem.rewardId) {
                syncQueueState(activeBackpackItem.rewardId, latestQueue);
              }
            }}
            onSelected={(updatedDto, latestQueue) => {
              if (activeBackpackItem.rewardId) {
                syncQueueState(activeBackpackItem.rewardId, latestQueue);
              }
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
