"use server";

import { updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { components } from "@/api/schema";
import { actionApi } from "@/api/server";
import { invalidateTaskDomainTags } from "./cacheInvalidation";
import { type ActionState, getErrorMessage } from "./types";

type CreateBoardColumnDTO = components["schemas"]["CreateBoardColumnDTO"];
type MoveBoardColumnDTO = components["schemas"]["MoveBoardColumnDTO"];
type UpdateBoardColumnDTO = components["schemas"]["UpdateBoardColumnDTO"];
type UpdateBoardColumnOrderDTO =
  components["schemas"]["UpdateBoardColumnOrderDTO"];
type BoardColumnResponseDTO = components["schemas"]["BoardColumnResponseDTO"];

function invalidateBoardColumnTags() {
  invalidateTaskDomainTags({ includeColumnSummaries: true });
  updateTag("focus-activities");
}

/**
 * Cria uma nova coluna no Kanban
 */
export async function createBoardColumn(
  payload: CreateBoardColumnDTO,
): Promise<ActionState<BoardColumnResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.POST("/board_columns", {
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("createColumnFailed")),
      };
    }

    invalidateBoardColumnTags();

    return { success: true, data: data as BoardColumnResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:Create]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Atualiza os dados de uma coluna existente
 */
export async function updateBoardColumn(
  boardColumnId: string,
  payload: UpdateBoardColumnDTO,
): Promise<ActionState<BoardColumnResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.PUT(
      "/board_columns/{boardColumnId}",
      {
        params: { path: { boardColumnId } },
        body: payload,
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateColumnFailed")),
      };
    }

    invalidateBoardColumnTags();

    return { success: true, data: data as BoardColumnResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:Update]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Move uma coluna (e todas as suas tarefas) para outro ambiente do usuário
 */
export async function moveBoardColumnToWorkspace(
  boardColumnId: string,
  payload: MoveBoardColumnDTO,
): Promise<ActionState<BoardColumnResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.PATCH(
      "/board_columns/{boardColumnId}/move-workspace",
      {
        params: { path: { boardColumnId } },
        body: payload,
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("moveColumnFailed")),
      };
    }

    invalidateBoardColumnTags();

    return { success: true, data: data as BoardColumnResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:MoveWorkspace]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Exclui uma coluna do Kanban
 */
export async function deleteBoardColumn(
  id: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { error } = await actionApi.DELETE("/board_columns/{id}", {
      params: { path: { id } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteColumnFailed")),
      };
    }

    invalidateBoardColumnTags();
    updateTag("focus-records");
    updateTag("showcase");

    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:Delete]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Reordena colunas do Kanban
 */
export async function updateBoardColumnOrder(
  workspaceId: string,
  payload: UpdateBoardColumnOrderDTO[],
): Promise<ActionState<void>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { error } = await actionApi.PUT(
      "/board_columns/workspace/{workspaceId}/reorder",
      {
        params: { path: { workspaceId } },
        body: payload,
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("reorderColumnsFailed")),
      };
    }

    invalidateBoardColumnTags();

    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:Order]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

type BoardColumnOptionResponseDTO =
  components["schemas"]["BoardColumnOptionResponseDTO"];

/**
 * Lista todas as colunas do usuário com metadados de vínculo no Modo Foco.
 */
export async function listUserBoardColumnOptions(): Promise<
  ActionState<BoardColumnOptionResponseDTO[]>
> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.GET("/board_columns/me");

    if (error || !Array.isArray(data)) {
      return {
        success: false,
        error: getErrorMessage(error, t("communicationError")),
      };
    }

    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[BoardColumnAction:ListOptions]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}
