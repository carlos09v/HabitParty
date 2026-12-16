"use server";

import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { actionApi } from "@/api/server";
import type { FocusRecordResponseDTO } from "@/types/focus";
import type {
  InventoryItemResponseDTO,
  InventoryPastPageResponseDTO,
  MysteryBoxOpenResult,
  UpdateInventoryOrderDTO,
} from "@/types/inventory";
import { invalidateInventoryDomainTags } from "./cacheInvalidation";
import { type ActionState, getErrorMessage } from "./types";

export type { MysteryBoxOpenResult };

export async function reorderInventory(
  updates: UpdateInventoryOrderDTO[],
): Promise<ActionState> {
  const t = await getTranslations("inventory.actions");
  try {
    const { error } = await actionApi.PUT("/inventory/reorder", {
      body: updates,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("reorderFailed")),
      };
    }

    invalidateInventoryDomainTags();
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:Reorder]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export interface ConsumeInventoryItemOptions {
  queueItemId?: string | null;
  clearQueueItem?: boolean;
  markQueueItemCompleted?: boolean;
  customNote?: string | null;
}

export async function consumeInventoryItem(
  itemId: string,
  options?: ConsumeInventoryItemOptions,
): Promise<ActionState> {
  const t = await getTranslations("inventory.actions");
  try {
    const { error } = await actionApi.POST("/inventory/{itemId}/consume", {
      params: { path: { itemId } },
      body: options,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("consumeFailed")),
      };
    }

    invalidateInventoryDomainTags({
      includeFocusRecords: true,
      includeTransactions: true,
      includeRewards: Boolean(options?.markQueueItemCompleted),
    });
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:Consume]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function consumeInventoryCouponNow(
  itemId: string,
  options?: ConsumeInventoryItemOptions,
  meta?: { includeRewards?: boolean },
): Promise<ActionState<FocusRecordResponseDTO>> {
  const t = await getTranslations("inventory.actions");
  try {
    const { data, error } = await actionApi.POST(
      "/inventory/{itemId}/use-now",
      {
        params: { path: { itemId } },
        body: options,
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("useCouponNowFailed")),
      };
    }

    invalidateInventoryDomainTags({
      includeFocusRecords: true,
      includeTransactions: true,
      includeUserAndShowcase: true,
      includeSocialAndRetrospective: true,
      includeRewards: Boolean(
        meta?.includeRewards || options?.markQueueItemCompleted,
      ),
    });
    return { success: true, data: data as FocusRecordResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:UseNow]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function selectInventoryQueueItemAction(
  itemId: string,
  queueItemId: string | null,
  options?: { includeRewards?: boolean },
): Promise<ActionState<InventoryItemResponseDTO>> {
  const t = await getTranslations("inventory.actions");
  try {
    const { data, error } = await actionApi.PATCH(
      "/inventory/{itemId}/queue-selection",
      {
        params: { path: { itemId } },
        body: { queueItemId },
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("selectQueueFailed")),
      };
    }

    invalidateInventoryDomainTags({
      includeFocusRecords: true,
      includeRewards: Boolean(options?.includeRewards),
    });
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:SelectQueueItem]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function discardInventoryItem(
  itemId: string,
): Promise<ActionState> {
  const t = await getTranslations("inventory.actions");
  try {
    const { error } = await actionApi.DELETE("/inventory/{itemId}/discard", {
      params: { path: { itemId } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("discardFailed")),
      };
    }

    invalidateInventoryDomainTags({
      includeFocusRecords: true,
      includeTransactions: true,
    });
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:Discard]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function sendItemToFocus(
  itemId: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("inventory.actions");
  try {
    const { error } = await actionApi.PATCH(
      "/inventory/{itemId}/send-to-focus",
      {
        params: { path: { itemId } },
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("sendToFocusFailed")),
      };
    }

    // A tela de Foco consome os itens via getRawInventoryItems() ("inventory") e exibe
    // `inventoryItemStatus` nos registros ("focus-records"); invalida ambos para evitar status stale.
    invalidateInventoryDomainTags(true);
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:SendToFocus]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function returnItemToBackpack(
  itemId: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("inventory.actions");
  try {
    const { error } = await actionApi.PATCH(
      "/inventory/{itemId}/return-to-backpack",
      {
        params: { path: { itemId } },
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("returnToBackpackFailed")),
      };
    }

    invalidateInventoryDomainTags(true);
    return { success: true };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:ReturnToBackpack]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function openMysteryBox(
  itemId: string,
  skipImmediateRevalidate = false,
): Promise<ActionState<MysteryBoxOpenResult>> {
  const t = await getTranslations("inventory.actions");
  try {
    const { data, error } = await actionApi.POST("/inventory/{itemId}/open", {
      params: { path: { itemId } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("openMysteryBoxFailed")),
      };
    }

    if (!skipImmediateRevalidate) {
      invalidateInventoryDomainTags({
        includeTransactions: true,
        includeUserAndShowcase: true,
        includeSocialAndRetrospective: true,
      });
    }
    return { success: true, data: data as MysteryBoxOpenResult };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:OpenMysteryBox]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function revalidateInventoryAfterRoulette(): Promise<void> {
  invalidateInventoryDomainTags({
    includeTransactions: true,
    includeUserAndShowcase: true,
    includeSocialAndRetrospective: true,
  });
}

export interface ListPastInventoryParams {
  status?: "ALL" | "CONSUMED" | "DISCARDED";
  search?: string;
  page?: number;
  size?: number;
}

export async function listPastInventoryItems(
  params: ListPastInventoryParams = {},
): Promise<ActionState<InventoryPastPageResponseDTO>> {
  const t = await getTranslations("inventory.actions");
  try {
    const trimmedSearch = params.search?.trim();
    const { data, error } = await actionApi.GET("/inventory/past", {
      params: {
        query: {
          status: params.status ?? "ALL",
          page: Math.max(0, params.page ?? 0),
          size: Math.min(100, Math.max(1, params.size ?? 24)),
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
        },
      },
      cache: "no-store",
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("loadPastFailed")),
      };
    }

    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[InventoryAction:ListPast]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}
