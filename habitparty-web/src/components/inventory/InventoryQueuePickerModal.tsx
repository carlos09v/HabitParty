"use client";

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  ListChecks,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { selectInventoryQueueItemAction } from "@/actions/inventoryActions";
import {
  addRewardQueueItemAction,
  getRewardQueueAction,
  revalidateRewardsCacheAction,
  updateRewardQueueItemAction,
} from "@/actions/rewardActions";
import {
  RewardQueueTrackTimeBadge,
  RewardTrackTimeToggleButton,
} from "@/components/reward/RewardQueueTrackTimeControls";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { Input } from "@/components/ui/Input";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useUIStore } from "@/store/uiStore";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { RewardQueueItemDTO } from "@/types/reward";
import { cn } from "@/utils";
import { formatDurationMinSec } from "@/utils/focusFormatters";
import {
  getMaxPendingQueueItems,
  partitionQueueItems,
  REWARD_QUEUE_LIMITS,
  validateQueueItemUrl,
} from "@/utils/rewardQueue";
import { toSafeExternalUrl } from "@/utils/url";

interface InventoryQueuePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItemId: string;
  rewardId: string;
  itemTitle: string;
  supportsTrackTime?: boolean;
  selectedQueueItemId?: string | null;
  initialQueueItems?: RewardQueueItemDTO[] | null;
  onQueueChanged?: (latestQueue: RewardQueueItemDTO[]) => void;
  onSelected: (
    updated: InventoryItemResponseDTO,
    latestQueue: RewardQueueItemDTO[],
  ) => void;
}

