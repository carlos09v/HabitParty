"use server";

import { updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { getTranslations } from "next-intl/server";
import type { components } from "@/api/schema";
import { actionApi } from "@/api/server";
import { invalidateTaskDomainTags } from "./cacheInvalidation";
import {
  type ChecklistSnapshotItem,
  cloneTaskChecklistItems,
  syncTaskChecklistChanges,
} from "./checklistActions";
import {
  extractPartialReversalConflict,
  type PartialReversalActionResult,
} from "./partialReversal";
import { type ActionState, getErrorMessage } from "./types";

type CreateTaskDTO = components["schemas"]["CreateTaskDTO"];
type UpdateTaskDTO = components["schemas"]["UpdateTaskDTO"];
type TaskResponseDTO = components["schemas"]["TaskResponseDTO"];
type ChecklistItemResponseDTO =
  components["schemas"]["ChecklistItemResponseDTO"];
export type TaskSearchWorkspaceCountDTO =
  components["schemas"]["TaskSearchWorkspaceCountDTO"];
type TaskStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "CANCELED";

export async function createTask(
  boardColumnId: string,
  payload: CreateTaskDTO,
  checklistItems?: {
    name?: string;
    isRewarded?: boolean;
    isCompleted?: boolean;
  }[],
): Promise<ActionState<TaskResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const validChecklistItems =
      payload.taskType !== "HABIT" && checklistItems
        ? checklistItems
            .map((item) => ({
              name: item.name?.trim() ?? "",
              isRewarded: Boolean(item.isRewarded),
              isCompleted: Boolean(item.isCompleted),
            }))
            .filter((item) => item.name.length > 0)
        : [];

    const requestBody: CreateTaskDTO =
      validChecklistItems.length > 0 && !payload.checklistItems?.length
        ? {
            ...payload,
            checklistItems: validChecklistItems.map((item) => ({
              name: item.name,
              ...(item.isRewarded ? { isRewarded: true } : {}),
            })),
          }
        : payload;

    const { data, error } = await actionApi.POST(
      "/tasks/column/{boardColumnId}",
      {
        params: { path: { boardColumnId } },
        body: requestBody,
      },
    );

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("createTaskFailed")),
      };
    }

    let createdTask = data as TaskResponseDTO;
    if (createdTask?.id && validChecklistItems.length > 0) {
      const inlineChecklist = createdTask.checklist ?? [];
      if (inlineChecklist.length > 0) {
        // Se algum item foi pré-marcado como concluído no modal antes de salvar, aplica toggle em paralelo
        const toggleIndexes = validChecklistItems
          .map((item, idx) => (item.isCompleted ? idx : -1))
          .filter((idx) => idx >= 0 && inlineChecklist[idx]?.id);

        if (toggleIndexes.length > 0) {
          const toggledChecklist = [...inlineChecklist];
          await Promise.all(
            toggleIndexes.map(async (idx) => {
              const itemId = inlineChecklist[idx]?.id;
              if (!itemId) return;
              const { data: toggled } = await actionApi.PATCH(
                "/tasks/checklists/{itemId}/toggle",
                { params: { path: { itemId } } },
              );
              if (toggled) {
                toggledChecklist[idx] = toggled as ChecklistItemResponseDTO;
              }
            }),
          );
          createdTask = { ...createdTask, checklist: toggledChecklist };
        }
      } else {
        // Fallback gracioso caso a API ainda não suporte checklistItems inline
        const clonedChecklist = await cloneTaskChecklistItems(
          createdTask.id,
          validChecklistItems,
          { skipInvalidation: true },
        );
        if (clonedChecklist.length > 0) {
          createdTask = { ...createdTask, checklist: clonedChecklist };
        }
      }
    }

    invalidateTaskDomainTags({ includeColumnSummaries: true });
    return { success: true, data: createdTask };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:Create]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function updateTask(
  taskId: string,
  payload: UpdateTaskDTO,
): Promise<ActionState<TaskResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.PUT("/tasks/{taskId}", {
      params: { path: { taskId } },
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateTaskFailed")),
      };
    }

    invalidateTaskDomainTags({ includeColumnSummaries: true });
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:Update]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export interface SaveTaskWithDetailsInput {
  taskId: string;
  payload: UpdateTaskDTO;
  initialChecklist?: ChecklistSnapshotItem[];
  currentChecklist?: ChecklistSnapshotItem[];
  originalColumnId?: string;
  targetColumnId?: string;
}

