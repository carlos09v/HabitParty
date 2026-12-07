"use client";

import { useTranslations } from "next-intl";
import {
  type RefObject,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { updateBoardColumnOrder } from "@/actions/boardColumnActions";
import {
  MAX_COLUMNS_PREMIUM,
  MAX_VISIBLE_COLUMNS,
  resolveVisibleColumnIds,
} from "@/constants/routine";
import { useBoardColumnMutations } from "@/hooks/useBoardColumnMutations";
import {
  type ColumnFocusVisibilityPatch,
  useColumnFocusVisibilityToggle,
} from "@/hooks/useColumnFocusVisibilityToggle";
import {
  applyFocusRecordedToTask,
  useFocusTaskSync,
} from "@/hooks/useFocusTaskSync";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import type { BoardColumn, Task } from "@/types/task";
import type { ColumnInsertTarget } from "@/types/task-ui";
import { isNextRedirectError } from "@/utils/authRedirect";
import { isCompletedTodoSectionTask } from "@/utils/boardDnd";
import {
  computeNextVisibleColumnIds,
  persistVisibleColumnsClient,
  readVisibleColumnsStorage,
} from "@/utils/columnVisibility";
import { mapTaskInColumns } from "@/utils/taskMapper";

/**
 * Estado do quadro de rotina: colunas, visibilidade e mutações de colunas.
 * - Usuários Free: até MAX_VISIBLE_COLUMNS (4) colunas ativas.
 * - Usuários Premium: até MAX_COLUMNS_PREMIUM (6) colunas ativas simultaneamente com scroll horizontal.
 */
export function useRoutineColumns(
  initialColumns: BoardColumn[],
  isPremium = false,
  workspaceId?: string | null,
  initialVisibleColumnIds?: string[],
  targetColumnId?: string,
  onFocusTaskSynced?: (taskId: string, updater: (task: Task) => Task) => void,
  hasPendingTaskMovesRef?: RefObject<boolean>,
) {
  const t = useTranslations("tasks.hooks");
  const [columns, setColumns] = useState<BoardColumn[]>(initialColumns);
  const maxAllowed = isPremium ? MAX_COLUMNS_PREMIUM : MAX_VISIBLE_COLUMNS;
  const onFocusTaskSyncedRef = useRef(onFocusTaskSynced);
  const reorderChainRef = useRef<Promise<void>>(Promise.resolve());
  const reorderSeqRef = useRef(0);
  const inFlightColumnReordersRef = useRef(0);

  const { isDeletingColumn, deleteColumn, moveColumnToWorkspace } =
    useBoardColumnMutations({
      maxColumns: maxAllowed,
      messages: {
        deleteServerError: t("deleteColumnServerError"),
        deleteUnexpectedError: t("deleteColumnUnexpectedError"),
        deleteSuccess: (title) => t("deleteColumnSuccess", { title }),
        moveError: t("moveColumnError"),
        moveUnexpectedError: t("moveColumnUnexpectedError"),
        moveSuccess: (title, workspace) =>
          t("moveColumnSuccess", { title, workspace }),
        defaultWorkspaceName: t("defaultWorkspaceName"),
      },
    });

  // 1. Inicializa o estado com a preferência do Cookie (se vinda do SSR) ou com o padrão das primeiras colunas
  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(() =>
    resolveVisibleColumnIds(
      initialColumns.map((c) => c.id),
      initialVisibleColumnIds,
      maxAllowed,
      targetColumnId,
    ),
  );

  const columnsRef = useRef(columns);
  const visibleColumnIdsRef = useRef(visibleColumnIds);

  useIsomorphicLayoutEffect(() => {
    onFocusTaskSyncedRef.current = onFocusTaskSynced;
    columnsRef.current = columns;
    visibleColumnIdsRef.current = visibleColumnIds;
  }, [onFocusTaskSynced, columns, visibleColumnIds]);

  const loadedArchivedTaskIdsRef = useRef<Set<string>>(new Set());
  const unregisteredArchivedTaskIdsRef = useRef<Set<string>>(new Set());
  const consumedTargetColumnIdRef = useRef<string | undefined>(
    targetColumnId && initialColumns.some((c) => c.id === targetColumnId)
      ? targetColumnId
      : undefined,
  );
  const initialVisibleColumnIdsRef = useRef(initialVisibleColumnIds);
  const targetColumnIdRef = useRef(targetColumnId);
  const lastSyncedWorkspaceIdRef = useRef<string | null | undefined>(
    workspaceId,
  );
  const deferredInitialColumnsRef = useRef<BoardColumn[] | null>(null);

  useIsomorphicLayoutEffect(() => {
    initialVisibleColumnIdsRef.current = initialVisibleColumnIds;
    targetColumnIdRef.current = targetColumnId;
  }, [initialVisibleColumnIds, targetColumnId]);

  useEffect(() => {
    void workspaceId;
    loadedArchivedTaskIdsRef.current.clear();
    unregisteredArchivedTaskIdsRef.current.clear();
  }, [workspaceId]);

  const registerLoadedArchivedTasks = useCallback((tasks: Task[]) => {
    for (const task of tasks) {
      loadedArchivedTaskIdsRef.current.add(task.id);
      unregisteredArchivedTaskIdsRef.current.delete(task.id);
    }
  }, []);

  const unregisterLoadedArchivedTask = useCallback((taskId: string) => {
    if (loadedArchivedTaskIdsRef.current.delete(taskId)) {
      unregisteredArchivedTaskIdsRef.current.add(taskId);
    }
  }, []);

  const restoreLoadedArchivedTask = useCallback((taskId: string) => {
    if (unregisteredArchivedTaskIdsRef.current.delete(taskId)) {
      loadedArchivedTaskIdsRef.current.add(taskId);
    }
  }, []);

  const persistVisibleColumns = useCallback(
    (ids: string[]) => {
      persistVisibleColumnsClient(workspaceId, ids);
    },
    [workspaceId],
  );

  // 2. Sincroniza preferências do localStorage e reconcilia colunas removidas/limite
  // (sem depender de targetColumnId para nunca reverter a visibilidade quando ?columnId= é limpo da URL).
  const initialColumnIdsKey = initialColumns.map((c) => c.id).join(",");

  useEffect(() => {
    const allIds = initialColumnIdsKey ? initialColumnIdsKey.split(",") : [];
    const stored = readVisibleColumnsStorage(workspaceId);
    const hasStored = Boolean(stored && stored.length > 0);
    const isWorkspaceChange = lastSyncedWorkspaceIdRef.current !== workspaceId;
    lastSyncedWorkspaceIdRef.current = workspaceId;

    const preferredIds = hasStored
      ? stored
      : isWorkspaceChange
        ? initialVisibleColumnIdsRef.current
        : visibleColumnIdsRef.current;

    const activeTargetForSync =
      targetColumnIdRef.current && allIds.includes(targetColumnIdRef.current)
        ? targetColumnIdRef.current
        : undefined;
    const resolved = resolveVisibleColumnIds(
      allIds,
      preferredIds ?? undefined,
      maxAllowed,
      activeTargetForSync,
    );

    const current = visibleColumnIdsRef.current;
    const isSameAsCurrent =
      current.length === resolved.length &&
      current.every((id, index) => id === resolved[index]);
    const isSameAsStored =
      hasStored &&
      stored !== null &&
      stored.length === resolved.length &&
      stored.every((id, index) => id === resolved[index]);

    if (!isSameAsCurrent) {
      setVisibleColumnIds(resolved);
      visibleColumnIdsRef.current = resolved;
    }
    if (
      resolved.length > 0 &&
      (!isSameAsCurrent ||
        (hasStored && !isSameAsStored) ||
        (Boolean(activeTargetForSync) && !isSameAsStored))
    ) {
      persistVisibleColumns(resolved);
    }
  }, [workspaceId, maxAllowed, initialColumnIdsKey, persistVisibleColumns]);

  // 3. Sempre que houver um NOVO targetColumnId (ex: navegação vinda do Dashboard),
  // garante que a coluna esteja visível imediatamente — sem re-exibir colunas já ocultadas pelo usuário
  useEffect(() => {
    if (!targetColumnId) {
      consumedTargetColumnIdRef.current = undefined;
      return;
    }
    if (consumedTargetColumnIdRef.current === targetColumnId) return;
    const allIds = initialColumnIdsKey ? initialColumnIdsKey.split(",") : [];
    if (!allIds.includes(targetColumnId)) return;

    consumedTargetColumnIdRef.current = targetColumnId;
    setVisibleColumnIds((prev) => {
      if (prev.includes(targetColumnId)) return prev;
      const next = resolveVisibleColumnIds(
        allIds,
        prev,
        maxAllowed,
        targetColumnId,
      );
      visibleColumnIdsRef.current = next;
      persistVisibleColumns(next);
      return next;
    });
  }, [targetColumnId, initialColumnIdsKey, maxAllowed, persistVisibleColumns]);

  // Sincroniza colunas mantendo tarefas otimistas, mutações em voo, exclusões pendentes (Desfazer)
  // e arquivadas carregadas sob demanda. Quando há reordenação em voo, adia o payload em ref
  // para aplicá-lo assim que os movimentos terminarem (nunca descarta permanentemente).
  const applyInitialColumns = useCallback((nextInitial: BoardColumn[]) => {
    const serverTaskIds = new Set(
      nextInitial.flatMap((col) => col.tasks.map((t) => t.id)),
    );
    for (const id of serverTaskIds) {
      loadedArchivedTaskIdsRef.current.delete(id);
    }

    const optState = useOptimisticDashboardStore.getState();
    const inFlightSet = new Set(optState.inFlightTaskIds);
    const deletedSet = new Set(optState.deletedTaskIds);

    setColumns((current) => {
      const currentTasksById = new Map<string, Task>();
      const preservedArchivedByCol = new Map<string, Task[]>();
      for (const currentCol of current) {
        for (const task of currentCol.tasks) {
          currentTasksById.set(task.id, task);
          if (
            loadedArchivedTaskIdsRef.current.has(task.id) &&
            !serverTaskIds.has(task.id) &&
            !deletedSet.has(task.id)
          ) {
            const list = preservedArchivedByCol.get(currentCol.id) ?? [];
            list.push(
              task.columnId === currentCol.id
                ? task
                : { ...task, columnId: currentCol.id },
            );
            preservedArchivedByCol.set(currentCol.id, list);
          }
        }
      }

      return nextInitial.map((newCol) => {
        const currentCol = current.find((c) => c.id === newCol.id);
        const mergedServerTasks = newCol.tasks
          .filter((t) => !deletedSet.has(t.id))
          .map((t) =>
            inFlightSet.has(t.id) ? (currentTasksById.get(t.id) ?? t) : t,
          );
        const optimisticTasks =
          currentCol?.tasks.filter(
            (t) =>
              t.id.startsWith("temp-") &&
              !serverTaskIds.has(t.id) &&
              !deletedSet.has(t.id),
          ) ?? [];
        const preservedArchived = preservedArchivedByCol.get(newCol.id) ?? [];

        const hasTaskChanges =
          mergedServerTasks.length !== newCol.tasks.length ||
          mergedServerTasks.some((t, i) => t !== newCol.tasks[i]);

        if (
          !hasTaskChanges &&
          optimisticTasks.length === 0 &&
          preservedArchived.length === 0
        ) {
          return newCol;
        }

        const completedArchivedPreserved = preservedArchived.filter(
          isCompletedTodoSectionTask,
        ).length;

        return {
          ...newCol,
          tasks: [
            ...mergedServerTasks,
            ...optimisticTasks,
            ...preservedArchived,
          ],
          archivedTotalCount: Math.max(
            0,
            (newCol.archivedTotalCount ?? 0) - preservedArchived.length,
          ),
          archivedCompletedCount: Math.max(
            0,
            (newCol.archivedCompletedCount ?? 0) - completedArchivedPreserved,
          ),
        };
      });
    });
  }, []);

  const flushDeferredInitialColumns = useCallback(() => {
    if (
      !deferredInitialColumnsRef.current ||
      hasPendingTaskMovesRef?.current ||
      inFlightColumnReordersRef.current > 0
    ) {
      return;
    }
    const pending = deferredInitialColumnsRef.current;
    deferredInitialColumnsRef.current = null;
    applyInitialColumns(pending);
  }, [applyInitialColumns, hasPendingTaskMovesRef]);

  useEffect(() => {
    if (
      hasPendingTaskMovesRef?.current ||
      inFlightColumnReordersRef.current > 0
    ) {
      deferredInitialColumnsRef.current = initialColumns;
      return;
    }
    deferredInitialColumnsRef.current = null;
    applyInitialColumns(initialColumns);
  }, [initialColumns, hasPendingTaskMovesRef, applyInitialColumns]);

  // Atualiza métricas de foco e conclusão em tempo real quando sessões finalizam no SidebarFocusWidget
  useFocusTaskSync({
    onFocusRecorded: (
      taskId,
      durationMinutes,
      cycles,
      todayDurationMinutes,
    ) => {
      const updater = (t: Task) =>
        applyFocusRecordedToTask(
          t,
          durationMinutes,
          cycles,
          todayDurationMinutes,
        );
      setColumns((prev) => mapTaskInColumns(prev, taskId, updater));
      onFocusTaskSyncedRef.current?.(taskId, updater);
    },
    onTaskCompleted: (taskId, transformTask) => {
      setColumns((prev) => mapTaskInColumns(prev, taskId, transformTask));
      onFocusTaskSyncedRef.current?.(taskId, transformTask);
    },
  });

  const maxColumns = maxAllowed;
  const canCreateColumn = columns.length < maxColumns;

  const toggleColumnVisibility = useCallback(
    (columnId: string) => {
      const validIds = new Set(columnsRef.current.map((c) => c.id));
      const prev = visibleColumnIdsRef.current.filter((id) => validIds.has(id));
      let next: string[];
      let reachedLimit = false;

      if (prev.includes(columnId)) {
        if (prev.length <= 1) return;
        next = prev.filter((id) => id !== columnId);
      } else if (prev.length < maxAllowed) {
        next = [...prev, columnId];
      } else {
        next = [...prev.slice(0, maxAllowed - 1), columnId];
        reachedLimit = !isPremium;
      }

      setVisibleColumnIds(next);
      visibleColumnIdsRef.current = next;
      persistVisibleColumns(next);

      if (reachedLimit) {
        toast.info(t("freeColumnLimitToast", { max: maxAllowed }));
      }
    },
    [maxAllowed, isPremium, persistVisibleColumns, t],
  );

  const showAllColumns = useCallback(() => {
    const next = columnsRef.current.slice(0, maxAllowed).map((c) => c.id);
    setVisibleColumnIds(next);
    visibleColumnIdsRef.current = next;
    persistVisibleColumns(next);
  }, [maxAllowed, persistVisibleColumns]);

  const ensureColumnVisible = useCallback(
    (columnId: string) => {
      if (!columnsRef.current.some((c) => c.id === columnId)) return;
      const prev = visibleColumnIdsRef.current;
      if (prev.includes(columnId)) return;
      const next =
        prev.length < maxAllowed
          ? [...prev, columnId]
          : [...prev.slice(0, maxAllowed - 1), columnId];
      setVisibleColumnIds(next);
      visibleColumnIdsRef.current = next;
      persistVisibleColumns(next);
    },
    [maxAllowed, persistVisibleColumns],
  );

  const handleColumnReorder = useCallback(
    (reorderedColumns: BoardColumn[], previousColumns?: BoardColumn[]) => {
      if (!workspaceId) return;

      const payload = reorderedColumns.map((c, idx) => ({
        board_column_id: c.id,
        newIndex: idx,
      }));

      const reorderSeq = ++reorderSeqRef.current;
      inFlightColumnReordersRef.current += 1;
      reorderChainRef.current = reorderChainRef.current
        .then(async () => {
          const res = await updateBoardColumnOrder(workspaceId, payload);
          if (!res.success) {
            if (previousColumns && reorderSeq === reorderSeqRef.current) {
              startTransition(() => {
                columnsRef.current = previousColumns;
                setColumns(previousColumns);
              });
            }
            toast.error(res.error || t("reorderColumnsError"));
          }
        })
        .catch((error) => {
          if (isNextRedirectError(error)) return;
          if (previousColumns && reorderSeq === reorderSeqRef.current) {
            startTransition(() => {
              columnsRef.current = previousColumns;
              setColumns(previousColumns);
            });
          }
          toast.error(t("reorderColumnsError"));
        })
        .finally(() => {
          inFlightColumnReordersRef.current = Math.max(
            0,
            inFlightColumnReordersRef.current - 1,
          );
          if (inFlightColumnReordersRef.current === 0) {
            flushDeferredInitialColumns();
          }
        });
    },
    [workspaceId, t, flushDeferredInitialColumns],
  );

  const handleColumnSaved = useCallback(
    (
      savedCol: BoardColumn,
      isEdit?: boolean,
      insertTarget?: ColumnInsertTarget | null,
    ) => {
      if (isEdit) {
        setColumns((prev) => {
          const next = prev.map((c) =>
            c.id === savedCol.id
              ? {
                  ...c,
                  title: savedCol.title,
                  icon: savedCol.icon,
                  includeInFocus: savedCol.includeInFocus,
                  linkedFocusActivityId: savedCol.linkedFocusActivityId,
                }
              : c,
          );
          columnsRef.current = next;
          return next;
        });
      } else if (insertTarget) {
        const currentCols = columnsRef.current;
        const existingIdx = currentCols.findIndex((c) => c.id === savedCol.id);
        const resolvedSavedCol: BoardColumn =
          existingIdx >= 0
            ? {
                ...currentCols[existingIdx],
                title: savedCol.title || currentCols[existingIdx].title,
                icon: savedCol.icon || currentCols[existingIdx].icon,
                includeInFocus: savedCol.includeInFocus,
                linkedFocusActivityId: savedCol.linkedFocusActivityId,
              }
            : savedCol;
        const baseCols =
          existingIdx >= 0
            ? currentCols.filter((c) => c.id !== savedCol.id)
            : currentCols;
        const refIdx = baseCols.findIndex(
          (c) => c.id === insertTarget.referenceColumnId,
        );
        const insertIdx =
          refIdx < 0
            ? baseCols.length
            : insertTarget.position === "left"
              ? refIdx
              : refIdx + 1;
        const nextCols = [
          ...baseCols.slice(0, insertIdx),
          resolvedSavedCol,
          ...baseCols.slice(insertIdx),
        ].map((c, idx) => ({ ...c, order: idx }));

        setColumns(nextCols);
        columnsRef.current = nextCols;

        // O backend (CreateBoardColumnUseCase) já aceita orderIndex e desloca as colunas;
        // só reenvia reorder (serializado em reorderChainRef) se a posição final divergir.
        const backendAlreadyPositioned =
          existingIdx >= 0
            ? existingIdx === insertIdx
            : savedCol.order === insertIdx &&
              baseCols.every((c, idx) => c.order === idx);

        if (workspaceId && !backendAlreadyPositioned) {
          handleColumnReorder(nextCols, [...baseCols, resolvedSavedCol]);
        }

        const currentVis = visibleColumnIdsRef.current;
        if (!currentVis.includes(savedCol.id)) {
          const visRefIdx = currentVis.indexOf(insertTarget.referenceColumnId);
          let nextVis: string[];
          if (visRefIdx >= 0) {
            const visInsertIdx =
              insertTarget.position === "left" ? visRefIdx : visRefIdx + 1;
            const withInserted = [
              ...currentVis.slice(0, visInsertIdx),
              savedCol.id,
              ...currentVis.slice(visInsertIdx),
            ];
            nextVis = withInserted.slice(0, maxAllowed);
          } else {
            nextVis =
              currentVis.length < maxAllowed
                ? [...currentVis, savedCol.id]
                : [...currentVis.slice(0, maxAllowed - 1), savedCol.id];
          }
          setVisibleColumnIds(nextVis);
          visibleColumnIdsRef.current = nextVis;
          persistVisibleColumns(nextVis);
        }
      } else {
        setColumns((prev) => {
          if (prev.some((c) => c.id === savedCol.id)) {
            columnsRef.current = prev;
            return prev;
          }
          const next = [...prev, savedCol];
          columnsRef.current = next;
          return next;
        });
        if (
          !visibleColumnIdsRef.current.includes(savedCol.id) &&
          visibleColumnIdsRef.current.length < maxAllowed
        ) {
          toggleColumnVisibility(savedCol.id);
        }
      }
    },
    [
      handleColumnReorder,
      maxAllowed,
      toggleColumnVisibility,
      workspaceId,
      persistVisibleColumns,
    ],
  );

  const removeColumnFromVisible = useCallback(
    (columnId: string, remainingColumns: BoardColumn[]) => {
      const remainingIds = remainingColumns.map((c) => c.id);
      const nextVisible = computeNextVisibleColumnIds(
        visibleColumnIdsRef.current,
        columnId,
        remainingIds,
        maxAllowed,
      );
      persistVisibleColumns(nextVisible);
      setVisibleColumnIds(nextVisible);
      visibleColumnIdsRef.current = nextVisible;
    },
    [maxAllowed, persistVisibleColumns],
  );

  const handleDeleteColumn = useCallback(
    async (column: BoardColumn) => {
      return deleteColumn(column, {
        onDeleted: (deletedId) => {
          for (const task of column.tasks) {
            loadedArchivedTaskIdsRef.current.delete(task.id);
          }
          const remainingColumns = columnsRef.current.filter(
            (c) => c.id !== deletedId,
          );
          setColumns(remainingColumns);
          columnsRef.current = remainingColumns;
          removeColumnFromVisible(deletedId, remainingColumns);
        },
      });
    },
    [deleteColumn, removeColumnFromVisible],
  );

  const handleMoveColumnToWorkspace = useCallback(
    async (
      column: BoardColumn,
      targetWorkspaceId: string,
      targetWorkspaceName?: string,
    ) => {
      return moveColumnToWorkspace(
        column,
        targetWorkspaceId,
        targetWorkspaceName,
        {
          onMoved: (movedId) => {
            const remainingColumns = columnsRef.current.filter(
              (c) => c.id !== movedId,
            );
            setColumns(remainingColumns);
            columnsRef.current = remainingColumns;
            removeColumnFromVisible(movedId, remainingColumns);
          },
        },
      );
    },
    [moveColumnToWorkspace, removeColumnFromVisible],
  );

  const applyFocusVisibilityPatch = useCallback(
    (columnId: string, patch: ColumnFocusVisibilityPatch) => {
      setColumns((prev) => {
        const next = prev.map((c) =>
          c.id === columnId
            ? {
                ...c,
                includeInFocus: patch.includeInFocus,
                linkedFocusActivityId: patch.linkedFocusActivityId,
              }
            : c,
        );
        columnsRef.current = next;
        return next;
      });
    },
    [],
  );

  const handleToggleColumnFocusVisibility = useColumnFocusVisibilityToggle({
    applyPatch: applyFocusVisibilityPatch,
  });

  return {
    columns,
    setColumns,
    flushDeferredInitialColumns,
    registerLoadedArchivedTasks,
    unregisterLoadedArchivedTask,
    restoreLoadedArchivedTask,
    visibleColumnIds,
    toggleColumnVisibility,
    showAllColumns,
    ensureColumnVisible,
    canCreateColumn,
    maxColumns,
    handleColumnSaved,
    handleDeleteColumn,
    isDeletingColumn,
    handleMoveColumnToWorkspace,
    handleColumnReorder,
    handleToggleColumnFocusVisibility,
  };
}
