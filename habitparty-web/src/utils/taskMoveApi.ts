import type { UpdateTaskOrderDTO } from "@/types/task";
import { redirectToSessionExpiredSignIn } from "@/utils/authRedirect";

export const MAX_MOVE_CHUNK_SIZE = 500;

export interface PersistTaskMoveResult {
  success: boolean;
  error?: string;
  sessionExpired?: boolean;
}

/**
 * Envia atualizações de posição/coluna de tarefas em lotes para `/api/tasks/move`.
 * Trata expiração de sessão (`401`) e extrai mensagens de erro JSON quando disponíveis.
 */
export async function persistTaskMoveUpdates(
  updates: UpdateTaskOrderDTO[],
  options?: { keepalive?: boolean },
): Promise<PersistTaskMoveResult> {
  try {
    for (
      let offset = 0;
      offset < updates.length;
      offset += MAX_MOVE_CHUNK_SIZE
    ) {
      const chunk = updates.slice(offset, offset + MAX_MOVE_CHUNK_SIZE);
      const response = await fetch("/api/tasks/move", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chunk),
        keepalive: Boolean(options?.keepalive),
      });

      if (response.ok) {
        continue;
      }

      if (response.status === 401) {
        redirectToSessionExpiredSignIn();
        return { success: false, sessionExpired: true };
      }

      let errorMessage: string | undefined;
      try {
        const body = (await response.json()) as { error?: unknown };
        if (typeof body?.error === "string" && body.error.trim().length > 0) {
          errorMessage = body.error;
        }
      } catch {
        // Resposta de erro sem JSON válido
      }

      return { success: false, error: errorMessage };
    }

    return { success: true };
  } catch {
    return { success: false };
  }
}
