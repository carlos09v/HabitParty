"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { toast } from "sonner";
import { updateBoardColumn } from "@/actions/boardColumnActions";
import type { BoardColumn } from "@/types/task";
import { isNextRedirectError } from "@/utils/authRedirect";

export interface ColumnFocusVisibilityPatch {
  includeInFocus: boolean;
  linkedFocusActivityId: string | null;
}

interface UseColumnFocusVisibilityToggleOptions {
  /** Função opcional executada antes da mutação (retornar `false` aborta). */
  beforeToggle?: (column: BoardColumn) => boolean;
  /** Aplica o patch otimista (e o rollback em caso de erro) no estado local do chamador. */
  applyPatch: (columnId: string, patch: ColumnFocusVisibilityPatch) => void;
}

/**
 * Hook compartilhado entre `/tasks` (`useRoutineColumns`) e `/dashboard` (`useDashboardListSummary`)
 * para alternar `includeInFocus` de uma lista com atualização otimista, rollback seguro e proteção
 * contra `NEXT_REDIRECT` em caso de expiração de sessão.
 */
export function useColumnFocusVisibilityToggle({
  beforeToggle,
  applyPatch,
}: UseColumnFocusVisibilityToggleOptions) {
  const tMenus = useTranslations("dashboard.taskShared.contextMenu");

  return useCallback(
    async (column: BoardColumn) => {
      if (beforeToggle && !beforeToggle(column)) {
        return;
      }
      const previousInclude = column.includeInFocus !== false;
      const previousLinkedId = column.linkedFocusActivityId ?? null;
      const nextInclude = !previousInclude;
      const nextLinkedId = nextInclude ? previousLinkedId : null;

      applyPatch(column.id, {
        includeInFocus: nextInclude,
        linkedFocusActivityId: nextLinkedId,
      });

      try {
        const res = await updateBoardColumn(column.id, {
          includeInFocus: nextInclude,
          ...(nextInclude ? {} : { clearLinkedFocusActivity: true }),
        });
        if (!res.success) {
          throw new Error(res.error || tMenus("focusToggleError"));
        }
        toast.success(
          nextInclude
            ? tMenus("focusShownSuccess")
            : tMenus("focusHiddenSuccess"),
        );
      } catch (error) {
        if (isNextRedirectError(error)) return;
        applyPatch(column.id, {
          includeInFocus: previousInclude,
          linkedFocusActivityId: previousLinkedId,
        });
        toast.error(
          error instanceof Error && error.message
            ? error.message
            : tMenus("focusToggleError"),
        );
      }
    },
    [beforeToggle, applyPatch, tMenus],
  );
}
