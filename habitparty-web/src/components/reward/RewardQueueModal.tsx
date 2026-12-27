"use client";

import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Link2,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  addRewardQueueItemAction,
  clearCompletedRewardQueueAction,
  deleteRewardQueueItemAction,
  reorderRewardQueueAction,
  updateRewardQueueItemAction,
} from "@/actions/rewardActions";
import { RewardQueueItemRow } from "@/components/reward/RewardQueueItemRow";
import { RewardTrackTimeToggleButton } from "@/components/reward/RewardQueueTrackTimeControls";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Input } from "@/components/ui/Input";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import { useDndSensors } from "@/hooks/useDndSensors";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useRewardQueueLoader } from "@/hooks/useRewardQueueLoader";
import { useUIStore } from "@/store/uiStore";
import type { RewardQueueItemDTO } from "@/types/reward";
import { cn } from "@/utils";
import { formatDurationMinSec } from "@/utils/focusFormatters";
import {
  getMaxPendingQueueItems,
  getRememberedQueueTrackTime,
  partitionQueueItems,
  REWARD_QUEUE_LIMITS,
  registerPendingQueueReorder,
  setRememberedQueueTrackTime,
  validateQueueItemUrl,
} from "@/utils/rewardQueue";

interface RewardQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  rewardId: string;
  rewardTitle: string;
  supportsTrackTime?: boolean;
  initialItems?: RewardQueueItemDTO[] | null;
  onQueueChanged?: (rewardId: string, nextItems: RewardQueueItemDTO[]) => void;
}

const REORDER_DEBOUNCE_MS = 350;
const SEARCH_THRESHOLD = 8;
const DND_MODIFIERS = [restrictToVerticalAxis, restrictToParentElement];

function areQueueListsEqual(
  a?: RewardQueueItemDTO[] | null,
  b?: RewardQueueItemDTO[] | null,
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, idx) => {
    const other = listB[idx];
    return (
      Boolean(other) &&
      item.id === other.id &&
      item.title === other.title &&
      (item.url ?? null) === (other.url ?? null) &&
      Boolean(item.completed) === Boolean(other.completed) &&
      Boolean(item.trackTime) === Boolean(other.trackTime) &&
      (item.trackedSeconds ?? 0) === (other.trackedSeconds ?? 0) &&
      item.orderIndex === other.orderIndex
    );
  });
}

