"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import {
  deleteBoardColumn,
  moveBoardColumnToWorkspace,
} from "@/actions/boardColumnActions";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { BoardColumn } from "@/types/task";
import { isNextRedirectError } from "@/utils/authRedirect";
import { appendVisibleColumnIfSpaceAllows } from "@/utils/columnVisibility";

export interface BoardColumnMutationMessages {
  deleteServerError: string;
  deleteUnexpectedError: string;
  deleteSuccess: (title: string) => string;
  moveError: string;
  moveUnexpectedError: string;
  moveSuccess: (title: string, workspace: string) => string;
  defaultWorkspaceName: string;
  untitledColumn?: string;
}

export interface UseBoardColumnMutationsOptions {
  maxColumns: number;
  messages: BoardColumnMutationMessages;
}

/**
 * Hook compartilhado entre Dashboard e Tasks para exclusão e movimentação
 * de colunas entre workspaces, garantindo guarda de concorrência, limpeza do
 * Focus Timer, tratamento de `NEXT_REDIRECT` e atualização de visibilidade no destino.
 */
export function useBoardColumnMutations({
  maxColumns,
  messages,
}: UseBoardColumnMutationsOptions) {
  const [isDeletingColumn, setIsDeletingColumn] = useState(false);
  const isDeletingColumnRef = useRef(false);
  const movingColumnIdsRef = useRef<Set<string>>(new Set());
  const messagesRef = useRef(messages);
  useIsomorphicLayoutEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const deleteColumn = useCallback(
    async (
      column: BoardColumn,
      options?: {
        taskIdsInColumn?: string[];
        onDeleted?: (columnId: string) => void;
      },
    ): Promise<boolean> => {
      if (!column.id || isDeletingColumnRef.current) return false;
      isDeletingColumnRef.current = true;
      setIsDeletingColumn(true);
      try {
        const res = await deleteBoardColumn(column.id);
        if (!res.success) {
          toast.error(res.error || messagesRef.current.deleteServerError);
          return false;
        }

        const taskIds =
          options?.taskIdsInColumn ?? column.tasks.map((task) => task.id);
        if (taskIds.length > 0) {
          const focusStore = useFocusTimerStore.getState();
          for (const taskId of taskIds) {
            focusStore.handleExternalTaskRemovedOrCompleted(taskId);
          }
        }

        options?.onDeleted?.(column.id);
        toast.success(
          messagesRef.current.deleteSuccess(
            column.title || messagesRef.current.untitledColumn || "",
          ),
        );
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(messagesRef.current.deleteUnexpectedError);
        return false;
      } finally {
        isDeletingColumnRef.current = false;
        setIsDeletingColumn(false);
      }
    },
    [],
  );

  const moveColumnToWorkspace = useCallback(
    async (
      column: BoardColumn,
      targetWorkspaceId: string,
      targetWorkspaceName?: string,
      options?: {
        onMoved?: (
          columnId: string,
          targetWorkspaceId: string,
          resolvedWorkspaceName: string,
        ) => void;
      },
    ): Promise<boolean> => {
      if (!column.id || movingColumnIdsRef.current.has(column.id)) return false;
      movingColumnIdsRef.current.add(column.id);
      try {
        const res = await moveBoardColumnToWorkspace(column.id, {
          targetWorkspaceId,
        });
        if (!res.success) {
          toast.error(res.error || messagesRef.current.moveError);
          return false;
        }

        appendVisibleColumnIfSpaceAllows(
          targetWorkspaceId,
          column.id,
          maxColumns,
        );

        const resolvedWorkspaceName =
          targetWorkspaceName || messagesRef.current.defaultWorkspaceName;

        options?.onMoved?.(column.id, targetWorkspaceId, resolvedWorkspaceName);

        toast.success(
          messagesRef.current.moveSuccess(
            column.title || messagesRef.current.untitledColumn || "",
            resolvedWorkspaceName,
          ),
        );
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(messagesRef.current.moveUnexpectedError);
        return false;
      } finally {
        movingColumnIdsRef.current.delete(column.id);
      }
    },
    [maxColumns],
  );

  return {
    isDeletingColumn,
    deleteColumn,
    moveColumnToWorkspace,
  };
}
