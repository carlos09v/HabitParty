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
import { getRewardQueueGroupKey, isDebtReward } from "@/utils/rewardGrouping";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

export interface RewardQueueModalTarget {
  rewardId: string;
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
      const mergedItems =
        reward.queueItems ??
        groupContext?.variants.find((v) => v.queueItems?.length)?.queueItems ??
        [];
      setQueueModalTarget({
        rewardId: reward.id,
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
        const targetReward = prev.find((item) => item.id === targetRewardId);
        const targetGroupKey = targetReward
          ? getRewardQueueGroupKey(targetReward)
          : null;
        return prev.map((item) =>
          item.id === targetRewardId ||
          (targetGroupKey !== null &&
            getRewardQueueGroupKey(item) === targetGroupKey)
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
