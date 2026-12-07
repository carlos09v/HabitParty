"use client";

import { type Dispatch, type SetStateAction, useEffect, useMemo } from "react";
import type { Task } from "@/types/task";

export interface SelectedTaskDetailsState {
  task: Task;
  columnId?: string;
  anchorRect?: DOMRect | null;
}

/**
 * Deriva o estado vivo de `selectedTaskDetails` a partir da coleção atual de tarefas/colunas
 * e fecha automaticamente o popover caso a tarefa selecionada seja removida.
 */
export function useResolvedSelectedTask<T extends SelectedTaskDetailsState>(
  selectedTaskDetails: T | null,
  setSelectedTaskDetails: Dispatch<SetStateAction<T | null>>,
  findLiveTask: (taskId: string) => { task: Task; columnId?: string } | null,
): T | null {
  const resolvedSelectedTaskDetails = useMemo<T | null>(() => {
    if (!selectedTaskDetails) return null;
    const found = findLiveTask(selectedTaskDetails.task.id);
    if (!found) return null;
    return {
      ...selectedTaskDetails,
      task: found.task,
      ...(found.columnId !== undefined ? { columnId: found.columnId } : {}),
    };
  }, [selectedTaskDetails, findLiveTask]);

  useEffect(() => {
    if (selectedTaskDetails && !resolvedSelectedTaskDetails) {
      setSelectedTaskDetails(null);
    }
  }, [
    selectedTaskDetails,
    resolvedSelectedTaskDetails,
    setSelectedTaskDetails,
  ]);

  return resolvedSelectedTaskDetails;
}
