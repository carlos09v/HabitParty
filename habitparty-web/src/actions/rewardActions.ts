"use server";

import { updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { getTranslations } from "next-intl/server";
import { actionApi } from "@/api/server";
import type {
  CreateRewardDTO,
  DebtPaymentResponseDTO,
  PayDebtPartialDTO,
  RewardQueueItemDTO,
  RewardResponseDTO,
  UpdateRewardDTO,
  UpdateRewardGroupDTO,
  UpdateRewardOrderDTO,
} from "@/types/reward";
import { invalidateRewardDomainTags } from "./cacheInvalidation";
import { type ActionState, getErrorMessage } from "./types";

export async function createReward(
  payload: CreateRewardDTO,
): Promise<ActionState<RewardResponseDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.POST("/rewards", {
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("createFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:Create]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function createRewardsBatch(
  payloads: CreateRewardDTO[],
): Promise<
  ActionState<{ created: RewardResponseDTO[]; partialError?: string }>
> {
  const t = await getTranslations("rewards.actions");
  if (payloads.length === 0) {
    return { success: false, error: t("createFailed") };
  }

  const created: RewardResponseDTO[] = [];
  let partialError: string | undefined;

  try {
    // Criação sequencial no servidor garante orderIndex previsível em um único round-trip
    for (const payload of payloads) {
      const { data, error } = await actionApi.POST("/rewards", {
        body: payload,
      });

      if (error || !data) {
        partialError = getErrorMessage(error, t("createFailed"));
        break;
      }

      created.push(data);
    }
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:CreateBatch]", err);
    partialError = t("communicationError");
  }

  if (created.length > 0) {
    invalidateRewardDomainTags();
    return {
      success: true,
      data: { created, partialError },
    };
  }

  return {
    success: false,
    error: partialError || t("createFailed"),
  };
}

export async function updateReward(
  rewardId: string,
  payload: UpdateRewardDTO,
): Promise<ActionState<RewardResponseDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.PUT("/rewards/{rewardId}", {
      params: { path: { rewardId } },
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:Update]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function checkRewardHasHistory(
  rewardId: string,
): Promise<ActionState<boolean>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.GET(
      "/rewards/{rewardId}/has-history",
      {
        params: { path: { rewardId } },
        cache: "no-store",
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("checkRewardHistoryFailed")),
      };
    }

    return { success: true, data: Boolean(data?.hasHistory) };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:CheckHasHistory]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function deleteReward(
  rewardId: string,
  deleteHistory = false,
): Promise<ActionState> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.DELETE("/rewards/{id}", {
      params: { path: { id: rewardId }, query: { deleteHistory } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteFailed")),
      };
    }

    invalidateRewardDomainTags();
    if (deleteHistory) {
      updateTag("transactions");
      updateTag("retrospective");
      updateTag("showcase");
    }
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:Delete]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function reorderRewards(
  updates: UpdateRewardOrderDTO[],
): Promise<ActionState> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.PUT("/rewards/reorder", {
      body: updates,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("reorderFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:Reorder]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function redeemReward(rewardId: string): Promise<ActionState> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.POST("/rewards/{rewardId}/redeem", {
      params: {
        path: { rewardId },
      },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("redeemFailed")),
      };
    }

    invalidateRewardDomainTags(true);
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:Redeem]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function payDebtPartial(
  rewardId: string,
  amountOrPayload: number | PayDebtPartialDTO,
): Promise<ActionState<DebtPaymentResponseDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const body: PayDebtPartialDTO =
      typeof amountOrPayload === "number"
        ? { amount: amountOrPayload }
        : amountOrPayload;

    const { data, error } = await actionApi.POST(
      "/rewards/{rewardId}/debt-payment",
      {
        params: {
          path: { rewardId },
        },
        body,
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("payDebtPartialFailed")),
      };
    }

    invalidateRewardDomainTags({ includeUserAndTransactions: true });
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:PayDebtPartial]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Invalida explicitamente a tag de recompensas (ex.: quando uma quitação encontra saldo atualizado após virada de dia).
 */
export async function revalidateRewardsCacheAction(options?: {
  includeInventory?: boolean;
}): Promise<ActionState<void>> {
  updateTag("rewards");
  if (options?.includeInventory) {
    updateTag("inventory");
  }
  return { success: true, data: undefined };
}