export function RewardQueueModal({
  isOpen,
  onClose,
  rewardId,
  rewardTitle,
  supportsTrackTime = true,
  initialItems,
  onQueueChanged,
}: RewardQueueModalProps) {
  const t = useTranslations("rewards.queueModal");
  const addErrorId = useId();
  const urlWrapperId = useId();
  const sensors = useDndSensors();

  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newTrackTime, setNewTrackTime] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [trackedOnly, setTrackedOnly] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isClearingCompleted, setIsClearingCompleted] = useState(false);
  const [isConfirmingClearCompleted, setIsConfirmingClearCompleted] =
    useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [trackedDeleteTarget, setTrackedDeleteTarget] =
    useState<RewardQueueItemDTO | null>(null);
  const [showClearTrackedModal, setShowClearTrackedModal] = useState(false);
  const [keepTrackedOnClear, setKeepTrackedOnClear] = useState(true);
  const [addError, setAddError] = useState<string | null>(null);
  const isPremium = useResolvedIsPremium(false);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const maxPendingItems = getMaxPendingQueueItems(isPremium);

  const {
    activeIds: busyItemIds,
    has: isItemBusy,
    setPending: setItemBusy,
  } = useInFlightSet();

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const onQueueChangedRef = useLatestRef(onQueueChanged);
  const saveErrorMsgRef = useLatestRef(t("saveError"));
  const searchQueryRef = useLatestRef(searchQuery);
  const trackedOnlyRef = useLatestRef(trackedOnly);
  const supportsTrackTimeRef = useLatestRef(supportsTrackTime);
  const isAddingRef = useRef(false);
  const isClearingCompletedRef = useRef(false);
  const inFlightItemIdsRef = useRef<Set<string>>(new Set());
  const reorderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reorderBaselineRef = useRef<RewardQueueItemDTO[] | null>(null);
  const reorderSeqRef = useRef(0);

  const handleQueueModalReset = useCallback(() => {
    if (reorderTimerRef.current) {
      clearTimeout(reorderTimerRef.current);
      reorderTimerRef.current = null;
    }
    reorderBaselineRef.current = null;
    reorderSeqRef.current += 1;
    setNewTitle("");
    setNewUrl("");
    setNewTrackTime(
      supportsTrackTimeRef.current
        ? getRememberedQueueTrackTime(rewardId)
        : false,
    );
    setShowUrlInput(false);
    setSearchQuery("");
    setTrackedOnly(false);
    setEditingId(null);
    setConfirmDeleteId(null);
    setTrackedDeleteTarget(null);
    setShowClearTrackedModal(false);
    setKeepTrackedOnClear(true);
    setAddError(null);
    setIsAdding(false);
    isAddingRef.current = false;
    setIsClearingCompleted(false);
    isClearingCompletedRef.current = false;
    inFlightItemIdsRef.current.clear();
    setIsConfirmingClearCompleted(false);
    setShowCompleted(false);
  }, [rewardId, supportsTrackTimeRef]);

  const handleQueueRemoteSync = useCallback(
    (seed: RewardQueueItemDTO[], remoteItems: RewardQueueItemDTO[]) => {
      if (!areQueueListsEqual(seed, remoteItems)) {
        onQueueChangedRef.current?.(rewardId, remoteItems);
      }
    },
    [onQueueChangedRef, rewardId],
  );

  const {
    queueItems: items,
    isLoading,
    getQueueItems,
    updateQueueItems,
    markLocalMutation,
  } = useRewardQueueLoader({
    isOpen,
    rewardId,
    initialItems,
    onReset: handleQueueModalReset,
    onRemoteSync: handleQueueRemoteSync,
  });

  const { pending: pendingItems, completed: completedItems } = useMemo(
    () => partitionQueueItems(items),
    [items],
  );
  const isLimitReached = pendingItems.length >= maxPendingItems;
  const isUrlFieldOpen = showUrlInput || newUrl.length > 0;

  const commitItems = useCallback(
    (updater: (prev: RewardQueueItemDTO[]) => RewardQueueItemDTO[]) => {
      const next = updateQueueItems(updater);
      onQueueChangedRef.current?.(rewardId, next);
    },
    [onQueueChangedRef, rewardId, updateQueueItems],
  );

  const flushReorder = useCallback(async () => {
    if (reorderTimerRef.current) {
      clearTimeout(reorderTimerRef.current);
      reorderTimerRef.current = null;
    }
    const baseline = reorderBaselineRef.current;
    if (!baseline) return;
    const orderedIds = getQueueItems().map((item) => item.id);
    const reqSeq = ++reorderSeqRef.current;
    const reorderPromise = reorderRewardQueueAction(rewardId, orderedIds);
    registerPendingQueueReorder(rewardId, reorderPromise);
    try {
      const res = await reorderPromise;
      if (reqSeq !== reorderSeqRef.current) return;
      reorderBaselineRef.current = null;
      if (!res.success) {
        commitItems(() => baseline);
        toast.error(res.error || t("saveError"));
      } else if (res.data) {
        const synced = res.data;
        commitItems(() => synced);
      }
    } catch {
      if (reqSeq === reorderSeqRef.current) {
        reorderBaselineRef.current = null;
        commitItems(() => baseline);
        toast.error(t("saveError"));
      }
    }
  }, [commitItems, getQueueItems, rewardId, t]);

  useEffect(() => {
    if (!isOpen) return;
    return () => {
      if (reorderTimerRef.current) {
        clearTimeout(reorderTimerRef.current);
        reorderTimerRef.current = null;
        const baseline = reorderBaselineRef.current;
        reorderBaselineRef.current = null;
        const reorderPromise = reorderRewardQueueAction(
          rewardId,
          getQueueItems().map((item) => item.id),
        );
        registerPendingQueueReorder(rewardId, reorderPromise);
        void reorderPromise
          .then((res) => {
            if (!res.success) {
              toast.error(res.error || saveErrorMsgRef.current);
              if (baseline) {
                onQueueChangedRef.current?.(rewardId, baseline);
              }
            }
          })
          .catch(() => {
            toast.error(saveErrorMsgRef.current);
            if (baseline) {
              onQueueChangedRef.current?.(rewardId, baseline);
            }
          });
      }
    };
  }, [isOpen, rewardId, getQueueItems, onQueueChangedRef, saveErrorMsgRef]);

  const handleToggleUrlInput = () => {
    if (isUrlFieldOpen) {
      setShowUrlInput(false);
      setNewUrl("");
      setAddError(null);
      return;
    }
    setShowUrlInput(true);
    window.requestAnimationFrame(() => {
      urlInputRef.current?.focus();
    });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentPendingCount = getQueueItems().filter(
      (item) => !item.completed,
    ).length;
    if (
      isAddingRef.current ||
      isClearingCompletedRef.current ||
      currentPendingCount >= maxPendingItems
    ) {
      return;
    }
    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      setAddError(t("titleRequired"));
      titleInputRef.current?.focus();
      return;
    }
    const urlCheck = validateQueueItemUrl(newUrl);
    if (!urlCheck.ok) {
      setAddError(t("invalidUrl"));
      setShowUrlInput(true);
      window.requestAnimationFrame(() => {
        urlInputRef.current?.focus();
      });
      return;
    }
    const normalizedUrl = urlCheck.url;
    setAddError(null);
    isAddingRef.current = true;
    setIsAdding(true);
    try {
      if (reorderTimerRef.current) {
        await flushReorder();
      }
      markLocalMutation();
      const res = await addRewardQueueItemAction(
        rewardId,
        trimmedTitle,
        normalizedUrl,
        { trackTime: supportsTrackTime && newTrackTime },
      );
      if (!res.success || !res.data) {
        toast.error((!res.success && res.error) || t("saveError"));
        return;
      }
      const createdItem = res.data;
      commitItems((prev) => [...prev, createdItem]);
      setNewTitle("");
      setNewUrl("");
      setShowUrlInput(false);
      window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
      });
    } catch {
      toast.error(t("saveError"));
    } finally {
      isAddingRef.current = false;
      setIsAdding(false);
    }
  };

  const handleToggleCompleted = useCallback(
    async (item: RewardQueueItemDTO) => {
      if (
        isClearingCompletedRef.current ||
        inFlightItemIdsRef.current.has(item.id)
      ) {
        return;
      }
      inFlightItemIdsRef.current.add(item.id);
      setItemBusy(item.id, true);
      try {
        if (reorderTimerRef.current) {
          await flushReorder();
        }
        markLocalMutation();
        setConfirmDeleteId((prev) => (prev === item.id ? null : prev));
        setIsConfirmingClearCompleted(false);
        const nextCompleted = !item.completed;

        // Atualização otimista imediata com rollback cirúrgico em falha
        commitItems((prev) =>
          prev.map((curr) =>
            curr.id === item.id ? { ...curr, completed: nextCompleted } : curr,
          ),
        );
        const res = await updateRewardQueueItemAction(item.id, {
          completed: nextCompleted,
        });
        if (!res.success || !res.data) {
          commitItems((prev) =>
            prev.map((curr) => (curr.id === item.id ? item : curr)),
          );
          toast.error((!res.success && res.error) || t("saveError"));
          return;
        }
        const updatedItem = res.data;
        commitItems((prev) =>
          prev.map((curr) => (curr.id === item.id ? updatedItem : curr)),
        );
        const trackedSeconds =
          updatedItem.trackedSeconds ?? item.trackedSeconds ?? 0;
        if (nextCompleted && trackedSeconds > 0) {
          toast.success(
            t("completedTrackedToast", {
              title: updatedItem.title,
              duration: formatDurationMinSec(trackedSeconds),
            }),
          );
        }
      } catch {
        commitItems((prev) =>
          prev.map((curr) => (curr.id === item.id ? item : curr)),
        );
        toast.error(t("saveError"));
      } finally {
        inFlightItemIdsRef.current.delete(item.id);
        setItemBusy(item.id, false);
      }
    },
    [commitItems, flushReorder, markLocalMutation, setItemBusy, t],
  );

  const handleToggleTrackTime = useCallback(
    async (item: RewardQueueItemDTO) => {
      if (
        !supportsTrackTime ||
        isClearingCompletedRef.current ||
        inFlightItemIdsRef.current.has(item.id)
      ) {
        return;
      }
      inFlightItemIdsRef.current.add(item.id);
      setItemBusy(item.id, true);
      try {
        if (reorderTimerRef.current) {
          await flushReorder();
        }
        markLocalMutation();
        const nextTrackTime = !item.trackTime;
        commitItems((prev) =>
          prev.map((curr) =>
            curr.id === item.id ? { ...curr, trackTime: nextTrackTime } : curr,
          ),
        );
        const res = await updateRewardQueueItemAction(item.id, {
          trackTime: nextTrackTime,
        });
        if (!res.success || !res.data) {
          commitItems((prev) =>
            prev.map((curr) => (curr.id === item.id ? item : curr)),
          );
          toast.error((!res.success && res.error) || t("saveError"));
          return;
        }
        const updatedItem = res.data;
        commitItems((prev) =>
          prev.map((curr) => (curr.id === item.id ? updatedItem : curr)),
        );
      } catch {
        commitItems((prev) =>
          prev.map((curr) => (curr.id === item.id ? item : curr)),
        );
        toast.error(t("saveError"));
      } finally {
        inFlightItemIdsRef.current.delete(item.id);
        setItemBusy(item.id, false);
      }
    },
    [
      commitItems,
      flushReorder,
      markLocalMutation,
      setItemBusy,
      supportsTrackTime,
      t,
    ],
  );

  const handleSaveEdit = useCallback(
    async (
      item: RewardQueueItemDTO,
      trimmedTitle: string,
      normalizedUrl: string,
      nextTrackTime: boolean,
    ) => {
      if (
        isClearingCompletedRef.current ||
        inFlightItemIdsRef.current.has(item.id)
      ) {
        return;
      }
      markLocalMutation();
      inFlightItemIdsRef.current.add(item.id);
      setItemBusy(item.id, true);
      try {
        const res = await updateRewardQueueItemAction(item.id, {
          title: trimmedTitle,
          url: normalizedUrl,
          trackTime: nextTrackTime,
        });
        if (!res.success || !res.data) {
          toast.error((!res.success && res.error) || t("saveError"));
          return;
        }
        const updatedItem = res.data;
        commitItems((prev) =>
          prev.map((curr) => (curr.id === item.id ? updatedItem : curr)),
        );
        setEditingId(null);
      } catch {
        toast.error(t("saveError"));
      } finally {
        inFlightItemIdsRef.current.delete(item.id);
        setItemBusy(item.id, false);
      }
    },
    [commitItems, markLocalMutation, setItemBusy, t],
  );

  const handleDelete = useCallback(
    async (itemId: string) => {
      if (
        isClearingCompletedRef.current ||
        inFlightItemIdsRef.current.has(itemId)
      ) {
        return;
      }
      inFlightItemIdsRef.current.add(itemId);
      setItemBusy(itemId, true);
      try {
        if (reorderTimerRef.current) {
          await flushReorder();
        }
        markLocalMutation();
        const res = await deleteRewardQueueItemAction(itemId);
        if (!res.success) {
          toast.error(res.error || t("deleteError"));
          return;
        }
        setConfirmDeleteId((prev) => (prev === itemId ? null : prev));
        setTrackedDeleteTarget((prev) => (prev?.id === itemId ? null : prev));
        commitItems((prev) => prev.filter((curr) => curr.id !== itemId));
      } catch {
        toast.error(t("deleteError"));
      } finally {
        inFlightItemIdsRef.current.delete(itemId);
        setItemBusy(itemId, false);
      }
    },
    [commitItems, flushReorder, markLocalMutation, setItemBusy, t],
  );

  const handleStartEdit = useCallback((id: string) => {
    setConfirmDeleteId(null);
    setEditingId(id);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
  }, []);

  const handleCancelDelete = useCallback(() => {
    setConfirmDeleteId(null);
  }, []);

  const handleRequestDelete = useCallback(
    (itemId: string) => {
      setEditingId(null);
      const target = getQueueItems().find((i) => i.id === itemId);
      if (target && (target.trackedSeconds ?? 0) > 0) {
        setConfirmDeleteId(null);
        setTrackedDeleteTarget(target);
        return;
      }
      setConfirmDeleteId(itemId);
    },
    [getQueueItems],
  );

  const trackedCompletedItems = useMemo(
    () => completedItems.filter((item) => (item.trackedSeconds ?? 0) > 0),
    [completedItems],
  );
  const trackedCompletedSeconds = useMemo(
    () =>
      trackedCompletedItems.reduce(
        (sum, item) => sum + Math.max(0, item.trackedSeconds ?? 0),
        0,
      ),
    [trackedCompletedItems],
  );

  const handleRequestClearCompleted = () => {
    if (trackedCompletedItems.length > 0) {
      setKeepTrackedOnClear(true);
      setShowClearTrackedModal(true);
      return;
    }
    setIsConfirmingClearCompleted(true);
  };

  const handleClearCompleted = async (keepTracked = false) => {
    if (
      isClearingCompletedRef.current ||
      inFlightItemIdsRef.current.size > 0 ||
      busyItemIds.size > 0
    ) {
      return;
    }
    isClearingCompletedRef.current = true;
    setIsClearingCompleted(true);
    let snapshot: RewardQueueItemDTO[] = getQueueItems();
    try {
      if (reorderTimerRef.current) {
        await flushReorder();
      }
      snapshot = getQueueItems();
      const remainingItems = snapshot.filter(
        (item) =>
          !item.completed || (keepTracked && (item.trackedSeconds ?? 0) > 0),
      );
      if (remainingItems.length === snapshot.length) {
        setIsConfirmingClearCompleted(false);
        setShowClearTrackedModal(false);
        return;
      }
      markLocalMutation();
      setIsConfirmingClearCompleted(false);
      setShowClearTrackedModal(false);
      commitItems(() => remainingItems);
      const res = await clearCompletedRewardQueueAction(
        rewardId,
        keepTracked ? { keepTracked: true } : undefined,
      );
      if (!res.success) {
        commitItems(() => snapshot);
        toast.error(res.error || t("clearCompletedError"));
        return;
      }
      toast.success(
        keepTracked && trackedCompletedItems.length > 0
          ? t("clearCompletedKeptTrackedSuccess")
          : t("clearCompletedSuccess"),
      );
    } catch {
      commitItems(() => snapshot);
      toast.error(t("clearCompletedError"));
    } finally {
      isClearingCompletedRef.current = false;
      setIsClearingCompleted(false);
    }
  };

  const commitPendingOrder = useCallback(
    (reorderedPending: RewardQueueItemDTO[]) => {
      const current = getQueueItems();
      const { completed } = partitionQueueItems(current);
      const nextAll = [...reorderedPending, ...completed];

      if (!reorderBaselineRef.current) {
        reorderBaselineRef.current = current;
      }
      markLocalMutation();
      commitItems(() => nextAll);

      if (reorderTimerRef.current) {
        clearTimeout(reorderTimerRef.current);
      }
      reorderTimerRef.current = setTimeout(() => {
        void flushReorder();
      }, REORDER_DEBOUNCE_MS);
    },
    [commitItems, flushReorder, getQueueItems, markLocalMutation],
  );

  const handleMovePending = useCallback(
    (pendingIndex: number, delta: -1 | 1) => {
      if (
        isClearingCompletedRef.current ||
        searchQueryRef.current.trim() !== "" ||
        trackedOnlyRef.current
      ) {
        return;
      }
      const { pending } = partitionQueueItems(getQueueItems());
      const targetIdx = pendingIndex + delta;
      if (targetIdx < 0 || targetIdx >= pending.length) return;

      const reorderedPending = [...pending];
      const [moved] = reorderedPending.splice(pendingIndex, 1);
      if (!moved) return;
      reorderedPending.splice(targetIdx, 0, moved);
      commitPendingOrder(reorderedPending);
    },
    [commitPendingOrder, getQueueItems, searchQueryRef, trackedOnlyRef],
  );

  const handlePendingDragEnd = (event: DragEndEvent) => {
    if (isClearingCompleted || searchQuery.trim() !== "" || trackedOnly) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const { pending } = partitionQueueItems(getQueueItems());
    const oldIdx = pending.findIndex((i) => i.id === String(active.id));
    const newIdx = pending.findIndex((i) => i.id === String(over.id));
    if (oldIdx === -1 || newIdx === -1) return;
    commitPendingOrder(arrayMove(pending, oldIdx, newIdx));
  };

  const hasTrackedItems = useMemo(
    () =>
      supportsTrackTime && items.some((item) => (item.trackedSeconds ?? 0) > 0),
    [items, supportsTrackTime],
  );
  const isTrackedFilterActive = hasTrackedItems && trackedOnly;
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const isFilteringSearch = normalizedSearch.length > 0;
  const isFiltering = isFilteringSearch || isTrackedFilterActive;

  const filteredPendingItems = useMemo(() => {
    if (!isFiltering) return pendingItems;
    return pendingItems.filter((item) => {
      if (isTrackedFilterActive && (item.trackedSeconds ?? 0) <= 0) {
        return false;
      }
      if (!isFilteringSearch) return true;
      return (
        item.title.toLowerCase().includes(normalizedSearch) ||
        (item.url?.toLowerCase().includes(normalizedSearch) ?? false)
      );
    });
  }, [
    isFiltering,
    isFilteringSearch,
    isTrackedFilterActive,
    normalizedSearch,
    pendingItems,
  ]);

  const pendingItemIds = useMemo(
    () => filteredPendingItems.map((i) => i.id),
    [filteredPendingItems],
  );

  const filteredCompletedItems = useMemo(() => {
    if (!isFiltering) return completedItems;
    return completedItems.filter((item) => {
      if (isTrackedFilterActive && (item.trackedSeconds ?? 0) <= 0) {
        return false;
      }
      if (!isFilteringSearch) return true;
      return (
        item.title.toLowerCase().includes(normalizedSearch) ||
        (item.url?.toLowerCase().includes(normalizedSearch) ?? false)
      );
    });
  }, [
    completedItems,
    isFiltering,
    isFilteringSearch,
    isTrackedFilterActive,
    normalizedSearch,
  ]);

  const firstPendingId = pendingItems[0]?.id ?? null;
  const completedCount = completedItems.length;
  const totalTrackedSeconds = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.max(0, item.trackedSeconds ?? 0),
        0,
      ),
    [items],
  );
  const effectiveShowCompleted =
    showCompleted ||
    completedItems.some((item) => item.id === editingId) ||
    (isFiltering && filteredCompletedItems.length > 0);
  const canReorderPending = !isFiltering && pendingItems.length > 1;
  const showSearchBar = items.length >= SEARCH_THRESHOLD || isFilteringSearch;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      headerIcon={<ListChecks size={20} />}
      headerIconVariant="plain"
      title={t("title", { title: rewardTitle })}
      description={t("description")}
      size="md"
      bodyClassName="flex flex-col overflow-y-hidden"
    >
      <div className="flex flex-col gap-3 flex-1 min-h-0">
        <form
          onSubmit={handleAdd}
          className="shrink-0 flex flex-col gap-2 p-3 rounded-xl border border-neutral-700/80 dark:border-white/10 bg-surface/50 dark:bg-white/3"
        >
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <Input
              ref={titleInputRef}
              type="text"
              value={newTitle}
              onChange={(e) => {
                setAddError(null);
                setNewTitle(
                  e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH),
                );
              }}
              placeholder={t("titlePlaceholder")}
              maxLength={REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH}
              compact
              autoFocus
              readOnly={isAdding}
              disabled={isClearingCompleted || isLimitReached}
              aria-label={t("titleInputAria")}
              aria-invalid={Boolean(addError) || undefined}
              aria-describedby={addError ? addErrorId : undefined}
              className="flex-1 min-w-[160px]"
            />
            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              {supportsTrackTime && (
                <div className="inline-flex items-center gap-1">
                  <RewardTrackTimeToggleButton
                    variant="pill"
                    pressed={newTrackTime}
                    onToggle={() => {
                      setNewTrackTime((prev) => {
                        const next = !prev;
                        setRememberedQueueTrackTime(rewardId, next);
                        return next;
                      });
                    }}
                    disabled={isClearingCompleted || isLimitReached}
                    label={t("trackTimeToggleLabel")}
                    ariaLabel={t("trackTimeToggleAria")}
                    title={t("trackTimeToggleTitle")}
                  />
                  <InfoTooltip
                    ariaLabel={t("trackTimeToggleAria")}
                    title={t("trackTimeToggleLabel")}
                    icon={<Clock size={14} className="text-cyan-400" />}
                    size={13}
                    align="right"
                  >
                    <p className="text-xs text-neutral-300 leading-relaxed">
                      {t("trackTimeTooltip")}
                    </p>
                  </InfoTooltip>
                </div>
              )}
              <button
                type="button"
                onClick={handleToggleUrlInput}
                disabled={isClearingCompleted || isLimitReached}
                aria-expanded={isUrlFieldOpen}
                aria-controls={urlWrapperId}
                aria-label={t(
                  isUrlFieldOpen ? "hideLinkFieldAria" : "showLinkFieldAria",
                )}
                title={t(
                  isUrlFieldOpen ? "hideLinkFieldAria" : "showLinkFieldAria",
                )}
                className={cn(
                  "inline-flex items-center justify-center size-8 sm:size-9 rounded-lg border transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isUrlFieldOpen
                    ? "border-primary/45 bg-primary/15 text-primary dark:text-primary-light"
                    : "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 text-neutral-300 hover:text-neutral-50",
                )}
              >
                <Link2 size={14} aria-hidden="true" />
              </button>
              <button
                type="submit"
                disabled={isAdding || isClearingCompleted || isLimitReached}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
                <span className="hidden min-[420px]:inline">
                  {t("addButton")}
                </span>
              </button>
            </div>
          </div>

          {isUrlFieldOpen && (
            <div id={urlWrapperId} className="flex items-center gap-2">
              <Link2
                size={13}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <Input
                ref={urlInputRef}
                type="text"
                inputMode="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={newUrl}
                onChange={(e) => {
                  setAddError(null);
                  setNewUrl(
                    e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_URL_LENGTH),
                  );
                }}
                placeholder={t("urlPlaceholder")}
                maxLength={REWARD_QUEUE_LIMITS.MAX_URL_LENGTH}
                compact
                readOnly={isAdding}
                disabled={isClearingCompleted || isLimitReached}
                aria-label={t("urlInputAria")}
                className="flex-1 text-xs"
              />
            </div>
          )}

          {addError && (
            <p
              id={addErrorId}
              role="alert"
              className="text-tiny text-danger-400 font-medium"
            >
              {addError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-tiny text-neutral-400">
            {isLimitReached ? (
              <span className="inline-flex items-center gap-1.5 text-gold-ink dark:text-amber-300 font-medium">
                <span>
                  {isPremium
                    ? t("pendingLimitReachedPremium", { max: maxPendingItems })
                    : t("pendingLimitReachedFree", { max: maxPendingItems })}
                </span>
                {!isPremium && (
                  <button
                    type="button"
                    onClick={openUpgradeModal}
                    className="underline font-semibold hover:opacity-90 cursor-pointer"
                  >
                    {t("upgradeLimitCta")}
                  </button>
                )}
              </span>
            ) : (
              <span>{t("quickAddHint")}</span>
            )}
            <span className="tabular-nums font-mono">
              {pendingItems.length}/{maxPendingItems}
            </span>
          </div>
        </form>

        {(showSearchBar || hasTrackedItems) && (
          <div className="shrink-0 flex flex-wrap items-center gap-2">
            {showSearchBar && (
              <search className="relative flex items-center flex-1 min-w-[160px]">
                <Search
                  size={13}
                  className="absolute left-3 text-neutral-400 pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchAria")}
                  compact
                  className="pl-8 pr-8 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label={t("clearSearchAria")}
                    className="absolute right-2 p-1 rounded text-neutral-400 hover:text-neutral-100 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
              </search>
            )}
            {hasTrackedItems && (
              <button
                type="button"
                onClick={() => setTrackedOnly((prev) => !prev)}
                aria-pressed={isTrackedFilterActive}
                aria-label={t("filterTrackedOnlyAria")}
                className={cn(
                  "inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg border text-tiny font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isTrackedFilterActive
                    ? "border-cyan-500/45 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 text-neutral-300 hover:text-neutral-50",
                )}
              >
                <Clock size={12} aria-hidden="true" />
                <span>{t("filterTrackedOnly")}</span>
              </button>
            )}
          </div>
        )}

        {isLoading && items.length === 0 ? (
          <div className="min-h-40 flex items-center justify-center text-neutral-400 text-xs gap-2 py-8">
            <Loader2
              size={15}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
            <span>{t("loading")}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="min-h-40 flex items-center justify-center px-4 py-8">
            <p className="text-center text-xs text-neutral-400">
              {t("emptyState")}
            </p>
          </div>
        ) : filteredPendingItems.length === 0 &&
          filteredCompletedItems.length === 0 ? (
          <div className="min-h-36 flex flex-col items-center justify-center gap-2 px-4 py-6">
            <p className="text-center text-xs text-neutral-400">
              {isFilteringSearch
                ? t("noSearchResults")
                : t("noTrackedFilterResults")}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setTrackedOnly(false);
              }}
              className={cn(APP_ACTION_SECONDARY, "px-3 py-1 text-tiny")}
            >
              {t("clearSearchBtn")}
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-40 max-h-[min(24rem,52dvh)] flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
            {filteredPendingItems.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-tiny font-semibold text-neutral-400 px-1">
                  {t("pendingSectionTitle", {
                    count: filteredPendingItems.length,
                  })}
                </span>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  modifiers={DND_MODIFIERS}
                  onDragEnd={
                    canReorderPending ? handlePendingDragEnd : undefined
                  }
                >
                  <SortableContext
                    items={pendingItemIds}
                    strategy={verticalListSortingStrategy}
                    disabled={!canReorderPending || isClearingCompleted}
                  >
                    <div className="flex flex-col gap-1.5">
                      {filteredPendingItems.map((item, idx) => (
                        <RewardQueueItemRow
                          key={item.id}
                          item={item}
                          pendingIndex={idx}
                          pendingCount={filteredPendingItems.length}
                          supportsTrackTime={supportsTrackTime}
                          isNextPending={item.id === firstPendingId}
                          isSortable={canReorderPending}
                          reorderDisabledHint={
                            isFiltering
                              ? t(
                                  isFilteringSearch
                                    ? "clearSearchToReorder"
                                    : "clearFilterToReorder",
                                )
                              : undefined
                          }
                          isBusy={isItemBusy(item.id)}
                          isRowDisabled={isClearingCompleted}
                          isEditing={editingId === item.id}
                          isConfirmingDelete={confirmDeleteId === item.id}
                          onStartEdit={handleStartEdit}
                          onCancelEdit={handleCancelEdit}
                          onSaveEdit={handleSaveEdit}
                          onToggleCompleted={handleToggleCompleted}
                          onToggleTrackTime={
                            supportsTrackTime
                              ? handleToggleTrackTime
                              : undefined
                          }
                          onDrillDownFocus={onClose}
                          onMovePending={handleMovePending}
                          onRequestDelete={handleRequestDelete}
                          onCancelDelete={handleCancelDelete}
                          onDelete={handleDelete}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            )}

            {filteredCompletedItems.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => setShowCompleted((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-tiny font-semibold text-neutral-400 hover:text-neutral-200 py-0.5 cursor-pointer rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {effectiveShowCompleted ? (
                      <ChevronDown size={12} aria-hidden="true" />
                    ) : (
                      <ChevronRight size={12} aria-hidden="true" />
                    )}
                    <span>
                      {t("completedSectionTitle", {
                        count: filteredCompletedItems.length,
                      })}
                    </span>
                  </button>

                  {!isFiltering &&
                    (isConfirmingClearCompleted ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isClearingCompleted}
                          onClick={() => void handleClearCompleted()}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-tiny font-semibold transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500"
                        >
                          {t("confirmClearCompletedBtn", {
                            count: completedCount,
                          })}
                        </button>
                        <button
                          type="button"
                          disabled={isClearingCompleted}
                          onClick={() => setIsConfirmingClearCompleted(false)}
                          className="px-2 py-0.5 rounded text-tiny font-semibold text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/8 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                        >
                          {t("cancelClearCompletedBtn")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isClearingCompleted || busyItemIds.size > 0}
                        onClick={handleRequestClearCompleted}
                        className="inline-flex items-center gap-1 text-tiny font-semibold text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50 rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        {isClearingCompleted ? (
                          <Loader2
                            size={11}
                            className="motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 size={11} aria-hidden="true" />
                        )}
                        <span>{t("clearCompletedBtn")}</span>
                      </button>
                    ))}
                </div>
                {effectiveShowCompleted &&
                  filteredCompletedItems.map((item) => (
                    <RewardQueueItemRow
                      key={item.id}
                      item={item}
                      pendingIndex={null}
                      pendingCount={pendingItems.length}
                      supportsTrackTime={supportsTrackTime}
                      isBusy={isItemBusy(item.id)}
                      isRowDisabled={isClearingCompleted}
                      isEditing={editingId === item.id}
                      isConfirmingDelete={confirmDeleteId === item.id}
                      onStartEdit={handleStartEdit}
                      onCancelEdit={handleCancelEdit}
                      onSaveEdit={handleSaveEdit}
                      onToggleCompleted={handleToggleCompleted}
                      onDrillDownFocus={onClose}
                      onMovePending={handleMovePending}
                      onRequestDelete={handleRequestDelete}
                      onCancelDelete={handleCancelDelete}
                      onDelete={handleDelete}
                    />
                  ))}
              </div>
            )}
          </div>
        )}

        {items.length > 0 && (
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-700/70 dark:border-white/10 text-tiny text-neutral-400 font-mono tabular-nums">
            <span>{t("pendingSummary", { count: pendingItems.length })}</span>
            {totalTrackedSeconds > 0 && (
              <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-300 font-semibold">
                <Clock size={11} aria-hidden="true" />
                <span>
                  {t("trackedSummary", {
                    duration: formatDurationMinSec(totalTrackedSeconds),
                  })}
                </span>
              </span>
            )}
            <span>{t("completedSummary", { count: completedCount })}</span>
          </div>
        )}
      </div>

      {trackedDeleteTarget && (
        <LazyConfirmationModal
          isOpen
          onClose={() => {
            if (!isItemBusy(trackedDeleteTarget.id)) {
              setTrackedDeleteTarget(null);
            }
          }}
          onConfirm={() => {
            void handleDelete(trackedDeleteTarget.id);
          }}
          title={t("deleteTrackedModal.title")}
          description={t.rich("deleteTrackedModal.description", {
            title: trackedDeleteTarget.title,
            duration: formatDurationMinSec(
              trackedDeleteTarget.trackedSeconds ?? 0,
            ),
            strong: (chunks) => (
              <strong className="text-neutral-100">{chunks}</strong>
            ),
          })}
          consequence={t("deleteTrackedModal.consequence")}
          confirmText={t("deleteTrackedModal.confirmText")}
          cancelText={t("deleteTrackedModal.cancelText")}
          variant="warning"
          isLoading={isItemBusy(trackedDeleteTarget.id)}
        />
      )}

      {showClearTrackedModal && (
        <LazyConfirmationModal
          isOpen
          onClose={() => {
            if (!isClearingCompleted) {
              setShowClearTrackedModal(false);
            }
          }}
          onConfirm={() => {
            void handleClearCompleted(keepTrackedOnClear);
          }}
          title={t("clearTrackedModal.title")}
          description={t.rich("clearTrackedModal.description", {
            count: trackedCompletedItems.length,
            total: completedCount,
            duration: formatDurationMinSec(trackedCompletedSeconds),
            strong: (chunks) => (
              <strong className="text-neutral-100">{chunks}</strong>
            ),
          })}
          checkboxLabel={t("clearTrackedModal.keepTrackedLabel")}
          checkboxHint={t("clearTrackedModal.keepTrackedHint")}
          checkboxChecked={keepTrackedOnClear}
          onCheckboxChange={setKeepTrackedOnClear}
          confirmText={t("clearTrackedModal.confirmText")}
          cancelText={t("clearTrackedModal.cancelText")}
          variant="warning"
          confirmDisabled={
            keepTrackedOnClear && trackedCompletedItems.length >= completedCount
          }
          isLoading={isClearingCompleted}
        />
      )}
    </BaseModal>
  );
}
