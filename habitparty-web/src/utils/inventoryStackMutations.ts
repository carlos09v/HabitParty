import type {
  InventoryItem,
  InventoryItemResponseDTO,
  InventoryItemType,
  MysteryBoxOpenResult,
} from "@/types/inventory";
import type {
  PackageLevel,
  RewardQueueItemDTO,
  RewardType,
} from "@/types/reward";
import { getPrimaryInventoryItemId } from "@/utils/inventoryHelpers";
import {
  type BuiltInDropDescriptionResolver,
  buildInventoryStackKey,
  resolveOpenedMysteryBoxMetadata,
} from "@/utils/inventoryMapper";
import { getRewardQueueGroupKey } from "@/utils/rewardGrouping";
import {
  BACKEND_TO_UI_PACKAGE,
  BACKEND_TO_UI_REWARD_TYPE,
  toRewardTypeMessageKey,
  UI_TO_BACKEND_PACKAGE,
  UI_TO_BACKEND_REWARD_TYPE,
} from "@/utils/rewardMapper";

export function getInventoryInFlightKey(
  item: Pick<InventoryItem, "id" | "stackKey">,
): string {
  return item.stackKey ?? item.id;
}

export function sortStacksByOrderIndex(
  stacks: InventoryItem[],
): InventoryItem[] {
  return [...stacks].sort(
    (a, b) =>
      (a.orderIndex ?? Number.MAX_SAFE_INTEGER) -
      (b.orderIndex ?? Number.MAX_SAFE_INTEGER),
  );
}

export function isSameInventoryStackTarget(
  candidate: InventoryItem,
  target: {
    status: InventoryItem["status"];
    rewardId: string;
    type: RewardType;
    packageLevel?: PackageLevel;
    normalizedTitle: string;
    remainingSeconds?: number | null;
    selectedQueueItemId?: string | null;
  },
): boolean {
  return (
    candidate.status === target.status &&
    candidate.reward.id === target.rewardId &&
    candidate.reward.type === target.type &&
    (candidate.reward.packageLevel ?? "Nenhum") ===
      (target.packageLevel ?? "Nenhum") &&
    candidate.reward.title.trim().toLowerCase() === target.normalizedTitle &&
    (candidate.remainingSeconds ?? null) ===
      (target.remainingSeconds ?? null) &&
    (candidate.selectedQueueItemId ?? null) ===
      (target.selectedQueueItemId ?? null)
  );
}

export function removePhysicalItemFromStack(
  items: InventoryItem[],
  groupId: string,
  physicalItemId?: string,
): InventoryItem[] {
  return items
    .map((item) => {
      const matchesGroup =
        item.id === groupId ||
        (physicalItemId ? item.itemIds?.includes(physicalItemId) : false);
      if (!matchesGroup) return item;

      const nextQty = item.quantity - 1;
      if (nextQty <= 0) {
        return { ...item, quantity: 0 };
      }

      const hasList = Boolean(item.itemIds && item.itemIds.length > 1);
      let nextIds = item.itemIds;
      let nextOrderIndexes = item.itemOrderIndexes;
      if (hasList && item.itemIds) {
        const removeIdx = physicalItemId
          ? item.itemIds.indexOf(physicalItemId)
          : -1;
        const targetIdx = removeIdx >= 0 ? removeIdx : 0;
        nextIds = item.itemIds.filter((_, idx) => idx !== targetIdx);
        if (item.itemOrderIndexes) {
          nextOrderIndexes = item.itemOrderIndexes.filter(
            (_, idx) => idx !== targetIdx,
          );
        }
      }

      const nextPrimaryId = nextIds?.[0] || item.id;
      return {
        ...item,
        id: nextPrimaryId,
        inventoryItemId: nextPrimaryId,
        orderIndex: nextOrderIndexes?.[0] ?? item.orderIndex,
        itemIds: nextIds,
        itemOrderIndexes: nextOrderIndexes,
        quantity: nextQty,
      };
    })
    .filter((item) => item.quantity > 0);
}

