import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { type AppLocale, toIntlLocale } from "@/i18n/config";
import { getUtilityTranslator } from "@/i18n/utilityTranslator";
import type { FocusRecord, FocusRecordType } from "@/types/focus";
import type {
  RewardEstimate,
  RewardEstimateBreakdownItem,
  RewardEstimateNotice,
} from "@/types/reward";
import { getCachedNumberFormat } from "./economy";

export interface EstimatedRewardNotice {
  type: "info" | "warning";
  title: string;
  message: string;
}

export interface EstimatedRewardResult {
  xp: number;
  coins: number;
  isZeroReason?: string;
  notice?: EstimatedRewardNotice;
}

const STOPWATCH_COINS_CENTS_PER_30 = Math.round(
  FOCUS_REWARD_RULES.STOPWATCH_COINS_PER_30_MIN * 100,
);
const UNCOMPLETED_POMO_COINS_CENTS_PER_30 = Math.round(
  FOCUS_REWARD_RULES.UNCOMPLETED_POMO_COINS_PER_30_MIN * 100,
);
const SHORT_POMO_COINS_CENTS = Math.round(
  FOCUS_REWARD_RULES.SHORT_POMO_COINS_PER_CYCLE * 100,
);
const STANDARD_POMO_COINS_CENTS = Math.round(
  FOCUS_REWARD_RULES.STANDARD_COINS_PER_CYCLE * 100,
);
const DEEP_WORK_COINS_CENTS = Math.round(
  FOCUS_REWARD_RULES.DEEP_WORK_COINS_PER_CYCLE * 100,
);

/**
 * Divide inteiros não negativos com arredondamento `RoundingMode.HALF_UP` exato,
 * espelhando `BigDecimal.divide(..., RoundingMode.HALF_UP)` do `FocusRewardCalculator.java`.
 */
function divideHalfUpInt(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) return 0;
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/**
 * Calcula `weightedMinutes * 4` em inteiros exatos (tier1 × 4, tier2 × 2, tier3 × 1)
 * para evitar qualquer erro de precisão IEEE-754 ao cruzar as faixas diárias (4h / 6h / 8h).
 */
function calculateWeightedMinutesTimes4(
  effectiveMinutes: number,
  priorFocusMinutesToday = 0,
): number {
  const safePrior = Math.max(0, Math.floor(priorFocusMinutesToday));
  const safeEffective = Math.max(0, Math.floor(effectiveMinutes));
  const tier1 = FOCUS_REWARD_RULES.DAILY_SOFT_CAP_MINUTES;
  const tier2 = FOCUS_REWARD_RULES.DAILY_TIER2_CAP_MINUTES;
  const hardCap = FOCUS_REWARD_RULES.DAILY_HARD_CAP_MINUTES;

  if (safePrior >= hardCap || safeEffective <= 0) {
    return 0;
  }

  const sessionEnd = safePrior + safeEffective;
  if (sessionEnd <= tier1) {
    return safeEffective * 4;
  }

  const tier1Minutes = Math.max(0, Math.min(sessionEnd, tier1) - safePrior);
  const tier2Minutes = Math.max(
    0,
    Math.min(sessionEnd, tier2) - Math.max(safePrior, tier1),
  );
  const tier3Minutes = Math.max(
    0,
    Math.min(sessionEnd, hardCap) - Math.max(safePrior, tier2),
  );

  return tier1Minutes * 4 + tier2Minutes * 2 + tier3Minutes;
}

/**
 * Calcula o multiplicador de rendimento decrescente diário em escada (Daily Soft/Hard Cap):
 * - 0 a 240 min (0h a 4h): 100% (1.0)
 * - 240 a 360 min (4h a 6h): 50% (0.5)
 * - 360 a 480 min (6h a 8h): 25% (0.25)
 * - > 480 min (> 8h): 0% (0.0)
 */
export function calculateDailyFocusMultiplier(
  effectiveMinutes: number,
  priorFocusMinutesToday = 0,
): number {
  const safeEffective = Math.max(0, Math.floor(effectiveMinutes));
  if (safeEffective <= 0) return 0.0;
  const weightedTimes4 = calculateWeightedMinutesTimes4(
    safeEffective,
    priorFocusMinutesToday,
  );
  if (weightedTimes4 <= 0) return 0.0;
  if (weightedTimes4 === safeEffective * 4) return 1.0;
  return weightedTimes4 / (4 * safeEffective);
}

