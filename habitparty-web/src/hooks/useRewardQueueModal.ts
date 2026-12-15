"use client";

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useState,
} from "react";
import type {
  Reward,
  RewardGroupContext,
  RewardQueueItemDTO,
} from "@/types/reward";
import { groupRewardsForShowcase, isDebtReward } from "@/utils/rewardGrouping";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

export interface RewardQueueModalTarget {
  rewardId: string;
  rewardIds: Set<string>;
  title: string;
  supportsTrackTime: boolean;
  initialItems: RewardQueueItemDTO[];
}

interface UseRewardQueueModalParams {
  setRewards: Dispatch<SetStateAction<Reward[]>>;
}

export function useRewardQueueModal({ setRewards }: UseRewardQueueModalParams) {
  const [queueModalTarget, setQueueModalTarget] =
    useState<RewardQueueModalTarget | null>(null);

  const handleOpenQueueModal = useCallback(
    (reward: Reward, groupContext?: RewardGroupContext) => {
      if (isDebtReward(reward)) return;
      const variantIds = groupContext?.variants?.length
        ? groupContext.variants.map((v) => v.id)
        : [reward.id];
      const mergedItems =
        reward.queueItems ??
        groupContext?.variants.find((v) => v.queueItems?.length)?.queueItems ??
        [];
      setQueueModalTarget({
        rewardId: reward.id,
        rewardIds: new Set(variantIds),
        title: groupContext?.displayTitle || reward.title,
        supportsTrackTime: toRewardTypeMessageKey(reward.type) === "TimeBased",
        initialItems: mergedItems,
      });
    },
    [],
  );

  const closeQueueModal = useCallback(() => {
    setQueueModalTarget(null);
  }, []);

  const handleQueueChanged = useCallback(
    (targetRewardId: string, nextItems: RewardQueueItemDTO[]) => {
      setRewards((prev) => {
        const affectedEntries = groupRewardsForShowcase(prev);
        const matchingGroup = affectedEntries.find((entry) =>
          entry.variants.some((v) => v.id === targetRewardId),
        );
        const groupVariantIds = new Set(
          matchingGroup
            ? matchingGroup.variants.map((v) => v.id)
            : [targetRewardId],
        );
        return prev.map((item) =>
          groupVariantIds.has(item.id)
            ? { ...item, queueItems: nextItems }
            : item,
        );
      });
      setQueueModalTarget((prev) =>
        prev ? { ...prev, initialItems: nextItems } : null,
      );
    },
    [setRewards],
  );

  return {
    queueModalTarget,
    handleOpenQueueModal,
    closeQueueModal,
    handleQueueChanged,
  };
}