export function upsertPhysicalItemIntoStacks(
  items: InventoryItem[],
  sourceItem: InventoryItem,
  physicalItemId: string,
  physicalOrderIndex: number,
  targetStatus: "AVAILABLE" | "IN_FOCUS",
): InventoryItem[] {
  const stackTarget = {
    status: targetStatus,
    rewardId: sourceItem.reward.id,
    type: sourceItem.reward.type,
    packageLevel: sourceItem.reward.packageLevel,
    normalizedTitle: sourceItem.reward.title.trim().toLowerCase(),
    remainingSeconds: sourceItem.remainingSeconds,
    selectedQueueItemId: sourceItem.selectedQueueItemId ?? null,
  };

  const existingTargetStack = items.find((i) =>
    isSameInventoryStackTarget(i, stackTarget),
  );

  if (existingTargetStack) {
    return sortStacksByOrderIndex(
      items.map((i) =>
        i.id === existingTargetStack.id
          ? {
              ...i,
              quantity: i.quantity + 1,
              orderIndex: Math.min(
                i.orderIndex ?? physicalOrderIndex,
                physicalOrderIndex,
              ),
              itemIds: [...(i.itemIds ?? [i.id]), physicalItemId],
              itemOrderIndexes: [
                ...(i.itemOrderIndexes ?? [i.orderIndex ?? 0]),
                physicalOrderIndex,
              ],
            }
          : i,
      ),
    );
  }

  const nextStackKey = buildInventoryStackKey({
    rewardId: sourceItem.reward.id,
    rawType: UI_TO_BACKEND_REWARD_TYPE[sourceItem.reward.type] || "SINGLE_USE",
    packageKey:
      UI_TO_BACKEND_PACKAGE[sourceItem.reward.packageLevel || "Nenhum"] ||
      "NONE",
    title: sourceItem.reward.title,
    status: targetStatus,
    remainingSeconds: sourceItem.remainingSeconds,
    selectedQueueItemId: sourceItem.selectedQueueItemId,
  });

  return sortStacksByOrderIndex([
    ...items,
    {
      ...sourceItem,
      id: physicalItemId,
      stackKey: nextStackKey,
      inventoryItemId: physicalItemId,
      orderIndex: physicalOrderIndex,
      itemIds: [physicalItemId],
      itemOrderIndexes: [physicalOrderIndex],
      quantity: 1,
      status: targetStatus,
    },
  ]);
}

/**
 * Propaga a fila atualizada para todas as pilhas do inventário que pertencem
 * à mesma recompensa ou ao mesmo grupo de pacotes (ex.: variantes de 30m e 60m).
 */
export function syncQueueItemsAcrossInventoryStacks(
  items: InventoryItem[],
  targetRewardId: string | undefined | null,
  latestQueue: RewardQueueItemDTO[],
): InventoryItem[] {
  if (!targetRewardId) return items;
  const sourceStack = items.find(
    (stack) => (stack.rewardId || stack.reward.id) === targetRewardId,
  );
  const targetGroupKey = sourceStack
    ? getRewardQueueGroupKey(sourceStack.reward)
    : null;

  return items.map((stack) => {
    const stackRewardId = stack.rewardId || stack.reward.id;
    const isSameGroup =
      stackRewardId === targetRewardId ||
      (targetGroupKey !== null &&
        getRewardQueueGroupKey(stack.reward) === targetGroupKey);
    return isSameGroup
      ? { ...stack, reward: { ...stack.reward, queueItems: latestQueue } }
      : stack;
  });
}

/**
 * Atualiza otimisticamente o vínculo da fila em uma unidade física específica,
 * separando-a caso a pilha original possua `quantity > 1` (ou mesclando em pilha equivalente).
 */