export interface SaveTaskWithDetailsResult {
  task: TaskResponseDTO;
  checklist: ChecklistItemResponseDTO[];
  checklistFailedCount: number;
  moveError?: string;
}

/**
 * Executa a atualização da tarefa, sincronização em lote do checklist e eventual
 * mudança de coluna em uma única Server Action, invalidando o cache apenas uma vez.
 */
export async function saveTaskWithDetails(
  input: SaveTaskWithDetailsInput,
): Promise<ActionState<SaveTaskWithDetailsResult>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.PUT("/tasks/{taskId}", {
      params: { path: { taskId: input.taskId } },
      body: input.payload,
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateTaskFailed")),
      };
    }

    const checklistPromise =
      input.initialChecklist !== undefined &&
      input.currentChecklist !== undefined
        ? syncTaskChecklistChanges(
            input.taskId,
            input.initialChecklist,
            input.currentChecklist,
            {
              skipInvalidation: true,
              skipRewardDemotionSync:
                data.taskType === "HABIT" || data.difficulty !== "HARD",
            },
          )
        : Promise.resolve({
            items: (data.checklist ?? []) as ChecklistItemResponseDTO[],
            failedCount: 0,
          });

    const shouldMoveColumn = Boolean(
      input.originalColumnId &&
        input.targetColumnId &&
        input.targetColumnId !== input.originalColumnId,
    );

    const movePromise: Promise<{ error?: unknown }> = shouldMoveColumn
      ? actionApi.PUT("/tasks/move", {
          body: [
            {
              taskId: input.taskId,
              boardColumnId: input.targetColumnId as string,
              newOrderIndex: 0,
            },
          ],
        })
      : Promise.resolve({ error: undefined });

    const [checklistSync, moveResult] = await Promise.all([
      checklistPromise,
      movePromise,
    ]);

    invalidateTaskDomainTags({ includeColumnSummaries: true });

    return {
      success: true,
      data: {
        task: { ...data, checklist: checklistSync.items },
        checklist: checklistSync.items,
        checklistFailedCount: checklistSync.failedCount,
        moveError: moveResult.error
          ? getErrorMessage(moveResult.error, t("moveTasksFailed"))
          : undefined,
      },
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:SaveWithDetails]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function checkTaskHasHistory(
  taskId: string,
): Promise<ActionState<boolean>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.GET("/tasks/{taskId}/has-history", {
      params: { path: { taskId } },
      cache: "no-store",
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("checkTaskHistoryFailed")),
      };
    }

    return { success: true, data: Boolean(data?.hasHistory) };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:CheckHistory]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function deleteTask(
  taskId: string,
  deleteHistory = false,
): Promise<ActionState> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.DELETE("/tasks/{taskId}", {
      params: { path: { taskId }, query: { deleteHistory } },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteTaskFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
      includeUserAndTransactions: deleteHistory,
    });
    updateTag("focus-records");
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:Delete]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export type ChangeTaskStatusActionResult =
  PartialReversalActionResult<TaskResponseDTO>;

export async function completeTask(
  taskId: string,
): Promise<ChangeTaskStatusActionResult> {
  return changeTaskStatus(taskId, "COMPLETED");
}

/**
 * Conclui retroativamente uma tarefa Diária não-Hardcore referente apenas a ontem (D-1),
 * restaurando eventual sequência quebrada na virada sem alterar o status de hoje.
 */
export async function completeDailyYesterday(
  taskId: string,
): Promise<ActionState<TaskResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.POST(
      "/tasks/{taskId}/complete-yesterday",
      {
        params: { path: { taskId } },
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("completeDailyYesterdayFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
      includeUserAndTransactions: true,
    });
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:CompleteDailyYesterday]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Eleva o esforço/recompensa da conclusão recente da tarefa quando o tempo real focado
 * superou a dificuldade original (em Diárias, preserva a configuração fixa para amanhã).
 */