/**
 * Converte o resultado de estimativa de foco no contrato unificado `RewardEstimate`.
 */
export function toFocusRewardEstimate(
  result: EstimatedRewardResult,
  details?: {
    durationMinutes: number;
    completedPomos: number;
    recordType: FocusRecordType;
    locale?: AppLocale;
  },
  locale: AppLocale = details?.locale ?? "pt-BR",
): RewardEstimate {
  const t = getUtilityTranslator(locale, "focus.rewards");
  const notices: RewardEstimateNotice[] = [];
  if (result.notice) {
    notices.push({
      tone: result.notice.type,
      title: result.notice.title,
      message: result.notice.message,
    });
  }

  const breakdown: RewardEstimateBreakdownItem[] = [];
  if (details && details.durationMinutes > 0) {
    breakdown.push({
      label: t("loggedTimeLabel"),
      value: t("loggedTimeValue", { count: details.durationMinutes }),
    });
    if (details.recordType === "POMO" && details.completedPomos > 0) {
      const avgMins = Math.floor(
        details.durationMinutes / details.completedPomos,
      );
      breakdown.push({
        label: t("pomodoroCyclesLabel"),
        value: t("pomodoroCyclesValue", {
          cycles: details.completedPomos,
          avgMins,
        }),
      });
    }
  }

  return {
    gold: result.coins,
    xp: result.xp,
    zeroReason: result.isZeroReason,
    status:
      result.coins === 0 && result.xp === 0
        ? "none"
        : result.notice?.type === "warning"
          ? "reduced"
          : "full",
    notices,
    breakdown,
  };
}

/**
 * Calcula uma prévia do rendimento de XP e Moedas (fonte única da verdade de regras de foco),
 * usando aritmética racional inteira `HALF_UP` alinhada ao `FocusRewardCalculator.java` e
 * emitindo alertas claros sobre tetos, anti-exploit, rendimento decrescente diário e ritmos de ciclos.
 */
