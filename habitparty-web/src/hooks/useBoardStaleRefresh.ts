"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  useWorkspaceStore,
  waitForPendingBoardMoves,
} from "@/store/workspaceStore";

type BoardStaleRefreshScope =
  | { scope: "dashboard" }
  | { scope: "focus" }
  | { scope: "workspace"; workspaceId?: string | null };

/**
 * Sincroniza uma única vez via `router.refresh()` quando houve reordenação de tarefas
 * via `/api/tasks/move` em outra tela dentro da janela de cache do cliente, aguardando
 * eventuais requisições em voo antes de consumir a flag e acionar o refresh.
 */
export function useBoardStaleRefresh(options: BoardStaleRefreshScope): void {
  const router = useRouter();
  const scope = options.scope;
  const workspaceId =
    options.scope === "workspace" ? options.workspaceId : undefined;

  useEffect(() => {
    const store = useWorkspaceStore.getState();
    const isStale =
      scope === "dashboard"
        ? store.hasDashboardBoardStale()
        : scope === "focus"
          ? store.hasFocusBoardStale()
          : store.hasWorkspaceBoardStale(workspaceId);

    if (!isStale) return;

    let cancelled = false;
    void waitForPendingBoardMoves().then(() => {
      if (cancelled) return;
      const latestStore = useWorkspaceStore.getState();
      const shouldRefresh =
        scope === "dashboard"
          ? latestStore.consumeDashboardBoardStale()
          : scope === "focus"
            ? latestStore.consumeFocusBoardStale()
            : latestStore.consumeWorkspaceBoardStale(workspaceId);
      if (shouldRefresh) {
        router.refresh();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [scope, workspaceId, router]);
}
