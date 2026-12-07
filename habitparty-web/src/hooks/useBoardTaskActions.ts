"use client";

import { useTranslations } from "next-intl";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { startTransition, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { createTask, deleteTask } from "@/actions/taskActions";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import {
  applyOptimisticHabitChange,
  applyOptimisticHabitRollback,
  applyOptimisticTaskRollback,
  applyOptimisticTaskToggle,
  type HabitRollbackState,
  type TaskToggleRollbackState,
  useTaskMutations,
} from "@/hooks/useTaskMutations";
import { useUserStore } from "@/store/userStore";
import {
  registerPendingBoardMove,
  useWorkspaceStore,
} from "@/store/workspaceStore";
import type {
  BoardColumn,
  CreateTaskDTO,
  Task,
  TaskTypeOption,
  UpdateTaskOrderDTO,
} from "@/types/task";
import type { WorkspaceResponseDTO } from "@/types/workspace";
import { redirectToSessionExpiredSignIn } from "@/utils/authRedirect";
import { reindexTasksOrder } from "@/utils/boardDnd";
import { soundEffects } from "@/utils/soundEffects";
import {
  buildQuickCreateTaskPayload,
  mapTaskInColumns,
  mapTaskResponseToTask,
  removeTaskFromColumns,
} from "@/utils/taskMapper";

interface UseBoardTaskActionsOptions {
  columns: BoardColumn[];
  setColumns: Dispatch<SetStateAction<BoardColumn[]>>;
  workspaceId?: string | null;
  workspaces?: WorkspaceResponseDTO[];
  hasPendingTaskMovesRef?: RefObject<boolean>;
  onPendingMovesSettled?: () => void;
  onTaskUpdatedInDetails?: (task: Task) => void;
  onTempTaskReconciled?: (tempId: string, realTask: Task) => void;
  onTaskDeleted?: (taskId: string) => void;
  onTaskDeleteRolledBack?: (taskId: string) => void;
}

const MOVE_COALESCE_DELAY_MS = 250;
const MAX_MOVE_CHUNK_SIZE = 500;

let quickCreateTempSeq = 0;

/**
 * Reverte cirurgicamente apenas a coluna e ordem das tarefas das colunas afetadas por um batch falho,
 * preservando mutações concorrentes (toggles, edições, criação/exclusão de outras tarefas).
 */
function applySurgicalMoveRollback(
  currentColumns: BoardColumn[],
  rollbackSnapshot: BoardColumn[],
  touchedColumnIds: ReadonlySet<string>,
): BoardColumn[] {
  const liveTaskById = new Map<string, Task>();
  for (const col of currentColumns) {
    for (const task of col.tasks) {
      liveTaskById.set(task.id, task);
    }
  }

  const snapshotTaskIdsInTouched = new Set<string>();
  const snapshotByColId = new Map<string, BoardColumn>();
  for (const col of rollbackSnapshot) {
    if (touchedColumnIds.has(col.id)) {
      snapshotByColId.set(col.id, col);
      for (const task of col.tasks) {
        snapshotTaskIdsInTouched.add(task.id);
      }
    }
  }

  return currentColumns.map((col) => {
    if (!touchedColumnIds.has(col.id)) return col;
    const snapCol = snapshotByColId.get(col.id);
    if (!snapCol) return col;

    // Restaura tarefas do snapshot na ordem original (usando objetos vivos se ainda existirem)
    const restoredTasks: Task[] = [];
    for (const snapTask of snapCol.tasks) {
      const liveTask = liveTaskById.get(snapTask.id);
      if (liveTask) {
        restoredTasks.push({ ...liveTask, columnId: col.id });
      }
    }

    // Preserva tarefas criadas/inseridas nesta coluna após o snapshot
    for (const liveTask of col.tasks) {
      if (!snapshotTaskIdsInTouched.has(liveTask.id)) {
        restoredTasks.push(liveTask);
      }
    }

    return {
      ...col,
      tasks: reindexTasksOrder(restoredTasks),
    };
  });
}

async function persistTaskMoveUpdates(
  updates: UpdateTaskOrderDTO[],
  options?: { keepalive?: boolean },
): Promise<{ success: boolean; error?: string; sessionExpired?: boolean }> {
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

/**
 * Hook dedicado às ações e mutações assíncronas de tarefas do quadro Kanban.
 * Mantém referências estáveis via columnsRef para evitar re-renders em cascata durante Drag-and-Drop.
 */
export function useBoardTaskActions({
  columns,
  setColumns,
  workspaceId,
  workspaces,
  hasPendingTaskMovesRef,
  onPendingMovesSettled,
  onTaskUpdatedInDetails,
  onTempTaskReconciled,
  onTaskDeleted,
  onTaskDeleteRolledBack,
}: UseBoardTaskActionsOptions) {
  const t = useTranslations("tasks.hooks");
  const columnsRef = useRef(columns);
  const onPendingMovesSettledRef = useRef(onPendingMovesSettled);
  const deletedTempTaskIdsRef = useRef<Set<string>>(new Set());
  const moveChainRef = useRef<Promise<void>>(Promise.resolve());
  const moveSeqRef = useRef(0);
  const latestSeqByColumnIdRef = useRef<Map<string, number>>(new Map());
  const pendingMoveColumnIdsRef = useRef<Set<string>>(new Set());
  const pendingMoveTasksByColumnRef = useRef<Map<string, Task[]>>(new Map());
  const pendingMoveSnapshotRef = useRef<BoardColumn[] | null>(null);
  const pendingMoveSuccessCallbacksRef = useRef<Array<() => void>>([]);
  const moveFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightMovesCountRef = useRef(0);
  const isUnmountedRef = useRef(false);

  useIsomorphicLayoutEffect(() => {
    onPendingMovesSettledRef.current = onPendingMovesSettled;
  }, [onPendingMovesSettled]);

  const syncPendingMoveFlag = useCallback(() => {
    const isPending =
      pendingMoveColumnIdsRef.current.size > 0 ||
      inFlightMovesCountRef.current > 0;
    if (hasPendingTaskMovesRef) {
      hasPendingTaskMovesRef.current = isPending;
    }
    if (!isPending && !isUnmountedRef.current) {
      onPendingMovesSettledRef.current?.();
    }
  }, [hasPendingTaskMovesRef]);

  const enqueueMoveBatch = useCallback(
    (
      updates: UpdateTaskOrderDTO[],
      rollbackSnapshot: BoardColumn[] | null,
      touchedColumnIds: string[],
      flushSeq: number,
      options?: { keepalive?: boolean; onSuccessCallbacks?: Array<() => void> },
    ) => {
      if (updates.length === 0) return;

      const effectiveWorkspaceId =
        workspaceId ?? useWorkspaceStore.getState().activeWorkspaceId;
      useWorkspaceStore.getState().markBoardOrderDirty(effectiveWorkspaceId);

      inFlightMovesCountRef.current += 1;
      syncPendingMoveFlag();

      const nextMovePromise = moveChainRef.current
        .then(async () => {
          const res = await persistTaskMoveUpdates(updates, options);
          if (res.success) {
            if (!isUnmountedRef.current && options?.onSuccessCallbacks) {
              for (const cb of options.onSuccessCallbacks) {
                cb();
              }
            }
            return;
          }
          if (!res.sessionExpired && !isUnmountedRef.current) {
            // Reverte cirurgicamente apenas as colunas deste batch que não foram sobrescritas por um arrasto mais recente
            if (rollbackSnapshot) {
              const colsToRevert = new Set(
                touchedColumnIds.filter(
                  (colId) =>
                    (latestSeqByColumnIdRef.current.get(colId) ?? 0) <=
                    flushSeq,
                ),
              );
              if (colsToRevert.size > 0) {
                startTransition(() => {
                  setColumns((prev) => {
                    const reverted = applySurgicalMoveRollback(
                      prev,
                      rollbackSnapshot,
                      colsToRevert,
                    );
                    columnsRef.current = reverted;
                    return reverted;
                  });
                });
              }
            }
            toast.error(res.error || t("movePositionError"));
          }
        })
        .catch(() => {
          if (!isUnmountedRef.current) {
            toast.error(t("movePositionError"));
          }
        })
        .finally(() => {
          inFlightMovesCountRef.current = Math.max(
            0,
            inFlightMovesCountRef.current - 1,
          );
          syncPendingMoveFlag();
        });

      moveChainRef.current = nextMovePromise;
      registerPendingBoardMove(nextMovePromise);
    },
    [setColumns, syncPendingMoveFlag, t, workspaceId],
  );

  const flushPendingMoves = useCallback(
    (options?: { keepalive?: boolean }) => {
      if (moveFlushTimerRef.current !== null) {
        clearTimeout(moveFlushTimerRef.current);
        moveFlushTimerRef.current = null;
      }

      if (pendingMoveColumnIdsRef.current.size === 0) {
        syncPendingMoveFlag();
        return;
      }

      const touchedColumnIds = Array.from(pendingMoveColumnIdsRef.current);
      const bufferedTasksByCol = new Map(pendingMoveTasksByColumnRef.current);
      const rollbackSnapshot = pendingMoveSnapshotRef.current;
      const successCallbacks = pendingMoveSuccessCallbacksRef.current;
      const flushSeq = moveSeqRef.current;

      pendingMoveColumnIdsRef.current.clear();
      pendingMoveTasksByColumnRef.current.clear();
      pendingMoveSnapshotRef.current = null;
      pendingMoveSuccessCallbacksRef.current = [];

      // Calcula linha de base anterior para enviar apenas o diff (evita estourar limite de 500 itens e reduz payload)
      const baselineByTaskId = new Map<
        string,
        { boardColumnId: string; orderIndex: number }
      >();
      if (rollbackSnapshot) {
        for (const col of rollbackSnapshot) {
          col.tasks.forEach((taskItem, idx) => {
            if (!taskItem.id || taskItem.id.startsWith("temp-")) return;
            baselineByTaskId.set(taskItem.id, {
              boardColumnId: col.id,
              orderIndex: idx,
            });
          });
        }
      }

      const dedupedUpdates = new Map<string, UpdateTaskOrderDTO>();
      for (const colId of touchedColumnIds) {
        const liveCol = columnsRef.current.find((c) => c.id === colId);
        const colTasks = liveCol?.tasks ?? bufferedTasksByCol.get(colId) ?? [];
        colTasks.forEach((taskItem, idx) => {
          if (!taskItem.id || taskItem.id.startsWith("temp-")) return;
          const prevPos = baselineByTaskId.get(taskItem.id);
          if (
            prevPos &&
            prevPos.boardColumnId === colId &&
            prevPos.orderIndex === idx
          ) {
            return;
          }
          dedupedUpdates.set(taskItem.id, {
            taskId: taskItem.id,
            boardColumnId: colId,
            newOrderIndex: idx,
          });
        });
      }

      const updates = Array.from(dedupedUpdates.values());
      if (updates.length === 0) {
        syncPendingMoveFlag();
        return;
      }

      enqueueMoveBatch(updates, rollbackSnapshot, touchedColumnIds, flushSeq, {
        keepalive: options?.keepalive,
        onSuccessCallbacks: successCallbacks,
      });
    },
    [enqueueMoveBatch, syncPendingMoveFlag],
  );

  useEffect(() => {
    isUnmountedRef.current = false;
    const handlePageHide = () => {
      flushPendingMoves({ keepalive: true });
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      flushPendingMoves({ keepalive: true });
      isUnmountedRef.current = true;
    };
  }, [flushPendingMoves]);

  useIsomorphicLayoutEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  const handleTaskSaved = useCallback(
    (savedTask: Task, targetColumnId: string) => {
      setColumns((prev) => {
        const existedInOtherColumn = prev.some(
          (col) =>
            col.id !== targetColumnId &&
            col.tasks.some((t) => t.id === savedTask.id),
        );

        return prev.map((col) => {
          const existsInThisCol = col.tasks.some((t) => t.id === savedTask.id);

          if (col.id === targetColumnId) {
            if (existsInThisCol) {
              return {
                ...col,
                tasks: col.tasks.map((t) =>
                  t.id === savedTask.id ? savedTask : t,
                ),
              };
            }
            // Ao mover entre colunas via modal, o backend desloca os índices e posiciona em newOrderIndex: 0
            return {
              ...col,
              tasks: existedInOtherColumn
                ? reindexTasksOrder([savedTask, ...col.tasks])
                : [...col.tasks, savedTask],
            };
          }

          if (existsInThisCol) {
            return {
              ...col,
              tasks: col.tasks.filter((t) => t.id !== savedTask.id),
            };
          }

          return col;
        });
      });
    },
    [setColumns],
  );

  const handleQuickCreateTask = useCallback(
    async (
      title: string,
      targetColumnId: string,
      taskType: TaskTypeOption = "TODO",
      extraPayload?: Partial<CreateTaskDTO>,
    ): Promise<boolean> => {
      quickCreateTempSeq += 1;
      const tempId = `temp-${Date.now()}-${quickCreateTempSeq}`;
      const userTimeZone = useUserStore.getState().user?.timezone;
      const wsState = useWorkspaceStore.getState();
      const effectiveWorkspaceId = workspaceId ?? wsState.activeWorkspaceId;
      const wsList =
        workspaces && workspaces.length > 0 ? workspaces : wsState.workspaces;
      const activeWs = wsList.find((w) => w.id === effectiveWorkspaceId);
      const workspaceMeta = activeWs
        ? { id: activeWs.id, name: activeWs.name }
        : effectiveWorkspaceId
          ? { id: effectiveWorkspaceId }
          : undefined;

      const { payload, optimisticTask } = buildQuickCreateTaskPayload(
        title,
        targetColumnId,
        taskType,
        extraPayload,
        tempId,
        userTimeZone,
      );
      const enrichedOptimisticTask: Task = workspaceMeta
        ? {
            ...optimisticTask,
            workspaceId: workspaceMeta.id,
            workspaceName: workspaceMeta.name,
          }
        : optimisticTask;

      setColumns((prev) =>
        prev.map((col) =>
          col.id === targetColumnId
            ? { ...col, tasks: [...col.tasks, enrichedOptimisticTask] }
            : col,
        ),
      );

      const res = await createTask(targetColumnId, payload);
      if (res.success && res.data) {
        // Se o usuário excluiu o card temporário enquanto o POST estava em voo, deleta imediatamente no servidor
        if (deletedTempTaskIdsRef.current.has(tempId)) {
          deletedTempTaskIdsRef.current.delete(tempId);
          if (res.data.id) {
            void deleteTask(res.data.id, false);
          }
          setColumns((prev) => removeTaskFromColumns(prev, tempId));
          return true;
        }

        const currentColumnWithTemp = columnsRef.current.find((col) =>
          col.tasks.some((t) => t.id === tempId),
        );
        const resolvedColumnId = currentColumnWithTemp?.id ?? targetColumnId;
        const realTask = mapTaskResponseToTask(
          res.data,
          resolvedColumnId,
          userTimeZone,
          workspaceMeta,
        );

        const tempIndexInCol = currentColumnWithTemp
          ? currentColumnWithTemp.tasks.findIndex((t) => t.id === tempId)
          : -1;
        const wasMovedAcrossColumns = Boolean(
          currentColumnWithTemp && currentColumnWithTemp.id !== targetColumnId,
        );
        const wasReorderedIntraColumn = Boolean(
          currentColumnWithTemp &&
            currentColumnWithTemp.id === targetColumnId &&
            tempIndexInCol >= 0 &&
            tempIndexInCol !== currentColumnWithTemp.tasks.length - 1,
        );
        const movedColumnUpdates: UpdateTaskOrderDTO[] | null =
          currentColumnWithTemp &&
          (wasMovedAcrossColumns || wasReorderedIntraColumn)
            ? currentColumnWithTemp.tasks
                .map((t) => (t.id === tempId ? realTask : t))
                .filter((item) => item.id && !item.id.startsWith("temp-"))
                .map((item, idx) => ({
                  taskId: item.id,
                  boardColumnId: currentColumnWithTemp.id,
                  newOrderIndex: idx,
                }))
            : null;

        setColumns((prev) =>
          prev.map((col) => {
            const hasTemp = col.tasks.some((t) => t.id === tempId);
            if (!hasTemp) return col;
            return {
              ...col,
              tasks: col.tasks.map((t, idx) =>
                t.id === tempId
                  ? { ...realTask, columnId: col.id, order: idx }
                  : t,
              ),
            };
          }),
        );

        onTempTaskReconciled?.(tempId, realTask);

        // Se o card foi movido para outra coluna ou reordenado na mesma coluna durante o POST, persiste com o UUID real
        if (
          movedColumnUpdates &&
          movedColumnUpdates.length > 0 &&
          currentColumnWithTemp
        ) {
          const nextSeq = ++moveSeqRef.current;
          latestSeqByColumnIdRef.current.set(currentColumnWithTemp.id, nextSeq);
          enqueueMoveBatch(
            movedColumnUpdates,
            null,
            [currentColumnWithTemp.id],
            nextSeq,
          );
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("habitparty:tasks-changed"));
        }
        soundEffects.playCreateSound();
        return true;
      }

      deletedTempTaskIdsRef.current.delete(tempId);
      setColumns((prev) => removeTaskFromColumns(prev, tempId));
      const errMsg = !res.success ? res.error : t("quickCreateError");
      toast.error(errMsg || t("quickCreateError"));
      return false;
    },
    [
      enqueueMoveBatch,
      onTempTaskReconciled,
      setColumns,
      t,
      workspaceId,
      workspaces,
    ],
  );

  const handleTaskMove = useCallback(
    (
      taskId: string,
      targetColumnId: string,
      _newIndex: number,
      allTargetTasks?: Task[],
      previousColumns?: BoardColumn[],
      onSuccess?: () => void,
    ) => {
      if (pendingMoveSnapshotRef.current === null && previousColumns) {
        pendingMoveSnapshotRef.current = previousColumns;
      }

      const sourceColId = previousColumns?.find((c) =>
        c.tasks.some((item) => item.id === taskId),
      )?.id;

      if (allTargetTasks) {
        for (const [colId, buffered] of pendingMoveTasksByColumnRef.current) {
          if (colId !== targetColumnId) {
            pendingMoveTasksByColumnRef.current.set(
              colId,
              buffered.filter((item) => item.id !== taskId),
            );
          }
        }
        pendingMoveTasksByColumnRef.current.set(targetColumnId, allTargetTasks);
      }

      const nextSeq = ++moveSeqRef.current;
      pendingMoveColumnIdsRef.current.add(targetColumnId);
      latestSeqByColumnIdRef.current.set(targetColumnId, nextSeq);
      if (sourceColId && sourceColId !== targetColumnId) {
        pendingMoveColumnIdsRef.current.add(sourceColId);
        latestSeqByColumnIdRef.current.set(sourceColId, nextSeq);
      }
      if (onSuccess) {
        pendingMoveSuccessCallbacksRef.current.push(onSuccess);
      }
      syncPendingMoveFlag();

      const effectiveWorkspaceId =
        workspaceId ?? useWorkspaceStore.getState().activeWorkspaceId;
      useWorkspaceStore.getState().markBoardOrderDirty(effectiveWorkspaceId);

      if (moveFlushTimerRef.current !== null) {
        clearTimeout(moveFlushTimerRef.current);
      }
      moveFlushTimerRef.current = setTimeout(() => {
        flushPendingMoves();
      }, MOVE_COALESCE_DELAY_MS);
    },
    [flushPendingMoves, syncPendingMoveFlag, workspaceId],
  );

  const handleTaskDetailsUpdate = useCallback(
    (updatedTask: Task) => {
      onTaskUpdatedInDetails?.(updatedTask);
      setColumns((prev) =>
        mapTaskInColumns(prev, updatedTask.id, () => updatedTask),
      );
    },
    [setColumns, onTaskUpdatedInDetails],
  );

  const findTask = useCallback((taskId: string) => {
    for (const col of columnsRef.current) {
      const found = col.tasks.find((t) => t.id === taskId);
      if (found) return found;
    }
    return undefined;
  }, []);

  const onOptimisticToggle = useCallback(
    (taskId: string, completed: boolean) => {
      const nowIso = new Date().toISOString();
      setColumns((prev) =>
        mapTaskInColumns(prev, taskId, (t) =>
          applyOptimisticTaskToggle(t, completed, nowIso),
        ),
      );
    },
    [setColumns],
  );

  const onOptimisticHabit = useCallback(
    (taskId: string, delta: number) => {
      const timeZone = useUserStore.getState().user?.timezone;
      setColumns((prev) =>
        mapTaskInColumns(prev, taskId, (t) =>
          applyOptimisticHabitChange(t, delta, timeZone),
        ),
      );
    },
    [setColumns],
  );

  const onRollbackToggle = useCallback(
    (taskId: string, previousState: TaskToggleRollbackState) => {
      setColumns((prev) =>
        mapTaskInColumns(prev, taskId, (t) =>
          applyOptimisticTaskRollback(t, previousState),
        ),
      );
    },
    [setColumns],
  );

  const onRollbackHabit = useCallback(
    (taskId: string, previousState: HabitRollbackState) => {
      setColumns((prev) =>
        mapTaskInColumns(prev, taskId, (t) =>
          applyOptimisticHabitRollback(t, previousState),
        ),
      );
    },
    [setColumns],
  );

  const onOptimisticDelete = useCallback(
    (task: Task, targetColumnId?: string) => {
      if (task.id.startsWith("temp-")) {
        deletedTempTaskIdsRef.current.add(task.id);
      }
      onTaskDeleted?.(task.id);
      setColumns((prev) => {
        if (!targetColumnId) {
          return removeTaskFromColumns(prev, task.id);
        }
        return prev.map((col) =>
          col.id === targetColumnId
            ? { ...col, tasks: col.tasks.filter((t) => t.id !== task.id) }
            : col,
        );
      });
    },
    [setColumns, onTaskDeleted],
  );

  const onRollbackDelete = useCallback(
    (task: Task, targetColumnId?: string) => {
      const colId = targetColumnId || task.columnId;
      if (!colId) return;
      onTaskDeleteRolledBack?.(task.id);
      setColumns((prev) =>
        prev.map((col) =>
          col.id === colId ? { ...col, tasks: [...col.tasks, task] } : col,
        ),
      );
    },
    [setColumns, onTaskDeleteRolledBack],
  );

  const onTaskDuplicated = useCallback(
    (duplicatedTask: Task, targetColumnId: string, sourceTaskId?: string) => {
      setColumns((prev) =>
        prev.map((col) => {
          if (col.id !== targetColumnId) return col;
          if (!sourceTaskId) {
            return { ...col, tasks: [...col.tasks, duplicatedTask] };
          }
          const sourceIndex = col.tasks.findIndex((t) => t.id === sourceTaskId);
          if (sourceIndex === -1) {
            return { ...col, tasks: [...col.tasks, duplicatedTask] };
          }
          const nextTasks = [...col.tasks];
          nextTasks.splice(sourceIndex + 1, 0, duplicatedTask);
          return {
            ...col,
            tasks: nextTasks.map((t, idx) => ({ ...t, order: idx })),
          };
        }),
      );
    },
    [setColumns],
  );

  const onReconcileTask = useCallback(
    (reconciledTask: Task) => {
      setColumns((prev) =>
        mapTaskInColumns(prev, reconciledTask.id, () => reconciledTask),
      );
    },
    [setColumns],
  );

  const {
    handleToggleComplete,
    pendingUncheckConfirmation,
    isConfirmingUncheck,
    confirmPendingUncheck,
    cancelPendingUncheck,
    handleReopenTodo,
    reopenPendingUncheck,
    isReopeningTodo,
    handleHabitChange,
    handleDeleteTask,
    scheduleUndoDeleteTask,
    handleDuplicateTask,
    duplicatingTaskIds,
  } = useTaskMutations({
    findTask,
    onOptimisticToggle,
    onOptimisticHabit,
    onRollbackToggle,
    onRollbackHabit,
    onOptimisticDelete,
    onRollbackDelete,
    onTaskDuplicated,
    onTaskUpdatedInDetails,
    onReconcileTask,
  });

  return {
    handleDuplicateTask,
    duplicatingTaskIds,
    handleTaskSaved,
    handleQuickCreateTask,
    handleDeleteTask,
    scheduleUndoDeleteTask,
    handleTaskMove,
    handleTaskDetailsUpdate,
    handleToggleComplete,
    pendingUncheckConfirmation,
    isConfirmingUncheck,
    confirmPendingUncheck,
    cancelPendingUncheck,
    handleReopenTodo,
    reopenPendingUncheck,
    isReopeningTodo,
    handleHabitChange,
  };
}
