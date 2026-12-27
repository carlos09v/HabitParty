import {
  hasTodoIncrementalBaseline,
  normalizeTaskDifficulty,
  normalizeTaskType,
} from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import type { FocusableTaskItem } from "@/types/focus";
import type { RewardEstimate } from "@/types/reward";
import type {
  ChecklistItem,
  Task,
  TaskDifficultyOption,
  TaskEffortSuggestion,
} from "@/types/task";
import {
  getDateKeyInTimeZone,
  getOffsetDateString,
  getTodayDateString,
  parseServerDate,
} from "@/utils/date";
import {
  calculateTaskReward,
  getTaskRewardBreakdown,
  toTaskRewardEstimate,
} from "@/utils/economy";

/**
 * Espelha a política do backend (`TaskFocusEffortPolicy`) para sinalização preventiva
 * no popover antes da conclusão da tarefa (margem de tolerância de +15 min acima do guia oficial).
 *
 * Curva calibrada (+90 min por unidade plena = 20 XP/h e 3,33 🪙/h na tarefa, em sintonia 3:1–4:1 com o Focus):
 * - Diárias: até 5x (6h45+ em Foco)
 * - Afazeres (To-Dos): até 6x pleno (8h15–11h14, 1 expediente ~8h–9h) + Soft Cap 50% (+3h) em 7x (11h15) e 8x (14h15+)
 */
