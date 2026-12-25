import type { Task } from "@/types/task";

interface TaskAutoSaveQueueEntry {
  chain: Promise<void>;
  inFlightCount: number;
  inFlightFields: Map<number, Partial<Task>>;
  latestSeq: number;
  latestDescSeq: number;
  confirmedTask?: Task;
}

const queuesByTaskId = new Map<string, TaskAutoSaveQueueEntry>();
let globalSaveSeq = 0;
let totalInFlightCount = 0;

function handleGlobalBeforeUnload(event: BeforeUnloadEvent): void {
  if (totalInFlightCount <= 0) return;
  event.preventDefault();
  event.returnValue = "";
}

function retainGlobalInFlight(): void {
  totalInFlightCount += 1;
  if (totalInFlightCount === 1 && typeof window !== "undefined") {
    window.addEventListener("beforeunload", handleGlobalBeforeUnload);
  }
}

function releaseGlobalInFlight(): void {
  totalInFlightCount = Math.max(0, totalInFlightCount - 1);
  if (totalInFlightCount === 0 && typeof window !== "undefined") {
    window.removeEventListener("beforeunload", handleGlobalBeforeUnload);
  }
}

export function nextTaskAutoSaveSeq(): number {
  globalSaveSeq += 1;
  return globalSaveSeq;
}

export function getTaskAutoSaveState(taskId: string): {
  hasInFlight: boolean;
  inFlightFields: Partial<Task>;
  confirmedTask?: Task;
  latestSeq: number;
  latestDescSeq: number;
} {
  const entry = queuesByTaskId.get(taskId);
  if (!entry) {
    return {
      hasInFlight: false,
      inFlightFields: {},
      latestSeq: 0,
      latestDescSeq: 0,
    };
  }

  const inFlightFields: Partial<Task> = {};
  for (const fields of entry.inFlightFields.values()) {
    Object.assign(inFlightFields, fields);
  }

  return {
    hasInFlight: entry.inFlightCount > 0,
    inFlightFields,
    confirmedTask: entry.confirmedTask,
    latestSeq: entry.latestSeq,
    latestDescSeq: entry.latestDescSeq,
  };
}

export function hasPendingTaskAutoSaves(taskId?: string): boolean {
  if (taskId) {
    const entry = queuesByTaskId.get(taskId);
    return Boolean(entry && entry.inFlightCount > 0);
  }
  return totalInFlightCount > 0;
}

export function patchTaskAutoSaveConfirmed(
  taskId: string,
  updater: (prev: Task | undefined) => Task,
): void {
  const entry = queuesByTaskId.get(taskId);
  if (!entry) return;
  entry.confirmedTask = updater(entry.confirmedTask);
}

export async function awaitTaskAutoSaves(taskId: string): Promise<void> {
  const entry = queuesByTaskId.get(taskId);
  if (!entry || entry.inFlightCount === 0) return;
  await entry.chain;
}

export async function awaitAllTaskAutoSaves(
  taskIds: readonly string[],
): Promise<void> {
  const pendingChains: Promise<void>[] = [];
  const seen = new Set<string>();
  for (const taskId of taskIds) {
    if (!taskId || seen.has(taskId)) continue;
    seen.add(taskId);
    const entry = queuesByTaskId.get(taskId);
    if (entry && entry.inFlightCount > 0) {
      pendingChains.push(entry.chain);
    }
  }
  if (pendingChains.length === 0) return;
  await Promise.all(pendingChains);
}

export interface TaskAutoSaveJobContext {
  getPreviousConfirmed: () => Task;
  setConfirmedTask: (task: Task) => void;
  isLatestForTask: () => boolean;
  isLatestDescForTask: () => boolean;
}

export interface EnqueueTaskAutoSaveOptions {
  taskId: string;
  seq: number;
  fields: Partial<Task>;
  capturedConfirmed: Task;
  run: (ctx: TaskAutoSaveJobContext) => Promise<void>;
}

/**
 * Enfileira uma mutação de auto-save por `taskId` em escopo global de módulo.
 * Garante serialização mesmo quando o popover é fechado/reaberto rapidamente ou
 * quando o usuário transiciona para o modal completo / move / reabre a tarefa,
 * mantendo o aviso global de `beforeunload` ativo enquanto houver PUT em voo.
 */
export function enqueueTaskAutoSave({
  taskId,
  seq,
  fields,
  capturedConfirmed,
  run,
}: EnqueueTaskAutoSaveOptions): void {
  let entry = queuesByTaskId.get(taskId);
  if (!entry) {
    entry = {
      chain: Promise.resolve(),
      inFlightCount: 0,
      inFlightFields: new Map(),
      latestSeq: 0,
      latestDescSeq: 0,
      confirmedTask: capturedConfirmed,
    };
    queuesByTaskId.set(taskId, entry);
  } else if (!entry.confirmedTask) {
    entry.confirmedTask = capturedConfirmed;
  }

  entry.latestSeq = Math.max(entry.latestSeq, seq);
  if ("description" in fields) {
    entry.latestDescSeq = Math.max(entry.latestDescSeq, seq);
  }
  entry.inFlightFields.set(seq, fields);
  entry.inFlightCount += 1;
  retainGlobalInFlight();

  const currentEntry = entry;
  const ctx: TaskAutoSaveJobContext = {
    getPreviousConfirmed: () => currentEntry.confirmedTask ?? capturedConfirmed,
    setConfirmedTask: (confirmedTask: Task) => {
      currentEntry.confirmedTask = confirmedTask;
    },
    isLatestForTask: () => currentEntry.latestSeq === seq,
    isLatestDescForTask: () => currentEntry.latestDescSeq === seq,
  };

  currentEntry.chain = currentEntry.chain
    .then(() => run(ctx))
    .catch(() => {
      // Garante que a fila global da tarefa nunca fique envenenada por rejeições imprevistas
    })
    .finally(() => {
      currentEntry.inFlightFields.delete(seq);
      currentEntry.inFlightCount = Math.max(0, currentEntry.inFlightCount - 1);
      releaseGlobalInFlight();
      if (
        currentEntry.inFlightCount === 0 &&
        queuesByTaskId.get(taskId) === currentEntry
      ) {
        queuesByTaskId.delete(taskId);
      }
    });
}
