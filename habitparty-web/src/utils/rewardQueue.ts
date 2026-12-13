import type { RewardQueueItemDTO } from "@/types/reward";

export const REWARD_QUEUE_LIMITS = {
  MAX_TITLE_LENGTH: 120,
  MAX_URL_LENGTH: 500,
  MAX_ITEMS_PER_GROUP: 50,
} as const;

export interface PartitionedQueueItems {
  pending: RewardQueueItemDTO[];
  completed: RewardQueueItemDTO[];
  nextPending: RewardQueueItemDTO | null;
}

export function getNextPendingQueueItem(
  items?: readonly RewardQueueItemDTO[] | null,
): RewardQueueItemDTO | null {
  if (!items || items.length === 0) return null;
  return items.find((item) => !item.completed) ?? null;
}

export function partitionQueueItems(
  items?: readonly RewardQueueItemDTO[] | null,
): PartitionedQueueItems {
  const pending: RewardQueueItemDTO[] = [];
  const completed: RewardQueueItemDTO[] = [];
  if (items) {
    for (const item of items) {
      if (item.completed) {
        completed.push(item);
      } else {
        pending.push(item);
      }
    }
  }
  return {
    pending,
    completed,
    nextPending: pending[0] ?? null,
  };
}