export const FOCUS_EFFORT_THRESHOLDS = {
  MIN_EASY_MINUTES: 15,
  MIN_MEDIUM_MINUTES: 35,
  MIN_HARD_MINUTES: 75,
  MIN_HARD_2X_MINUTES: 135,
  EXTRA_HARD_UNIT_STEP_MINUTES: 90,
  SOFT_CAP_HARD_UNIT_STEP_MINUTES: 180,
  MAX_DAILY_EFFORT_UNITS: 5,
  TODO_FULL_EFFORT_UNITS: 6,
  MAX_TODO_EFFORT_UNITS: 8,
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

export type TaskEffortZone =
  | "below_easy"
  | "full"
  | "full_cap"
  | "soft_cap"
  | "max_cap";

export interface TaskFocusEffortProgress {
  taskType: "daily" | "todo";
  focusedMinutes: number;
  currentTier: SuggestedEffortTier | null;
  /** Piso configurado/já pago da tarefa (dificuldade ou piso incremental). */
  baselineTier: SuggestedEffortTier | null;
  /** Maior nível entre o piso configurado e o equivalente pelo tempo focado. */
  effectiveTier: SuggestedEffortTier | null;
  /** Verdadeiro quando o tempo focado já superou estritamente o piso configurado da tarefa. */
  isAboveBaseline: boolean;
  /** Verdadeiro quando o próprio piso da tarefa já alcançou o teto máximo do card. */
  isBaselineAtMaxCap: boolean;
  /** Próximo degrau na escala pura de tempo focado (independente do piso). */
  nextTier: SuggestedEffortTier | null;
  nextTierMinutes: number | null;
  minutesToNextTier: number;
  /** Próximo degrau que realmente gera elevação acima do nível efetivo atual da tarefa. */
  nextUpgradeTier: SuggestedEffortTier | null;
  nextUpgradeTierMinutes: number | null;
  minutesToNextUpgradeTier: number;
  currentTierStartMinutes: number;
  progressInCurrentTierPercent: number;
  /** Progresso percentual rumo ao próximo degrau acima do piso efetivo da tarefa. */
  progressToNextUpgradePercent: number;
  fullCapUnits: number;
  maxUnits: number;
  fullCapMinutes: number;
  hardCapMinutes: number;
  zone: TaskEffortZone;
  /** Verdadeiro quando atingiu a zona de limite (teto pleno 6x, Soft Cap 50% ou teto máximo). */
  hasReachedLimitZone: boolean;
  fullZoneFillPercent: number;
  softCapZoneFillPercent: number;
  isNearNextTier: boolean;
}

export const TASK_EFFORT_ZONE_BADGE_STYLES: Record<TaskEffortZone, string> = {
  below_easy: "bg-sky-500/12 border-sky-500/35 text-sky-700 dark:text-sky-300",
  full: "bg-purple-500/12 border-purple-500/35 text-purple-700 dark:text-purple-300",
  full_cap:
    "bg-purple-500/18 border-purple-500/45 text-purple-800 dark:text-purple-200",
  soft_cap:
    "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300",
  max_cap:
    "bg-emerald-500/15 border-emerald-500/40 text-success-300 dark:text-emerald-300",
};

export const TASK_EFFORT_ZONE_BAR_STYLES: Record<TaskEffortZone, string> = {
  below_easy: "bg-sky-500/85",
  full: "bg-purple-500/90 dark:bg-purple-400/90",
  full_cap: "bg-purple-500/90 dark:bg-purple-400/90",
  soft_cap: "bg-amber-500/90",
  max_cap: "bg-emerald-500/90",
};

interface EffortMilestone {
  minutes: number;
  tier: SuggestedEffortTier;
}

function buildEffortMilestones(taskType: "daily" | "todo"): EffortMilestone[] {
  const milestones: EffortMilestone[] = [
    {
      minutes: FOCUS_EFFORT_THRESHOLDS.MIN_EASY_MINUTES,
      tier: { difficulty: "EASY", effortUnits: 1 },
    },
    {
      minutes: FOCUS_EFFORT_THRESHOLDS.MIN_MEDIUM_MINUTES,
      tier: { difficulty: "MEDIUM", effortUnits: 1 },
    },
    {
      minutes: FOCUS_EFFORT_THRESHOLDS.MIN_HARD_MINUTES,
      tier: { difficulty: "HARD", effortUnits: 1 },
    },
  ];

  const isTodo = taskType === "todo";
  const fullCapUnits = isTodo
    ? FOCUS_EFFORT_THRESHOLDS.TODO_FULL_EFFORT_UNITS
    : FOCUS_EFFORT_THRESHOLDS.MAX_DAILY_EFFORT_UNITS;
  const maxUnits = isTodo
    ? FOCUS_EFFORT_THRESHOLDS.MAX_TODO_EFFORT_UNITS
    : FOCUS_EFFORT_THRESHOLDS.MAX_DAILY_EFFORT_UNITS;

  for (let u = 2; u <= fullCapUnits; u++) {
    milestones.push({
      minutes:
        FOCUS_EFFORT_THRESHOLDS.MIN_HARD_2X_MINUTES +
        (u - 2) * FOCUS_EFFORT_THRESHOLDS.EXTRA_HARD_UNIT_STEP_MINUTES,
      tier: { difficulty: "HARD", effortUnits: u },
    });
  }

  const fullCapStartMinutes =
    FOCUS_EFFORT_THRESHOLDS.MIN_HARD_2X_MINUTES +
    (fullCapUnits - 2) * FOCUS_EFFORT_THRESHOLDS.EXTRA_HARD_UNIT_STEP_MINUTES;

  for (let u = fullCapUnits + 1; u <= maxUnits; u++) {
    milestones.push({
      minutes:
        fullCapStartMinutes +
        (u - fullCapUnits) *
          FOCUS_EFFORT_THRESHOLDS.SOFT_CAP_HARD_UNIT_STEP_MINUTES,
      tier: { difficulty: "HARD", effortUnits: u },
    });
  }

  return milestones;
}

const DAILY_MILESTONES = buildEffortMilestones("daily");
const TODO_MILESTONES = buildEffortMilestones("todo");

function getMilestonesForType(taskType: "daily" | "todo"): EffortMilestone[] {
  return taskType === "todo" ? TODO_MILESTONES : DAILY_MILESTONES;
}

/**
 * Fonte única no frontend para os minutos focados relevantes na avaliação de esforço
 * (espelhando `TaskFocusSnapshotResolver.resolveRelevantFocusMinutes` no backend):
 * - Diárias: apenas o tempo focado hoje
 * - Afazeres: maior valor entre o tempo de hoje e o total acumulado
 */
export function resolveRelevantTaskFocusMinutes(
  taskType: "habit" | "daily" | "todo" | string | null | undefined,
  todayFocusMinutes?: number | null,
  totalFocusMinutes?: number | null,
): number {
  const normalizedType = taskType ? normalizeTaskType(taskType) : "daily";
  if (normalizedType === "habit") return 0;
  const safeToday = Math.max(0, todayFocusMinutes ?? 0);
  if (normalizedType === "daily") {
    return safeToday;
  }
  return Math.max(safeToday, Math.max(0, totalFocusMinutes ?? 0));
}

/**
 * Resolve o piso de esforço configurado (ou já pago em Afazeres reabertos) de uma tarefa,
 * ancorando o medidor para nunca aparentar rebaixamento em tarefas já configuradas como Difíceis/multi-etapas.
 */
export function resolveTaskBaselineEffortTier(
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
): SuggestedEffortTier | null {
  const taskType = normalizeTaskType(task);
  if (taskType === "habit") return null;

  const currentDifficulty = normalizeTaskDifficulty(task.difficulty);
  const currentUnits = 1;

  let baselineDifficulty: TaskDifficultyOption = currentDifficulty;
  let baselineUnits = currentUnits;
  if (hasTodoIncrementalBaseline(task)) {
    const claimedDifficulty = task.claimedDifficulty
      ? normalizeTaskDifficulty(task.claimedDifficulty)
      : currentDifficulty;
    const claimedUnits = Math.max(
      1,
      Math.min(getMaxFocusEffortUnits(taskType), task.claimedEffortUnits ?? 1),
    );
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

  return { difficulty: baselineDifficulty, effortUnits: baselineUnits };
}

/**
 * Resolve o piso de esforço a partir da projeção enxuta `FocusableTaskItem` do Palco de Foco.
 */
export function resolveFocusableTaskBaselineTier(
  task:
    | Pick<FocusableTaskItem, "type" | "difficulty" | "effortUnits">
    | null
    | undefined,
): SuggestedEffortTier | null {
  if (!task?.difficulty) return null;
  const normalizedDiff = normalizeTaskDifficulty(task.difficulty);
  const maxUnits = getMaxFocusEffortUnits(task.type);
  const units =
    normalizedDiff === "HARD"
      ? Math.max(1, Math.min(maxUnits, Math.round(task.effortUnits ?? 1)))
      : 1;
  return { difficulty: normalizedDiff, effortUnits: units };
}

/**
 * Calcula o progresso detalhado de esforço focado da tarefa rumo ao próximo nível,
 * zona de Soft Cap (Afazeres acima de 6x) e teto absoluto do card (5x Diária / 8x Afazer),
 * respeitando opcionalmente o piso configurado/já pago (`baselineTier`).
 */
export function getTaskFocusEffortProgress(
  focusedMinutes: number,
  taskType?: "habit" | "daily" | "todo" | string | null,
  baselineTier?: SuggestedEffortTier | null,
): TaskFocusEffortProgress | null {
  const normalizedType = taskType ? normalizeTaskType(taskType) : "daily";
  if (normalizedType === "habit") return null;

  const safeMinutes = Number.isFinite(focusedMinutes)
    ? Math.max(0, Math.round(focusedMinutes))
    : 0;
  const milestones = getMilestonesForType(normalizedType);
  const fullCapUnits =
    normalizedType === "todo"
      ? FOCUS_EFFORT_THRESHOLDS.TODO_FULL_EFFORT_UNITS
      : FOCUS_EFFORT_THRESHOLDS.MAX_DAILY_EFFORT_UNITS;
  const maxUnits =
    normalizedType === "todo"
      ? FOCUS_EFFORT_THRESHOLDS.MAX_TODO_EFFORT_UNITS
      : FOCUS_EFFORT_THRESHOLDS.MAX_DAILY_EFFORT_UNITS;

  const fullCapMilestone =
    milestones.find(
      (m) =>
        m.tier.difficulty === "HARD" && m.tier.effortUnits === fullCapUnits,
    ) ?? milestones[milestones.length - 1];
  const hardCapMilestone = milestones[milestones.length - 1];
  const fullCapMinutes = fullCapMilestone.minutes;
  const hardCapMinutes = hardCapMilestone.minutes;

  let currentMilestone: EffortMilestone | null = null;
  let nextMilestone: EffortMilestone | null = null;
  for (const milestone of milestones) {
    if (safeMinutes >= milestone.minutes) {
      currentMilestone = milestone;
    } else {
      nextMilestone = milestone;
      break;
    }
  }

  const normalizedBaseline: SuggestedEffortTier | null = baselineTier
    ? {
        difficulty: baselineTier.difficulty,
        effortUnits:
          baselineTier.difficulty === "HARD"
            ? Math.max(
                1,
                Math.min(maxUnits, Math.round(baselineTier.effortUnits)),
              )
            : 1,
      }
    : null;

  const currentTier = currentMilestone?.tier ?? null;
  const isAboveBaseline = normalizedBaseline
    ? isEffortTierAboveCurrent(
        normalizedBaseline.difficulty,
        normalizedBaseline.effortUnits,
        currentTier,
      )
    : currentTier !== null;
  const effectiveTier = isAboveBaseline
    ? currentTier
    : (normalizedBaseline ?? currentTier);
  const isBaselineAtMaxCap = Boolean(
    normalizedBaseline &&
      normalizedBaseline.difficulty === "HARD" &&
      normalizedBaseline.effortUnits >= maxUnits,
  );

  const nextTier = nextMilestone?.tier ?? null;
  const nextTierMinutes = nextMilestone?.minutes ?? null;
  const minutesToNextTier =
    nextTierMinutes !== null ? Math.max(0, nextTierMinutes - safeMinutes) : 0;
  const currentTierStartMinutes = currentMilestone?.minutes ?? 0;

  // Próximo marco que realmente supera o nível efetivo da tarefa (piso ou foco atual)
  const nextUpgradeMilestone = effectiveTier
    ? (milestones.find((m) =>
        isEffortTierAboveCurrent(
          effectiveTier.difficulty,
          effectiveTier.effortUnits,
          m.tier,
        ),
      ) ?? null)
    : nextMilestone;
  const nextUpgradeTier = nextUpgradeMilestone?.tier ?? null;
  const nextUpgradeTierMinutes = nextUpgradeMilestone?.minutes ?? null;
  const minutesToNextUpgradeTier =
    nextUpgradeTierMinutes !== null
      ? Math.max(0, nextUpgradeTierMinutes - safeMinutes)
      : 0;

  const progressInCurrentTierPercent =
    nextTierMinutes === null
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((safeMinutes - currentTierStartMinutes) /
                Math.max(1, nextTierMinutes - currentTierStartMinutes)) *
                100,
            ),
          ),
        );

  const upgradeSegmentStartMinutes = isAboveBaseline
    ? currentTierStartMinutes
    : 0;
  const progressToNextUpgradePercent =
    nextUpgradeTierMinutes === null
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((safeMinutes - upgradeSegmentStartMinutes) /
                Math.max(
                  1,
                  nextUpgradeTierMinutes - upgradeSegmentStartMinutes,
                )) *
                100,
            ),
          ),
        );

  const fullZoneFillPercent = Math.min(
    100,
    Math.max(0, Math.round((safeMinutes / Math.max(1, fullCapMinutes)) * 100)),
  );
  const softCapSpan = Math.max(0, hardCapMinutes - fullCapMinutes);
  const softCapZoneFillPercent =
    softCapSpan > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(((safeMinutes - fullCapMinutes) / softCapSpan) * 100),
          ),
        )
      : 0;

  let zone: TaskEffortZone = "full";
  if (safeMinutes >= hardCapMinutes) {
    zone = "max_cap";
  } else if (
    normalizedType === "todo" &&
    currentTier?.difficulty === "HARD" &&
    currentTier.effortUnits > fullCapUnits
  ) {
    zone = "soft_cap";
  } else if (normalizedType === "todo" && safeMinutes >= fullCapMinutes) {
    zone = "full_cap";
  } else if (currentTier === null) {
    zone = "below_easy";
  }

  const hasReachedLimitZone =
    zone === "full_cap" || zone === "soft_cap" || zone === "max_cap";

  return {
    taskType: normalizedType,
    focusedMinutes: safeMinutes,
    currentTier,
    baselineTier: normalizedBaseline,
    effectiveTier,
    isAboveBaseline,
    isBaselineAtMaxCap,
    nextTier,
    nextTierMinutes,
    minutesToNextTier,
    nextUpgradeTier,
    nextUpgradeTierMinutes,
    minutesToNextUpgradeTier,
    currentTierStartMinutes,
    progressInCurrentTierPercent,
    progressToNextUpgradePercent,
    fullCapUnits,
    maxUnits,
    fullCapMinutes,
    hardCapMinutes,
    zone,
    hasReachedLimitZone,
    fullZoneFillPercent,
    softCapZoneFillPercent,
    isNearNextTier:
      nextUpgradeTier !== null &&
      minutesToNextUpgradeTier > 0 &&
      minutesToNextUpgradeTier <= 30,
  };
}

