"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { FocusActivity } from "@/types/focus";
import type { Task } from "@/types/task";
import { resolveLinkedTask } from "@/utils/focusFormatters";

type FocusTimerStoreState = ReturnType<typeof useFocusTimerStore.getState>;

export interface QuickFocusTargetAdapter<T> {
  isSameTarget: (store: FocusTimerStoreState, item: T) => boolean;
  startTarget: (store: FocusTimerStoreState, item: T) => void;
  transferTarget: (store: FocusTimerStoreState, item: T) => void;
}

/**
 * Shared state machine for Quick Focus Play/Pause actions across tasks and focus activities,
 * prompting via `pendingTarget` before interrupting an active unsaved `WORK` session.
 */
export function useQuickFocusTarget<T>(adapter: QuickFocusTargetAdapter<T>) {
  const adapterRef = useRef(adapter);
  useIsomorphicLayoutEffect(() => {
    adapterRef.current = adapter;
  }, [adapter]);

  const [pendingTarget, setPendingTarget] = useState<T | null>(null);
  const currentFocusTarget = useFocusTimerStore((s) =>
    pendingTarget ? s.target : null,
  );
  const hasUnsavedWorkSession = useFocusTimerStore((s) =>
    pendingTarget
      ? Boolean(s.target) && s.phase === "WORK" && s.elapsedSeconds > 0
      : false,
  );

  // Evita modal zumbi caso a sessão em andamento seja salva/resetada em outra aba ou pelo PiP
  useEffect(() => {
    if (pendingTarget && !hasUnsavedWorkSession) {
      setPendingTarget(null);
    }
  }, [pendingTarget, hasUnsavedWorkSession]);

  const clearPendingTarget = useCallback(() => {
    setPendingTarget(null);
  }, []);

  const handleStartTarget = useCallback((item: T) => {
    const store = useFocusTimerStore.getState();
    if (adapterRef.current.isSameTarget(store, item)) {
      store.toggleTimer();
      return;
    }

    const hasUnsaved =
      Boolean(store.target) &&
      store.phase === "WORK" &&
      store.elapsedSeconds > 0;

    if (hasUnsaved) {
      setPendingTarget(item);
      return;
    }

    adapterRef.current.startTarget(store, item);
  }, []);

  const handleSaveAndStartTarget = useCallback(async () => {
    if (!pendingTarget) return false;
    const saved = await useFocusTimerStore.getState().completeSession();
    if (saved) {
      adapterRef.current.startTarget(
        useFocusTimerStore.getState(),
        pendingTarget,
      );
      setPendingTarget(null);
    }
    return saved;
  }, [pendingTarget]);

  const handleDiscardAndStartTarget = useCallback(() => {
    if (!pendingTarget) return;
    adapterRef.current.startTarget(
      useFocusTimerStore.getState(),
      pendingTarget,
    );
    setPendingTarget(null);
  }, [pendingTarget]);

  const handleTransferTarget = useCallback(() => {
    if (!pendingTarget) return;
    adapterRef.current.transferTarget(
      useFocusTimerStore.getState(),
      pendingTarget,
    );
    setPendingTarget(null);
  }, [pendingTarget]);

  return useMemo(
    () => ({
      pendingTarget,
      currentFocusTarget,
      clearPendingTarget,
      handleStartTarget,
      handleTransferTarget,
      handleSaveAndStartTarget,
      handleDiscardAndStartTarget,
    }),
    [
      pendingTarget,
      currentFocusTarget,
      clearPendingTarget,
      handleStartTarget,
      handleTransferTarget,
      handleSaveAndStartTarget,
      handleDiscardAndStartTarget,
    ],
  );
}

export interface UseQuickFocusTaskOptions {
  /**
   * Resolve uma atividade de foco vinculada (e desbloqueada) à lista da tarefa.
   * Quando presente, iniciar o foco na tarefa cria automaticamente uma sessão Macro (Atividade) + Micro (Tarefa).
   */
  resolveLinkedActivity?: (task: Task) => FocusActivity | undefined;
}

/**
 * Coordinates Quick Focus Play/Pause actions for a task row or modal,
 * prompting via `pendingFocusTask` before interrupting an active unsaved
 * `WORK` session for a different focus target.
 */
export function useQuickFocusTask(options?: UseQuickFocusTaskOptions) {
  const resolveLinkedActivityRef = useRef(options?.resolveLinkedActivity);
  useIsomorphicLayoutEffect(() => {
    resolveLinkedActivityRef.current = options?.resolveLinkedActivity;
  }, [options?.resolveLinkedActivity]);

  const adapter = useMemo<QuickFocusTargetAdapter<Task>>(
    () => ({
      isSameTarget: (store, task) =>
        resolveLinkedTask(store.target).taskId === task.id,
      startTarget: (store, task) => {
        const linkedActivity = resolveLinkedActivityRef.current?.(task);
        if (linkedActivity) {
          store.startFocusActivityWithTask(linkedActivity, {
            id: task.id,
            title: task.title,
          });
          return;
        }
        store.startFocusTask({ id: task.id, title: task.title });
      },
      transferTarget: (store, task) => {
        const linkedActivity = resolveLinkedActivityRef.current?.(task);
        if (linkedActivity) {
          store.transferTarget(linkedActivity, {
            id: task.id,
            title: task.title,
          });
          return;
        }
        store.selectTaskTarget({ id: task.id, title: task.title });
        const nextStore = useFocusTimerStore.getState();
        if (nextStore.isPaused || !nextStore.isActive) {
          nextStore.resumeTimer();
        }
      },
    }),
    [],
  );

  const {
    pendingTarget: pendingFocusTask,
    currentFocusTarget,
    clearPendingTarget: clearPendingFocusTask,
    handleStartTarget: handleStartFocusTask,
    handleTransferTarget: handleTransferFocusTask,
    handleSaveAndStartTarget: handleSaveAndStartFocusTask,
    handleDiscardAndStartTarget: handleDiscardAndStartFocusTask,
  } = useQuickFocusTarget(adapter);

  return useMemo(
    () => ({
      pendingFocusTask,
      currentFocusTarget,
      clearPendingFocusTask,
      handleStartFocusTask,
      handleTransferFocusTask,
      handleSaveAndStartFocusTask,
      handleDiscardAndStartFocusTask,
    }),
    [
      pendingFocusTask,
      currentFocusTarget,
      clearPendingFocusTask,
      handleStartFocusTask,
      handleTransferFocusTask,
      handleSaveAndStartFocusTask,
      handleDiscardAndStartFocusTask,
    ],
  );
}
