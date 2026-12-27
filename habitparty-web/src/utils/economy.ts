import {
  DIFFICULTY_REWARDS,
  getDailyConsistencyBonusThreshold,
  HABIT_IMPORTANCE_REWARDS,
  HARDCORE_BONUS_COINS_RATE,
  HARDCORE_BONUS_XP_RATE,
  LATE_HARDCORE_DELIVERY_RATE,
  MAX_DAILY_HARDCORE_BONUSES,
  MAX_DAILY_REWARDED_HABIT_SCORES,
  normalizeTaskDifficulty,
  normalizeTaskType,
} from "@/constants/task";
import { type AppLocale, toIntlLocale } from "@/i18n/config";
import { getUtilityTranslator } from "@/i18n/utilityTranslator";
import type {
  EconomyBarData,
  OptimisticTransactionDTO,
} from "@/types/dashboard";
import type { TransactionHistoryResponseDTO } from "@/types/history";
import {
  formatDateParts,
  getDateKeyInTimeZone,
  getDatePartsInTimeZone,
  parseServerDate,
} from "./date";
import { isTaskHardcoreLocked } from "./taskSchedule";

export interface WeeklyEarningsResult {
  bars: EconomyBarData[];
  currentWeekEarnings: number;
  currentWeekSpent: number;
}

export interface FormatCoinsOptions {
  /** Se deve usar notação compacta (ex: 1.2k, 10k) para valores >= 1000 */
  compact?: boolean;
  /** Número máximo de casas decimais (padrão 2 se houver centavos, 0 se inteiro) */
  maxDecimals?: number;
  /** Idioma para separador decimal e abreviação compacta (padrão: "pt-BR") */
  locale?: AppLocale;
}

const numberFormatCache = new Map<string, Intl.NumberFormat>();

/**
 * Reutiliza instâncias de `Intl.NumberFormat` evitando alocações repetidas em listas e tabelas.
 */
export function getCachedNumberFormat(
  locale?: string,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const localeKey = locale || "default";
  const key = options ? `${localeKey}|${JSON.stringify(options)}` : localeKey;
  let fmt = numberFormatCache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale || undefined, options);
    numberFormatCache.set(key, fmt);
  }
  return fmt;
}

/**
 * Formata valores de moedas prevenindo dízimas flutuantes (ex: 14.750000000000002 -> "14,75" ou "14.75")
 * e suportando abreviação compacta para manter a integridade de layouts estreitos (como a Sidebar).
 */