export function applyQueueSelectionToInventoryStacks(
  items: InventoryItem[],
  updatedDto: InventoryItemResponseDTO,
  latestQueue: RewardQueueItemDTO[],
): InventoryItem[] {
  const physicalItemId = updatedDto.inventoryItemId;
  const targetRewardId = updatedDto.rewardId;

  const syncedQueueItems = syncQueueItemsAcrossInventoryStacks(
    items,
    targetRewardId,
    latestQueue,
  );

  if (!physicalItemId) {
    return syncedQueueItems;
  }

  const sourceStack = syncedQueueItems.find(
    (stack) =>
      stack.id === physicalItemId ||
      stack.inventoryItemId === physicalItemId ||
      Boolean(stack.itemIds?.includes(physicalItemId)),
  );
  if (!sourceStack) {
    return syncedQueueItems;
  }

  const physicalIdx = sourceStack.itemIds?.indexOf(physicalItemId) ?? 0;
  const physicalOrderIndex =
    sourceStack.itemOrderIndexes?.[physicalIdx >= 0 ? physicalIdx : 0] ??
    sourceStack.orderIndex ??
    0;

  const decremented = removePhysicalItemFromStack(
    syncedQueueItems,
    sourceStack.id,
    physicalItemId,
  );

  const updatedSource: InventoryItem = {
    ...sourceStack,
    selectedQueueItemId: updatedDto.selectedQueueItemId ?? null,
    selectedQueueTitle: updatedDto.selectedQueueTitle ?? null,
    selectedQueueUrl: updatedDto.selectedQueueUrl ?? null,
  };

  return upsertPhysicalItemIntoStacks(
    decremented,
    updatedSource,
    physicalItemId,
    physicalOrderIndex,
    sourceStack.status === "IN_FOCUS" ? "IN_FOCUS" : "AVAILABLE",
  );
}

export function movePhysicalItemToStatus(
  items: InventoryItem[],
  groupId: string,
  physicalItemId: string,
  targetStatus: "AVAILABLE" | "IN_FOCUS",
): InventoryItem[] {
  const currentStack = items.find(
    (i) => i.id === groupId || i.itemIds?.includes(physicalItemId),
  );
  if (!currentStack) return items;

  const physicalIdx = currentStack.itemIds?.indexOf(physicalItemId) ?? 0;
  const physicalOrderIndex =
    currentStack.itemOrderIndexes?.[physicalIdx >= 0 ? physicalIdx : 0] ??
    currentStack.orderIndex ??
    0;

  const decremented = removePhysicalItemFromStack(
    items,
    currentStack.id,
    physicalItemId,
  );
  return upsertPhysicalItemIntoStacks(
    decremented,
    currentStack,
    physicalItemId,
    physicalOrderIndex,
    targetStatus,
  );
}

export function restorePhysicalItemToAvailable(
  items: InventoryItem[],
  sourceItem: InventoryItem,
  physicalItemId: string,
  physicalOrderIndex: number,
): InventoryItem[] {
  if (
    items.some(
      (i) => i.id === physicalItemId || i.itemIds?.includes(physicalItemId),
    )
  ) {
    return items;
  }
  return upsertPhysicalItemIntoStacks(
    items,
    sourceItem,
    physicalItemId,
    physicalOrderIndex,
    "AVAILABLE",
  );
}

/**
 * Sincroniza o estado `completed` de um item específico da fila em todas as pilhas
 * do inventário que carregam a cópia da lista da recompensa.
 */
export function updateQueueItemCompletedInStacks(
  items: InventoryItem[],
  queueItemId: string,
  completed: boolean,
): InventoryItem[] {
  if (!queueItemId) return items;
  return items.map((stack) => {
    const queueItems = stack.reward.queueItems;
    if (!queueItems || !queueItems.some((q) => q.id === queueItemId)) {
      return stack;
    }
    return {
      ...stack,
      reward: {
        ...stack.reward,
        queueItems: queueItems.map((q) =>
          q.id === queueItemId ? { ...q, completed } : q,
        ),
      },
    };
  });
}