export async function saveRewardGroup(
  payload: UpdateRewardGroupDTO,
): Promise<ActionState<RewardResponseDTO[]>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.PUT("/rewards/group", {
      body: payload,
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:SaveGroup]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function checkRewardGroupHasHistory(
  rewardIds: string[],
): Promise<ActionState<boolean>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.GET("/rewards/group/has-history", {
      params: { query: { ids: rewardIds.join(",") } },
      cache: "no-store",
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("checkRewardHistoryFailed")),
      };
    }

    return { success: true, data: Boolean(data?.hasHistory) };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:CheckGroupHasHistory]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function deleteRewardGroup(
  rewardIds: string[],
  deleteHistory = false,
): Promise<ActionState> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.DELETE("/rewards/group", {
      params: { query: { ids: rewardIds.join(","), deleteHistory } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteFailed")),
      };
    }

    invalidateRewardDomainTags();
    if (deleteHistory) {
      updateTag("transactions");
      updateTag("retrospective");
      updateTag("showcase");
    }
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:DeleteGroup]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function getRewardQueueAction(
  rewardId: string,
): Promise<ActionState<RewardQueueItemDTO[]>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.GET("/rewards/{rewardId}/queue", {
      params: { path: { rewardId } },
      cache: "no-store",
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueLoadFailed")),
      };
    }

    return { success: true, data: data ?? [] };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:GetQueue]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function addRewardQueueItemAction(
  rewardId: string,
  title: string,
  url?: string | null,
  options?: { skipInvalidation?: boolean; trackTime?: boolean },
): Promise<ActionState<RewardQueueItemDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.POST("/rewards/{rewardId}/queue", {
      params: { path: { rewardId } },
      body: {
        title,
        url: url ?? null,
        trackTime: Boolean(options?.trackTime),
      },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueSaveFailed")),
      };
    }

    if (!options?.skipInvalidation) {
      invalidateRewardDomainTags({ includeInventory: true });
    }
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:AddQueueItem]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function addRewardQueueItemsBatchAction(
  rewardId: string,
  items: Array<{ title: string; url?: string | null; trackTime?: boolean }>,
): Promise<
  ActionState<{ created: RewardQueueItemDTO[]; failedCount: number }>
> {
  const t = await getTranslations("rewards.actions");
  if (!rewardId || items.length === 0) {
    return { success: true, data: { created: [], failedCount: 0 } };
  }

  const created: RewardQueueItemDTO[] = [];
  let failedCount = 0;

  try {
    for (const draft of items) {
      const { data, error } = await actionApi.POST(
        "/rewards/{rewardId}/queue",
        {
          params: { path: { rewardId } },
          body: {
            title: draft.title,
            url: draft.url ?? null,
            trackTime: Boolean(draft.trackTime),
          },
        },
      );
      if (error || !data) {
        failedCount += 1;
      } else {
        created.push(data);
      }
    }
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:AddQueueItemsBatch]", err);
    failedCount += Math.max(1, items.length - created.length - failedCount);
  }

  if (created.length > 0) {
    invalidateRewardDomainTags({ includeInventory: true });
    return { success: true, data: { created, failedCount } };
  }

  return {
    success: false,
    error: t("queueSaveFailed"),
  };
}

export async function updateRewardQueueItemAction(
  queueItemId: string,
  payload: {
    title?: string;
    url?: string | null;
    completed?: boolean;
    trackTime?: boolean;
  },
): Promise<ActionState<RewardQueueItemDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.PATCH(
      "/rewards/queue/{queueItemId}",
      {
        params: { path: { queueItemId } },
        body: payload,
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueSaveFailed")),
      };
    }

    invalidateRewardDomainTags({ includeInventory: true });
    if (payload.title !== undefined) {
      updateTag("focus-records");
    }
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:UpdateQueueItem]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function deleteRewardQueueItemAction(
  queueItemId: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.DELETE("/rewards/queue/{queueItemId}", {
      params: { path: { queueItemId } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueDeleteFailed")),
      };
    }

    invalidateRewardDomainTags({ includeInventory: true });
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:DeleteQueueItem]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function reorderRewardQueueAction(
  rewardId: string,
  orderedIds: string[],
): Promise<ActionState<RewardQueueItemDTO[]>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.PUT(
      "/rewards/{rewardId}/queue/reorder",
      {
        params: { path: { rewardId } },
        body: { orderedIds },
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueReorderFailed")),
      };
    }

    invalidateRewardDomainTags({ includeInventory: true });
    return { success: true, data: data ?? [] };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:ReorderQueue]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function setRewardGoalAction(
  rewardId: string,
): Promise<ActionState<RewardResponseDTO>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { data, error } = await actionApi.PUT("/rewards/{rewardId}/goal", {
      params: { path: { rewardId } },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("goalUpdateFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:SetGoal]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function clearRewardGoalAction(): Promise<ActionState<void>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.DELETE("/rewards/goal");

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("goalUpdateFailed")),
      };
    }

    invalidateRewardDomainTags();
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:ClearGoal]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function clearCompletedRewardQueueAction(
  rewardId: string,
  options?: { keepTracked?: boolean },
): Promise<ActionState<void>> {
  const t = await getTranslations("rewards.actions");
  try {
    const { error } = await actionApi.DELETE(
      "/rewards/{rewardId}/queue/completed",
      {
        params: {
          path: { rewardId },
          query: options?.keepTracked ? { keepTracked: true } : undefined,
        },
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("queueDeleteFailed")),
      };
    }

    invalidateRewardDomainTags({ includeInventory: true });
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[RewardAction:ClearCompletedQueue]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}
