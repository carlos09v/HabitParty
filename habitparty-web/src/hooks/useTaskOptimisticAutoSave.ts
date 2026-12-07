"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { updateTask } from "@/actions/taskActions";
import { useUserStore } from "@/store/userStore";
import type { ChecklistItem, Task } from "@/types/task";
import { calculateTaskReward } from "@/utils/economy";
import {
  buildUpdateTaskPayload,
  reconcileTaskWithServerDTO,
} from "@/utils/taskMapper";

interface UseTaskOptimisticAutoSaveOptions {
  task: Task | null | undefined;
  checklistRef: RefObject<ChecklistItem[]>;
  onTaskUpdate?: (task: Task) => void;
  applyFieldsToLocalState: (
    sourceTask: Task,
    fieldsToSync?: Partial<Task>,
  ) => void;
  onNewTaskSelected?: (task: Task) => void;
  onBeforeTaskSwitch?: () => void;
  onDescriptionSaveStatusChange?: (status: "idle" | "saving" | "saved") => void;
}

const SYNCED_EXTERNAL_STRING_FIELDS = [
  "title",
  "description",
  "dueDate",
  "dueTime",
  "startTime",
  "dueEndTime",
] as const;

function areStringArraysEqual(a?: string[], b?: string[]): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, index) => item === listB[index]);
}

function areChecklistsEqual(a?: ChecklistItem[], b?: ChecklistItem[]): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, index) => {
    const other = listB[index];
    return (
      Boolean(other) &&
      item.id === other.id &&
      item.name === other.name &&
      Boolean(item.isCompleted) === Boolean(other.isCompleted) &&
      Boolean(item.isRewarded) === Boolean(other.isRewarded)
    );
  });
}

/**
 * Gerencia a fila serializada de auto-save por microtask com reconciliação otimista,
 * rollback automático em caso de erro de rede/validação e sincronização bidirecional
 * quando campos externos da mesma tarefa mudam enquanto o popover está aberto.
 */