export async function upgradeTaskCompletionEffort(
  taskId: string,
): Promise<ActionState<TaskResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.POST(
      "/tasks/{taskId}/upgrade-completion-effort",
      {
        params: { path: { taskId } },
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("upgradeCompletionEffortFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
      includeUserAndTransactions: true,
    });
    updateTag("focus-records");
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:UpgradeCompletionEffort]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Reabre um Afazer (To-Do) concluído mantendo o que já foi pago em XP/moedas.
 * Novas etapas recompensadas ou elevação de esforço pagarão apenas a diferença positiva ao concluir novamente.
 */
export async function reopenTodo(
  taskId: string,
): Promise<ActionState<TaskResponseDTO>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.POST("/tasks/{taskId}/reopen", {
      params: { path: { taskId } },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("reopenTodoFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
    });
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:ReopenTodo]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Registra a pontuação de um hábito (positivo ou negativo).
 * Chama o endpoint dedicado POST /tasks/{taskId}/score?delta={delta},
 * computando recompensas para delta > 0 ou penalidades para delta < 0
 * e persistindo os contadores de repetição no banco de dados.
 */
export async function recordHabitScore(
  taskId: string,
  delta: number,
): Promise<ActionState<TaskResponseDTO | undefined>> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error } = await actionApi.POST("/tasks/{taskId}/score", {
      params: {
        path: { taskId },
        query: { delta },
      },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("recordHabitScoreFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
      includeUserAndTransactions: true,
    });
    return { success: true, data: data as TaskResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:RecordHabitScore]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

export async function changeTaskStatus(
  taskId: string,
  newStatus: TaskStatus,
  confirmPartialReversal = false,
): Promise<ChangeTaskStatusActionResult> {
  const t = await getTranslations("tasks.actions");
  try {
    const { data, error, response } = await actionApi.PATCH(
      "/tasks/{taskId}/status",
      {
        params: {
          path: { taskId },
          query: {
            newStatus,
            ...(confirmPartialReversal ? { confirmPartialReversal: true } : {}),
          },
        },
      },
    );

    if (error || !data) {
      if (response?.status === 409) {
        const partialReversal = extractPartialReversalConflict(error);
        if (partialReversal) {
          return {
            success: false,
            error: getErrorMessage(error, t("changeTaskStatusFailed")),
            requiresPartialReversalConfirmation: true,
            partialReversal,
          };
        }
      }
      return {
        success: false,
        error: getErrorMessage(error, t("changeTaskStatusFailed")),
      };
    }

    invalidateTaskDomainTags({
      includeColumnSummaries: true,
      includeUserAndTransactions: true,
    });
    if (newStatus === "PENDING") {
      updateTag("focus-records");
    }
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[TaskAction:ChangeStatus]", err);
    return {
      success: false,
      error: t("communicationError"),
    };
  }
}

/**
 * Invalida o cache de tarefas, colunas, usuário, transações e recompensas/dívidas ao cruzar a meia-noite
 * no cliente, permitindo que `router.refresh()` dispare o `DailyResetUseCase` e recalcule os juros
 * diários das dívidas no backend com dados frescos.
 */
export async function triggerMidnightRolloverAction(): Promise<
  ActionState<void>
> {
  invalidateTaskDomainTags({
    includeColumnSummaries: true,
    includeUserAndTransactions: true,
  });
  updateTag("rewards");
  updateTag("focus-records");
  return { success: true, data: undefined };
}

export async function getArchivedCompletedColumnTasks(
  boardColumnId: string,
): Promise<ActionState<TaskResponseDTO[]>> {
  const t = await getTranslations("tasks.column");
  try {
    const { data, error } = await actionApi.GET(
      "/tasks/column/{boardColumnId}/archived-completed",
      {
        params: { path: { boardColumnId } },
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("loadArchivedCompletedError")),
      };
    }

    return { success: true, data };
  } catch (error) {
    unstable_rethrow(error);
    return {
      success: false,
      error: getErrorMessage(error, t("loadArchivedCompletedError")),
    };
  }
}
