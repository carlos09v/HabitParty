"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { FREE_ACTIVE_WORKSPACE_LIMIT } from "@/constants/routine";
import { useUIStore } from "@/store/uiStore";
import type { BoardColumn } from "@/types/task";

export { FREE_ACTIVE_WORKSPACE_LIMIT };

export interface GuardWorkspaceOption {
  id?: string | null;
  name?: string | null;
  isReadOnly?: boolean;
}

export interface UseWorkspaceWriteGuardOptions {
  workspaces: ReadonlyArray<GuardWorkspaceOption>;
  activeWorkspaceId?: string | null;
  isPremium: boolean;
  isReadOnlyOverride?: boolean;
  translationNamespace?: "tasks.container" | "dashboard.listSummary";
  onMoveColumnToWorkspace?: (
    column: BoardColumn,
    targetWorkspaceId: string,
    targetWorkspaceName: string,
  ) => Promise<boolean>;
  onColumnMoved?: (columnId: string) => void;
}

/**
 * Gerencia o estado de bloqueio somente-leitura para workspaces excedentes (≥ 3º workspace sem VIP),
 * provendo guards de escrita e validação de movimentação de listas entre workspaces.
 */
export function useWorkspaceWriteGuard({
  workspaces,
  activeWorkspaceId,
  isPremium,
  isReadOnlyOverride,
  translationNamespace = "tasks.container",
  onMoveColumnToWorkspace,
  onColumnMoved,
}: UseWorkspaceWriteGuardOptions) {
  const t = useTranslations(translationNamespace);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  const activeWorkspaceIndex = useMemo(() => {
    if (!activeWorkspaceId) return 0;
    const idx = workspaces.findIndex((w) => w.id === activeWorkspaceId);
    return idx >= 0 ? idx : 0;
  }, [workspaces, activeWorkspaceId]);

  const isWorkspaceReadOnly =
    isReadOnlyOverride !== undefined
      ? isReadOnlyOverride
      : !isPremium && activeWorkspaceIndex >= FREE_ACTIVE_WORKSPACE_LIMIT;

  const ensureWriteAccess = useCallback(
    (errorMessage: string): boolean => {
      if (isWorkspaceReadOnly) {
        openUpgradeModal();
        toast.error(errorMessage);
        return false;
      }
      return true;
    },
    [isWorkspaceReadOnly, openUpgradeModal],
  );

  const handleMoveLockedWorkspace = useCallback(
    (reason: "source" | "target", workspaceName?: string) => {
      openUpgradeModal();
      toast.error(
        reason === "source"
          ? t("readOnlyMoveSourceToast")
          : t("readOnlyMoveTargetToast", {
              workspace: workspaceName || t("defaultWorkspaceName"),
            }),
      );
    },
    [openUpgradeModal, t],
  );

  const availableTargetWorkspaces = useMemo(
    () =>
      workspaces
        .map((ws, index) => ({
          id: ws.id || "",
          name: ws.name || t("defaultWorkspaceName"),
          isLocked:
            ws.isReadOnly !== undefined
              ? Boolean(ws.isReadOnly)
              : !isPremium && index >= FREE_ACTIVE_WORKSPACE_LIMIT,
        }))
        .filter((ws) => ws.id && ws.id !== activeWorkspaceId),
    [workspaces, activeWorkspaceId, isPremium, t],
  );

  const handleMoveColumnToWorkspaceSafe = useCallback(
    async (
      column: BoardColumn,
      targetWorkspaceId: string,
      targetWorkspaceName: string,
    ) => {
      if (!onMoveColumnToWorkspace) return false;
      const targetMeta = availableTargetWorkspaces.find(
        (ws) => ws.id === targetWorkspaceId,
      );
      if (isWorkspaceReadOnly) {
        handleMoveLockedWorkspace("source");
        return false;
      }
      if (targetMeta?.isLocked) {
        handleMoveLockedWorkspace("target", targetMeta.name);
        return false;
      }

      const moved = await onMoveColumnToWorkspace(
        column,
        targetWorkspaceId,
        targetWorkspaceName,
      );
      if (moved) {
        onColumnMoved?.(column.id);
      }
      return moved;
    },
    [
      availableTargetWorkspaces,
      isWorkspaceReadOnly,
      handleMoveLockedWorkspace,
      onMoveColumnToWorkspace,
      onColumnMoved,
    ],
  );

  return {
    isWorkspaceReadOnly,
    openUpgradeModal,
    ensureWriteAccess,
    availableTargetWorkspaces,
    handleMoveLockedWorkspace,
    handleMoveColumnToWorkspaceSafe,
  };
}
