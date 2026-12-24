import { SINGLE_USE_TIER_SUGGESTED_PRICES } from "@/constants/reward";
import { DIFFICULTY_REWARDS } from "@/constants/task";
import type {
  CouponPackageOption,
  PackageLevel,
  RewardCategory,
  RewardType,
} from "@/types/reward";
import {
  getMysteryBoxTier,
  toCategoryMessageKey,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

function normalizeLocalizedPriceString(value: string): string | null {
  const cleaned = value.trim().replace(/\s+/g, "");
  if (!cleaned || !/^[\d.,]+$/.test(cleaned)) {
    return null;
  }

  const hasDot = cleaned.includes(".");
  const hasComma = cleaned.includes(",");
  let normalized: string;

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf(".");
    const lastComma = cleaned.lastIndexOf(",");
    if (lastComma > lastDot) {
      // Formato pt-BR/EU: milhar com ponto, decimal com vírgula (ex.: 1.000,50)
      if (!/^\d{1,3}(\.\d{3})*,\d*$/.test(cleaned)) {
        return null;
      }
      normalized = cleaned.replaceAll(".", "").replace(",", ".");
    } else {
      // Formato en-US: milhar com vírgula, decimal com ponto (ex.: 1,000.50)
      if (!/^\d{1,3}(,\d{3})*\.\d*$/.test(cleaned)) {
        return null;
      }
      normalized = cleaned.replaceAll(",", "");
    }
  } else if (hasDot || hasComma) {
    const sep = hasDot ? "." : ",";
    const parts = cleaned.split(sep);
    if (parts.length > 2) {
      // Múltiplos separadores iguais só são válidos como separador de milhar (ex.: 1.000.000)
      const isThousands =
        /^\d{1,3}$/.test(parts[0]) &&
        parts.slice(1).every((part) => /^\d{3}$/.test(part));
      if (!isThousands) {
        return null;
      }
      normalized = parts.join("");
    } else if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(cleaned)) {
      // Ex.: "1.000" ou "1,500" (inteiro não-zero com exatamente 3 dígitos após separador)
      normalized = parts.join("");
    } else {
      normalized = cleaned.replace(",", ".");
    }
  } else {
    normalized = cleaned;
  }

  if (!/^\d*\.?\d*$/.test(normalized) || normalized === ".") {
    return null;
  }
  return normalized;
}

/**
 * Converte uma string numérica de preço aceitando vírgula ou ponto decimal
 * e separadores de milhar (ex.: "1.000,50", "1,000.50", "1.000", "12,50", "12.5"),
 * rejeitando sufixos inválidos (ex.: "12abc") ou valores negativos.
 */
export function parseLocalizedPrice(value: string): number {
  const normalized = normalizeLocalizedPriceString(value);
  if (!normalized) {
    return Number.NaN;
  }
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Valida se o preço respeita os limites de `CreateRewardDTO`:
 * >= 0.01, no máximo 8 dígitos inteiros e no máximo 2 casas decimais.
 */
export function isValidRewardPriceBounds(
  rawValue: string,
  numericPrice: number,
  maxPrice: number,
): boolean {
  if (
    !Number.isFinite(numericPrice) ||
    numericPrice < 0.01 ||
    numericPrice > maxPrice
  ) {
    return false;
  }
  const normalized = normalizeLocalizedPriceString(rawValue);
  if (!normalized) {
    return false;
  }
  const [intPart = "", fracPart = ""] = normalized.split(".");
  const significantInt = intPart.replace(/^0+/, "") || "0";
  return significantInt.length <= 8 && fracPart.length <= 2;
}

/**
 * Calcula o preço sugerido final de uma opção de pacote de Cupom considerando
 * duração sugerida, preço base e multiplicador de categoria.
 */
export function resolveSuggestedPackagePrice(
  pkg: Pick<CouponPackageOption, "suggestedMinutes" | "suggestedPrice">,
  category?: RewardCategory | string | null,
  fallbackPrice = 8,
): number {
  if (pkg.suggestedMinutes) {
    return calculateSuggestedCouponPrice(pkg.suggestedMinutes, category);
  }
  if (typeof pkg.suggestedPrice === "number") {
    return adjustSuggestedPriceForCategory(pkg.suggestedPrice, category);
  }
  return adjustSuggestedPriceForCategory(fallbackPrice, category);
}

/** Ganho médio de referência de um dia produtivo completo (tarefas + ~2h-3h de foco). */
export const DAILY_PRODUCTIVE_COINS_BENCHMARK = 15;

/**
 * Minutos equivalentes de lazer por 1 Crédito/Moeda no benchmark 3:1–4:1
 * (60 min de lazer padrão = 15 Créditos -> 4 min/Crédito).
 */
export const LEISURE_MINUTES_PER_CREDIT = 4;

/**
 * Converte um valor de Créditos/Moedas na estimativa direta de minutos de lazer livre
 * segundo o benchmark oficial de 15 Créditos = 60 minutos.
 */
export function creditsToLeisureMinutes(credits: number): number {
  if (!Number.isFinite(credits) || credits <= 0) {
    return 0;
  }
  return Math.round(credits * LEISURE_MINUTES_PER_CREDIT);
}

/**
 * Formata uma duração estimada de lazer em texto compacto ("45 min", "1h", "2h 20m").
 */
export function formatLeisureDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "0 min";
  }
  const rounded = Math.round(totalMinutes);
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

