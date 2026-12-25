"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { updateTask } from "@/actions/taskActions";
import { useUserStore } from "@/store/userStore";
import { clearBoardStaleIfNoPendingMoves } from "@/store/workspaceStore";
import type { ChecklistItem, Task } from "@/types/task";
import { calculateTaskReward } from "@/utils/economy";
import {
  enqueueTaskAutoSave,
  getTaskAutoSaveState,
  hasPendingTaskAutoSaves,
  nextTaskAutoSaveSeq,
  patchTaskAutoSaveConfirmed,
} from "@/utils/taskAutoSaveQueue";
import {
  buildUpdateTaskPayload,
  reconcileTaskWithServerDTO,
} from "@/utils/taskMapper";
import { applyOptimisticTodayTaskBadgeForUpdate } from "@/utils/todayTasksBadgeSync";

export type AutoSaveDescriptionStatus = "idle" | "saving" | "error";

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
  onDescriptionSaveStatusChange?: (status: AutoSaveDescriptionStatus) => void;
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
      Boolean(item.isCompleted) === Boolean(other.isCompleted)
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
  const confirmedTaskRef = useRef<Task | undefined>(
    task?.id
      ? (getTaskAutoSaveState(task.id).confirmedTask ?? task)
      : undefined,
  );
  const pendingBatchRef = useRef<{
    task: Task;
    fields: Partial<Task>;
    previousConfirmed: Task;
    seq: number;
  } | null>(null);
  const flushScheduledRef = useRef(false);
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
    const patchedKeys = Object.keys(patchedFields);
    const isTextOnlyUpdate =
      patchedKeys.length > 0 &&
      patchedKeys.every((key) => key === "title" || key === "description");

    enqueueTaskAutoSave({
      taskId: snapshotTask.id,
      seq: batchSeq,
      fields: patchedFields,
      capturedConfirmed,
      run: async ({
        getPreviousConfirmed,
        setConfirmedTask,
        isLatestForTask,
        isLatestDescForTask,
      }) => {
        const previousConfirmed = getPreviousConfirmed();
        const isViewingTask = syncedTaskIdRef.current === snapshotTask.id;

        const rollbackToConfirmed = (errorMessage?: string) => {
          toast.error(errorMessage || tRef.current("saveChangesError"));
          const hasDescPatch = "description" in patchedFields;
          if (isLatestForTask()) {
            onTaskUpdateRef.current?.(previousConfirmed);
          }
          if (
            hasDescPatch &&
            isLatestDescForTask() &&
            isViewingTask &&
            isMountedRef.current
          ) {
            onDescriptionSaveStatusChangeRef.current?.("error");
          }
          if (isViewingTask && isLatestForTask() && isMountedRef.current) {
            // Preserva o rascunho de descrição no editor quando o popover ainda está aberto
            // para permitir retry real sem descartar o texto digitado, mantendo latestTaskRef
            // alinhado ao estado confirmado pelo servidor.
            const nonDescFields: Partial<Task> = { ...patchedFields };
            delete nonDescFields.description;
            const shouldKeepDescDraft = hasDescPatch && isLatestDescForTask();
            latestTaskRef.current = previousConfirmed;
            if (Object.keys(nonDescFields).length > 0) {
              applyFieldsToLocalStateRef.current(
                previousConfirmed,
                nonDescFields,
              );
            } else if (!shouldKeepDescDraft) {
              applyFieldsToLocalStateRef.current(
                previousConfirmed,
                patchedFields,
              );
            }
            if ("checklist" in patchedFields && previousConfirmed.checklist) {
              checklistRef.current = previousConfirmed.checklist;
              applyFieldsToLocalStateRef.current(previousConfirmed, {
                checklist: previousConfirmed.checklist,
              });
            }
          }
        };

        try {
          const res = await updateTask(
            snapshotTask.id,
            payload,
            isTextOnlyUpdate ? { skipColumnSummaries: true } : undefined,
          );

          if (!res.success) {
            rollbackToConfirmed(res.error);
          } else if (res.data) {
            const responseTimeZone = useUserStore.getState().user?.timezone;
            const serverChecklist = res.data.checklist;
            const finalChecklist =
              syncedTaskIdRef.current === snapshotTask.id
                ? checklistRef.current
                : (serverChecklist ?? snapshotTask.checklist);
            const currentConfirmed = getPreviousConfirmed();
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
            setConfirmedTask(syncedTask);
            clearBoardStaleIfNoPendingMoves();
            const prevForBadge: Task =
              completionChangedExternally && currentConfirmed
                ? {
                    ...previousConfirmed,
                    completed: currentConfirmed.completed,
                    lastCompletedAt: currentConfirmed.lastCompletedAt,
                    recentCompletedDates: currentConfirmed.recentCompletedDates,
                  }
                : previousConfirmed;
            applyOptimisticTodayTaskBadgeForUpdate(
              prevForBadge,
              syncedTask,
              responseTimeZone,
            );
            if (syncedTaskIdRef.current === snapshotTask.id) {
              confirmedTaskRef.current = syncedTask;
            }
            if (isLatestForTask()) {
              onTaskUpdateRef.current?.(syncedTask);
            }
            if (
              "description" in patchedFields &&
              isLatestDescForTask() &&
              syncedTaskIdRef.current === snapshotTask.id &&
              isMountedRef.current
            ) {
              onDescriptionSaveStatusChangeRef.current?.("idle");
            }
            if (
              syncedTaskIdRef.current === snapshotTask.id &&
              isLatestForTask()
            ) {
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
                });
              }
            }
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("habitparty:tasks-changed", {
                  detail: isTextOnlyUpdate
                    ? { skipNotificationsRefresh: true }
                    : undefined,
                }),
              );
            }
          }
        } catch {
          rollbackToConfirmed();
        }
      },
    });
  }, [checklistRef]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      flushPendingBatch();
    };
  }, [flushPendingBatch]);

  useEffect(() => {
    if (!task) {
      if (syncedTaskIdRef.current) {
        onBeforeTaskSwitchRef.current?.();
      }
      flushPendingBatch();
      syncedTaskIdRef.current = undefined;
      latestTaskRef.current = undefined;
      confirmedTaskRef.current = undefined;
      return;
    }

    const globalState = getTaskAutoSaveState(task.id);

    if (syncedTaskIdRef.current === task.id) {
      const prevConfirmed =
        globalState.confirmedTask ?? confirmedTaskRef.current;
      const pending =
        pendingBatchRef.current?.task.id === task.id
          ? pendingBatchRef.current.fields
          : {};
      const activeLocalFields: Partial<Task> = {
        ...globalState.inFlightFields,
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
        pendingBatchRef.current?.task.id === task.id || globalState.hasInFlight;

      // Não sobrescreve o snapshot confirmado pelo servidor enquanto houver auto-save otimista pendente/em voo
      const columnChangedExternally = Boolean(
        prevConfirmed &&
          task.columnId &&
          task.columnId !== prevConfirmed.columnId,
      );
      if (!hasPendingOrInFlight) {
        confirmedTaskRef.current = task;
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
        patchTaskAutoSaveConfirmed(task.id, () => patchedConfirmed);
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
    syncedTaskIdRef.current = task.id;
    latestTaskRef.current = task;
    confirmedTaskRef.current = globalState.confirmedTask ?? task;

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
      patchTaskAutoSaveConfirmed(updatedTask.id, () => nextConfirmed);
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
    (fields: Partial<Task>, options?: { immediate?: boolean }) => {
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
      const nextSeq = nextTaskAutoSaveSeq();

      const globalState = getTaskAutoSaveState(updated.id);
      const previousConfirmedForTask =
        globalState.confirmedTask ??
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

      if (options?.immediate) {
        flushPendingBatch();
        return;
      }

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
        patchTaskAutoSaveConfirmed(updatedTask.id, () => updatedTask);
        if (syncedTaskIdRef.current === updatedTask.id) {
          confirmedTaskRef.current = updatedTask;
        }
      }
    },
    [],
  );

  const hasPendingSaves = useCallback((taskId?: string) => {
    if (pendingBatchRef.current) {
      if (!taskId || pendingBatchRef.current.task.id === taskId) {
        return true;
      }
    }
    return hasPendingTaskAutoSaves(taskId);
  }, []);

  return {
    getCurrentTask,
    setLatestTaskDraft,
    saveTaskField,
    flushPendingSavesNow: flushPendingBatch,
    syncChecklistIntoTask,
    hasPendingSaves,
  };
}