export function getMaxFocusEffortUnits(
  taskType?: "habit" | "daily" | "todo" | string | null,
): number {
  const normalized = taskType ? normalizeTaskType(taskType) : "daily";
  if (normalized === "habit") return 1;
  return normalized === "todo"
    ? FOCUS_EFFORT_THRESHOLDS.MAX_TODO_EFFORT_UNITS
    : FOCUS_EFFORT_THRESHOLDS.MAX_DAILY_EFFORT_UNITS;
}

export function resolveSuggestedFocusEffortTier(
  focusedMinutes: number,
  taskType?: "habit" | "daily" | "todo" | string | null,
): SuggestedEffortTier | null {
  const normalizedType = taskType ? normalizeTaskType(taskType) : "daily";
  if (normalizedType === "habit" || !Number.isFinite(focusedMinutes)) {
    return null;
  }
  const safeMinutes = Math.max(0, Math.round(focusedMinutes));
  if (safeMinutes < FOCUS_EFFORT_THRESHOLDS.MIN_EASY_MINUTES) {
    return null;
  }
  const milestones = getMilestonesForType(normalizedType);
  let matched: SuggestedEffortTier | null = null;
  for (const milestone of milestones) {
    if (safeMinutes >= milestone.minutes) {
      matched = milestone.tier;
    } else {
      break;
    }
  }
  return matched;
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
 * delegando o cálculo exato de bônus (+10%) e penalidade (-50%) a `calculateTaskReward` (`economy.ts`).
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
    | "hardcoreBonusEligibleFrom"
    | "hardcoreBonusEligibleToday"
    | "hardcoreBonusQuotaUsedToday"
    | "hardcoreBonusQuotaLimit"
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

  const focusedMinutes = resolveRelevantTaskFocusMinutes(
    taskType,
    task.todayFocusMinutes,
    task.totalFocusMinutes,
  );

  const candidate = resolveSuggestedFocusEffortTier(focusedMinutes, taskType);
  if (!candidate) return null;

  const baseline = resolveTaskBaselineEffortTier(task);
  if (!baseline) return null;

  if (
    !isEffortTierAboveCurrent(
      baseline.difficulty,
      baseline.effortUnits,
      candidate,
    )
  ) {
    return null;
  }

  const maxUnits = getMaxFocusEffortUnits(taskType);
  const sharedInput = {
    taskType: taskType.toUpperCase(),
    currentStreak: task.currentStreak ?? task.streak ?? 0,
    isHardcoreModeEnabled: task.isHardcoreModeEnabled,
    hardcoreBonusEligibleFrom: task.hardcoreBonusEligibleFrom,
    hardcoreBonusEligibleToday: task.hardcoreBonusEligibleToday,
    hardcoreBonusQuotaUsedToday: task.hardcoreBonusQuotaUsedToday,
    hardcoreBonusQuotaLimit: task.hardcoreBonusQuotaLimit,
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
    difficulty: baseline.difficulty,
    effortUnitsOverride:
      baseline.difficulty === "HARD"
        ? Math.max(1, Math.min(maxUnits, baseline.effortUnits))
        : 1,
  });
  const targetReward = calculateTaskReward({
    ...sharedInput,
    difficulty: candidate.difficulty,
    effortUnitsOverride:
      candidate.difficulty === "HARD"
        ? Math.max(1, Math.min(maxUnits, candidate.effortUnits))
        : 1,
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
    currentDifficulty: baseline.difficulty,
    suggestedDifficulty: candidate.difficulty,
    suggestedEffortUnits: candidate.effortUnits,
    estimatedDeltaXp,
    estimatedDeltaCoins,
  };
}

