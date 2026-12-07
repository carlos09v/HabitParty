import {
  countRewardedChecklistItems,
  hasTodoIncrementalBaseline,
  MAX_REWARDED_SUBTASKS,
  normalizeTaskDifficulty,
  normalizeTaskType,
  supportsRewardedChecklistSteps,
} from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import type { RewardEstimate } from "@/types/reward";
import type {
  ChecklistItem,
  Task,
  TaskDifficultyOption,
  TaskEffortSuggestion,
} from "@/types/task";
import {
  calculateTaskReward,
  getTaskRewardBreakdown,
  toTaskRewardEstimate,
} from "@/utils/economy";

/**
 * Espelha a política do backend (`TaskFocusEffortPolicy`) para sinalização preventiva
 * no popover antes da conclusão da tarefa (margem de tolerância de +15 min acima do guia oficial).
 */
export const FOCUS_EFFORT_THRESHOLDS = {
  MIN_EASY_MINUTES: 15,
  MIN_MEDIUM_MINUTES: 35,
  MIN_HARD_MINUTES: 75,
  EXTRA_HARD_UNIT_STEP_MINUTES: 60,
  MAX_EFFORT_UNITS: 1 + MAX_REWARDED_SUBTASKS,
} as const;

const DIFFICULTY_RANK: Record<TaskDifficultyOption, number> = {
  TRIVIAL: 0,
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

export interface SuggestedEffortTier {
  difficulty: TaskDifficultyOption;
  effortUnits: number;
}

export function resolveSuggestedFocusEffortTier(
  focusedMinutes: number,
): SuggestedEffortTier | null {
  if (
    !Number.isFinite(focusedMinutes) ||
    focusedMinutes < FOCUS_EFFORT_THRESHOLDS.MIN_EASY_MINUTES
  ) {
    return null;
  }
  if (focusedMinutes < FOCUS_EFFORT_THRESHOLDS.MIN_MEDIUM_MINUTES) {
    return { difficulty: "EASY", effortUnits: 1 };
  }
  if (focusedMinutes < FOCUS_EFFORT_THRESHOLDS.MIN_HARD_MINUTES) {
    return { difficulty: "MEDIUM", effortUnits: 1 };
  }
  const extraUnits = Math.floor(
    (focusedMinutes - FOCUS_EFFORT_THRESHOLDS.MIN_HARD_MINUTES) /
      FOCUS_EFFORT_THRESHOLDS.EXTRA_HARD_UNIT_STEP_MINUTES,
  );
  const totalUnits = Math.min(
    FOCUS_EFFORT_THRESHOLDS.MAX_EFFORT_UNITS,
    1 + Math.max(0, extraUnits),
  );
  return { difficulty: "HARD", effortUnits: totalUnits };
}

export function isEffortTierAboveCurrent(
  currentDifficulty: TaskDifficultyOption,
  currentEffortUnits: number,
  candidate: SuggestedEffortTier | null,
): boolean {
  if (!candidate) return false;
  if (
    DIFFICULTY_RANK[candidate.difficulty] > DIFFICULTY_RANK[currentDifficulty]
  ) {
    return true;
  }
  return (
    candidate.difficulty === "HARD" &&
    currentDifficulty === "HARD" &&
    candidate.effortUnits > Math.max(1, currentEffortUnits)
  );
}

/**
 * Normaliza `effortSuggestion` vindo do DTO do backend, garantindo valores numéricos válidos.
 */
export function normalizeTaskEffortSuggestion(
  raw:
    | {
        focusedMinutes?: number;
        currentDifficulty?: string;
        currentEffortUnits?: number;
        suggestedDifficulty?: string;
        suggestedEffortUnits?: number;
        deltaXp?: number;
        deltaCoins?: number;
      }
    | null
    | undefined,
): TaskEffortSuggestion | null {
  if (!raw) return null;
  const focusedMinutes = Number(raw.focusedMinutes ?? 0);
  const rawDeltaXp = Number(raw.deltaXp ?? 0);
  const rawDeltaCoins = Number(raw.deltaCoins ?? 0);
  const rawCurrentUnits = Number(raw.currentEffortUnits ?? 1);
  const rawSuggestedUnits = Number(raw.suggestedEffortUnits ?? 1);
  if (
    !Number.isFinite(focusedMinutes) ||
    !Number.isFinite(rawDeltaXp) ||
    !Number.isFinite(rawDeltaCoins)
  ) {
    return null;
  }
  const deltaXp = Math.max(0, Math.round(rawDeltaXp));
  const deltaCoins = Math.max(0, Math.round(rawDeltaCoins * 100) / 100);
  if (focusedMinutes <= 0 || (deltaXp <= 0 && deltaCoins <= 0)) {
    return null;
  }
  return {
    focusedMinutes: Math.round(focusedMinutes),
    currentDifficulty: normalizeTaskDifficulty(raw.currentDifficulty),
    currentEffortUnits: Math.max(
      1,
      Number.isFinite(rawCurrentUnits) ? Math.round(rawCurrentUnits) : 1,
    ),
    suggestedDifficulty: normalizeTaskDifficulty(raw.suggestedDifficulty),
    suggestedEffortUnits: Math.max(
      1,
      Number.isFinite(rawSuggestedUnits) ? Math.round(rawSuggestedUnits) : 1,
    ),
    deltaXp,
    deltaCoins,
  };
}

export interface PendingEffortHint {
  focusedMinutes: number;
  currentDifficulty: TaskDifficultyOption;
  suggestedDifficulty: TaskDifficultyOption;
  suggestedEffortUnits: number;
  estimatedDeltaXp: number;
  estimatedDeltaCoins: number;
}

/**
 * Avalia preventivamente (para tarefas ainda pendentes) se o tempo já focado hoje (Diária)
 * ou acumulado (Afazer) ultrapassou claramente a faixa de dificuldade configurada,
 * respeitando bônus de consistência de Diária (+10%) e redução tardia Hardcore (-50%).
 */
export function evaluatePendingTaskEffortHint(
  task: Pick<
    Task,
    | "type"
    | "taskType"
    | "difficulty"
    | "completed"
    | "hasClaimedReward"
    | "claimedXp"
    | "claimedCoins"
    | "claimedEffortUnits"
    | "claimedDifficulty"
    | "checklist"
    | "todayFocusMinutes"
    | "totalFocusMinutes"
    | "streak"
    | "currentStreak"
    | "isHardcoreModeEnabled"
    | "isPenaltyApplied"
    | "dueDate"
  >,
  timeZone?: string | null,
): PendingEffortHint | null {
  if (task.completed) return null;
  const taskType = normalizeTaskType(task);
  if (taskType === "habit") return null;

  const hasIncrementalBaseline = hasTodoIncrementalBaseline(task);
  if (task.hasClaimedReward && !hasIncrementalBaseline) return null;

  const focusedMinutes =
    taskType === "daily"
      ? Math.max(0, task.todayFocusMinutes ?? 0)
      : Math.max(task.todayFocusMinutes ?? 0, task.totalFocusMinutes ?? 0);

  const candidate = resolveSuggestedFocusEffortTier(focusedMinutes);
  if (!candidate) return null;

  const currentDifficulty = normalizeTaskDifficulty(task.difficulty);
  const currentUnits = supportsRewardedChecklistSteps(
    taskType,
    currentDifficulty,
  )
    ? 1 + countRewardedChecklistItems(task.checklist)
    : 1;

  let baselineDifficulty: TaskDifficultyOption = currentDifficulty;
  let baselineUnits = currentUnits;
  if (hasIncrementalBaseline) {
    const claimedDifficulty = task.claimedDifficulty
      ? normalizeTaskDifficulty(task.claimedDifficulty)
      : currentDifficulty;
    const claimedUnits = Math.max(1, task.claimedEffortUnits ?? 1);
    if (
      isEffortTierAboveCurrent(currentDifficulty, currentUnits, {
        difficulty: claimedDifficulty,
        effortUnits: claimedUnits,
      })
    ) {
      baselineDifficulty = claimedDifficulty;
      baselineUnits = claimedUnits;
    }
  }

  if (!isEffortTierAboveCurrent(baselineDifficulty, baselineUnits, candidate)) {
    return null;
  }

  const buildRewardedChecklistForUnits = (
    difficulty: TaskDifficultyOption,
    effortUnits: number,
  ) => {
    if (difficulty !== "HARD" || effortUnits <= 1) return [];
    return Array.from({ length: effortUnits - 1 }, (_, i) => ({
      id: `effort-${i}`,
      name: "",
      isCompleted: false,
      isRewarded: true,
    }));
  };

  const sharedInput = {
    taskType: taskType.toUpperCase(),
    currentStreak: task.currentStreak ?? task.streak ?? 0,
    isHardcoreModeEnabled: task.isHardcoreModeEnabled,
    isPenaltyApplied: task.isPenaltyApplied,
    claimedXp: task.claimedXp,
    claimedCoins: task.claimedCoins,
    claimedEffortUnits: task.claimedEffortUnits,
    claimedDifficulty: task.claimedDifficulty,
    dueDate: task.dueDate,
    timeZone,
  };

  const currentReward = calculateTaskReward({
    ...sharedInput,
    difficulty: baselineDifficulty,
    checklist: buildRewardedChecklistForUnits(
      baselineDifficulty,
      baselineUnits,
    ),
  });
  const targetReward = calculateTaskReward({
    ...sharedInput,
    difficulty: candidate.difficulty,
    checklist: buildRewardedChecklistForUnits(
      candidate.difficulty,
      candidate.effortUnits,
    ),
  });

  const baselineXp = Math.max(currentReward.xp, task.claimedXp ?? 0);
  const baselineCoins = Math.max(currentReward.gold, task.claimedCoins ?? 0);
  const estimatedDeltaXp = Math.max(0, targetReward.xp - baselineXp);
  const estimatedDeltaCoins = Math.max(
    0,
    Math.round((targetReward.gold - baselineCoins) * 100) / 100,
  );
  if (estimatedDeltaXp <= 0 && estimatedDeltaCoins <= 0) {
    return null;
  }

  return {
    focusedMinutes,
    currentDifficulty: baselineDifficulty,
    suggestedDifficulty: candidate.difficulty,
    suggestedEffortUnits: candidate.effortUnits,
    estimatedDeltaXp,
    estimatedDeltaCoins,
  };
}

/**
 * Resolve o ganho efetivo de XP e Moedas priorizando os valores autoritativos
 * retornados pelo backend (`earnedXp`/`earnedCoins`), com fallback para o cálculo local.
 */
export function resolveEarnedTaskReward(
  dto:
    | { earnedXp?: number | null; earnedCoins?: number | string | null }
    | null
    | undefined,
  fallback: { xp: number; gold: number },
): { xp: number; gold: number } {
  const xp =
    typeof dto?.earnedXp === "number" && Number.isFinite(dto.earnedXp)
      ? dto.earnedXp
      : fallback.xp;
  const parsedCoins =
    dto?.earnedCoins !== undefined && dto?.earnedCoins !== null
      ? Number(dto.earnedCoins)
      : Number.NaN;
  const gold = Number.isFinite(parsedCoins) ? parsedCoins : fallback.gold;
  return { xp, gold };
}

export interface TodoIncrementalRewardDelta {
  claimedXp: number;
  claimedCoins: number;
  claimedEffortUnits: number;
  claimedDifficulty?: TaskDifficultyOption;
  deltaXp: number;
  deltaCoins: number;
  isBelowClaimedDifficulty: boolean;
}

/**
 * Calcula o acréscimo real (delta positivo) que um Afazer reaberto pagará ao ser reconcluído,
 * subtraindo o piso cumulativo já recebido (`claimedXp` / `claimedCoins`).
 */
export function computeTodoIncrementalRewardDelta(
  task: Pick<
    Task,
    | "type"
    | "taskType"
    | "difficulty"
    | "claimedXp"
    | "claimedCoins"
    | "claimedEffortUnits"
    | "claimedDifficulty"
  >,
  targetXp: number,
  targetGold: number,
  overrideDifficulty?: string | null,
): TodoIncrementalRewardDelta | null {
  if (!hasTodoIncrementalBaseline(task)) return null;
  const claimedXp = Math.max(0, Math.round(task.claimedXp ?? 0));
  const claimedCoins = Math.max(
    0,
    Math.round((task.claimedCoins ?? 0) * 100) / 100,
  );
  const claimedEffortUnits = Math.max(1, task.claimedEffortUnits ?? 1);
  const claimedDifficulty = task.claimedDifficulty
    ? normalizeTaskDifficulty(task.claimedDifficulty)
    : undefined;
  const currentDifficulty = normalizeTaskDifficulty(
    overrideDifficulty ?? task.difficulty,
  );
  const isBelowClaimedDifficulty = Boolean(
    claimedDifficulty &&
      DIFFICULTY_RANK[currentDifficulty] < DIFFICULTY_RANK[claimedDifficulty],
  );
  const deltaXp = Math.max(0, Math.round(targetXp) - claimedXp);
  const deltaCoins = Math.max(
    0,
    Math.round((targetGold - claimedCoins) * 100) / 100,
  );
  return {
    claimedXp,
    claimedCoins,
    claimedEffortUnits,
    claimedDifficulty,
    deltaXp,
    deltaCoins,
    isBelowClaimedDifficulty,
  };
}

export interface ComputeTaskRewardEstimateOptions {
  taskType?: string;
  difficulty?: string;
  importanceType?: string;
  resetCounter?: string;
  repeatType?: string;
  currentStreak?: number;
  isHardcoreModeEnabled?: boolean;
  dueDate?: string;
  isPenaltyApplied?: boolean;
  claimedXp?: number | null;
  claimedCoins?: number | null;
  claimedEffortUnits?: number | null;
  claimedDifficulty?: string | null;
  checklist?: ChecklistItem[];
  /** Tarefa de origem para cálculo de delta incremental em To-Dos reabertos. */
  baselineTask?: Task | null;
  /** Quando `true`, calcula o delta incremental se o To-Do estiver pendente e já tiver piso pago. */
  includeIncrementalBaseline?: boolean;
  locale: AppLocale;
  timeZone?: string | null;
  isGamified: boolean;
}

/**
 * Helper unificado de estimativa de recompensa (`RewardEstimate`) compartilhado entre
 * `CreateTaskModal` (formulário de criação/edição) e `TaskDetailsFooter` (popover de detalhes).
 */
export function computeTaskRewardEstimate({
  taskType,
  difficulty,
  importanceType,
  resetCounter,
  repeatType,
  currentStreak = 0,
  isHardcoreModeEnabled,
  dueDate,
  isPenaltyApplied,
  claimedXp,
  claimedCoins,
  claimedEffortUnits,
  claimedDifficulty,
  checklist,
  baselineTask,
  includeIncrementalBaseline = true,
  locale,
  timeZone,
  isGamified,
}: ComputeTaskRewardEstimateOptions): RewardEstimate {
  const breakdown = getTaskRewardBreakdown({
    taskType,
    difficulty,
    importanceType,
    resetCounter,
    repeatType,
    currentStreak,
    isHardcoreModeEnabled,
    dueDate,
    isPenaltyApplied,
    claimedXp,
    claimedCoins,
    claimedEffortUnits,
    claimedDifficulty,
    checklist,
    locale,
    timeZone,
    isGamified,
  });

  const normalizedType = normalizeTaskType({ type: taskType });
  const incrementalBaseline =
    includeIncrementalBaseline &&
    baselineTask &&
    !baselineTask.completed &&
    normalizedType === "todo"
      ? computeTodoIncrementalRewardDelta(
          baselineTask,
          breakdown.finalReward.xp,
          breakdown.finalReward.gold,
          difficulty,
        )
      : null;

  return toTaskRewardEstimate(breakdown, {
    isHardcore: isHardcoreModeEnabled,
    taskType,
    locale,
    isGamified,
    incrementalBaseline,
  });
}