/**
 * Formata a equivalência de tempo de lazer de um saldo ou ganho em Créditos
 * (ex: "~1h", "~32 min", "< 1 min").
 */
export function formatCreditsLeisureEquivalence(credits: number): string {
  if (!Number.isFinite(credits) || credits <= 0) {
    return "0 min";
  }
  const minutes = creditsToLeisureMinutes(credits);
  if (minutes <= 0) {
    return "< 1 min";
  }
  return `~${formatLeisureDuration(minutes)}`;
}

export type RewardCategoryPriceProfile = "discounted" | "standard" | "premium";

/**
 * Classifica a categoria na calibragem de preço considerando o tipo da recompensa:
 * - Hobbies / Desenvolvimento / Bem-estar exercitam habilidades ou descanso ativo
 *   (-35% em Cupons de Tempo e -20% em Uso Único).
 * - Entretenimento puro tem dopamina rápida e custo elevado em Cupons de Tempo (+20%),
 *   mantendo a escala padrão em Uso Único para preservar horizontes limpos e evitar
 *   conflito com a tabela de Dívida.
 * - Caixas Misteriosas e demais categorias mantêm o benchmark base (1.0x).
 */
export function getCategoryPriceProfile(
  category?: RewardCategory | string | null,
  rewardType?: RewardType | string | null,
): RewardCategoryPriceProfile {
  const typeKey = rewardType ? toRewardTypeMessageKey(rewardType) : "TimeBased";
  if (typeKey === "MysteryBox") {
    return "standard";
  }
  const key = toCategoryMessageKey(category);
  if (key === "HOBBIES" || key === "DEVELOPMENT" || key === "WELLNESS") {
    return "discounted";
  }
  if (key === "ENTERTAINMENT") {
    return typeKey === "SingleUse" ? "standard" : "premium";
  }
  return "standard";
}

export function getCategoryPriceMultiplier(
  category?: RewardCategory | string | null,
  rewardType?: RewardType | string | null,
): number {
  const typeKey = rewardType ? toRewardTypeMessageKey(rewardType) : "TimeBased";
  const profile = getCategoryPriceProfile(category, typeKey);
  if (typeKey === "SingleUse") {
    return profile === "discounted" ? 0.8 : 1;
  }
  if (profile === "discounted") return 0.65;
  if (profile === "premium") return 1.2;
  return 1;
}

/**
 * Arredonda um preço sugerido mantendo cara de vitrine de recompensas
 * (alinhado às denominações de moedas ganhas no app: 0,25 / 0,50 / 1,00):
 * - Abaixo de 3: múltiplos de 0,25 (mínimo 0,25)
 * - De 3 até < 10: múltiplos de 0,50
 * - A partir de 10: inteiro mais próximo
 */
export function roundSuggestedPrice(rawValue: number): number {
  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return 1;
  }
  if (rawValue < 3) {
    return Math.max(0.25, Math.round(rawValue * 4) / 4);
  }
  if (rawValue < 10) {
    return Math.round(rawValue * 2) / 2;
  }
  return Math.round(rawValue);
}

