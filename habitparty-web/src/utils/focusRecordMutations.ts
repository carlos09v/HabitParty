import { toast } from "sonner";
import { deleteFocusRecord } from "@/actions/focusActions";
import { useUserStore } from "@/store/userStore";
import type { FocusRecord } from "@/types/focus";
import type { PartialReversalConfirmationData } from "@/types/task";
import { getTodayDateString } from "@/utils/date";
import { toLocalDateKey } from "@/utils/focusMetrics";
import { getBrowserDocumentLocale } from "@/utils/focusTimerBrowser";
import { deductUserPenalty } from "@/utils/gamification";

export type DeleteFocusRecordResult =
  | { status: "deleted" }
  | { status: "error" }
  | {
      status: "partial_reversal_required";
      details: PartialReversalConfirmationData;
    };

/**
 * Helper compartilhado para exclusão de registro de foco com estorno otimista,
 * ajuste de minutos focados hoje, feedback visual e tratamento seguro de exceções.
 */
export async function executeDeleteFocusRecord(
  recordId: string,
  messages?: {
    success?: string;
    error?: string;
  },
  onSuccess?: () => void,
  deleteHistory = false,
  deletedRecord?: Partial<
    Pick<
      FocusRecord,
      | "inventoryItemId"
      | "xpEarned"
      | "coinsEarned"
      | "endTime"
      | "durationMinutes"
    >
  >,
  confirmPartialReversal = false,
): Promise<DeleteFocusRecordResult> {
  const isEn = getBrowserDocumentLocale() === "en";
  const fallbackError =
    messages?.error ||
    (isEn
      ? "Error deleting focus record."
      : "Erro ao excluir registro de foco.");

  try {
    const res = await deleteFocusRecord(
      recordId,
      deleteHistory,
      confirmPartialReversal,
    );
    if (!res.success) {
      if (res.requiresPartialReversalConfirmation && res.partialReversal) {
        return {
          status: "partial_reversal_required",
          details: res.partialReversal,
        };
      }
      toast.error(res.error || fallbackError);
      return { status: "error" };
    }

    if (deletedRecord && !deletedRecord.inventoryItemId) {
      if (
        (deletedRecord.xpEarned ?? 0) > 0 ||
        (deletedRecord.coinsEarned ?? 0) > 0
      ) {
        deductUserPenalty(
          deletedRecord.xpEarned ?? 0,
          deletedRecord.coinsEarned ?? 0,
        );
      }

      if (deletedRecord.endTime && (deletedRecord.durationMinutes ?? 0) > 0) {
        const userTimeZone = useUserStore.getState().user?.timezone;
        const todayIso = getTodayDateString(new Date(), userTimeZone);
        if (toLocalDateKey(deletedRecord.endTime, userTimeZone) === todayIso) {
          useUserStore
            .getState()
            .adjustFocusMinutesToday(
              -(deletedRecord.durationMinutes ?? 0),
              todayIso,
            );
        }
      }
    }

    toast.success(
      messages?.success ??
        (isEn
          ? "Focus record removed successfully!"
          : "Registro de foco removido com sucesso!"),
    );
    onSuccess?.();
    return { status: "deleted" };
  } catch {
    toast.error(fallbackError);
    return { status: "error" };
  }
}
