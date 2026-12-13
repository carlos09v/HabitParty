import { toast } from "sonner";
import { updateRewardQueueItemAction } from "@/actions/rewardActions";

/**
 * Monta opções de toast com ação rápida para marcar como concluído o item da lista
 * vinculado a um cupom esgotado automaticamente no Foco.
 */
export function buildAutoConsumedQueueToastOptions(params: {
  queueItemId?: string | null;
  queueItemTitle?: string | null;
  actionLabel: string;
  successMessage: string;
  errorMessage: string;
}) {
  const {
    queueItemId,
    queueItemTitle,
    actionLabel,
    successMessage,
    errorMessage,
  } = params;
  if (!queueItemId || !queueItemTitle) return undefined;

  let triggered = false;
  return {
    duration: 9000,
    action: {
      label: actionLabel,
      onClick: () => {
        if (triggered) return;
        triggered = true;
        void updateRewardQueueItemAction(queueItemId, { completed: true })
          .then((res) => {
            if (!res.success) {
              triggered = false;
              toast.error(res.error || errorMessage);
              return;
            }
            toast.success(successMessage);
          })
          .catch(() => {
            triggered = false;
            toast.error(errorMessage);
          });
      },
    },
  };
}
