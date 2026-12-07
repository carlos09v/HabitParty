"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { COLUMN_WIDTH_CLASSES } from "@/constants/routine";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import type { BoardAlignment, ColumnWidthPreset } from "@/types/task-ui";
import {
  isValidAlignment,
  isValidColumnWidthPreset,
  type PersistedBoardLayout,
  persistBoardLayoutCookie,
  sanitizeColumnWidthsMap,
} from "@/utils/boardPreferences";

export interface UseRoutineBoardLayoutOptions {
  workspaceId?: string | null;
  defaultAlignment?: BoardAlignment;
  initialLayout?: PersistedBoardLayout;
}

export function useRoutineBoardLayout({
  workspaceId,
  defaultAlignment = "left",
  initialLayout,
}: UseRoutineBoardLayoutOptions = {}) {
  const storageKey = workspaceId
    ? `habitparty_board_layout_${workspaceId}`
    : "habitparty_board_layout_default";

  const [alignment, setAlignmentState] = useState<BoardAlignment>(
    initialLayout?.alignment ?? defaultAlignment,
  );
  const [columnWidths, setColumnWidths] = useState<
    Record<string, ColumnWidthPreset>
  >(() => initialLayout?.columnWidths ?? {});

  const alignmentRef = useRef(alignment);
  const columnWidthsRef = useRef(columnWidths);
  const initialLayoutRef = useRef(initialLayout);
  const initialLayoutWorkspaceRef = useRef<string | null | undefined>(
    initialLayout ? workspaceId : undefined,
  );
  const hydratedStorageKeyRef = useRef<string | null>(null);
  const userEditedStorageKeyRef = useRef<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    alignmentRef.current = alignment;
    columnWidthsRef.current = columnWidths;
    initialLayoutRef.current = initialLayout;
  }, [alignment, columnWidths, initialLayout]);

  // 1. Hidrata preferências do localStorage uma única vez por workspace (evita sobrescrita em router.refresh())
  useEffect(() => {
    if (
      hydratedStorageKeyRef.current === storageKey ||
      userEditedStorageKeyRef.current === storageKey
    ) {
      return;
    }
    hydratedStorageKeyRef.current = storageKey;

    const ssrLayout = initialLayoutRef.current;
    if (ssrLayout && initialLayoutWorkspaceRef.current === workspaceId) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(ssrLayout));
      } catch {
        // Falha silenciosa
      }
      return;
    }

    let nextAlignment: BoardAlignment = defaultAlignment;
    let nextWidths: Record<string, ColumnWidthPreset> = {};
    let hadStoredEntry = false;

    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const record = parsed as Record<string, unknown>;
          if (isValidAlignment(record.alignment)) {
            nextAlignment = record.alignment;
            hadStoredEntry = true;
          }
          nextWidths = sanitizeColumnWidthsMap(record.columnWidths);
          if (Object.keys(nextWidths).length > 0) {
            hadStoredEntry = true;
          }
        }
      }
    } catch {
      // Falha silenciosa em caso de indisponibilidade ou JSON inválido no localStorage
    }

    alignmentRef.current = nextAlignment;
    columnWidthsRef.current = nextWidths;
    setAlignmentState(nextAlignment);
    setColumnWidths(nextWidths);

    if (hadStoredEntry && workspaceId) {
      persistBoardLayoutCookie(workspaceId, {
        alignment: nextAlignment,
        columnWidths: nextWidths,
      });
    }
  }, [storageKey, defaultAlignment, workspaceId]);

  // 2. Persistência auxiliar (localStorage + Cookie SSR consolidado)
  const persistLayout = useCallback(
    (
      newAlignment: BoardAlignment,
      newWidths: Record<string, ColumnWidthPreset>,
    ) => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            alignment: newAlignment,
            columnWidths: newWidths,
          }),
        );
      } catch {
        // Falha silenciosa
      }
      persistBoardLayoutCookie(workspaceId, {
        alignment: newAlignment,
        columnWidths: newWidths,
      });
    },
    [storageKey, workspaceId],
  );

  const setAlignment = useCallback(
    (newAlignment: BoardAlignment) => {
      userEditedStorageKeyRef.current = storageKey;
      alignmentRef.current = newAlignment;
      setAlignmentState(newAlignment);
      persistLayout(newAlignment, columnWidthsRef.current);
    },
    [persistLayout, storageKey],
  );

  const setColumnWidth = useCallback(
    (columnId: string, width: ColumnWidthPreset) => {
      userEditedStorageKeyRef.current = storageKey;
      const safeWidth = isValidColumnWidthPreset(width) ? width : "normal";
      const next = { ...columnWidthsRef.current, [columnId]: safeWidth };
      columnWidthsRef.current = next;
      setColumnWidths(next);
      persistLayout(alignmentRef.current, next);
    },
    [persistLayout, storageKey],
  );

  const getColumnWidthClass = useCallback(
    (columnId: string): string => {
      const preset = columnWidths[columnId] || "normal";
      return COLUMN_WIDTH_CLASSES[preset] ?? COLUMN_WIDTH_CLASSES.normal;
    },
    [columnWidths],
  );

  return {
    alignment,
    setAlignment,
    columnWidths,
    setColumnWidth,
    getColumnWidthClass,
  };
}