export function resolveCouponTimerConflict(
  item: InventoryItem,
  activeTimerItemId: string | null,
  isTimerBusy: boolean,
): {
  chosenId: string;
  isBlockedByActiveTimer: boolean;
  isLoadedIdle: boolean;
} {
  const candidateIds = item.itemIds?.length
    ? item.itemIds
    : [getPrimaryInventoryItemId(item)];
  const idleId = candidateIds.find((id) => id !== activeTimerItemId);
  const chosenId = idleId || candidateIds[0];
  const matchesActiveTimer = Boolean(
    activeTimerItemId && chosenId === activeTimerItemId,
  );
  return {
    chosenId,
    isBlockedByActiveTimer: matchesActiveTimer && isTimerBusy,
    isLoadedIdle: matchesActiveTimer && !isTimerBusy,
  };
}

export function findLiveMysteryBoxStack(
  items: InventoryItem[],
  openingBox: InventoryItem,
): InventoryItem | undefined {
  return items.find(
    (i) =>
      toRewardTypeMessageKey(i.reward.type) === "MysteryBox" &&
      ((openingBox.stackKey && i.stackKey === openingBox.stackKey) ||
        i.id === openingBox.id),
  );
}

/**
 * Constrói o `InventoryItem` ganho na abertura de uma Caixa Misteriosa e retorna
 * o mutador puro de pilhas para substituir 1 caixa consumida pelo prêmio ganho.
 */
