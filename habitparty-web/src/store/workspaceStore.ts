import { create } from "zustand";
import type { components } from "@/api/schema";

type Workspace = components["schemas"]["WorkspaceResponseDTO"];

/**
 * Janela (ms) compatível com `privateShort` (`stale: 180s`) durante a qual o Router Cache
 * do cliente pode servir um snapshot RSC anterior a uma reordenação otimista via `/api/tasks/move`.
 */
const BOARD_CACHE_STALE_WINDOW_MS = 190_000;

const pendingBoardMovePromises = new Set<Promise<unknown>>();

/**
 * Registra uma requisição `PUT /api/tasks/move` em voo para que telas de destino
 * (`/dashboard`, `/tasks`, `/focus`) aguardem a persistência antes de acionar `router.refresh()`.
 */
export function registerPendingBoardMove(promise: Promise<unknown>): void {
  pendingBoardMovePromises.add(promise);
  void promise.finally(() => {
    pendingBoardMovePromises.delete(promise);
  });
}

export async function waitForPendingBoardMoves(): Promise<void> {
  while (pendingBoardMovePromises.size > 0) {
    await Promise.allSettled(Array.from(pendingBoardMovePromises));
  }
}

/**
 * Limpa flags de board desatualizado após uma Server Action bem-sucedida que já
 * disparou `updateTag(...)`, evitando `router.refresh()` redundante quando não há DnD em voo.
 */
export function clearBoardStaleIfNoPendingMoves(): void {
  if (pendingBoardMovePromises.size > 0) return;
  useWorkspaceStore.setState((state) => {
    if (
      state.dashboardBoardStaleAt === null &&
      state.focusBoardStaleAt === null &&
      Object.keys(state.staleBoardWorkspaces).length === 0
    ) {
      return state;
    }
    return {
      dashboardBoardStaleAt: null,
      focusBoardStaleAt: null,
      staleBoardWorkspaces: {},
    };
  });
}

interface WorkspaceState {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  isSwitchingWorkspace: boolean;
  switchFromWorkspaceId: string | null;
  staleBoardWorkspaces: Record<string, number>;
  dashboardBoardStaleAt: number | null;
  focusBoardStaleAt: number | null;
  init: (data: { workspaces: Workspace[]; activeWorkspaceId: string }) => void;
  setActiveWorkspaceId: (id: string) => void;
  setIsSwitchingWorkspace: (switching: boolean) => void;
  markBoardOrderDirty: (workspaceId?: string | null) => void;
  hasWorkspaceBoardStale: (workspaceId?: string | null) => boolean;
  hasDashboardBoardStale: () => boolean;
  hasFocusBoardStale: () => boolean;
  consumeWorkspaceBoardStale: (workspaceId?: string | null) => boolean;
  consumeDashboardBoardStale: () => boolean;
  consumeFocusBoardStale: () => boolean;
  resetSessionState: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: null,
  isSwitchingWorkspace: false,
  switchFromWorkspaceId: null,
  staleBoardWorkspaces: {},
  dashboardBoardStaleAt: null,
  focusBoardStaleAt: null,
  init: ({ workspaces, activeWorkspaceId }) =>
    set({ workspaces, activeWorkspaceId }),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
  setIsSwitchingWorkspace: (isSwitchingWorkspace) =>
    set({
      isSwitchingWorkspace,
      ...(isSwitchingWorkspace ? {} : { switchFromWorkspaceId: null }),
    }),
  markBoardOrderDirty: (workspaceId) => {
    const now = Date.now();
    set((state) => ({
      dashboardBoardStaleAt: now,
      focusBoardStaleAt: now,
      staleBoardWorkspaces: workspaceId
        ? { ...state.staleBoardWorkspaces, [workspaceId]: now }
        : state.staleBoardWorkspaces,
    }));
  },
  hasWorkspaceBoardStale: (workspaceId) => {
    if (!workspaceId) return false;
    const markedAt = get().staleBoardWorkspaces[workspaceId];
    return Boolean(
      markedAt && Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS,
    );
  },
  hasDashboardBoardStale: () => {
    const markedAt = get().dashboardBoardStaleAt;
    return Boolean(
      markedAt && Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS,
    );
  },
  hasFocusBoardStale: () => {
    const markedAt = get().focusBoardStaleAt;
    return Boolean(
      markedAt && Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS,
    );
  },
  consumeWorkspaceBoardStale: (workspaceId) => {
    if (!workspaceId) return false;
    const markedAt = get().staleBoardWorkspaces[workspaceId];
    if (!markedAt) return false;
    const isWithinWindow = Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS;
    set((state) => {
      const next = { ...state.staleBoardWorkspaces };
      delete next[workspaceId];
      return { staleBoardWorkspaces: next };
    });
    return isWithinWindow;
  },
  consumeDashboardBoardStale: () => {
    const markedAt = get().dashboardBoardStaleAt;
    if (!markedAt) return false;
    const isWithinWindow = Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS;
    set({ dashboardBoardStaleAt: null });
    return isWithinWindow;
  },
  consumeFocusBoardStale: () => {
    const markedAt = get().focusBoardStaleAt;
    if (!markedAt) return false;
    const isWithinWindow = Date.now() - markedAt < BOARD_CACHE_STALE_WINDOW_MS;
    set({ focusBoardStaleAt: null });
    return isWithinWindow;
  },
  resetSessionState: () =>
    set({
      workspaces: [],
      activeWorkspaceId: null,
      isSwitchingWorkspace: false,
      switchFromWorkspaceId: null,
      staleBoardWorkspaces: {},
      dashboardBoardStaleAt: null,
      focusBoardStaleAt: null,
    }),
}));
