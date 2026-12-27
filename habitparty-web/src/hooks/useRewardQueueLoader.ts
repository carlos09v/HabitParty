"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getRewardQueueAction } from "@/actions/rewardActions";
import { useLatestRef } from "@/hooks/useLatestRef";
import type { RewardQueueItemDTO } from "@/types/reward";
import { awaitPendingQueueReorder } from "@/utils/rewardQueue";

interface UseRewardQueueLoaderOptions {
  isOpen: boolean;
  rewardId: string;
  initialItems?: RewardQueueItemDTO[] | null;
  onRemoteSync?: (
    seed: RewardQueueItemDTO[],
    remoteItems: RewardQueueItemDTO[],
  ) => void;
  onReset?: (seed: RewardQueueItemDTO[]) => void;
}

/**
 * Carregador compartilhado da fila de recompensas (`RewardQueueModal` e `InventoryQueuePickerModal`)
 * com seed imediato, proteção contra race conditions (`cancelled` + `hasLocalMutationRef`) e ref sincronizada.
 */
export function useRewardQueueLoader({
  isOpen,
  rewardId,
  initialItems,
  onRemoteSync,
  onReset,
}: UseRewardQueueLoaderOptions) {
  const [queueItems, setQueueItems] = useState<RewardQueueItemDTO[]>(
    () => initialItems ?? [],
  );
  const [isLoading, setIsLoading] = useState(false);

  const initialItemsRef = useLatestRef(initialItems);
  const onRemoteSyncRef = useLatestRef(onRemoteSync);
  const onResetRef = useLatestRef(onReset);
  const queueItemsRef = useRef<RewardQueueItemDTO[]>(initialItems ?? []);
  const hasLocalMutationRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const seed = initialItemsRef.current ?? [];
    hasLocalMutationRef.current = false;
    queueItemsRef.current = seed;
    setQueueItems(seed);
    onResetRef.current?.(seed);

    let cancelled = false;
    setIsLoading(true);
    void awaitPendingQueueReorder(rewardId)
      .then(() => {
        if (cancelled || hasLocalMutationRef.current) return null;
        return getRewardQueueAction(rewardId);
      })
      .then((res) => {
        if (!res || cancelled || hasLocalMutationRef.current) return;
        if (res.success && res.data) {
          queueItemsRef.current = res.data;
          setQueueItems(res.data);
          onRemoteSyncRef.current?.(seed, res.data);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, rewardId, initialItemsRef, onRemoteSyncRef, onResetRef]);

  const getQueueItems = useCallback(() => queueItemsRef.current, []);

  const updateQueueItems = useCallback(
    (updater: (prev: RewardQueueItemDTO[]) => RewardQueueItemDTO[]) => {
      const next = updater(queueItemsRef.current);
      queueItemsRef.current = next;
      setQueueItems(next);
      return next;
    },
    [],
  );

  const markLocalMutation = useCallback(() => {
    hasLocalMutationRef.current = true;
  }, []);

  return {
    queueItems,
    isLoading,
    getQueueItems,
    updateQueueItems,
    markLocalMutation,
  };
}
