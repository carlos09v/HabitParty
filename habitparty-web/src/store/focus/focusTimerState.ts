import { toast } from "sonner";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import type {
  FocusActivity,
  FocusPhase,
  FocusRecordType,
  FocusTimerState,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";

const sessionSavedCallbacks = new Set<() => void>();
const linkedTaskPromptToasts = new Map<string, Set<string | number>>();

/**
 * Registra o toast de sugestão "Concluir tarefa" associado a uma tarefa vinculada
 * para que ele seja fechado automaticamente se a tarefa for concluída pelo Hero, Zen, PiP ou Board.
 */
export function registerLinkedTaskPromptToast(
  taskId: string,
  toastId: string | number,
): void {
  if (!taskId) return;
  let ids = linkedTaskPromptToasts.get(taskId);
  if (!ids) {
    ids = new Set();
    linkedTaskPromptToasts.set(taskId, ids);
  }
  ids.add(toastId);
}

export function unregisterLinkedTaskPromptToast(
  taskId: string,
  toastId: string | number,
): void {
  const ids = linkedTaskPromptToasts.get(taskId);
  if (!ids) return;
  ids.delete(toastId);
  if (ids.size === 0) {
    linkedTaskPromptToasts.delete(taskId);
  }
}

export function dismissLinkedTaskPromptToasts(taskId?: string | null): void {
  if (!taskId) return;
  const ids = linkedTaskPromptToasts.get(taskId);
  if (!ids) return;
  linkedTaskPromptToasts.delete(taskId);
  for (const toastId of ids) {
    toast.dismiss(toastId);
  }
}

/**
 * Registra callback fora do estado reativo da store (evita re-renders na árvore ao montar/desmontar `/focus`).
 */
export function registerFocusSessionSavedCallback(cb: () => void): () => void {
  sessionSavedCallbacks.add(cb);
  return () => {
    sessionSavedCallbacks.delete(cb);
  };
}

export function notifyFocusSessionSaved(): void {
  for (const cb of sessionSavedCallbacks) {
    try {
      cb();
    } catch {
      // Ignora erros de assinantes individuais
    }
  }
}

export interface FocusTimerStoreState extends FocusTimerState {
  phase: FocusPhase;
  lastTickTimestamp: number | null;
  hasTriggeredOvertimeAlert: boolean;
  /** Duração customizada (em minutos) escolhida via `changeDuration` para o alvo atual, preservada após pausas. */
  customWorkDurationMinutes: number | null;
  isSavingSession: boolean;
  isCompletingLinkedTask: boolean;

  // Notas da Sessão Atual (não persistem após reset/conclusão)
  sessionNotes: string;
  setSessionNotes: (notes: string) => void;

  // Actions
  toggleTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  stopFromWidget: () => void;
  skipBreak: () => void;
  startBreak: () => Promise<boolean>;
  startManualBreak: () => Promise<boolean>;
  completeSession: (
    notes?: string,
    options?: {
      suppressCompleteSound?: boolean;
      suppressLinkedTaskAction?: boolean;
      suppressSuccessToast?: boolean;
    },
  ) => Promise<boolean>;
  changeMode: (newMode: FocusRecordType) => void;
  changeDuration: (minutes: number) => void;
  startFocusActivity: (activity: FocusActivity) => void;
  startFocusActivityWithTask: (
    activity: FocusActivity,
    task?: { id: string; title: string },
  ) => void;
  startFocusItem: (item: InventoryItemResponseDTO) => void;
  startFocusTask: (task: { id: string; title: string }) => void;
  selectActivityTarget: (activity: FocusActivity | null) => void;
  selectItemTarget: (item: InventoryItemResponseDTO | null) => void;
  selectTaskTarget: (task: { id: string; title: string } | null) => void;
  unlinkTaskFromTarget: () => void;
  handleExternalTaskRemovedOrCompleted: (taskId: string) => void;
  completeLinkedTask: (taskId: string, taskName?: string) => Promise<boolean>;
  syncTargetMetadata: (metadata: {
    id?: string;
    name?: string;
    icon?: string;
    targetMinutes?: number;
    remainingSeconds?: number;
    recordType?: FocusRecordType;
    taskId?: string;
    taskName?: string;
  }) => void;
  resetTarget: () => void;
  transferTarget: (
    activity: FocusActivity,
    task?: { id: string; title: string },
  ) => void;
  // Vincula uma Atividade macro a uma sessão cujo alvo atual é uma Tarefa
  linkActivityToTask: (activity: FocusActivity) => void;
  tick: () => void;
}

export type FocusStoreSetter = (
  partial:
    | FocusTimerStoreState
    | Partial<FocusTimerStoreState>
    | ((
        state: FocusTimerStoreState,
      ) => FocusTimerStoreState | Partial<FocusTimerStoreState>),
) => void;

export type FocusStoreGetter = () => FocusTimerStoreState;

/**
 * Resolve a duração de trabalho (em segundos) do alvo atual, respeitando eventual
 * ajuste customizado feito via `changeDuration` durante a sessão.
 */
export function resolveWorkDurationSeconds(state: {
  customWorkDurationMinutes?: number | null;
  target?: FocusTimerState["target"];
}): number {
  const minutes =
    state.customWorkDurationMinutes ??
    state.target?.targetMinutes ??
    DEFAULT_POMO_MINUTES;
  return minutes * 60;
}

/**
 * Helper unificado para gerar o estado base de timer parado/resetado,
 * evitando repetição dos mesmos campos em múltiplos métodos da store.
 */
export function buildIdleTimerPatch(
  durationSeconds = DEFAULT_POMO_MINUTES * 60,
  overrides?: Partial<FocusTimerStoreState>,
): Partial<FocusTimerStoreState> {
  return {
    isActive: false,
    isPaused: false,
    phase: "WORK",
    secondsRemaining: durationSeconds,
    totalDurationSeconds: durationSeconds,
    elapsedSeconds: 0,
    lastTickTimestamp: null,
    hasTriggeredOvertimeAlert: false,
    sessionNotes: "",
    ...overrides,
  };
}