export function formatCoins(
  amount: number | string | null | undefined,
  options: FormatCoinsOptions = {},
): string {
  if (amount === null || amount === undefined) return "0";
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return "0";

  const { compact = false, maxDecimals = 2, locale = "pt-BR" } = options;
  const intlLocale = toIntlLocale(locale);

  if (compact && Math.abs(num) >= 1000) {
    return getCachedNumberFormat(intlLocale, {
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: 1,
    }).format(num);
  }

  // Limpa dízimas de ponto flutuante arredondando para maxDecimals
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(num * factor) / factor;

  return getCachedNumberFormat(intlLocale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(rounded);
}

function formatPeriodRange(
  startDate: Date,
  locale: AppLocale = "pt-BR",
): string {
  const t = getUtilityTranslator(locale, "economy");
  const endDate = new Date(startDate.getTime() + 6 * 86_400_000);

  const startDay = String(startDate.getUTCDate()).padStart(2, "0");
  const startMonth = String(startDate.getUTCMonth() + 1).padStart(2, "0");
  const endDay = String(endDate.getUTCDate()).padStart(2, "0");
  const endMonth = String(endDate.getUTCMonth() + 1).padStart(2, "0");

  return t(
    startMonth === endMonth ? "periodSameMonth" : "periodDifferentMonths",
    {
      startDay,
      startMonth,
      endDay,
      endMonth,
    },
  );
}

function computeEconomyBarPercent(value: number, maxVal: number): number {
  if (maxVal <= 0 || value <= 0) return 0;
  return Math.max(12, Math.round((value / maxVal) * 100));
}

/**
 * Classifica o impacto de uma transação em ganhos (earnedDelta) e gastos (spentDelta).
 * Suporta transações sintéticas de estorno (`isReversal: true`) deduzindo de ganhos
 * sem poluir a barra de gastos.
 */
export function classifyTransactionGoldDelta(
  tx: Pick<
    OptimisticTransactionDTO,
    | "transactionType"
    | "goldAmount"
    | "priceSnapshot"
    | "isReversal"
    | "reversedAt"
  >,
): { earnedDelta: number; spentDelta: number } {
  if (tx.reversedAt) {
    return { earnedDelta: 0, spentDelta: 0 };
  }
  const gold = tx.goldAmount ?? 0;

  if (tx.isReversal) {
    return {
      earnedDelta: -Math.abs(gold),
      spentDelta: 0,
    };
  }

  const isRewardBought =
    tx.transactionType === "REWARD_BOUGHT" ||
    tx.transactionType === "DEBT_PAID";
  const isPenalty = tx.transactionType === "BAD_HABIT_PENALTY";

  if (isRewardBought) {
    return {
      earnedDelta: 0,
      spentDelta: Math.abs(gold !== 0 ? gold : (tx.priceSnapshot ?? 0)),
    };
  }

  if (isPenalty) {
    return {
      earnedDelta: 0,
      spentDelta: gold !== 0 ? Math.abs(gold) : 0,
    };
  }

  if (gold > 0) {
    return { earnedDelta: gold, spentDelta: 0 };
  }

  if (gold < 0) {
    return { earnedDelta: 0, spentDelta: Math.abs(gold) };
  }

  return { earnedDelta: 0, spentDelta: 0 };
}

/**
 * Aplica transações otimistas da semana atual sobre os dados base do gráfico de Economia,
 * recalculando proporcionalmente `heightPercent` e `spentHeightPercent` de todas as 4 barras.
 */
export function applyOptimisticEconomyDelta(
  bars: EconomyBarData[],
  weeklyEarnings: number,
  weeklySpent: number,
  optimisticTransactions: OptimisticTransactionDTO[] = [],
): {
  bars: EconomyBarData[];
  weeklyEarnings: number;
  weeklySpent: number;
} {
  if (optimisticTransactions.length === 0) {
    return { bars, weeklyEarnings, weeklySpent };
  }

  let optEarnings = 0;
  let optSpent = 0;

  for (const tx of optimisticTransactions) {
    const { earnedDelta, spentDelta } = classifyTransactionGoldDelta(tx);
    optEarnings += earnedDelta;
    optSpent += spentDelta;
  }

  const nextWeeklyEarnings = Math.max(0, weeklyEarnings + optEarnings);
  const nextWeeklySpent = Math.max(0, weeklySpent + optSpent);

  if (bars.length === 0 || (optEarnings === 0 && optSpent === 0)) {
    return {
      bars,
      weeklyEarnings: nextWeeklyEarnings,
      weeklySpent: nextWeeklySpent,
    };
  }

  const updatedValues = bars.map((bar, index) => {
    if (index !== bars.length - 1) return bar;
    return {
      ...bar,
      gold: Math.max(0, bar.gold + optEarnings),
      spent: Math.max(0, (bar.spent ?? 0) + optSpent),
    };
  });

  let maxVal = 0;
  for (const bar of updatedValues) {
    if (bar.gold > maxVal) maxVal = bar.gold;
    const spentVal = bar.spent ?? 0;
    if (spentVal > maxVal) maxVal = spentVal;
  }

  const recalculatedBars: EconomyBarData[] = updatedValues.map((bar) => ({
    ...bar,
    heightPercent: computeEconomyBarPercent(bar.gold, maxVal),
    spentHeightPercent: computeEconomyBarPercent(bar.spent ?? 0, maxVal),
  }));

  return {
    bars: recalculatedBars,
    weeklyEarnings: nextWeeklyEarnings,
    weeklySpent: nextWeeklySpent,
  };
}

/**
 * Calcula os ganhos e gastos semanais de moedas.
 * Agrupa os dados nas últimas 4 semanas (rotuladas como -3 sem, -2 sem, Passada e Atual).
 */
export function calculateWeeklyTaskEarnings(
  transactions: TransactionHistoryResponseDTO[] = [],
  referenceDate: Date = new Date(),
  locale: AppLocale = "pt-BR",
  timeZone?: string | null,
): WeeklyEarningsResult {
  const dayMs = 86_400_000;
  const refParts = getDatePartsInTimeZone(referenceDate, timeZone);
  const refUtcMs = Date.UTC(refParts.year, refParts.month - 1, refParts.day);
  const startOfCurrentWeek = new Date(refUtcMs - refParts.weekday * dayMs);
  const startOfWeek3 = new Date(startOfCurrentWeek.getTime() - 7 * dayMs);
  const startOfWeek2 = new Date(startOfCurrentWeek.getTime() - 14 * dayMs);
  const startOfWeek1 = new Date(startOfCurrentWeek.getTime() - 21 * dayMs);

  const toUtcDateKey = (d: Date) =>
    formatDateParts(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const currentWeekKey = toUtcDateKey(startOfCurrentWeek);
  const week3Key = toUtcDateKey(startOfWeek3);
  const week2Key = toUtcDateKey(startOfWeek2);
  const week1Key = toUtcDateKey(startOfWeek1);

  const weekGains = [0, 0, 0, 0];
  const weekSpent = [0, 0, 0, 0];

  for (const tx of transactions) {
    if (!tx.createdAt || tx.reversedAt) continue;
    const txDate = parseServerDate(tx.createdAt);
    if (!txDate || Number.isNaN(txDate.getTime())) continue;
    const txKey = getDateKeyInTimeZone(txDate, timeZone);

    // Determina o índice da semana (0: -3 sem, 1: -2 sem, 2: Passada, 3: Atual)
    let weekIndex = -1;
    if (txKey >= currentWeekKey) {
      weekIndex = 3;
    } else if (txKey >= week3Key) {
      weekIndex = 2;
    } else if (txKey >= week2Key) {
      weekIndex = 1;
    } else if (txKey >= week1Key) {
      weekIndex = 0;
    }

    if (weekIndex === -1) continue;

    const { earnedDelta, spentDelta } = classifyTransactionGoldDelta(tx);
    weekGains[weekIndex] += earnedDelta;
    weekSpent[weekIndex] += spentDelta;
  }

  for (let i = 0; i < weekGains.length; i++) {
    weekGains[i] = Math.max(0, weekGains[i]);
    weekSpent[i] = Math.max(0, weekSpent[i]);
  }

  const maxVal = Math.max(...weekGains, ...weekSpent, 0);
  const weekStarts = [
    startOfWeek1,
    startOfWeek2,
    startOfWeek3,
    startOfCurrentWeek,
  ];
  const t = getUtilityTranslator(locale, "economy");
  const relativeLabels = [
    t("relativeWeeks.minus3"),
    t("relativeWeeks.minus2"),
    t("relativeWeeks.last"),
    t("relativeWeeks.current"),
  ];

  const bars: EconomyBarData[] = weekGains.map((gold, index) => {
    const spent = weekSpent[index];
    const isHighlight = index === 3;
    const heightPercent = computeEconomyBarPercent(gold, maxVal);
    const spentHeightPercent = computeEconomyBarPercent(spent, maxVal);

    const startDate = weekStarts[index];
    const periodLabel = startDate
      ? formatPeriodRange(startDate, locale)
      : undefined;

    return {
      label: relativeLabels[index] ?? t("weekShort", { week: index + 1 }),
      periodLabel,
      gold,
      spent,
      heightPercent,
      spentHeightPercent,
      isHighlight,
    };
  });

  return {
    bars,
    currentWeekEarnings: weekGains[3],
    currentWeekSpent: weekSpent[3],
  };
}

export interface TaskRewardCalculationInput {
  type?: string;
  taskType?: string;
  difficulty?: string;
  importance?: string;
  importanceType?: string;
  streak?: number;
  currentStreak?: number;
  positiveCount?: number;
  todayRewardedCount?: number;
  lastCompletedAt?: string | null;
  repeatType?: string;
  resetCounter?: string;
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
  checklist?: Array<{ isCompleted?: boolean }>;
  /** Sobrescreve explicitamente as unidades totais de esforço em tarefas Difíceis (ex.: elevação por foco até 8x em Afazeres). */
  effortUnitsOverride?: number;
  locale?: AppLocale;
  timeZone?: string | null;
  isGamified?: boolean;
}

export type RewardStage =
  | "INITIAL"
  | "ADAPTATION"
  | "FORMED"
  | "CONSISTENCY_BONUS";

export interface TaskRewardBreakdown {
  baseReward: { xp: number; gold: number };
  finalReward: { xp: number; gold: number };
  multiplier: number;
  decayPercentage: number;
  bonusPercentage: number;
  stage: RewardStage;
  stageLabel: string;
  stageBadgeVariant: "emerald" | "amber" | "purple";
  currentCount: number;
  thresholds: {
    adaptation: number;
    formed: number;
  };
  explanation: string;
  unit: string;
  hasDecay: boolean;
  hasBonus: boolean;
  hardcoreBonus?: { xp: number; gold: number };
  extraEffortUnits?: number;
  unitBaseReward?: { xp: number; gold: number };
  extraEffortReward?: { xp: number; gold: number };
}

/**
 * Arredonda para cima na metade (RoundingMode.HALF_UP do BigDecimal no backend),
 * usado para bônus de consistência, dívidas e valores monetários.
 */
export function roundHalfUpTwoDecimals(value: number): number {
  const scaled = Number((value * 100).toPrecision(12));
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  const rounded = fraction >= 0.5 ? floor + 1 : floor;
  return rounded / 100;
}

function roundHalfUpInt(value: number): number {
  const scaled = Number(value.toPrecision(12));
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  return fraction >= 0.5 ? floor + 1 : floor;
}

function getIsoWeekKey(dateKey: string): [number, number] {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const weekYear = dt.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(
    ((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return [weekYear, weekNo];
}

function isHabitInSameCycle(
  lastCompletedAt: string | null | undefined,
  resetCounter: string,
  referenceDate: Date,
  timeZone?: string | null,
): boolean {
  if (!lastCompletedAt) return false;
  const lastDate = parseServerDate(lastCompletedAt);
  if (!lastDate || Number.isNaN(lastDate.getTime())) return false;
  const lastKey = getDateKeyInTimeZone(lastDate, timeZone);
  const refKey = getDateKeyInTimeZone(referenceDate, timeZone);
  if (resetCounter === "WEEKLY") {
    const [lastYear, lastWeek] = getIsoWeekKey(lastKey);
    const [refYear, refWeek] = getIsoWeekKey(refKey);
    return lastYear > refYear || (lastYear === refYear && lastWeek >= refWeek);
  }
  if (resetCounter === "MONTHLY") {
    return lastKey.slice(0, 7) >= refKey.slice(0, 7);
  }
  return lastKey >= refKey;
}

function resolveHabitIntradayMultiplier(rewardedTodayCount: number): number {
  if (rewardedTodayCount <= 0) return 1.0;
  if (rewardedTodayCount <= 2) return 0.75;
  if (rewardedTodayCount <= 4) return 0.5;
  if (rewardedTodayCount < MAX_DAILY_REWARDED_HABIT_SCORES) return 0.25;
  return 0;
}

function calculateBaseHardcoreBonus(unitBase: { xp: number; gold: number }): {
  xp: number;
  gold: number;
} {
  return {
    xp: Math.max(1, roundHalfUpInt(unitBase.xp * HARDCORE_BONUS_XP_RATE)),
    gold: Math.max(
      0.01,
      roundHalfUpTwoDecimals(unitBase.gold * HARDCORE_BONUS_COINS_RATE),
    ),
  };
}

/**
 * Retorna o detalhamento completo dos ganhos de uma tarefa, incluindo recompensa base,
 * decaimento intradiário de hábitos, bônus de consistência de diárias e bônus Hardcore 1x.
 */
export function getTaskRewardBreakdown(
  task: TaskRewardCalculationInput,
): TaskRewardBreakdown {
  const locale: AppLocale = task.locale ?? "pt-BR";
  const t = getUtilityTranslator(locale, "economy");
  const isGamified = task.isGamified ?? true;
  const formatUnit = (formattedValue: string) =>
    isGamified
      ? `${formattedValue} 🪙`
      : `${formattedValue} ${t("creditsUnit")}`;
  const normalizedType = normalizeTaskType(task);
  const currentCount =
    task.currentStreak ?? task.streak ?? task.positiveCount ?? 0;

  if (normalizedType === "habit") {
    const rawImportance = (
      task.importanceType ||
      task.importance ||
      "NORMAL"
    ).toUpperCase();
    const impKey =
      rawImportance === "LOW" || rawImportance === "HIGH"
        ? rawImportance
        : "NORMAL";
    const base = HABIT_IMPORTANCE_REWARDS[impKey];

    const resetCounter = (task.resetCounter || "DAILY").toUpperCase();
    const isSameDay = isHabitInSameCycle(
      task.lastCompletedAt,
      "DAILY",
      new Date(),
      task.timeZone,
    );
    const rewardedToday =
      typeof task.todayRewardedCount === "number"
        ? Math.max(0, task.todayRewardedCount)
        : resetCounter === "DAILY" && isSameDay
          ? Math.max(0, task.positiveCount ?? 0)
          : 0;

    const multiplier = resolveHabitIntradayMultiplier(rewardedToday);
    const decayPercentage = Math.round((1 - multiplier) * 100);

    let stage: RewardStage = "INITIAL";
    let stageLabel = t("habitStages.initialLabel");
    let stageBadgeVariant: "emerald" | "amber" | "purple" = "emerald";

    if (rewardedToday >= MAX_DAILY_REWARDED_HABIT_SCORES) {
      stage = "FORMED";
      stageLabel = t("habitStages.formedLabel");
      stageBadgeVariant = "purple";
    } else if (rewardedToday >= 1) {
      stage = "ADAPTATION";
      stageLabel = t("habitStages.adaptationLabel");
      stageBadgeVariant = "amber";
    }

    const finalXp =
      multiplier === 0 ? 0 : Math.max(1, roundHalfUpInt(base.xp * multiplier));
    const finalGold =
      multiplier === 0
        ? 0
        : Math.max(0.01, roundHalfUpTwoDecimals(base.gold * multiplier));
    const baseCoinsFormatted = formatUnit(formatCoins(base.gold, { locale }));

    let explanation = t("habitStages.initialExplanation", {
      baseCoinsFormatted,
    });
    if (rewardedToday >= MAX_DAILY_REWARDED_HABIT_SCORES) {
      explanation = t("habitStages.formedExplanation", {
        currentCount: rewardedToday,
      });
    } else if (rewardedToday >= 1) {
      explanation = t("habitStages.adaptationExplanation", {
        currentCount: rewardedToday,
        multiplierPct: Math.round(multiplier * 100),
        baseCoinsFormatted,
      });
    }

    return {
      baseReward: { xp: base.xp, gold: base.gold },
      finalReward: { xp: finalXp, gold: finalGold },
      multiplier,
      decayPercentage,
      bonusPercentage: 0,
      stage,
      stageLabel,
      stageBadgeVariant,
      currentCount: rewardedToday,
      thresholds: {
        adaptation: 1,
        formed: MAX_DAILY_REWARDED_HABIT_SCORES,
      },
      explanation,
      unit: t("units.repetitions"),
      hasDecay: decayPercentage > 0,
      hasBonus: false,
    };
  }

  // To-Do ou Daily usam Dificuldade
  const rawDifficulty = normalizeTaskDifficulty(task.difficulty);
  const diffKey =
    rawDifficulty === "TRIVIAL" ||
    rawDifficulty === "EASY" ||
    rawDifficulty === "HARD"
      ? rawDifficulty
      : "MEDIUM";
  const unitBase = DIFFICULTY_REWARDS[diffKey];
  const hasEffortUnitsOverride =
    diffKey === "HARD" &&
    typeof task.effortUnitsOverride === "number" &&
    Number.isFinite(task.effortUnitsOverride);
  const extraEffortUnits = hasEffortUnitsOverride
    ? Math.max(0, Math.floor(task.effortUnitsOverride as number) - 1)
    : 0;
  const effortUnits = 1 + extraEffortUnits;
  const base = {
    xp: unitBase.xp * effortUnits,
    gold: roundHalfUpTwoDecimals(unitBase.gold * effortUnits),
  };
  const extraEffortReward =
    extraEffortUnits > 0
      ? {
          xp: unitBase.xp * extraEffortUnits,
          gold: roundHalfUpTwoDecimals(unitBase.gold * extraEffortUnits),
        }
      : undefined;
  const baseCoinsFormatted = formatUnit(formatCoins(base.gold, { locale }));

  const quotaLimit = task.hardcoreBonusQuotaLimit ?? MAX_DAILY_HARDCORE_BONUSES;
  const hasQuotaLeft =
    typeof task.hardcoreBonusQuotaUsedToday !== "number" ||
    task.hardcoreBonusQuotaUsedToday < quotaLimit;
  const isHardcoreBonusEligible =
    Boolean(task.isHardcoreModeEnabled) &&
    Boolean(task.hardcoreBonusEligibleToday) &&
    hasQuotaLeft;

  if (normalizedType === "daily") {
    const consistencyBonusThreshold = getDailyConsistencyBonusThreshold(
      task.repeatType,
    );
    const hasConsistencyBonus = currentCount >= consistencyBonusThreshold;
    const multiplier = hasConsistencyBonus ? 1.1 : 1.0;
    const bonusPercentage = hasConsistencyBonus ? 10 : 0;
    const stage: RewardStage = hasConsistencyBonus
      ? "CONSISTENCY_BONUS"
      : "INITIAL";
    const stageLabel = hasConsistencyBonus
      ? t("dailyStages.bonusLabel")
      : t("dailyStages.baseLabel");

    const consistencyXp = Math.max(1, roundHalfUpInt(base.xp * multiplier));
    const consistencyGold = Math.max(
      0.01,
      roundHalfUpTwoDecimals(base.gold * multiplier),
    );
    const hardcoreBonus = isHardcoreBonusEligible
      ? calculateBaseHardcoreBonus(unitBase)
      : undefined;
    const finalXp = consistencyXp + (hardcoreBonus?.xp ?? 0);
    const finalGold = roundHalfUpTwoDecimals(
      consistencyGold + (hardcoreBonus?.gold ?? 0),
    );
    const finalCoinsFormatted = formatUnit(formatCoins(finalGold, { locale }));

    const explanation = hasConsistencyBonus
      ? t("dailyStages.bonusExplanation", {
          currentCount,
          threshold: consistencyBonusThreshold,
          baseCoinsFormatted,
          finalCoinsFormatted,
        })
      : t("dailyStages.baseExplanation", {
          baseCoinsFormatted,
          threshold: consistencyBonusThreshold,
          currentCount,
        });

    return {
      baseReward: { xp: base.xp, gold: base.gold },
      finalReward: { xp: finalXp, gold: finalGold },
      multiplier,
      decayPercentage: 0,
      bonusPercentage,
      stage,
      stageLabel,
      stageBadgeVariant: "emerald",
      currentCount,
      thresholds: {
        adaptation: consistencyBonusThreshold,
        formed: consistencyBonusThreshold,
      },
      explanation,
      unit: t("units.scheduledCycles"),
      hasDecay: false,
      hasBonus: hasConsistencyBonus,
      hardcoreBonus,
      extraEffortUnits,
      unitBaseReward: { xp: unitBase.xp, gold: unitBase.gold },
      extraEffortReward,
    };
  }

  // To-Do: se já teve penalidade aplicada ou é Hardcore atrasado (dueDate < today), concede 75% (alinhado a Todo.java e TaskFocusEffortPolicy.java)
  const isLateHardcoreTodo =
    normalizedType === "todo" &&
    (Boolean(task.isPenaltyApplied) ||
      (Boolean(task.isHardcoreModeEnabled) &&
        isTaskHardcoreLocked(task, new Date(), task.timeZone)));

  if (isLateHardcoreTodo) {
    const finalXp = Math.max(
      1,
      roundHalfUpInt(base.xp * LATE_HARDCORE_DELIVERY_RATE),
    );
    const finalGold = Math.max(
      0.01,
      roundHalfUpTwoDecimals(base.gold * LATE_HARDCORE_DELIVERY_RATE),
    );
    const finalCoinsFormatted = formatUnit(formatCoins(finalGold, { locale }));

    return {
      baseReward: { xp: base.xp, gold: base.gold },
      finalReward: { xp: finalXp, gold: finalGold },
      multiplier: LATE_HARDCORE_DELIVERY_RATE,
      decayPercentage: 25,
      bonusPercentage: 0,
      stage: "FORMED",
      stageLabel: isGamified
        ? t("todoStages.lateHardcoreLabel")
        : t("todoStages.lateStrictLabel"),
      stageBadgeVariant: "amber",
      currentCount: 0,
      thresholds: { adaptation: 0, formed: 0 },
      explanation: isGamified
        ? t("todoStages.lateHardcoreExplanation", {
            baseCoinsFormatted,
            finalCoinsFormatted,
          })
        : t("todoStages.lateStrictExplanation", {
            baseCoinsFormatted,
            finalCoinsFormatted,
          }),
      unit: t("units.repetitions"),
      hasDecay: true,
      hasBonus: false,
      extraEffortUnits,
      unitBaseReward: { xp: unitBase.xp, gold: unitBase.gold },
      extraEffortReward,
    };
  }

  // To-Do no prazo (com bônus Hardcore 1x opcional quando elegível)
  const hardcoreBonus = isHardcoreBonusEligible
    ? calculateBaseHardcoreBonus(unitBase)
    : undefined;
  return {
    baseReward: { xp: base.xp, gold: base.gold },
    finalReward: {
      xp: base.xp + (hardcoreBonus?.xp ?? 0),
      gold: roundHalfUpTwoDecimals(base.gold + (hardcoreBonus?.gold ?? 0)),
    },
    multiplier: 1.0,
    decayPercentage: 0,
    bonusPercentage: 0,
    stage: "INITIAL",
    stageLabel: t("todoStages.standardLabel"),
    stageBadgeVariant: "emerald",
    currentCount: 0,
    thresholds: { adaptation: 0, formed: 0 },
    explanation: t("todoStages.standardExplanation"),
    unit: t("units.repetitions"),
    hasDecay: false,
    hasBonus: false,
    hardcoreBonus,
    extraEffortUnits,
    unitBaseReward: { xp: unitBase.xp, gold: unitBase.gold },
    extraEffortReward,
  };
}

/**
 * Calcula os ganhos de XP e Gold de uma tarefa de acordo com seu tipo,
 * dificuldade ou importância, e decaimento por ofensiva (streak).
 */
export function calculateTaskReward(task: TaskRewardCalculationInput): {
  xp: number;
  gold: number;
} {
  return getTaskRewardBreakdown(task).finalReward;
}

/**
 * Calcula a penalidade de XP e Moedas de uma tarefa (Modo Hardcore / Hábito Negativo).
 * Aplica 50% de multa sobre a recompensa calculada (mínimo de 0.01 moedas).
 */
export function calculateTaskPenalty(task: TaskRewardCalculationInput): {
  xp: number;
  gold: number;
} {
  const normalizedType = normalizeTaskType(task);
  const penaltyRate = 0.5;
  if (normalizedType !== "habit") {
    const rawDifficulty = normalizeTaskDifficulty(task.difficulty);
    const diffKey =
      rawDifficulty === "TRIVIAL" ||
      rawDifficulty === "EASY" ||
      rawDifficulty === "HARD"
        ? rawDifficulty
        : "MEDIUM";
    const unitBase = DIFFICULTY_REWARDS[diffKey];
    return {
      xp: Math.floor(unitBase.xp * penaltyRate),
      gold: Math.max(0.01, Math.round(unitBase.gold * penaltyRate * 100) / 100),
    };
  }
  // Penalidade de hábito negativo sempre usa a recompensa base (sem decaimento por streak alto)
  const rawImportance = (
    task.importanceType ||
    task.importance ||
    "NORMAL"
  ).toUpperCase();
  const impKey =
    rawImportance === "LOW" || rawImportance === "HIGH"
      ? rawImportance
      : "NORMAL";
  const baseHabitReward = HABIT_IMPORTANCE_REWARDS[impKey];
  const penaltyXp = Math.floor(baseHabitReward.xp * penaltyRate);
  const penaltyGold = Math.max(
    0.01,
    roundHalfUpTwoDecimals(baseHabitReward.gold * penaltyRate),
  );
  return { xp: penaltyXp, gold: penaltyGold };
}

/**
 * Converte o detalhamento de ganhos de uma tarefa no contrato unificado `RewardEstimate`.
 */
export function toTaskRewardEstimate(
  breakdown: TaskRewardBreakdown,
  options?: {
    isHardcore?: boolean;
    taskType?: string;
    locale?: AppLocale;
    isGamified?: boolean;
    incrementalBaseline?: {
      claimedXp: number;
      claimedCoins: number;
      claimedEffortUnits?: number;
      claimedDifficulty?: string;
      currentDifficulty?: string;
      isBelowClaimedDifficulty?: boolean;
    } | null;
  },
): import("@/types/reward").RewardEstimate {
  const locale = options?.locale ?? "pt-BR";
  const t = getUtilityTranslator(locale, "economy");
  const isGamified = options?.isGamified ?? true;
  const normalizedType = options?.taskType
    ? normalizeTaskType({ type: options.taskType })
    : undefined;
  const notices: import("@/types/reward").RewardEstimateNotice[] = [];
  const baseline =
    normalizedType === "todo" && options?.incrementalBaseline
      ? options.incrementalBaseline
      : null;

  if (breakdown.hasBonus) {
    notices.push({
      tone: "success",
      title: `${breakdown.stageLabel} (+${breakdown.bonusPercentage}%)`,
      message: breakdown.explanation,
    });
  } else if (breakdown.hasDecay) {
    notices.push({
      tone: "info",
      title: `${breakdown.stageLabel} (-${breakdown.decayPercentage}%)`,
      message: breakdown.explanation,
    });
  } else if (normalizedType === "daily") {
    notices.push({
      tone: "info",
      title: "Base 100%",
      message: breakdown.explanation,
    });
  } else if (normalizedType !== "todo") {
    notices.push({
      tone: "info",
      title: "Base 100%",
      message: t("notices.habitProgressExplanation"),
    });
  }

  if (options?.isHardcore && !baseline) {
    notices.push({
      tone: "warning",
      title: isGamified
        ? t("notices.hardcoreTitle")
        : normalizedType === "todo"
          ? t("notices.strictDeadlineTitle")
          : t("notices.dailyCommitmentTitle"),
      message: t("notices.hardcorePenaltyMessage"),
    });
  }

  if (baseline?.isBelowClaimedDifficulty) {
    notices.push({
      tone: "warning",
      title: t("notices.reopenedDowngradeTitle"),
      message: isGamified
        ? t("notices.reopenedDowngradeMessage")
        : t("notices.reopenedDowngradeMessageProductivity"),
    });
  }

  const extraEffortUnits = breakdown.extraEffortUnits ?? 0;
  const displayedBaseReward =
    extraEffortUnits > 0 && breakdown.unitBaseReward
      ? breakdown.unitBaseReward
      : breakdown.baseReward;
  const extraEffortLabel = t("breakdown.focusEffortBonus", {
    units: extraEffortUnits + 1,
  });

  const formatBreakdownMoneyXp = (gold: number, xp: number) =>
    isGamified
      ? `+${formatCoins(gold, { locale })} 🪙 / +${xp} XP`
      : t("breakdown.baseValueProductivity", {
          formattedGold: formatCoins(gold, { locale }),
          xp,
        });

  const claimedXp = baseline ? Math.max(0, Math.round(baseline.claimedXp)) : 0;
  const claimedCoins = baseline
    ? Math.max(0, Math.round(baseline.claimedCoins * 100) / 100)
    : 0;
  const effectiveXp = baseline
    ? Math.max(0, breakdown.finalReward.xp - claimedXp)
    : breakdown.finalReward.xp;
  const effectiveGold = baseline
    ? Math.max(
        0,
        Math.round((breakdown.finalReward.gold - claimedCoins) * 100) / 100,
      )
    : breakdown.finalReward.gold;

  const breakdownItems: import("@/types/reward").RewardEstimateBreakdownItem[] =
    [
      {
        label: t("breakdown.baseReward"),
        value: formatBreakdownMoneyXp(
          displayedBaseReward.gold,
          displayedBaseReward.xp,
        ),
      },
      ...(extraEffortUnits > 0 && breakdown.extraEffortReward
        ? [
            {
              label: extraEffortLabel,
              value: formatBreakdownMoneyXp(
                breakdown.extraEffortReward.gold,
                breakdown.extraEffortReward.xp,
              ),
            },
          ]
        : []),
      ...(breakdown.hardcoreBonus
        ? [
            {
              label: isGamified
                ? t("breakdown.hardcoreBonus")
                : t("breakdown.strictBonus"),
              value: formatBreakdownMoneyXp(
                breakdown.hardcoreBonus.gold,
                breakdown.hardcoreBonus.xp,
              ),
            },
          ]
        : []),
      ...(breakdown.hasBonus
        ? [
            {
              label: t("breakdown.routineBonus"),
              value: `+${breakdown.bonusPercentage}% (${breakdown.stageLabel})`,
            },
          ]
        : breakdown.hasDecay
          ? [
              {
                label:
                  normalizedType === "todo"
                    ? isGamified
                      ? t("breakdown.hardcorePenalty")
                      : t("breakdown.deadlinePenalty")
                    : t("breakdown.habitAdjustment"),
                value: `-${breakdown.decayPercentage}% (${breakdown.stageLabel})`,
              },
            ]
          : []),
      ...(baseline
        ? [
            {
              label: isGamified
                ? t("breakdown.alreadyClaimed")
                : t("breakdown.alreadyClaimedProductivity"),
              value: isGamified
                ? `-${formatCoins(claimedCoins, { locale })} 🪙 / -${claimedXp} XP`
                : t("breakdown.alreadyClaimedValueProductivity", {
                    formattedGold: formatCoins(claimedCoins, { locale }),
                    xp: claimedXp,
                  }),
            },
          ]
        : []),
    ];

  const isZeroDelta = Boolean(
    baseline && effectiveXp === 0 && effectiveGold === 0,
  );

  return {
    gold: effectiveGold,
    xp: effectiveXp,
    status: baseline
      ? isZeroDelta
        ? "none"
        : "boosted"
      : breakdown.hasBonus ||
          Boolean(breakdown.hardcoreBonus) ||
          (!breakdown.hasDecay && extraEffortUnits > 0)
        ? "boosted"
        : breakdown.hasDecay
          ? "reduced"
          : "full",
    stageLabel: baseline
      ? isZeroDelta
        ? isGamified
          ? t("todoStages.reopenedAlreadyPaidBadge")
          : t("todoStages.reopenedAlreadyPaidBadgeProductivity")
        : t("todoStages.reopenedDeltaBadge")
      : breakdown.hasBonus
        ? `${breakdown.stageLabel} (+${breakdown.bonusPercentage}%)`
        : breakdown.hasDecay
          ? `${breakdown.stageLabel} (-${breakdown.decayPercentage}%)`
          : extraEffortUnits > 0
            ? extraEffortLabel
            : undefined,
    zeroReason: isZeroDelta
      ? isGamified
        ? t("todoStages.reopenedZeroDeltaReason")
        : t("todoStages.reopenedZeroDeltaReasonProductivity")
      : undefined,
    notices,
    breakdown: breakdownItems,
  };
}