export function adjustSuggestedPriceForCategory(
  basePrice: number,
  category?: RewardCategory | string | null,
  rewardType: RewardType | string = "TimeBased",
): number {
  return roundSuggestedPrice(
    basePrice * getCategoryPriceMultiplier(category, rewardType),
  );
}

/**
 * Calcula o preço sugerido calibrado para um cupom de tempo (TimeBased)
 * mantendo custo por minuto consistente, desconto progressivo leve para pacotes maiores
 * e ajuste pelo perfil da categoria sem duplo arredondamento.
 */
export function calculateSuggestedCouponPrice(
  minutes: number,
  category?: RewardCategory | string | null,
): number {
  const safeMin = Math.max(5, Math.round(minutes || 30));
  let basePrice: number;
  if (safeMin === 30) basePrice = 8;
  else if (safeMin === 60) basePrice = 15;
  else if (safeMin === 120) basePrice = 28;
  else if (safeMin === 180) basePrice = 40;
  else if (safeMin === 240) basePrice = 50;
  else if (safeMin === 480) basePrice = 95;
  else if (safeMin < 30) {
    basePrice = safeMin * (8 / 30);
  } else if (safeMin < 60) {
    basePrice = 8 + ((safeMin - 30) / 30) * 7;
  } else if (safeMin < 180) {
    basePrice = 15 + ((safeMin - 60) / 120) * 25;
  } else if (safeMin < 480) {
    basePrice = 40 + ((safeMin - 180) / 300) * 55;
  } else {
    basePrice = safeMin * 0.2;
  }

  return adjustSuggestedPriceForCategory(basePrice, category, "TimeBased");
}

export function calculateSuggestedSingleUsePrice(
  packageLevel?: PackageLevel,
  category?: RewardCategory | string | null,
): number | null {
  const pkgKey = toPackageMessageKey(packageLevel);
  const basePrice = SINGLE_USE_TIER_SUGGESTED_PRICES[pkgKey];
  if (typeof basePrice !== "number") {
    return null;
  }
  return adjustSuggestedPriceForCategory(basePrice, category, "SingleUse");
}

export type RewardEffortDescriptor =
  | { key: "invalidZero" }
  | { key: "easyTasks"; count: number }
  | { key: "hardSingleTask" }
  | { key: "mediumTasks"; count: number }
  | { key: "halfDayMix" }
  | { key: "oneProductiveDay"; hardCount: number }
  | { key: "multipleProductiveDays"; days: number };

export type RewardPriceWarningDescriptor =
  | { key: "belowCalibrated"; suggestedPrice: number }
  | { key: "aboveCalibrated"; suggestedPrice: number }
  | { key: "singleUseTooLow" }
  | { key: "singleUseTooHigh" };

export interface RewardPriceAnalysis {
  suggestedPrice: number | null;
  effort: RewardEffortDescriptor;
  status: "ok" | "too_low" | "too_high";
  categoryProfile: RewardCategoryPriceProfile;
  categoryAdjustmentPercent: number;
  warning?: RewardPriceWarningDescriptor;
}

interface AnalyzeRewardPriceInput {
  type: RewardType;
  price: number;
  durationMinutes?: number;
  packageLevel?: PackageLevel;
  category?: RewardCategory | string | null;
}

/**
 * Mapeia um preço em moedas para uma equivalência estruturada em esforço
 * (tarefas + foco ou dias produtivos) usando a economia real do HabitParty.
 */
export function describeEffortEquivalence(
  price: number,
): RewardEffortDescriptor {
  if (!Number.isFinite(price) || price <= 0) {
    return { key: "invalidZero" };
  }

  const easyGold = DIFFICULTY_REWARDS.EASY.gold; // 0.75
  const mediumGold = DIFFICULTY_REWARDS.MEDIUM.gold; // 2.5
  const hardGold = DIFFICULTY_REWARDS.HARD.gold; // 5.0

  if (price < mediumGold) {
    return {
      key: "easyTasks",
      count: Math.max(1, Math.round(price / easyGold)),
    };
  }

  if (price < 6) {
    if (price >= hardGold * 0.9) {
      return { key: "hardSingleTask" };
    }
    return {
      key: "mediumTasks",
      count: Math.max(1, Math.round(price / mediumGold)),
    };
  }

  if (price <= 10) {
    return { key: "halfDayMix" };
  }

  if (price <= 20) {
    return {
      key: "oneProductiveDay",
      hardCount: Math.max(2, Math.round(price / hardGold)),
    };
  }

  return {
    key: "multipleProductiveDays",
    days: price / DAILY_PRODUCTIVE_COINS_BENCHMARK,
  };
}

