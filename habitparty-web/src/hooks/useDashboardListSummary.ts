"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveDashboardVisibleColumnIds } from "@/constants/routine";
import { useBoardColumnMutations } from "@/hooks/useBoardColumnMutations";
import {
  type ColumnFocusVisibilityPatch,
  useColumnFocusVisibilityToggle,
} from "@/hooks/useColumnFocusVisibilityToggle";
import { useContextMenu } from "@/hooks/useContextMenu";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useWorkspaceWriteGuard } from "@/hooks/useWorkspaceWriteGuard";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  DashboardColumnOption,
  DashboardListSummaryProps,
} from "@/types/dashboard";
import type { BoardColumn } from "@/types/task";
import {
  appendVisibleColumnIfSpaceAllows,
  readVisibleColumnsStorage,
  removeVisibleColumnIfPresent,
} from "@/utils/columnVisibility";
import { isTaskConsideredDone } from "@/utils/taskMapper";

export function useDashboardListSummary({
  initialVisibleColumnIds,
  columns,
  onColumnsChange: setColumns,
  onColumnDeleted,
  workspaces = [],
  onColumnMoved,
  createColumnTrigger = 0,
  maxColumns,
  activeWorkspaceId,
  isReadOnly = false,
  isPremium = false,
  tasks,
}: Pick<
  DashboardListSummaryProps,
  | "initialVisibleColumnIds"
  | "columns"
  | "onColumnsChange"
  | "onColumnDeleted"
  | "workspaces"
  | "onColumnMoved"
  | "createColumnTrigger"
  | "maxColumns"
  | "activeWorkspaceId"
  | "isReadOnly"
  | "isPremium"
  | "tasks"
>) {
  const t = useTranslations("dashboard.listSummary");

  const [savedVisibleIds, setSavedVisibleIds] = useState<string[] | null>(
    () => initialVisibleColumnIds ?? null,
  );

  useEffect(() => {
    if (!activeWorkspaceId) {
      setSavedVisibleIds(initialVisibleColumnIds ?? null);
      return;
    }
    const stored = readVisibleColumnsStorage(activeWorkspaceId);
    if (stored) {
      setSavedVisibleIds(stored);
      return;
    }
    setSavedVisibleIds(initialVisibleColumnIds ?? null);
  }, [activeWorkspaceId, initialVisibleColumnIds]);

  const activeColumns = useMemo(() => {
    if (columns.length <= maxColumns) {
      return columns;
    }
    const activeIds = new Set(
      resolveDashboardVisibleColumnIds(columns, savedVisibleIds, maxColumns),
    );
    const filtered = columns.filter((c) => c.id && activeIds.has(c.id));
    return filtered.length > 0
      ? filtered.slice(0, maxColumns)
      : columns.slice(0, maxColumns);
  }, [columns, maxColumns, savedVisibleIds]);

  const surplusCount = !isPremium
    ? Math.max(0, columns.length - maxColumns)
    : 0;
  const isLimitReached = columns.length >= maxColumns;

  // Pré-computa contadores por coluna em uma única passagem O(T) apenas para colunas visíveis/ativas
  const columnCountsMap = useMemo(() => {
    if (!tasks) return null;
    const activeColIds = new Set(
      columns.map((c) => c.id).filter((id): id is string => Boolean(id)),
    );
    const map = new Map<string, { completed: number; total: number }>();
    for (const task of tasks) {
      if (!task.columnId || !activeColIds.has(task.columnId)) continue;
      const entry = map.get(task.columnId) || { completed: 0, total: 0 };
      entry.total += 1;
      if (isTaskConsideredDone(task)) entry.completed += 1;
      map.set(task.columnId, entry);
    }
    return map;
  }, [columns, tasks]);

  const {
    contextMenu: rawContextMenu,
    openContextMenu,
    toggleFromButton,
    closeContextMenu,
  } = useContextMenu<BoardColumn>();

  const [columnToEdit, setColumnToEdit] = useState<BoardColumn | null>(null);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [columnToDelete, setColumnToDelete] = useState<BoardColumn | null>(
    null,
  );

  const columnsRef = useLatestRef(columns);
  const savedVisibleIdsRef = useLatestRef(savedVisibleIds);
  const tasksRef = useLatestRef(tasks);

  const {
    isDeletingColumn: isDeleting,
    deleteColumn,
    moveColumnToWorkspace,
  } = useBoardColumnMutations({
    maxColumns,
    messages: {
      deleteServerError: t("deleteColumnError"),
      deleteUnexpectedError: t("deleteColumnUnexpectedError"),
      deleteSuccess: (title) => t("deleteColumnSuccess", { title }),
      moveError: t("moveColumnError"),
      moveUnexpectedError: t("moveColumnUnexpectedError"),
      moveSuccess: (title, workspace) =>
        t("moveColumnSuccess", { title, workspace }),
      defaultWorkspaceName: t("defaultWorkspaceName"),
      untitledColumn: t("untitled"),
    },
  });

  const performMoveColumnToWorkspace = useCallback(
    async (
      col: BoardColumn,
      targetWorkspaceId: string,
      targetWorkspaceName: string,
    ): Promise<boolean> => {
      closeContextMenu();
      const targetWs = workspaces.find((ws) => ws.id === targetWorkspaceId);
      const resolvedName =
        targetWorkspaceName || targetWs?.name || t("defaultWorkspaceName");

      return moveColumnToWorkspace(col, targetWorkspaceId, resolvedName, {
        onMoved: (movedColumnId, destWorkspaceId, destWorkspaceName) => {
          const nextColumns = columnsRef.current.filter(
            (c) => c.id !== movedColumnId,
          );
          const remainingIds = nextColumns
            .map((c) => c.id)
            .filter((id): id is string => Boolean(id));

          const nextVisibleIds = removeVisibleColumnIfPresent(
            activeWorkspaceId,
            movedColumnId,
            remainingIds,
            savedVisibleIdsRef.current,
            maxColumns,
          );
          if (nextVisibleIds) {
            setSavedVisibleIds(nextVisibleIds);
          }

          if (onColumnMoved) {
            onColumnMoved(movedColumnId, destWorkspaceId, destWorkspaceName);
          } else {
            setColumns(nextColumns);
          }
        },
      });
    },
    [
      activeWorkspaceId,
      closeContextMenu,
      columnsRef,
      maxColumns,
      moveColumnToWorkspace,
      onColumnMoved,
      savedVisibleIdsRef,
      setColumns,
      t,
      workspaces,
    ],
  );

  const {
    openUpgradeModal,
    ensureWriteAccess,
    availableTargetWorkspaces,
    handleMoveLockedWorkspace,
    handleMoveColumnToWorkspaceSafe: handleMoveColumnToWorkspace,
  } = useWorkspaceWriteGuard({
    workspaces,
    activeWorkspaceId,
    isPremium,
    isReadOnlyOverride: isReadOnly,
    translationNamespace: "dashboard.listSummary",
    onMoveColumnToWorkspace: performMoveColumnToWorkspace,
  });

  const ensureWritable = useCallback(
    () => ensureWriteAccess(t("readOnlyActionError")),
    [ensureWriteAccess, t],
  );

  const handleOpenCreateModal = useCallback(() => {
    if (!ensureWritable()) return;
    if (activeWorkspaceId && !useWorkspaceStore.getState().activeWorkspaceId) {
      useWorkspaceStore.getState().setActiveWorkspaceId(activeWorkspaceId);
    }
    setColumnToEdit(null);
    setIsColumnModalOpen(true);
  }, [activeWorkspaceId, ensureWritable]);

  const buildBoardColumn = useCallback(
    (column: DashboardColumnOption): BoardColumn => ({
      id: column.id || "",
      title: column.name || t("untitled"),
      order: column.orderIndex ?? 0,
      icon: column.icon || "sun",
      includeInFocus: column.includeInFocus !== false,
      linkedFocusActivityId: column.linkedFocusActivityId ?? null,
      tasks: [],
    }),
    [t],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, column: DashboardColumnOption) => {
      openContextMenu(e, buildBoardColumn(column));
    },
    [buildBoardColumn, openContextMenu],
  );

  const handleMenuButtonClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, column: DashboardColumnOption) => {
      toggleFromButton(
        e,
        buildBoardColumn(column),
        (current, next) => current?.id === next.id,
      );
    },
    [buildBoardColumn, toggleFromButton],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!columnToDelete?.id) return;
    if (!ensureWritable()) {
      setColumnToDelete(null);
      return;
    }
    const taskIdsInColumn =
      tasksRef.current
        ?.filter((task) => task.columnId === columnToDelete.id)
        .map((task) => task.id) ?? [];

    await deleteColumn(columnToDelete, {
      taskIdsInColumn,
      onDeleted: (deletedId) => {
        const remainingIds = columnsRef.current
          .filter((c) => c.id && c.id !== deletedId)
          .map((c) => c.id as string);
        const nextVisibleIds = removeVisibleColumnIfPresent(
          activeWorkspaceId,
          deletedId,
          remainingIds,
          savedVisibleIdsRef.current,
          maxColumns,
        );
        if (nextVisibleIds) {
          setSavedVisibleIds(nextVisibleIds);
        }
        setColumns((prev) => prev.filter((c) => c.id !== deletedId));
        onColumnDeleted?.(deletedId);
        setColumnToDelete(null);
      },
    });
  }, [
    activeWorkspaceId,
    columnToDelete,
    columnsRef,
    deleteColumn,
    ensureWritable,
    maxColumns,
    onColumnDeleted,
    savedVisibleIdsRef,
    setColumns,
    tasksRef,
  ]);

  const handleColumnSaved = useCallback(
    (savedCol: BoardColumn, isEditing?: boolean) => {
      if (isEditing) {
        setColumns((prev) =>
          prev.map((c) =>
            c.id === savedCol.id
              ? {
                  ...c,
                  name: savedCol.title,
                  icon: savedCol.icon,
                  includeInFocus: savedCol.includeInFocus,
                  linkedFocusActivityId: savedCol.linkedFocusActivityId,
                }
              : c,
          ),
        );
      } else {
        const nextVisibleIds = appendVisibleColumnIfSpaceAllows(
          activeWorkspaceId,
          savedCol.id,
          maxColumns,
          savedVisibleIdsRef.current,
        );
        if (nextVisibleIds) {
          setSavedVisibleIds(nextVisibleIds);
        }
        setColumns((prev) => [
          ...prev,
          {
            id: savedCol.id,
            name: savedCol.title,
            icon: savedCol.icon,
            orderIndex: savedCol.order,
            isVisible: true,
            includeInFocus: savedCol.includeInFocus ?? true,
            linkedFocusActivityId: savedCol.linkedFocusActivityId ?? null,
            isReadOnly,
            archivedCompletedCount: 0,
            archivedTotalCount: 0,
            completedTasks: 0,
            totalTasks: 0,
          },
        ]);
      }
      setIsColumnModalOpen(false);
      setColumnToEdit(null);
    },
    [activeWorkspaceId, isReadOnly, maxColumns, savedVisibleIdsRef, setColumns],
  );

  const beforeToggleFocusVisibility = useCallback(() => {
    if (!ensureWritable()) return false;
    closeContextMenu();
    return true;
  }, [ensureWritable, closeContextMenu]);

  const applyFocusVisibilityPatch = useCallback(
    (columnId: string, patch: ColumnFocusVisibilityPatch) => {
      setColumns((prev) =>
        prev.map((c) =>
          c.id === columnId
            ? {
                ...c,
                includeInFocus: patch.includeInFocus,
                linkedFocusActivityId: patch.linkedFocusActivityId,
              }
            : c,
        ),
      );
    },
    [setColumns],
  );

  const handleToggleColumnFocusVisibility = useColumnFocusVisibilityToggle({
    beforeToggle: beforeToggleFocusVisibility,
    applyPatch: applyFocusVisibilityPatch,
  });

  const handleRequestEditColumn = useCallback(
    (col: BoardColumn) => {
      if (!ensureWritable()) return;
      setColumnToEdit(col);
      setIsColumnModalOpen(true);
    },
    [ensureWritable],
  );

  const handleRequestDeleteColumn = useCallback(
    (col: BoardColumn) => {
      if (!ensureWritable()) return;
      setColumnToDelete(col);
    },
    [ensureWritable],
  );

  const prevCreateTriggerRef = useRef(createColumnTrigger);
  const handleOpenCreateModalRef = useLatestRef(handleOpenCreateModal);
  useEffect(() => {
    if (createColumnTrigger > prevCreateTriggerRef.current) {
      prevCreateTriggerRef.current = createColumnTrigger;
      handleOpenCreateModalRef.current();
    }
  }, [createColumnTrigger, handleOpenCreateModalRef]);

  return {
    columns,
    activeColumns,
    surplusCount,
    isLimitReached,
    columnCountsMap,
    availableTargetWorkspaces,
    contextMenu: {
      isOpen: rawContextMenu.isOpen,
      position: rawContextMenu.position,
      column: rawContextMenu.data,
    },
    closeContextMenu,
    columnToEdit,
    isColumnModalOpen,
    setIsColumnModalOpen,
    setColumnToEdit,
    openUpgradeModal,
    columnToDelete,
    setColumnToDelete,
    isDeleting,
    handleOpenCreateModal,
    handleContextMenu,
    handleMenuButtonClick,
    handleDeleteConfirm,
    handleColumnSaved,
    handleRequestEditColumn,
    handleRequestDeleteColumn,
    handleMoveColumnToWorkspace,
    handleMoveLockedWorkspace,
    handleToggleColumnFocusVisibility,
  };
}