/**
 * Reavalia a sugestão de elevação de esforço de uma tarefa já concluída após registro,
 * edição ou exclusão de sessões de foco no cliente (espelhando `TaskFocusEffortPolicy`
 * para manter o card/popover sincronizado antes do próximo refresh de servidor).
 */
export function evaluateCompletedTaskEffortSuggestion(
  task: Pick<
    Task,
    | "type"
    | "taskType"
    | "difficulty"
    | "completed"
    | "lastCompletedAt"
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
    | "hardcoreBonusEligibleFrom"
    | "hardcoreBonusEligibleToday"
    | "hardcoreBonusQuotaUsedToday"
    | "hardcoreBonusQuotaLimit"
    | "isPenaltyApplied"
    | "dueDate"
    | "effortSuggestion"
  >,
  timeZone?: string | null,
): TaskEffortSuggestion | null {
  if (!task.completed) return null;
  const taskType = normalizeTaskType(task);
  if (taskType === "habit") return null;

  if (task.lastCompletedAt) {
    const parsedCompleted = parseServerDate(task.lastCompletedAt);
    if (parsedCompleted) {
      const completedKey = getDateKeyInTimeZone(parsedCompleted, timeZone);
      const now = new Date();
      const todayKey = getTodayDateString(now, timeZone);
      if (taskType === "daily") {
        if (completedKey !== todayKey) return null;
      } else {
        const yesterdayKey = getOffsetDateString(-1, now, timeZone);
        if (completedKey < yesterdayKey) return null;
      }
    }
  } else if (!task.effortSuggestion) {
    return null;
  }

  const focusedMinutes = resolveRelevantTaskFocusMinutes(
    taskType,
    task.todayFocusMinutes,
    task.totalFocusMinutes,
  );
  const candidate = resolveSuggestedFocusEffortTier(focusedMinutes, taskType);
  if (!candidate) return null;

  const baseline: SuggestedEffortTier | null = task.effortSuggestion
    ? {
        difficulty: task.effortSuggestion.currentDifficulty,
        effortUnits: task.effortSuggestion.currentEffortUnits,
      }
    : resolveTaskBaselineEffortTier(task);
  if (!baseline) return null;

  if (
    !isEffortTierAboveCurrent(
      baseline.difficulty,
      baseline.effortUnits,
      candidate,
    )
  ) {
    return null;
  }

  const maxUnits = getMaxFocusEffortUnits(taskType);
  const rawStreak = task.currentStreak ?? task.streak ?? 0;
  const rewardStreak =
    taskType === "daily" ? Math.max(0, rawStreak - 1) : rawStreak;
  const sharedInput = {
    taskType: taskType.toUpperCase(),
    currentStreak: rewardStreak,
    isHardcoreModeEnabled: task.isHardcoreModeEnabled,
    hardcoreBonusEligibleFrom: task.hardcoreBonusEligibleFrom,
    hardcoreBonusEligibleToday: task.hardcoreBonusEligibleToday,
    hardcoreBonusQuotaUsedToday: task.hardcoreBonusQuotaUsedToday,
    hardcoreBonusQuotaLimit: task.hardcoreBonusQuotaLimit,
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
    difficulty: baseline.difficulty,
    effortUnitsOverride:
      baseline.difficulty === "HARD"
        ? Math.max(1, Math.min(maxUnits, baseline.effortUnits))
        : 1,
  });
  const targetReward = calculateTaskReward({
    ...sharedInput,
    difficulty: candidate.difficulty,
    effortUnitsOverride:
      candidate.difficulty === "HARD"
        ? Math.max(1, Math.min(maxUnits, candidate.effortUnits))
        : 1,
  });

  const baselineXp = Math.max(currentReward.xp, task.claimedXp ?? 0);
  const baselineCoins = Math.max(currentReward.gold, task.claimedCoins ?? 0);
  const deltaXp = Math.max(0, targetReward.xp - baselineXp);
  const deltaCoins = Math.max(
    0,
    Math.round((targetReward.gold - baselineCoins) * 100) / 100,
  );
  if (deltaXp <= 0 && deltaCoins <= 0) {
    return null;
  }

  return {
    focusedMinutes,
    currentDifficulty: baseline.difficulty,
    currentEffortUnits: baseline.effortUnits,
    suggestedDifficulty: candidate.difficulty,
    suggestedEffortUnits: candidate.effortUnits,
    deltaXp,
    deltaCoins,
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
  positiveCount?: number;
  todayRewardedCount?: number;
  lastCompletedAt?: string | null;
  isHardcoreModeEnabled?: boolean;
  hardcoreBonusEligibleFrom?: string;
  hardcoreBonusEligibleToday?: boolean;
  hardcoreBonusQuotaUsedToday?: number;
  hardcoreBonusQuotaLimit?: number;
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
  positiveCount,
  todayRewardedCount,
  lastCompletedAt,
  isHardcoreModeEnabled,
  hardcoreBonusEligibleFrom,
  hardcoreBonusEligibleToday,
  hardcoreBonusQuotaUsedToday,
  hardcoreBonusQuotaLimit,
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
    positiveCount,
    todayRewardedCount,
    lastCompletedAt,
    isHardcoreModeEnabled,
    hardcoreBonusEligibleFrom,
    hardcoreBonusEligibleToday,
    hardcoreBonusQuotaUsedToday,
    hardcoreBonusQuotaLimit,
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