/**
 * Avalia se o custo definido para uma recompensa está calibrado ou se foge muito
 * do padrão econômico (barato demais -> inflação; caro demais -> frustração).
 */
export function analyzeRewardPrice({
  type,
  price,
  durationMinutes = 30,
  packageLevel,
  category,
}: AnalyzeRewardPriceInput): RewardPriceAnalysis {
  const safePrice = Number.isFinite(price) ? price : 0;
  const effort = describeEffortEquivalence(safePrice);

  const typeKey = toRewardTypeMessageKey(type);
  const categoryProfile: RewardCategoryPriceProfile = getCategoryPriceProfile(
    category,
    typeKey,
  );
  const categoryAdjustmentPercent = Math.round(
    (getCategoryPriceMultiplier(category, typeKey) - 1) * 100,
  );

  let suggestedPrice: number | null = null;
  if (typeKey === "TimeBased") {
    suggestedPrice = calculateSuggestedCouponPrice(durationMinutes, category);
  } else if (typeKey === "MysteryBox") {
    suggestedPrice = getMysteryBoxTier(packageLevel).recommendedPrice;
  } else if (typeKey === "SingleUse") {
    suggestedPrice = calculateSuggestedSingleUsePrice(packageLevel, category);
  }

  if (safePrice <= 0) {
    return {
      suggestedPrice,
      effort,
      status: "ok",
      categoryProfile,
      categoryAdjustmentPercent,
    };
  }

  if (suggestedPrice !== null && suggestedPrice > 0) {
    if (safePrice < suggestedPrice * 0.5) {
      return {
        suggestedPrice,
        effort,
        status: "too_low",
        categoryProfile,
        categoryAdjustmentPercent,
        warning: {
          key: "belowCalibrated",
          suggestedPrice,
        },
      };
    }

    if (safePrice > suggestedPrice * 2.0) {
      return {
        suggestedPrice,
        effort,
        status: "too_high",
        categoryProfile,
        categoryAdjustmentPercent,
        warning: {
          key: "aboveCalibrated",
          suggestedPrice,
        },
      };
    }

    return {
      suggestedPrice,
      effort,
      status: "ok",
      categoryProfile,
      categoryAdjustmentPercent,
    };
  }

  // SingleUse: guia sem engessar itens reais maiores
  if (safePrice < 1) {
    return {
      suggestedPrice: null,
      effort,
      status: "too_low",
      categoryProfile,
      categoryAdjustmentPercent,
      warning: { key: "singleUseTooLow" },
    };
  }

  if (safePrice > 250) {
    return {
      suggestedPrice: null,
      effort,
      status: "too_high",
      categoryProfile,
      categoryAdjustmentPercent,
      warning: { key: "singleUseTooHigh" },
    };
  }

  return {
    suggestedPrice: null,
    effort,
    status: "ok",
    categoryProfile,
    categoryAdjustmentPercent,
  };
}

export interface RewardGoalProgress {
  price: number;
  clampedCoins: number;
  isReady: boolean;
  missingAmount: number;
  percent: number;
}

export function calculateRewardGoalProgress(
  rawPrice: number | null | undefined,
  currentCoins: number,
): RewardGoalProgress {
  const price = Math.max(0, rawPrice ?? 0);
  const clampedCoins = Math.max(0, currentCoins);
  const isReady = price > 0 && clampedCoins >= price;
  const missingAmount =
    price > 0 && !isReady
      ? Math.max(0.01, Math.round((price - clampedCoins) * 100) / 100)
      : 0;
  const percent =
    price <= 0
      ? 100
      : isReady
        ? 100
        : clampedCoins <= 0
          ? 0
          : Math.min(99, Math.max(3, Math.round((clampedCoins / price) * 100)));

  return {
    price,
    clampedCoins,
    isReady,
    missingAmount,
    percent,
  };
}
