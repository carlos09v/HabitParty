"use client";

import { useEffect, useRef } from "react";
import { useProgressStore } from "@/store/progressStore";
import { useWorkspaceStore } from "@/store/workspaceStore";

const WORKSPACE_SWITCH_TIMEOUT_MS = 6000;

/**
 * Sincroniza o fim da transição visual de troca de workspace assim que o servidor
 * confirma a renderização do workspace solicitado (ou aplica fallback válido).
 * Inclui salvaguarda contra popstate, remount durante navegação e timeout máximo
 * para nunca prender o skeleton de troca de ambiente.
 */
export function useSyncWorkspaceSwitchReset(
  renderedWorkspaceId?: string | null,
  knownWorkspaces?: ReadonlyArray<{ id?: string }>,
): boolean {
  const isSwitchingWorkspace = useWorkspaceStore((s) => s.isSwitchingWorkspace);
  const storeActiveWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const switchFromWorkspaceId = useWorkspaceStore(
    (s) => s.switchFromWorkspaceId,
  );
  const storeWorkspaces = useWorkspaceStore((s) => s.workspaces);
  const renderedAtSwitchStartRef = useRef<string | null | undefined>(undefined);

  const effectiveWorkspaces =
    storeWorkspaces.length > 0 ? storeWorkspaces : (knownWorkspaces ?? []);

  useEffect(() => {
    if (!isSwitchingWorkspace) {
      renderedAtSwitchStartRef.current = renderedWorkspaceId;
      return;
    }

    const storeWorkspaceExists = Boolean(
      storeActiveWorkspaceId &&
        (effectiveWorkspaces.length === 0 ||
          effectiveWorkspaces.some((w) => w.id === storeActiveWorkspaceId)),
    );
    const baselineWorkspaceId =
      renderedAtSwitchStartRef.current ?? switchFromWorkspaceId ?? undefined;
    const serverRenderedFallback =
      baselineWorkspaceId !== undefined &&
      renderedWorkspaceId !== undefined &&
      renderedWorkspaceId !== baselineWorkspaceId;

    const finishSwitch = (alignActiveId: boolean) => {
      useWorkspaceStore.setState({
        isSwitchingWorkspace: false,
        switchFromWorkspaceId: null,
        ...(alignActiveId
          ? { activeWorkspaceId: renderedWorkspaceId ?? null }
          : {}),
      });
      useProgressStore.getState().done("workspace-switch");
    };

    if (
      !storeActiveWorkspaceId ||
      renderedWorkspaceId === storeActiveWorkspaceId ||
      !storeWorkspaceExists ||
      serverRenderedFallback
    ) {
      const shouldAlignActiveId =
        renderedWorkspaceId !== storeActiveWorkspaceId &&
        (!storeWorkspaceExists || serverRenderedFallback);
      finishSwitch(shouldAlignActiveId);
      return;
    }

    const handlePopState = () => {
      finishSwitch(
        renderedWorkspaceId !== undefined &&
          renderedWorkspaceId !== storeActiveWorkspaceId,
      );
    };

    const timeoutId = window.setTimeout(() => {
      finishSwitch(
        renderedWorkspaceId !== undefined &&
          renderedWorkspaceId !== storeActiveWorkspaceId,
      );
    }, WORKSPACE_SWITCH_TIMEOUT_MS);

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [
    renderedWorkspaceId,
    storeActiveWorkspaceId,
    switchFromWorkspaceId,
    effectiveWorkspaces,
    isSwitchingWorkspace,
  ]);

  return isSwitchingWorkspace;
}