export function buildOpenedMysteryBoxTransition(params: {
  result: MysteryBoxOpenResult;
  sourceBox: InventoryItem | null;
  consumedBoxItemId?: string;
  getDropDescription: BuiltInDropDescriptionResolver;
}): {
  wonItem: InventoryItem;
  applyToStacks: (prev: InventoryItem[]) => InventoryItem[];
} | null {
  const { result, sourceBox, consumedBoxItemId, getDropDescription } = params;
  const openedId = result.inventoryItemId;
  if (!openedId && !sourceBox) return null;

  const targetGroupId = sourceBox?.id || openedId || "";
  const targetStackKey = sourceBox?.stackKey;
  const resolvedConsumedBoxId =
    consumedBoxItemId ||
    (sourceBox ? getPrimaryInventoryItemId(sourceBox) : undefined) ||
    openedId;

  const rawType: InventoryItemType =
    result.rewardType === "TIME_BASED" ||
    result.rewardType === "SINGLE_USE" ||
    result.rewardType === "MISTERY_BOX"
      ? result.rewardType
      : typeof result.remainingMinutes === "number" &&
          result.remainingMinutes > 0
        ? "TIME_BASED"
        : "SINGLE_USE";
  const mappedType = BACKEND_TO_UI_REWARD_TYPE[rawType] || "SingleUse";
  const mappedTypeKey = toRewardTypeMessageKey(mappedType);
  const mappedPkg = result.rewardPackageLevel
    ? BACKEND_TO_UI_PACKAGE[result.rewardPackageLevel]
    : sourceBox?.reward.packageLevel;
  const resolvedRemainingSeconds =
    mappedTypeKey === "TimeBased"
      ? typeof result.remainingSeconds === "number"
        ? result.remainingSeconds
        : typeof result.remainingMinutes === "number" &&
            result.remainingMinutes > 0
          ? result.remainingMinutes * 60
          : undefined
      : undefined;
  const prizeTitle = result.rewardName || sourceBox?.reward.title || "";
  const prizeIcon = result.rewardIcon || "gift";
  const prizeRewardId =
    result.rewardId || sourceBox?.reward.id || openedId || "";
  const physicalPrizeId =
    openedId || resolvedConsumedBoxId || `won-${Date.now()}`;

  const openedMeta = resolveOpenedMysteryBoxMetadata({
    prizeName: prizeTitle,
    sourceBoxReward: sourceBox?.reward,
    getDropDescription,
  });

  const prizeStackKey = buildInventoryStackKey({
    rewardId: prizeRewardId,
    rawType,
    packageKey:
      result.rewardPackageLevel ||
      UI_TO_BACKEND_PACKAGE[mappedPkg || "Nenhum"] ||
      "NONE",
    title: prizeTitle,
    status: "AVAILABLE",
    remainingSeconds: resolvedRemainingSeconds,
  });

  const wonItem: InventoryItem = {
    id: physicalPrizeId,
    stackKey: prizeStackKey,
    itemIds: [physicalPrizeId],
    itemOrderIndexes: [
      sourceBox?.itemOrderIndexes?.[0] ?? sourceBox?.orderIndex ?? 0,
    ],
    inventoryItemId: physicalPrizeId,
    rewardId: prizeRewardId,
    orderIndex: sourceBox?.itemOrderIndexes?.[0] ?? sourceBox?.orderIndex ?? 0,
    status: "AVAILABLE",
    quantity: 1,
    supportsQueue: false,
    remainingSeconds: resolvedRemainingSeconds,
    reward: {
      id: prizeRewardId,
      title: prizeTitle,
      description: openedMeta.description,
      type: mappedType,
      category: openedMeta.category,
      price: result.rewardPrice ?? sourceBox?.reward.price ?? 0,
      baseDurationMinutes:
        mappedTypeKey !== "TimeBased"
          ? undefined
          : typeof result.remainingMinutes === "number" &&
              result.remainingMinutes > 0
            ? result.remainingMinutes
            : resolvedRemainingSeconds !== undefined
              ? Math.max(1, Math.ceil(resolvedRemainingSeconds / 60))
              : undefined,
      icon: prizeIcon,
      packageLevel: mappedPkg,
    },
  };

  const applyToStacks = (prev: InventoryItem[]): InventoryItem[] => {
    const sourceBoxIndex = prev.findIndex(
      (i) =>
        (resolvedConsumedBoxId
          ? i.itemIds?.includes(resolvedConsumedBoxId) ||
            i.inventoryItemId === resolvedConsumedBoxId
          : false) ||
        (targetStackKey ? i.stackKey === targetStackKey : false) ||
        i.id === targetGroupId,
    );
    const sourceStackBefore =
      sourceBoxIndex >= 0 ? prev[sourceBoxIndex] : sourceBox;
    const consumedIdx =
      resolvedConsumedBoxId && sourceStackBefore?.itemIds
        ? sourceStackBefore.itemIds.indexOf(resolvedConsumedBoxId)
        : -1;
    const consumedOrderIndex =
      (consumedIdx >= 0
        ? sourceStackBefore?.itemOrderIndexes?.[consumedIdx]
        : sourceStackBefore?.itemOrderIndexes?.[0]) ??
      sourceStackBefore?.orderIndex ??
      0;

    const matchedGroupId = sourceStackBefore?.id ?? targetGroupId;
    const withoutOpenedBox = removePhysicalItemFromStack(
      prev,
      matchedGroupId,
      resolvedConsumedBoxId,
    );

    const prizeStackTarget = {
      status: "AVAILABLE" as const,
      rewardId: prizeRewardId,
      type: mappedType,
      packageLevel: mappedPkg,
      normalizedTitle: prizeTitle.trim().toLowerCase(),
      remainingSeconds: resolvedRemainingSeconds,
    };
    const existingStackIdx = withoutOpenedBox.findIndex((i) =>
      isSameInventoryStackTarget(i, prizeStackTarget),
    );

    if (existingStackIdx >= 0) {
      return sortStacksByOrderIndex(
        withoutOpenedBox.map((i, idx) =>
          idx === existingStackIdx
            ? {
                ...i,
                quantity: i.quantity + 1,
                orderIndex: Math.min(
                  i.orderIndex ?? consumedOrderIndex,
                  consumedOrderIndex,
                ),
                itemIds: [...(i.itemIds ?? [i.id]), physicalPrizeId],
                itemOrderIndexes: [
                  ...(i.itemOrderIndexes ?? [i.orderIndex ?? 0]),
                  consumedOrderIndex,
                ],
              }
            : i,
        ),
      );
    }

    const newPrizeItem: InventoryItem = {
      ...wonItem,
      orderIndex: consumedOrderIndex,
      itemOrderIndexes: [consumedOrderIndex],
    };

    return sortStacksByOrderIndex([...withoutOpenedBox, newPrizeItem]);
  };

  return { wonItem, applyToStacks };
}
