"use server";

import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  invalidateAdminDomainTags,
  invalidateFocusDomainTags,
} from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { actionApi } from "@/api/server";
import type {
  AdminUserDetailDTO,
  FocusRewardRecalculationResponseDTO,
} from "@/types/admin";

/**
 * Força a revalidação imediata dos dados do painel administrativo (overview + listagem de usuários).
 */
export async function refreshAdminDataAction(): Promise<ActionState<void>> {
  invalidateAdminDomainTags();
  return { success: true, data: undefined };
}

/**
 * Detalhes e breakdown de armazenamento de um usuário específico (sob demanda ao abrir modal)
 */
export async function getAdminUserDetailAction(
  userId: string,
): Promise<ActionState<AdminUserDetailDTO>> {
  const t = await getTranslations("admin.actions");
  try {
    const { data, error } = await actionApi.GET(
      "/api/v1/admin/users/{userId}",
      {
        params: {
          path: { userId },
        },
        cache: "no-store",
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("userDetailFailed")),
      };
    }

    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[AdminAction:getUserDetail]", err);
    return {
      success: false,
      error: t("userDetailConnectionError"),
    };
  }
}

/**
 * Promove ou rebaixa o papel de um usuário (USER ou ADMIN)
 */
export async function updateUserRoleAction(
  userId: string,
  role: "USER" | "ADMIN",
): Promise<ActionState<void>> {
  const t = await getTranslations("admin.actions");
  try {
    const { error } = await actionApi.PATCH(
      "/api/v1/admin/users/{userId}/role",
      {
        params: {
          path: { userId },
        },
        body: { role },
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateRoleFailed")),
      };
    }

    invalidateAdminDomainTags();
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[AdminAction:updateRole]", err);
    return {
      success: false,
      error: t("updateRoleConnectionError"),
    };
  }
}

/**
 * Simula (dryRun=true) ou executa (dryRun=false) o recálculo administrativo de
 * timestamps e recompensas retroativas de sessões de Foco.
 */
export async function recalculateFocusRewardsAction(
  dryRun = true,
): Promise<ActionState<FocusRewardRecalculationResponseDTO>> {
  const t = await getTranslations("admin.actions");
  try {
    const { data, error } = await actionApi.POST(
      "/api/v1/admin/focus/recalculate-rewards",
      {
        params: {
          query: { dryRun },
        },
        cache: "no-store",
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("recalculateFocusFailed")),
      };
    }

    if (!dryRun) {
      invalidateAdminDomainTags();
      invalidateFocusDomainTags({
        records: true,
        rewardsAndInventory: true,
      });
    }

    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[AdminAction:recalculateFocusRewards]", err);
    return {
      success: false,
      error: t("recalculateFocusConnectionError"),
    };
  }
}
