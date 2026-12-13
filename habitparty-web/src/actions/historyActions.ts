"use server";

import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  invalidateHistoryDomainTags,
  invalidateTransactionNoteTags,
  invalidateTransactionReversalTags,
} from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { actionApi } from "@/api/server";
import type {
  ReverseTransactionResponseDTO,
  UpdateTransactionNoteResponseDTO,
} from "@/types/history";

export interface TransactionBatchMutationResult {
  affectedCount: number;
  ids: string[];
}

/**
 * Oculta logicamente vários registros de transação de uma vez (seleção múltipla no Histórico).
 * Preserva a integridade operacional de streaks, limites diários e retrospectiva.
 */
export async function deleteTransactionsBatchAction(
  ids: string[],
): Promise<ActionState<TransactionBatchMutationResult>> {
  const t = await getTranslations("history.actions");
  if (ids.length === 0) {
    return { success: true, data: { affectedCount: 0, ids: [] } };
  }
  try {
    const { data, error } = await actionApi.DELETE("/transactions/batch", {
      body: { ids },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteBatchFailed")),
      };
    }

    invalidateHistoryDomainTags();
    return {
      success: true,
      data: {
        affectedCount: data?.affectedCount ?? ids.length,
        ids,
      },
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[HistoryAction:DeleteBatch]", err);
    return {
      success: false,
      error: t("deleteUnexpectedError"),
    };
  }
}

/**
 * Oculta logicamente um registro específico de transação do extrato.
 */
export async function deleteTransactionAction(
  id: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("history.actions");
  try {
    const { error } = await actionApi.DELETE("/transactions/{id}", {
      params: {
        path: { id },
      },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteFailed")),
      };
    }

    invalidateHistoryDomainTags();
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[HistoryAction:Delete]", err);
    return {
      success: false,
      error: t("deleteUnexpectedError"),
    };
  }
}

/**
 * Restaura registros ocultados do extrato (suporte à ação Desfazer / Undo).
 */
export async function restoreTransactionsBatchAction(
  ids: string[],
): Promise<ActionState<TransactionBatchMutationResult>> {
  const t = await getTranslations("history.actions");
  if (ids.length === 0) {
    return { success: true, data: { affectedCount: 0, ids: [] } };
  }
  try {
    const { data, error } = await actionApi.POST("/transactions/restore", {
      body: { ids },
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("restoreFailed")),
      };
    }

    invalidateHistoryDomainTags();
    return {
      success: true,
      data: {
        affectedCount: data?.affectedCount ?? ids.length,
        ids,
      },
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[HistoryAction:RestoreBatch]", err);
    return {
      success: false,
      error: t("restoreUnexpectedError"),
    };
  }
}

/**
 * Estorna uma transação elegível (pagamento de dívida, compra intacta, descarte ou consumo de uso único),
 * restaurando moedas e estado operacional no servidor.
 */
export async function reverseTransactionAction(
  id: string,
): Promise<ActionState<ReverseTransactionResponseDTO>> {
  const t = await getTranslations("history.actions");
  try {
    const { data, error } = await actionApi.POST("/transactions/{id}/reverse", {
      params: { path: { id } },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("reverseFailed")),
      };
    }

    invalidateTransactionReversalTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[HistoryAction:Reverse]", err);
    return {
      success: false,
      error: t("reverseUnexpectedError"),
    };
  }
}

/**
 * Edita ou limpa a descrição/anotação de uma transação não estornada no extrato.
 */
export async function updateTransactionNoteAction(
  id: string,
  note: string | null,
): Promise<ActionState<UpdateTransactionNoteResponseDTO>> {
  const t = await getTranslations("history.actions");
  try {
    const { data, error } = await actionApi.PATCH("/transactions/{id}/note", {
      params: { path: { id } },
      body: { note },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateNoteFailed")),
      };
    }

    invalidateTransactionNoteTags();
    return { success: true, data };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[HistoryAction:UpdateNote]", err);
    return {
      success: false,
      error: t("updateNoteUnexpectedError"),
    };
  }
}