export function InventoryQueuePickerModal({
  isOpen,
  onClose,
  inventoryItemId,
  rewardId,
  itemTitle,
  supportsTrackTime = true,
  selectedQueueItemId,
  initialQueueItems,
  onQueueChanged,
  onSelected,
}: InventoryQueuePickerModalProps) {
  const t = useTranslations("inventory.queuePicker");
  const [queueItems, setQueueItems] = useState<RewardQueueItemDTO[]>(
    () => initialQueueItems ?? [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickUrl, setQuickUrl] = useState("");
  const [quickTrackTime, setQuickTrackTime] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const { has: isItemToggling, setPending: setItemToggling } = useInFlightSet();
  const isPremium = useResolvedIsPremium(false);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const maxPendingItems = getMaxPendingQueueItems(isPremium);
  const initialQueueItemsRef = useLatestRef(initialQueueItems);
  const queueItemsRef = useRef<RewardQueueItemDTO[]>(initialQueueItems ?? []);
  const hasLocalMutationRef = useRef(false);

  const { pending, completed, nextPending } = useMemo(
    () => partitionQueueItems(queueItems),
    [queueItems],
  );
  const isPendingLimitReached = pending.length >= maxPendingItems;
  const hasSelectedCompleted = Boolean(
    selectedQueueItemId &&
      completed.some((item) => item.id === selectedQueueItemId),
  );
  const effectiveShowCompleted = showCompleted || hasSelectedCompleted;

  useEffect(() => {
    if (!isOpen) return;
    const seed = initialQueueItemsRef.current ?? [];
    hasLocalMutationRef.current = false;
    queueItemsRef.current = seed;
    setQueueItems(seed);
    setQuickTitle("");
    setQuickUrl("");
    setQuickTrackTime(false);
    let cancelled = false;
    setIsLoading(true);
    void getRewardQueueAction(rewardId)
      .then((res) => {
        if (cancelled || hasLocalMutationRef.current) return;
        if (res.success && res.data) {
          queueItemsRef.current = res.data;
          setQueueItems(res.data);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, rewardId, initialQueueItemsRef]);

  const handleSelect = async (queueItemId: string | null) => {
    if (isSaving || isAdding) return;
    setIsSaving(true);
    try {
      const res = await selectInventoryQueueItemAction(
        inventoryItemId,
        queueItemId,
      );
      if (!res.success) {
        toast.error(res.error || t("selectError"));
        return;
      }
      if (!res.data) {
        toast.error(t("selectError"));
        return;
      }
      onSelected(res.data, queueItemsRef.current);
      onClose();
    } catch {
      toast.error(t("selectError"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickAddAndSelect = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingCount = queueItemsRef.current.filter(
      (i) => !i.completed,
    ).length;
    if (isAdding || isSaving || pendingCount >= maxPendingItems) {
      return;
    }
    const title = quickTitle.trim();
    if (!title) return;
    const urlCheck = validateQueueItemUrl(quickUrl);
    if (!urlCheck.ok) {
      toast.error(t("invalidUrl"));
      return;
    }
    const normalizedUrl = urlCheck.url;
    hasLocalMutationRef.current = true;
    setIsAdding(true);
    try {
      const addRes = await addRewardQueueItemAction(
        rewardId,
        title,
        normalizedUrl,
        {
          skipInvalidation: true,
          trackTime: supportsTrackTime && quickTrackTime,
        },
      );
      if (!addRes.success) {
        toast.error(addRes.error || t("addError"));
        return;
      }
      if (!addRes.data) {
        toast.error(t("addError"));
        return;
      }
      const createdQueueItem = addRes.data;
      const nextQueue = [...queueItemsRef.current, createdQueueItem];
      queueItemsRef.current = nextQueue;
      setQueueItems(nextQueue);
      onQueueChanged?.(nextQueue);
      setQuickTitle("");
      setQuickUrl("");
      setQuickTrackTime(false);

      const selectRes = await selectInventoryQueueItemAction(
        inventoryItemId,
        createdQueueItem.id,
        { includeRewards: true },
      );
      if (!selectRes.success || !selectRes.data) {
        void revalidateRewardsCacheAction({ includeInventory: true });
        toast.error(
          (!selectRes.success && selectRes.error) || t("selectError"),
        );
        return;
      }
      onSelected(selectRes.data, nextQueue);
      onClose();
    } catch {
      void revalidateRewardsCacheAction({ includeInventory: true });
      toast.error(t("selectError"));
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleTrackTime = async (item: RewardQueueItemDTO) => {
    if (!supportsTrackTime || isItemToggling(item.id) || isSaving || isAdding) {
      return;
    }
    hasLocalMutationRef.current = true;
    const nextTrackTime = !item.trackTime;
    const optimisticQueue = queueItemsRef.current.map((curr) =>
      curr.id === item.id ? { ...curr, trackTime: nextTrackTime } : curr,
    );
    queueItemsRef.current = optimisticQueue;
    setQueueItems(optimisticQueue);
    setItemToggling(item.id, true);
    try {
      const res = await updateRewardQueueItemAction(item.id, {
        trackTime: nextTrackTime,
      });
      if (!res.success || !res.data) {
        const rollbackQueue = queueItemsRef.current.map((curr) =>
          curr.id === item.id ? item : curr,
        );
        queueItemsRef.current = rollbackQueue;
        setQueueItems(rollbackQueue);
        toast.error((!res.success && res.error) || t("trackTimeSaveError"));
        return;
      }
      const updatedItem = res.data;
      const committedQueue = queueItemsRef.current.map((curr) =>
        curr.id === item.id ? updatedItem : curr,
      );
      queueItemsRef.current = committedQueue;
      setQueueItems(committedQueue);
      onQueueChanged?.(committedQueue);
    } catch {
      const rollbackQueue = queueItemsRef.current.map((curr) =>
        curr.id === item.id ? item : curr,
      );
      queueItemsRef.current = rollbackQueue;
      setQueueItems(rollbackQueue);
      toast.error(t("trackTimeSaveError"));
    } finally {
      setItemToggling(item.id, false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      headerIcon={<ListChecks size={20} />}
      headerIconVariant="plain"
      title={t("title", { title: itemTitle })}
      description={t("description")}
      maxWidth="max-w-lg"
      className="flex flex-col overflow-y-hidden sm:p-5"
    >
      <div className="flex flex-col gap-3.5 flex-1 min-h-0">
        <form
          onSubmit={handleQuickAddAndSelect}
          className="shrink-0 flex flex-col gap-2 p-3 rounded-xl border border-neutral-700/80 dark:border-white/10 bg-surface/50 dark:bg-white/[0.03]"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="text"
              value={quickTitle}
              onChange={(e) =>
                setQuickTitle(
                  e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH),
                )
              }
              placeholder={t("quickAddTitlePlaceholder")}
              maxLength={REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH}
              compact
              disabled={isAdding || isSaving || isPendingLimitReached}
              className="flex-1"
            />
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
              {supportsTrackTime && (
                <RewardTrackTimeToggleButton
                  variant="pill"
                  pressed={quickTrackTime}
                  onToggle={() => setQuickTrackTime((prev) => !prev)}
                  disabled={isAdding || isSaving || isPendingLimitReached}
                  label={t("quickAddTrackTimeLabel")}
                  ariaLabel={t("quickAddTrackTimeAria")}
                  title={t("quickAddTrackTimeTitle")}
                />
              )}
              <button
                type="submit"
                disabled={
                  isAdding ||
                  isSaving ||
                  !quickTitle.trim() ||
                  isPendingLimitReached
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-hover transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isAdding ? (
                  <Loader2
                    size={13}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Plus size={13} aria-hidden="true" />
                )}
                <span>{t("quickAddButton")}</span>
              </button>
            </div>
          </div>
          <Input
            type="text"
            inputMode="url"
            value={quickUrl}
            onChange={(e) =>
              setQuickUrl(
                e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_URL_LENGTH),
              )
            }
            placeholder={t("quickAddUrlPlaceholder")}
            maxLength={REWARD_QUEUE_LIMITS.MAX_URL_LENGTH}
            compact
            disabled={isAdding || isSaving || isPendingLimitReached}
            className="text-xs"
          />
          {isPendingLimitReached && (
            <p className="text-tiny text-gold-ink dark:text-amber-300 font-medium flex items-center justify-between gap-2">
              <span>
                {isPremium
                  ? t("pendingLimitReachedPremium", { max: maxPendingItems })
                  : t("pendingLimitReachedFree", { max: maxPendingItems })}
              </span>
              {!isPremium && (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="underline font-semibold hover:opacity-90 cursor-pointer shrink-0"
                >
                  {t("upgradeLimitCta")}
                </button>
              )}
            </p>
          )}
        </form>

        {nextPending && nextPending.id !== selectedQueueItemId && (
          <button
            type="button"
            disabled={isSaving || isAdding}
            onClick={() => void handleSelect(nextPending.id)}
            className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-primary/40 bg-primary/10 hover:bg-primary/15 text-xs font-semibold text-primary dark:text-primary-light transition-colors cursor-pointer disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <ArrowRight size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t("pickNextPendingBtn", { title: nextPending.title })}
              </span>
            </span>
          </button>
        )}

        {isLoading && queueItems.length === 0 ? (
          <div className="h-[min(15rem,36dvh)] shrink min-h-[120px] flex items-center justify-center text-xs text-neutral-400 gap-2">
            <Loader2
              size={14}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
            <span>{t("loading")}</span>
          </div>
        ) : queueItems.length === 0 ? (
          <div className="h-[min(15rem,36dvh)] shrink min-h-[120px] flex items-center justify-center px-4">
            <p className="text-center text-xs text-neutral-400">
              {t("emptyState")}
            </p>
          </div>
        ) : (
          <div className="h-[min(15rem,36dvh)] shrink min-h-[120px] flex flex-col gap-2.5 overflow-y-auto custom-scrollbar pr-1">
            {pending.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-tiny font-semibold text-neutral-400 px-1">
                  {t("pendingSectionTitle", { count: pending.length })}
                </span>
                {pending.map((q) => {
                  const isSelected = q.id === selectedQueueItemId;
                  const isNext = nextPending?.id === q.id;
                  const safeUrl = toSafeExternalUrl(q.url);
                  return (
                    <div
                      key={q.id}
                      className={cn(
                        "app-card flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors",
                        isSelected
                          ? "border-primary/60 bg-primary/10 dark:border-primary-light/60"
                          : "hover:border-neutral-500/80 dark:hover:border-white/25",
                      )}
                    >
                      <button
                        type="button"
                        disabled={isSaving || isAdding}
                        onClick={() => void handleSelect(q.id)}
                        className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={cn(
                            "mt-0.5 size-4 rounded-full border flex items-center justify-center shrink-0",
                            isSelected
                              ? "bg-primary border-primary text-on-primary"
                              : "border-neutral-600 text-transparent",
                          )}
                        >
                          <Check size={10} aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="text-xs font-semibold text-neutral-100 break-words">
                              {q.title}
                            </span>
                            {isNext && (
                              <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary dark:text-primary-light text-tiny font-bold shrink-0">
                                {t("nextPendingTag")}
                              </span>
                            )}
                            <RewardQueueTrackTimeBadge
                              trackTime={q.trackTime}
                              trackedSeconds={q.trackedSeconds}
                              completed={q.completed}
                              supportsTrackTime={supportsTrackTime}
                              activeLabel={t("trackingEnabledTag")}
                              activeTitle={t("trackingEnabledBadgeTitle")}
                              trackedTitle={
                                (q.trackedSeconds ?? 0) > 0
                                  ? t("trackedTimeBadgeTitle", {
                                      duration: formatDurationMinSec(
                                        q.trackedSeconds ?? 0,
                                      ),
                                    })
                                  : undefined
                              }
                            />
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {supportsTrackTime && (
                          <RewardTrackTimeToggleButton
                            variant="icon"
                            pressed={Boolean(q.trackTime)}
                            disabled={
                              isItemToggling(q.id) || isSaving || isAdding
                            }
                            onToggle={() => void handleToggleTrackTime(q)}
                            ariaLabel={t(
                              q.trackTime
                                ? "trackTimeDisableAria"
                                : "trackTimeEnableAria",
                              { title: q.title },
                            )}
                            title={t(
                              q.trackTime
                                ? "trackTimeDisableAria"
                                : "trackTimeEnableAria",
                              { title: q.title },
                            )}
                          />
                        )}
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md inline-flex items-center justify-center text-primary dark:text-primary-light hover:bg-primary/15 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                            title={q.url ?? undefined}
                            aria-label={q.url ?? q.title}
                          >
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {completed.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCompleted((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-tiny font-semibold text-neutral-400 hover:text-neutral-200 px-1 py-0.5 cursor-pointer self-start"
                >
                  {effectiveShowCompleted ? (
                    <ChevronDown size={12} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={12} aria-hidden="true" />
                  )}
                  <span>
                    {t("completedSectionTitle", { count: completed.length })}
                  </span>
                </button>
                {effectiveShowCompleted &&
                  completed.map((q) => {
                    const isSelected = q.id === selectedQueueItemId;
                    const safeUrl = toSafeExternalUrl(q.url);
                    return (
                      <div
                        key={q.id}
                        className={cn(
                          "app-card flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors",
                          isSelected
                            ? "border-primary/60 bg-primary/10 dark:border-primary-light/60"
                            : "hover:border-neutral-500/80 dark:hover:border-white/25 opacity-65",
                        )}
                      >
                        <button
                          type="button"
                          disabled={isSaving || isAdding}
                          onClick={() => void handleSelect(q.id)}
                          className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={cn(
                              "mt-0.5 size-4 rounded-full border flex items-center justify-center shrink-0",
                              isSelected
                                ? "bg-primary border-primary text-on-primary"
                                : "border-neutral-600 text-transparent",
                            )}
                          >
                            <Check size={10} aria-hidden="true" />
                          </span>
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <span className="text-xs font-semibold line-through text-neutral-400 break-words">
                                {q.title}
                              </span>
                              <RewardQueueTrackTimeBadge
                                trackTime={q.trackTime}
                                trackedSeconds={q.trackedSeconds}
                                completed={true}
                                supportsTrackTime={supportsTrackTime}
                                activeLabel={t("trackingEnabledTag")}
                                trackedTitle={
                                  (q.trackedSeconds ?? 0) > 0
                                    ? t("trackedTimeBadgeTitle", {
                                        duration: formatDurationMinSec(
                                          q.trackedSeconds ?? 0,
                                        ),
                                      })
                                    : undefined
                                }
                              />
                            </div>
                            <span className="text-tiny text-emerald-700 dark:text-emerald-400">
                              {t("completedTag")}
                            </span>
                          </div>
                        </button>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-md text-primary dark:text-primary-light hover:bg-primary/15 shrink-0"
                            title={q.url ?? undefined}
                          >
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {selectedQueueItemId && (
          <div className="shrink-0 flex justify-end pt-2 border-t border-neutral-700/70 dark:border-white/10">
            <button
              type="button"
              disabled={isSaving || isAdding}
              onClick={() => void handleSelect(null)}
              className={cn(APP_ACTION_SECONDARY, "py-1.5 px-3 text-xs")}
            >
              <X size={12} aria-hidden="true" />
              <span>{t("clearSelection")}</span>
            </button>
          </div>
        )}
      </div>
    </BaseModal>
  );
}