export function useTaskOptimisticAutoSave({
  task,
  checklistRef,
  onTaskUpdate,
  applyFieldsToLocalState,
  onNewTaskSelected,
  onBeforeTaskSwitch,
  onDescriptionSaveStatusChange,
}: UseTaskOptimisticAutoSaveOptions) {
  const t = useTranslations("tasks.hooks");

  const latestTaskRef = useRef<Task | undefined>(task ?? undefined);
  const confirmedTaskRef = useRef<Task | undefined>(task ?? undefined);
  const confirmedByTaskIdRef = useRef<Map<string, Task>>(new Map());
  const latestSeqByTaskIdRef = useRef<Map<string, number>>(new Map());
  const latestDescSeqByTaskIdRef = useRef<Map<string, number>>(new Map());
  const inFlightBatchesByTaskIdRef = useRef<
    Map<string, Map<number, Partial<Task>>>
  >(new Map());
  const pendingBatchRef = useRef<{
    task: Task;
    fields: Partial<Task>;
    previousConfirmed: Task;
    seq: number;
  } | null>(null);
  const flushScheduledRef = useRef(false);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const saveSequenceRef = useRef(0);
  const syncedTaskIdRef = useRef<string | undefined>(task?.id);
  const isMountedRef = useRef(true);
  const onTaskUpdateRef = useRef(onTaskUpdate);
  const applyFieldsToLocalStateRef = useRef(applyFieldsToLocalState);
  const onBeforeTaskSwitchRef = useRef(onBeforeTaskSwitch);
  const onDescriptionSaveStatusChangeRef = useRef(
    onDescriptionSaveStatusChange,
  );
  const tRef = useRef(t);

  useEffect(() => {
    onTaskUpdateRef.current = onTaskUpdate;
    applyFieldsToLocalStateRef.current = applyFieldsToLocalState;
    onBeforeTaskSwitchRef.current = onBeforeTaskSwitch;
    onDescriptionSaveStatusChangeRef.current = onDescriptionSaveStatusChange;
    tRef.current = t;
  }, [
    onTaskUpdate,
    applyFieldsToLocalState,
    onBeforeTaskSwitch,
    onDescriptionSaveStatusChange,
    t,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const flushPendingBatch = useCallback(() => {
    flushScheduledRef.current = false;
    const batch = pendingBatchRef.current;
    pendingBatchRef.current = null;
    if (!batch) return;

    const {
      task: snapshotTask,
      fields: patchedFields,
      previousConfirmed: capturedConfirmed,
      seq: batchSeq,
    } = batch;

    const requestTimeZone = useUserStore.getState().user?.timezone;
    const payload = buildUpdateTaskPayload(
      snapshotTask,
      undefined,
      requestTimeZone,
    );

    let taskInFlight = inFlightBatchesByTaskIdRef.current.get(snapshotTask.id);
    if (!taskInFlight) {
      taskInFlight = new Map();
      inFlightBatchesByTaskIdRef.current.set(snapshotTask.id, taskInFlight);
    }
    taskInFlight.set(batchSeq, patchedFields);

    saveChainRef.current = saveChainRef.current
      .then(async () => {
        const previousConfirmed =
          confirmedByTaskIdRef.current.get(snapshotTask.id) ??
          capturedConfirmed;
        const isLatestDescForTask =
          "description" in patchedFields &&
          latestDescSeqByTaskIdRef.current.get(snapshotTask.id) === batchSeq;
        const rollbackToConfirmed = (errorMessage?: string) => {
          toast.error(errorMessage || tRef.current("saveChangesError"));
          const isLatestForTask =
            latestSeqByTaskIdRef.current.get(snapshotTask.id) === batchSeq;
          const isStillViewingTask =
            syncedTaskIdRef.current === snapshotTask.id &&
            batchSeq === saveSequenceRef.current;
          if (isLatestForTask) {
            onTaskUpdateRef.current?.(previousConfirmed);
          }
          if (
            isLatestDescForTask &&
            syncedTaskIdRef.current === snapshotTask.id &&
            isMountedRef.current
          ) {
            onDescriptionSaveStatusChangeRef.current?.("idle");
          }
          if (isStillViewingTask) {
            latestTaskRef.current = previousConfirmed;
            if (isMountedRef.current) {
              applyFieldsToLocalStateRef.current(previousConfirmed);
              if ("checklist" in patchedFields && previousConfirmed.checklist) {
                checklistRef.current = previousConfirmed.checklist;
                applyFieldsToLocalStateRef.current(previousConfirmed, {
                  checklist: previousConfirmed.checklist,
                });
              }
            }
          }
        };

        try {
          const res = await updateTask(snapshotTask.id, payload);
          const isLatestForTask =
            latestSeqByTaskIdRef.current.get(snapshotTask.id) === batchSeq;
          const isStillViewingTask =
            syncedTaskIdRef.current === snapshotTask.id &&
            batchSeq === saveSequenceRef.current;

          if (!res.success) {
            rollbackToConfirmed(res.error);
          } else if (res.data) {
            const responseTimeZone = useUserStore.getState().user?.timezone;
            const serverChecklist = res.data.checklist;
            let finalChecklist =
              syncedTaskIdRef.current === snapshotTask.id
                ? checklistRef.current
                : (serverChecklist ?? snapshotTask.checklist);
            const difficultyDowngraded = Boolean(
              patchedFields.difficulty && patchedFields.difficulty !== "HARD",
            );
            if (
              difficultyDowngraded &&
              finalChecklist &&
              finalChecklist.some((item) => Boolean(item.isRewarded))
            ) {
              const serverRewardById = new Map(
                (serverChecklist ?? []).map((item) => [
                  item.id,
                  Boolean(item.isRewarded),
                ]),
              );
              finalChecklist = finalChecklist.map((item) => ({
                ...item,
                isRewarded:
                  item.id && serverRewardById.has(item.id)
                    ? Boolean(serverRewardById.get(item.id))
                    : false,
              }));
            }
            const currentConfirmed = confirmedByTaskIdRef.current.get(
              snapshotTask.id,
            );
            const liveTaskForLocation =
              syncedTaskIdRef.current === snapshotTask.id
                ? latestTaskRef.current
                : currentConfirmed;
            const resolvedColumnId =
              liveTaskForLocation?.columnId || snapshotTask.columnId || "";
            const resolvedWorkspaceId =
              liveTaskForLocation?.workspaceId ?? snapshotTask.workspaceId;
            const resolvedWorkspaceName =
              liveTaskForLocation?.workspaceName ?? snapshotTask.workspaceName;
            const completionChangedExternally = Boolean(
              currentConfirmed &&
                Boolean(currentConfirmed.completed) !==
                  Boolean(snapshotTask.completed),
            );
            const baseForReconcile: Task = {
              ...(completionChangedExternally && currentConfirmed
                ? {
                    ...snapshotTask,
                    completed: currentConfirmed.completed,
                    hasClaimedReward: currentConfirmed.hasClaimedReward,
                    claimedXp: currentConfirmed.claimedXp,
                    claimedCoins: currentConfirmed.claimedCoins,
                    claimedEffortUnits: currentConfirmed.claimedEffortUnits,
                    claimedDifficulty: currentConfirmed.claimedDifficulty,
                    lastCompletedAt: currentConfirmed.lastCompletedAt,
                    recentCompletedDates: currentConfirmed.recentCompletedDates,
                  }
                : snapshotTask),
              columnId: resolvedColumnId,
              workspaceId: resolvedWorkspaceId,
              workspaceName: resolvedWorkspaceName,
            };
            const syncedTask = reconcileTaskWithServerDTO(
              baseForReconcile,
              res.data,
              {
                columnId: resolvedColumnId,
                checklist: finalChecklist,
                timeZone: responseTimeZone,
                preserveCompletionState: completionChangedExternally,
              },
            );
            confirmedByTaskIdRef.current.set(snapshotTask.id, syncedTask);
            if (syncedTaskIdRef.current === snapshotTask.id) {
              confirmedTaskRef.current = syncedTask;
            }
            if (isLatestForTask) {
              onTaskUpdateRef.current?.(syncedTask);
            }
            if (
              isLatestDescForTask &&
              syncedTaskIdRef.current === snapshotTask.id &&
              isMountedRef.current
            ) {
              onDescriptionSaveStatusChangeRef.current?.("saved");
            }
            if (isStillViewingTask) {
              latestTaskRef.current = syncedTask;
              if (isMountedRef.current) {
                applyFieldsToLocalStateRef.current(syncedTask, {
                  dueDate: syncedTask.dueDate,
                  dueTime: syncedTask.dueTime,
                  startTime: syncedTask.startTime,
                  dueEndTime: syncedTask.dueEndTime,
                  isAllDay: syncedTask.isAllDay,
                  difficulty: syncedTask.difficulty,
                  importanceType: syncedTask.importanceType,
                  isHardcoreModeEnabled: syncedTask.isHardcoreModeEnabled,
                  reminderType: syncedTask.reminderType,
                  ...(difficultyDowngraded && finalChecklist
                    ? { checklist: finalChecklist }
                    : {}),
                });
              }
            }
            if (typeof window !== "undefined") {
              window.dispatchEvent(new Event("habitparty:tasks-changed"));
            }
          }
        } catch {
          rollbackToConfirmed();
        } finally {
          const activeBatches = inFlightBatchesByTaskIdRef.current.get(
            snapshotTask.id,
          );
          if (activeBatches) {
            activeBatches.delete(batchSeq);
            if (activeBatches.size === 0) {
              inFlightBatchesByTaskIdRef.current.delete(snapshotTask.id);
            }
          }
        }
      })
      .catch(() => {
        // Garante que a fila de auto-save jamais fique envenenada por rejeições imprevistas
      });
  }, [checklistRef]);

  useEffect(() => {
    if (!task) {
      if (syncedTaskIdRef.current) {
        onBeforeTaskSwitchRef.current?.();
      }
      flushPendingBatch();
      saveSequenceRef.current += 1;
      syncedTaskIdRef.current = undefined;
      latestTaskRef.current = undefined;
      confirmedTaskRef.current = undefined;
      return;
    }

    if (syncedTaskIdRef.current === task.id) {
      const prevConfirmed = confirmedTaskRef.current;
      const pending =
        pendingBatchRef.current?.task.id === task.id
          ? pendingBatchRef.current.fields
          : {};
      const inFlightMap = inFlightBatchesByTaskIdRef.current.get(task.id);
      const inFlightFields: Partial<Task> = {};
      if (inFlightMap) {
        for (const fields of inFlightMap.values()) {
          Object.assign(inFlightFields, fields);
        }
      }
      const activeLocalFields: Partial<Task> = {
        ...inFlightFields,
        ...pending,
      };
      const externalFields: Partial<Task> = {};

      if (
        !("completed" in activeLocalFields) &&
        Boolean(prevConfirmed?.completed) !== Boolean(task.completed)
      ) {
        externalFields.completed = Boolean(task.completed);
      }

      if (
        task.checklist &&
        !areChecklistsEqual(prevConfirmed?.checklist, task.checklist) &&
        !areChecklistsEqual(checklistRef.current, task.checklist)
      ) {
        externalFields.checklist = task.checklist;
        checklistRef.current = task.checklist;
      }

      for (const fieldKey of SYNCED_EXTERNAL_STRING_FIELDS) {
        if (
          !(fieldKey in activeLocalFields) &&
          (prevConfirmed?.[fieldKey] || "") !== (task[fieldKey] || "")
        ) {
          externalFields[fieldKey] = task[fieldKey] || "";
        }
      }

      if (
        !("tags" in activeLocalFields) &&
        !areStringArraysEqual(prevConfirmed?.tags, task.tags)
      ) {
        externalFields.tags = task.tags ?? [];
      }

      if (
        !("isAllDay" in activeLocalFields) &&
        Boolean(prevConfirmed?.isAllDay) !== Boolean(task.isAllDay)
      ) {
        externalFields.isAllDay = Boolean(task.isAllDay);
      }

      if (
        !("priority" in activeLocalFields) &&
        (prevConfirmed?.priority || "NONE") !== (task.priority || "NONE")
      ) {
        externalFields.priority = task.priority || "NONE";
      }

      if (
        !("difficulty" in activeLocalFields) &&
        (prevConfirmed?.difficulty || "") !== (task.difficulty || "")
      ) {
        externalFields.difficulty = task.difficulty;
      }

      if (
        !("importanceType" in activeLocalFields) &&
        (prevConfirmed?.importanceType || "") !== (task.importanceType || "")
      ) {
        externalFields.importanceType = task.importanceType;
      }

      if (
        !("isHardcoreModeEnabled" in activeLocalFields) &&
        Boolean(prevConfirmed?.isHardcoreModeEnabled) !==
          Boolean(task.isHardcoreModeEnabled)
      ) {
        externalFields.isHardcoreModeEnabled = Boolean(
          task.isHardcoreModeEnabled,
        );
      }

      if (
        !("reminderType" in activeLocalFields) &&
        (prevConfirmed?.reminderType || "NONE") !==
          (task.reminderType || "NONE")
      ) {
        externalFields.reminderType = task.reminderType || "NONE";
      }

      const hasPendingOrInFlight =
        pendingBatchRef.current?.task.id === task.id ||
        Boolean(inFlightMap && inFlightMap.size > 0);

      // Não sobrescreve o snapshot confirmado pelo servidor enquanto houver auto-save otimista pendente/em voo
      const columnChangedExternally = Boolean(
        prevConfirmed &&
          task.columnId &&
          task.columnId !== prevConfirmed.columnId,
      );
      if (!hasPendingOrInFlight) {
        confirmedTaskRef.current = task;
        confirmedByTaskIdRef.current.set(task.id, task);
      } else if (
        prevConfirmed &&
        (externalFields.completed !== undefined || columnChangedExternally)
      ) {
        const patchedConfirmed: Task = {
          ...prevConfirmed,
          ...(externalFields.completed !== undefined
            ? {
                completed: Boolean(task.completed),
                hasClaimedReward: task.hasClaimedReward,
                claimedXp: task.claimedXp,
                claimedCoins: task.claimedCoins,
                claimedEffortUnits: task.claimedEffortUnits,
                claimedDifficulty: task.claimedDifficulty,
                lastCompletedAt: task.lastCompletedAt,
                recentCompletedDates: task.recentCompletedDates,
              }
            : {}),
          ...(columnChangedExternally
            ? {
                columnId: task.columnId,
                workspaceId: task.workspaceId,
                workspaceName: task.workspaceName,
              }
            : {}),
        };
        confirmedTaskRef.current = patchedConfirmed;
        confirmedByTaskIdRef.current.set(task.id, patchedConfirmed);
      }
      latestTaskRef.current = {
        ...task,
        ...activeLocalFields,
        checklist: checklistRef.current,
      };
      if (Object.keys(externalFields).length > 0 && !hasPendingOrInFlight) {
        applyFieldsToLocalState(task, externalFields);
      } else if (
        hasPendingOrInFlight &&
        (externalFields.completed !== undefined ||
          externalFields.checklist !== undefined)
      ) {
        applyFieldsToLocalState(task, {
          ...(externalFields.completed !== undefined
            ? { completed: externalFields.completed }
            : {}),
          ...(externalFields.checklist !== undefined
            ? { checklist: externalFields.checklist }
            : {}),
        });
      }
      return;
    }

    if (syncedTaskIdRef.current) {
      onBeforeTaskSwitchRef.current?.();
    }
    flushPendingBatch();
    saveSequenceRef.current += 1;
    syncedTaskIdRef.current = task.id;
    latestTaskRef.current = task;
    confirmedTaskRef.current = task;
    confirmedByTaskIdRef.current.set(task.id, task);

    applyFieldsToLocalState(task);
    onNewTaskSelected?.(task);
  }, [
    task,
    checklistRef,
    applyFieldsToLocalState,
    onNewTaskSelected,
    flushPendingBatch,
  ]);

  const syncChecklistIntoTask = useCallback(
    (nextList: ChecklistItem[]) => {
      checklistRef.current = nextList;
      const baseTask = latestTaskRef.current;
      if (!baseTask) return;
      const userTimeZone = useUserStore.getState().user?.timezone;
      const reward = calculateTaskReward({
        ...baseTask,
        checklist: nextList,
        timeZone: userTimeZone,
      });
      const updatedTask = {
        ...baseTask,
        checklist: nextList,
        rewardXp: reward.xp,
        rewardGold: reward.gold,
      };
      latestTaskRef.current = updatedTask;
      const nextConfirmed = confirmedTaskRef.current
        ? {
            ...confirmedTaskRef.current,
            checklist: nextList,
            rewardXp: reward.xp,
            rewardGold: reward.gold,
          }
        : updatedTask;
      confirmedTaskRef.current = nextConfirmed;
      confirmedByTaskIdRef.current.set(updatedTask.id, nextConfirmed);
      if (pendingBatchRef.current?.task.id === updatedTask.id) {
        pendingBatchRef.current = {
          ...pendingBatchRef.current,
          task: {
            ...pendingBatchRef.current.task,
            checklist: nextList,
            rewardXp: reward.xp,
            rewardGold: reward.gold,
          },
        };
      }
      onTaskUpdate?.(updatedTask);
    },
    [checklistRef, onTaskUpdate],
  );

  const saveTaskField = useCallback(
    (fields: Partial<Task>) => {
      const baseTask = latestTaskRef.current ?? task ?? undefined;
      if (!baseTask || baseTask.id.startsWith("temp-")) return;

      const userTimeZone = useUserStore.getState().user?.timezone;
      const currentChecklist = checklistRef.current;

      const mergedDraft: Task = {
        ...baseTask,
        checklist: currentChecklist,
        ...fields,
      };
      const reward = calculateTaskReward({
        ...mergedDraft,
        timeZone: userTimeZone,
      });
      const updated: Task = {
        ...mergedDraft,
        rewardXp: reward.xp,
        rewardGold: reward.gold,
      };

      latestTaskRef.current = updated;
      saveSequenceRef.current += 1;
      const nextSeq = saveSequenceRef.current;
      latestSeqByTaskIdRef.current.set(updated.id, nextSeq);

      const previousConfirmedForTask =
        confirmedByTaskIdRef.current.get(updated.id) ??
        (confirmedTaskRef.current?.id === updated.id
          ? confirmedTaskRef.current
          : baseTask);

      const existingPending =
        pendingBatchRef.current?.task.id === updated.id
          ? pendingBatchRef.current
          : null;

      const nextBatchFields = {
        ...(existingPending?.fields ?? {}),
        ...fields,
      };
      if ("description" in nextBatchFields) {
        latestDescSeqByTaskIdRef.current.set(updated.id, nextSeq);
      }

      pendingBatchRef.current = {
        task: updated,
        fields: nextBatchFields,
        previousConfirmed:
          existingPending?.previousConfirmed ?? previousConfirmedForTask,
        seq: nextSeq,
      };

      if ("description" in fields) {
        onDescriptionSaveStatusChangeRef.current?.("saving");
      }

      onTaskUpdate?.(updated);

      if (flushScheduledRef.current) return;
      flushScheduledRef.current = true;

      queueMicrotask(() => {
        flushPendingBatch();
      });
    },
    [task, checklistRef, onTaskUpdate, flushPendingBatch],
  );

  const getCurrentTask = useCallback(
    () => latestTaskRef.current ?? task ?? undefined,
    [task],
  );

  const setLatestTaskDraft = useCallback(
    (updatedTask: Task, options?: { markConfirmed?: boolean }) => {
      latestTaskRef.current = updatedTask;
      if (options?.markConfirmed) {
        confirmedByTaskIdRef.current.set(updatedTask.id, updatedTask);
        if (syncedTaskIdRef.current === updatedTask.id) {
          confirmedTaskRef.current = updatedTask;
        }
      }
    },
    [],
  );

  const hasPendingSaves = useCallback(() => {
    if (pendingBatchRef.current) return true;
    for (const batches of inFlightBatchesByTaskIdRef.current.values()) {
      if (batches.size > 0) return true;
    }
    return false;
  }, []);

  return {
    getCurrentTask,
    setLatestTaskDraft,
    saveTaskField,
    syncChecklistIntoTask,
    hasPendingSaves,
  };
}