export function calculateFocusRewardEstimate(
  targetType: "ACTIVITY" | "ITEM",
  recordType: FocusRecordType,
  durationMinutes: number,
  completedPomos: number,
  priorFocusMinutesToday = 0,
  locale: AppLocale = "pt-BR",
  pomoTargetMinutes?: number,
  isGamified = false,
): EstimatedRewardResult {
  const t = getUtilityTranslator(locale, "focus.rewards");
  const decimalFormatter = getCachedNumberFormat(toIntlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formatUnit = (value: number) =>
    `${decimalFormatter.format(value)} ${isGamified ? t("coinsUnit") : t("creditsUnit")}`;

  if (targetType === "ITEM") {
    return {
      xp: 0,
      coins: 0,
      isZeroReason: isGamified
        ? t("itemZeroGamified")
        : t("itemZeroProductivity"),
    };
  }

  const safeDuration = Math.max(0, Math.floor(durationMinutes));
  if (safeDuration < FOCUS_REWARD_RULES.MIN_QUALIFYING_MINUTES) {
    return {
      xp: 0,
      coins: 0,
      isZeroReason: t("minTimeZeroReason", {
        minMinutes: FOCUS_REWARD_RULES.MIN_QUALIFYING_MINUTES,
      }),
      notice: {
        type: "warning",
        title: t("minTimeTitle"),
        message: isGamified
          ? t("minTimeGamified", {
              minMinutes: FOCUS_REWARD_RULES.MIN_QUALIFYING_MINUTES,
            })
          : t("minTimeProductivity", {
              minMinutes: FOCUS_REWARD_RULES.MIN_QUALIFYING_MINUTES,
            }),
      },
    };
  }

  const effectiveMinutes = Math.min(
    safeDuration,
    FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES,
  );
  const safePomos = Math.max(0, Math.floor(completedPomos));
  let xpTimes30 = 0;
  let coinsCentsTimes30 = 0;
  let scaleNumerator = 1;
  let scaleDenominator = 1;
  let notice: EstimatedRewardNotice | undefined;

  // Alerta de Teto de minutos por sessão
  if (safeDuration > FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES) {
    notice = {
      type: "warning",
      title: isGamified
        ? t("maxCapTitleGamified", {
            maxMinutes: FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES,
          })
        : t("maxCapTitleProductivity", {
            maxMinutes: FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES,
          }),
      message: isGamified
        ? t("maxCapGamified", {
            maxMinutes: FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES,
          })
        : t("maxCapProductivity", {
            maxMinutes: FOCUS_REWARD_RULES.MAX_EFFECTIVE_MINUTES,
          }),
    };
  }

  if (recordType === "POMO" && safePomos > 0) {
    const safeTarget =
      typeof pomoTargetMinutes === "number" && pomoTargetMinutes > 0
        ? Math.floor(pomoTargetMinutes)
        : undefined;
    const configuredPomoMinutes =
      safeTarget !== undefined ? safePomos * safeTarget : -1;
    const hasOvertimeBreakdown =
      configuredPomoMinutes > 0 && effectiveMinutes > configuredPomoMinutes;
    const configuredMinutes =
      configuredPomoMinutes > 0 ? configuredPomoMinutes : safeDuration;
    const overtimeMinutes = hasOvertimeBreakdown
      ? effectiveMinutes - configuredPomoMinutes
      : 0;
    const minutesPerPomo =
      safeTarget !== undefined
        ? safeTarget
        : Math.floor(safeDuration / safePomos);

    if (configuredPomoMinutes > 0 && effectiveMinutes < configuredPomoMinutes) {
      scaleNumerator = effectiveMinutes;
      scaleDenominator = configuredPomoMinutes;
    } else if (configuredPomoMinutes <= 0 && safeDuration > effectiveMinutes) {
      scaleNumerator = effectiveMinutes;
      scaleDenominator = safeDuration;
    }

    if (minutesPerPomo < FOCUS_REWARD_RULES.ANTI_EXPLOIT_THRESHOLD_MINUTES) {
      // Anti-exploit: muitos ciclos para pouco tempo
      xpTimes30 =
        configuredMinutes * FOCUS_REWARD_RULES.UNCOMPLETED_POMO_XP_PER_30_MIN;
      coinsCentsTimes30 =
        configuredMinutes * UNCOMPLETED_POMO_COINS_CENTS_PER_30;
      notice = {
        type: "warning",
        title: t("antiExploitTitle"),
        message: t("antiExploitMessage", {
          threshold: FOCUS_REWARD_RULES.ANTI_EXPLOIT_THRESHOLD_MINUTES,
        }),
      };
    } else if (minutesPerPomo < FOCUS_REWARD_RULES.STANDARD_POMO_MIN_MINUTES) {
      // Pomodoro curto (15 a 24 min)
      xpTimes30 = safePomos * FOCUS_REWARD_RULES.SHORT_POMO_XP_PER_CYCLE * 30;
      coinsCentsTimes30 = safePomos * SHORT_POMO_COINS_CENTS * 30;
      if (!notice) {
        notice = {
          type: "info",
          title: t("shortCycleTitle", {
            min: FOCUS_REWARD_RULES.ANTI_EXPLOIT_THRESHOLD_MINUTES,
            max: FOCUS_REWARD_RULES.STANDARD_POMO_MIN_MINUTES - 1,
          }),
          message: t("shortCycleMessage", {
            avg: minutesPerPomo,
            shortCoins: formatUnit(
              FOCUS_REWARD_RULES.SHORT_POMO_COINS_PER_CYCLE,
            ),
            stdMin: FOCUS_REWARD_RULES.STANDARD_POMO_MIN_MINUTES,
            stdMax: FOCUS_REWARD_RULES.STANDARD_POMO_MAX_MINUTES,
            stdCoins: formatUnit(FOCUS_REWARD_RULES.STANDARD_COINS_PER_CYCLE),
          }),
        };
      }
    } else if (minutesPerPomo <= FOCUS_REWARD_RULES.STANDARD_POMO_MAX_MINUTES) {
      // Pomodoro padrão (25 a 49 min)
      xpTimes30 = safePomos * FOCUS_REWARD_RULES.STANDARD_XP_PER_CYCLE * 30;
      coinsCentsTimes30 = safePomos * STANDARD_POMO_COINS_CENTS * 30;
    } else {
      // Pomodoro longo / Deep work (>= 50 min)
      xpTimes30 = safePomos * FOCUS_REWARD_RULES.DEEP_WORK_XP_PER_CYCLE * 30;
      coinsCentsTimes30 = safePomos * DEEP_WORK_COINS_CENTS * 30;
      if (!notice) {
        notice = {
          type: "info",
          title: t("deepWorkTitle", {
            min: FOCUS_REWARD_RULES.DEEP_WORK_MIN_MINUTES,
          }),
          message: t("deepWorkMessage", {
            coins: formatUnit(FOCUS_REWARD_RULES.DEEP_WORK_COINS_PER_CYCLE),
          }),
        };
      }
    }

    if (overtimeMinutes > 0) {
      xpTimes30 += overtimeMinutes * FOCUS_REWARD_RULES.STOPWATCH_XP_PER_30_MIN;
      coinsCentsTimes30 += overtimeMinutes * STOPWATCH_COINS_CENTS_PER_30;
    }
  } else if (recordType === "POMO") {
    xpTimes30 =
      effectiveMinutes * FOCUS_REWARD_RULES.UNCOMPLETED_POMO_XP_PER_30_MIN;
    coinsCentsTimes30 = effectiveMinutes * UNCOMPLETED_POMO_COINS_CENTS_PER_30;
  } else {
    // STOPWATCH
    xpTimes30 = effectiveMinutes * FOCUS_REWARD_RULES.STOPWATCH_XP_PER_30_MIN;
    coinsCentsTimes30 = effectiveMinutes * STOPWATCH_COINS_CENTS_PER_30;
  }

  const weightedMinutesTimes4 = calculateWeightedMinutesTimes4(
    effectiveMinutes,
    priorFocusMinutesToday,
  );

  if (weightedMinutesTimes4 <= 0) {
    return {
      xp: 0,
      coins: 0,
      isZeroReason: t("dailyHardCapZeroReason", {
        hours: FOCUS_REWARD_RULES.DAILY_HARD_CAP_MINUTES / 60,
      }),
      notice: {
        type: "warning",
        title: isGamified
          ? t("dailyHardCapTitleGamified")
          : t("dailyHardCapTitleProductivity"),
        message: isGamified
          ? t("dailyHardCapMessageGamified")
          : t("dailyHardCapMessageProductivity"),
      },
    };
  }

  if (weightedMinutesTimes4 < effectiveMinutes * 4) {
    const inThirdTier =
      priorFocusMinutesToday >= FOCUS_REWARD_RULES.DAILY_TIER2_CAP_MINUTES;
    notice = {
      type: "warning",
      title: isGamified
        ? inThirdTier
          ? t("dailyDiminishingTitleGamifiedTier3")
          : t("dailyDiminishingTitleGamifiedTier2")
        : inThirdTier
          ? t("dailyDiminishingTitleProductivityTier3")
          : t("dailyDiminishingTitleProductivityTier2"),
      message: t("dailyDiminishingMessage"),
    };
  }

  const denominator = 120 * effectiveMinutes;
  const xp = divideHalfUpInt(
    xpTimes30 * weightedMinutesTimes4 * scaleNumerator,
    denominator * scaleDenominator,
  );
  const coinsCents = divideHalfUpInt(
    coinsCentsTimes30 * weightedMinutesTimes4 * scaleNumerator,
    denominator * scaleDenominator,
  );

  return { xp, coins: coinsCents / 100, notice };
}

/**
 * Lê a recompensa de um FocusRecord retornado pelo backend.
 * Regra fundamental: Sessões de itens da mochila NUNCA geram XP nem moedas.
 */
export function calculateRecordReward(record: FocusRecord): {
  xp: number;
  coins: number;
} {
  if (record.inventoryItemId) {
    return { xp: 0, coins: 0 };
  }

  return {
    xp: record.xpEarned ?? 0,
    coins: Number(record.coinsEarned ?? 0),
  };
}
