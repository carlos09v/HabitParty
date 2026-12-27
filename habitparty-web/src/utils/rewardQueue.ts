import type { RewardQueueItemDTO } from "@/types/reward";
import { normalizeSafeExternalUrl } from "@/utils/url";

export const REWARD_QUEUE_LIMITS = {
  MAX_TITLE_LENGTH: 120,
  MAX_URL_LENGTH: 500,
  MAX_PENDING_FREE: 25,
  MAX_PENDING_PREMIUM: 50,
} as const;

export function validateQueueItemUrl(
  rawUrl: string,
): { ok: true; url: string | null } | { ok: false } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, url: null };
  }
  const normalizedUrl = normalizeSafeExternalUrl(trimmed);
  if (
    !normalizedUrl ||
    normalizedUrl.length > REWARD_QUEUE_LIMITS.MAX_URL_LENGTH
  ) {
    return { ok: false };
  }
  return { ok: true, url: normalizedUrl };
}

export function getMaxPendingQueueItems(isPremium: boolean): number {
  return isPremium
    ? REWARD_QUEUE_LIMITS.MAX_PENDING_PREMIUM
    : REWARD_QUEUE_LIMITS.MAX_PENDING_FREE;
}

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

export interface CatalogQueueSummary {
  queueSummary: PartitionedQueueItems | null;
  queueTotalCount: number;
  queuePendingCount: number;
  nextPendingQueueItem: RewardQueueItemDTO | null;
  showQueueStrip: boolean;
}

export function summarizeCatalogQueue(params: {
  isDebtCategory: boolean;
  queueItems?: readonly RewardQueueItemDTO[] | null;
  hasOpenQueue: boolean;
  selectedQueueTitle?: string | null;
  hasSelectQueueItem: boolean;
  hasQueueItems?: boolean;
}): CatalogQueueSummary {
  const {
    isDebtCategory,
    queueItems,
    hasOpenQueue,
    selectedQueueTitle,
    hasSelectQueueItem,
    hasQueueItems,
  } = params;
  const queueTotalCount = queueItems?.length ?? 0;
  const queueSummary =
    !isDebtCategory && queueTotalCount > 0
      ? partitionQueueItems(queueItems)
      : null;
  const queuePendingCount = queueSummary?.pending.length ?? 0;
  const nextPendingQueueItem = hasOpenQueue
    ? (queueSummary?.nextPending ?? null)
    : null;
  const showQueueStrip = Boolean(
    selectedQueueTitle ||
      (hasSelectQueueItem && (hasQueueItems ?? queueTotalCount > 0)),
  );
  return {
    queueSummary,
    queueTotalCount,
    queuePendingCount,
    nextPendingQueueItem,
    showQueueStrip,
  };
}

const pendingQueueReorders = new Map<string, Promise<unknown>>();

export function registerPendingQueueReorder(
  rewardId: string,
  promise: Promise<unknown>,
): void {
  const tracked = promise
    .catch(() => undefined)
    .finally(() => {
      if (pendingQueueReorders.get(rewardId) === tracked) {
        pendingQueueReorders.delete(rewardId);
      }
    });
  pendingQueueReorders.set(rewardId, tracked);
}

export async function awaitPendingQueueReorder(
  rewardId: string,
): Promise<void> {
  const pending = pendingQueueReorders.get(rewardId);
  if (pending) {
    await pending;
  }
}

const QUEUE_TRACK_TIME_STORAGE_PREFIX = "habitparty:reward-queue-track-time:";

export function getRememberedQueueTrackTime(rewardId: string): boolean {
  if (typeof window === "undefined" || !rewardId) return false;
  try {
    return (
      window.localStorage.getItem(
        `${QUEUE_TRACK_TIME_STORAGE_PREFIX}${rewardId}`,
      ) === "1"
    );
  } catch {
    return false;
  }
}

export function setRememberedQueueTrackTime(
  rewardId: string,
  value: boolean,
): void {
  if (typeof window === "undefined" || !rewardId) return;
  try {
    const key = `${QUEUE_TRACK_TIME_STORAGE_PREFIX}${rewardId}`;
    if (value) {
      window.localStorage.setItem(key, "1");
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
