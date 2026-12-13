"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FocusTaskCompletedEventDetail } from "@/hooks/useFocusTaskSync";
import type { FocusActiveTarget, FocusableTaskItem } from "@/types/focus";
import { resolveLinkedTask } from "@/utils/focusFormatters";
import {
  findNextContinuityTask,
  findSuggestedTaskForActivity,
} from "@/utils/focusTaskOrdering";

interface CompletedContinuityContext {
  completedTaskId: string;
  completedTitle: string;
  columnId?: string | null;
  linkedFocusActivityId?: string | null;
  lastFocusActivityId?: string | null;
}

interface ActiveTaskMeta {
  taskId: string;
  title: string;
  columnId?: string | null;
  linkedFocusActivityId?: string | null;
  lastFocusActivityId?: string | null;
}

interface UseFocusTaskContinuityParams {
  isInventoryItem: boolean;
  target: FocusActiveTarget | null | undefined;
  focusableTasks: FocusableTaskItem[];
}

export function useFocusTaskContinuity({
  isInventoryItem,
  target,
  focusableTasks,
}: UseFocusTaskContinuityParams) {
  const [completedContinuityContext, setCompletedContinuityContext] =
    useState<CompletedContinuityContext | null>(null);
  const activeTaskMetaRef = useRef<ActiveTaskMeta | null>(null);
  const previousActivityIdRef = useRef<string | null>(null);

  const linkedTaskId = resolveLinkedTask(target).taskId;
  const linkedFocusableTask = useMemo(
    () =>
      linkedTaskId
        ? focusableTasks.find((item) => item.id === linkedTaskId)
        : undefined,
    [focusableTasks, linkedTaskId],
  );
  const currentActivityId = target?.type === "activity" ? target.id : null;

  const clearContinuity = useCallback(() => {
    activeTaskMetaRef.current = null;
    setCompletedContinuityContext(null);
  }, []);

  useEffect(() => {
    if (isInventoryItem) {
      activeTaskMetaRef.current = null;
      setCompletedContinuityContext(null);
      previousActivityIdRef.current = null;
      return;
    }

    if (
      currentActivityId &&
      previousActivityIdRef.current &&
      previousActivityIdRef.current !== currentActivityId
    ) {
      activeTaskMetaRef.current = null;
      setCompletedContinuityContext(null);
    }
    previousActivityIdRef.current = currentActivityId;

    if (linkedTaskId) {
      activeTaskMetaRef.current = {
        taskId: linkedTaskId,
        title:
          linkedFocusableTask?.title ??
          resolveLinkedTask(target).taskName ??
          "",
        columnId: linkedFocusableTask?.columnId ?? null,
        linkedFocusActivityId:
          linkedFocusableTask?.linkedFocusActivityId ?? null,
        lastFocusActivityId: linkedFocusableTask?.lastFocusActivityId ?? null,
      };
      setCompletedContinuityContext(null);
    }
  }, [
    isInventoryItem,
    currentActivityId,
    linkedTaskId,
    linkedFocusableTask,
    target,
  ]);

  useEffect(() => {
    const handleCompletedFromFocus = (event: Event) => {
      const detail = (event as CustomEvent<FocusTaskCompletedEventDetail>)
        .detail;
      const activeMeta = activeTaskMetaRef.current;
      if (
        !detail?.taskId ||
        !activeMeta ||
        activeMeta.taskId !== detail.taskId
      ) {
        return;
      }
      setCompletedContinuityContext({
        completedTaskId: detail.taskId,
        completedTitle: detail.updatedTask?.name || activeMeta.title,
        columnId: activeMeta.columnId ?? null,
        linkedFocusActivityId: activeMeta.linkedFocusActivityId,
        lastFocusActivityId: activeMeta.lastFocusActivityId,
      });
      activeTaskMetaRef.current = null;
    };

    window.addEventListener(
      "habitparty:task-completed-from-focus",
      handleCompletedFromFocus,
    );
    return () => {
      window.removeEventListener(
        "habitparty:task-completed-from-focus",
        handleCompletedFromFocus,
      );
    };
  }, []);

  const suggestedTaskForSlot = useMemo(() => {
    if (target?.type !== "activity" || linkedTaskId) return null;
    return findSuggestedTaskForActivity(focusableTasks, target.id);
  }, [focusableTasks, target, linkedTaskId]);

  const continuityNextTask = useMemo(() => {
    if (!completedContinuityContext || linkedTaskId || isInventoryItem) {
      return null;
    }
    const nextTask = findNextContinuityTask(
      focusableTasks,
      completedContinuityContext,
      target?.type === "activity" ? target.id : null,
    );
    if (!nextTask) return null;
    return {
      task: nextTask,
      completedTitle: completedContinuityContext.completedTitle,
    };
  }, [
    completedContinuityContext,
    linkedTaskId,
    isInventoryItem,
    focusableTasks,
    target,
  ]);

  return {
    linkedTaskId,
    linkedFocusableTask,
    suggestedTaskForSlot,
    continuityNextTask,
    clearContinuity,
  };
}
