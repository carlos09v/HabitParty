"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { resolveLinkedTask } from "@/utils/focusFormatters";

export type TaskFocusStatus = "none" | "running" | "paused";
export type ActivityFocusStatus = "none" | "selected" | "paused" | "running";

interface FocusEntitySnapshot<TStatus extends string> {
  entityId: string | null;
  status: TStatus;
}

type FocusTimerState = ReturnType<typeof useFocusTimerStore.getState>;

function createFocusEntityStatusHook<TStatus extends string>(
  resolveSnapshot: (state: FocusTimerState) => FocusEntitySnapshot<TStatus>,
  noneStatus: TStatus,
) {
  const listenersById = new Map<string, Set<() => void>>();
  let unsubscribeStore: (() => void) | null = null;
  let currentSnapshot: FocusEntitySnapshot<TStatus> = {
    entityId: null,
    status: noneStatus,
  };

  function notifyEntity(entityId: string | null) {
    if (!entityId) return;
    const listeners = listenersById.get(entityId);
    if (!listeners) return;
    for (const listener of listeners) {
      listener();
    }
  }

  function ensureSubscription() {
    if (unsubscribeStore) return;
    currentSnapshot = resolveSnapshot(useFocusTimerStore.getState());
    unsubscribeStore = useFocusTimerStore.subscribe((state) => {
      const next = resolveSnapshot(state);

      // Curto-circuito O(1): ticks de 1s (elapsedSeconds) não alteram entityId/status → zero re-renders.
      if (
        next.entityId === currentSnapshot.entityId &&
        next.status === currentSnapshot.status
      ) {
        return;
      }

      const prevEntityId = currentSnapshot.entityId;
      currentSnapshot = next;

      if (prevEntityId && prevEntityId !== next.entityId) {
        notifyEntity(prevEntityId);
      }
      notifyEntity(next.entityId);
    });
  }

  function releaseSubscriptionIfEmpty() {
    if (listenersById.size === 0 && unsubscribeStore) {
      unsubscribeStore();
      unsubscribeStore = null;
    }
  }

  function subscribeToEntity(entityId: string, listener: () => void) {
    ensureSubscription();
    let set = listenersById.get(entityId);
    if (!set) {
      set = new Set();
      listenersById.set(entityId, set);
    }
    set.add(listener);

    return () => {
      const existing = listenersById.get(entityId);
      if (existing) {
        existing.delete(listener);
        if (existing.size === 0) {
          listenersById.delete(entityId);
        }
      }
      releaseSubscriptionIfEmpty();
    };
  }

  const getServerSnapshot = (): TStatus => noneStatus;

  return function useFocusEntityStatus(entityId: string): TStatus {
    const subscribe = useCallback(
      (onStoreChange: () => void) => subscribeToEntity(entityId, onStoreChange),
      [entityId],
    );

    const getSnapshot = useCallback((): TStatus => {
      const snap = unsubscribeStore
        ? currentSnapshot
        : resolveSnapshot(useFocusTimerStore.getState());
      return snap.entityId === entityId ? snap.status : noneStatus;
    }, [entityId]);

    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  };
}

/**
 * Assinatura O(1) do status de foco de uma tarefa específica.
 * Mantém apenas 1 listener global em `useFocusTimerStore`, evitando 2N seletores
 * reavaliados a cada tick de 1 segundo do cronômetro.
 */
export const useTaskFocusStatus = createFocusEntityStatusHook<TaskFocusStatus>(
  (state) => {
    if (!state.isActive || state.phase !== "WORK") {
      return { entityId: null, status: "none" };
    }
    const taskId = resolveLinkedTask(state.target).taskId ?? null;
    if (!taskId) {
      return { entityId: null, status: "none" };
    }
    return {
      entityId: taskId,
      status: state.isPaused ? "paused" : "running",
    };
  },
  "none",
);

/**
 * Assinatura O(1) do status de foco de uma atividade específica (`ActivityWidgetRow`).
 * Evita reavaliar 2×N seletores em `useFocusTimerStore` a cada tick de 1Hz do cronômetro.
 */
export const useActivityFocusStatus =
  createFocusEntityStatusHook<ActivityFocusStatus>((state) => {
    if (state.target?.type !== "activity" || !state.target.id) {
      return { entityId: null, status: "none" };
    }
    const status: ActivityFocusStatus = !state.isActive
      ? "selected"
      : state.isPaused
        ? "paused"
        : "running";
    return {
      entityId: state.target.id,
      status,
    };
  }, "none");
