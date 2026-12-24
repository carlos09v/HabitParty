"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { invalidateTaskDomainTags } from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { ONBOARDING_PENDING_COOKIE_NAME } from "@/api/jwtUtils";
import type { components } from "@/api/schema";
import { actionApi } from "@/api/server";

export type CreateWorkspaceDTO = components["schemas"]["CreateWorkspaceDTO"];
export type UpdateWorkspaceDTO = components["schemas"]["UpdateWorkspaceDTO"];
export type WorkspaceResponseDTO =
  components["schemas"]["WorkspaceResponseDTO"];

/**
 * Cria um novo Workspace
 */
export async function createWorkspaceAction(
  payload: CreateWorkspaceDTO,
): Promise<ActionState<WorkspaceResponseDTO>> {
  const t = await getTranslations("onboarding.workspaceActions");
  try {
    const { data, error } = await actionApi.POST("/workspaces", {
      body: payload,
    });

    if (error || !data) {
      console.error("[WorkspaceAction:Create] Erro retornado pela API:", error);
      return {
        success: false,
        error: getErrorMessage(error, t("createError")),
      };
    }

    const createdWorkspace = data as WorkspaceResponseDTO;

    if (createdWorkspace.id) {
      const cookieStore = await cookies();
      cookieStore.set("activeWorkspaceId", createdWorkspace.id, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      cookieStore.delete(ONBOARDING_PENDING_COOKIE_NAME);
    }

    updateTag("workspaces");
    invalidateTaskDomainTags({ includeColumnSummaries: true });

    return { success: true, data: createdWorkspace };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[WorkspaceAction:Create]", err);
    return {
      success: false,
      error: t("serverError"),
    };
  }
}

/**
 * Atualiza um Workspace existente
 */
export async function updateWorkspaceAction(
  workspaceId: string,
  payload: UpdateWorkspaceDTO,
): Promise<ActionState<WorkspaceResponseDTO>> {
  const t = await getTranslations("onboarding.workspaceActions");
  try {
    const { data, error } = await actionApi.PUT("/workspaces/{workspaceId}", {
      params: {
        path: { workspaceId },
      },
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateError")),
      };
    }

    updateTag("workspaces");
    invalidateTaskDomainTags({ includeColumnSummaries: true });

    return { success: true, data: data as WorkspaceResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[WorkspaceAction:Update]", err);
    return { success: false, error: t("serverError") };
  }
}

/**
 * Exclui um Workspace
 */
export async function deleteWorkspaceAction(id: string): Promise<ActionState> {
  const t = await getTranslations("onboarding.workspaceActions");
  try {
    const { error } = await actionApi.DELETE("/workspaces/{id}", {
      params: {
        path: { id },
      },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteError")),
      };
    }

    updateTag("workspaces");
    invalidateTaskDomainTags({ includeColumnSummaries: true });
    updateTag("focus-records");
    updateTag("showcase");

    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[WorkspaceAction:Delete]", err);
    return { success: false, error: t("serverError") };
  }
}
