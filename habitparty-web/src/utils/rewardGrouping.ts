import type {
  PackageMessageKey,
  Reward,
  RewardCategory,
  RewardDisplayEntry,
  RewardType,
} from "@/types/reward";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  toCategoryMessageKey,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "./rewardMapper";

const PACKAGE_SORT_ORDER: Record<string, number> = {
  NONE: 0,
  BASIC: 1,
  PREMIUM: 2,
  EPIC: 3,
  LEGENDARY: 4,
};

const PAREN_SUFFIX_PATTERN =
  /\s*[([](?:pacote\s+|package\s+|pack\s+|tier\s+)?(?:n[íi]vel\s+)?(?:b[áa]sico|basic|premium|padr[ãa]o|standard|[ée]pico?|epic|lend[áa]rio|legendary|di[áa]rio|semanal|mimo|marco|\d+\s*h(?:ora)?s?\s*\d+\s*m(?:in(?:uto)?s?)?|\d+\s*(?:min(?:uto)?s?|m|h(?:ora)?s?))[)\]]\s*$/i;

const TRAILING_TIER_PATTERN =
  /\s*(?:[-–—:|•]\s*|\s+)(?:pacote\s+|package\s+|pack\s+)?(?:b[áa]sico|basic|premium|padr[ãa]o|standard|[ée]pico?|epic|lend[áa]rio|legendary)\s*$/i;

const TRAILING_DURATION_PATTERN =
  /\s*(?:[-–—:|•]\s*|\s+)(?:\d+\s*h(?:ora)?s?\s*\d+\s*m(?:in(?:uto)?s?)?|\d+\s*(?:min(?:uto)?s?|m|h(?:ora)?s?))\s*$/i;

/**
 * Remove sufixos de tier/duração (ex.: "- Básico (30m)", "1h 30m", "Épico") do título
 * para agrupar pacotes da mesma recompensa em um card único na vitrine.
 */
export function extractRewardGroupBaseTitle(title: string): string {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  let current = trimmed;
  for (let i = 0; i < 4; i += 1) {
    const next = current
      .replace(PAREN_SUFFIX_PATTERN, "")
      .replace(TRAILING_DURATION_PATTERN, "")
      .replace(TRAILING_TIER_PATTERN, "")
      .replace(/[-–—:|•]\s*$/, "")
      .trim();

    if (!next || next === current) break;
    current = next;
  }

  return current || trimmed;
}

/**
 * Extrai apenas o sufixo que diferencia uma variante dentro de um card agrupado.
 */
export function extractRewardVariantSuffix(title: string): string {
  const normalized = title.trim().replace(/\s+/g, " ");
  const baseTitle = extractRewardGroupBaseTitle(normalized);
  if (!normalized || !baseTitle || normalized.length <= baseTitle.length) {
    return "";
  }
  if (normalized.toLowerCase().startsWith(baseTitle.toLowerCase())) {
    return normalized.slice(baseTitle.length);
  }
  return "";
}

/**
 * Monta o título completo de uma variante preservando o sufixo e respeitando o limite de caracteres.
 */
export function buildRewardVariantTitle(
  baseTitle: string,
  suffix: string,
  maxLength = 30,
): string {
  const trimmedBase = baseTitle.trim().replace(/\s+/g, " ");
  if (!trimmedBase) return "";
  if (!suffix) return trimmedBase.slice(0, maxLength).trim();
  const availableBase = Math.max(1, maxLength - suffix.length);
  const safeBase = trimmedBase.slice(0, availableBase).trim();
  return `${safeBase}${suffix}`.slice(0, maxLength).trim();
}

/**
 * Rótulo curto para identificar um pacote específico em menus e confirmações.
 */
export function formatRewardVariantBadge(
  reward: Reward,
  formatPackageLabel?: (packageKey: PackageMessageKey) => string,
): string {
  const typeKey = toRewardTypeMessageKey(reward.type);
  const pkgKey = toPackageMessageKey(reward.packageLevel);
  if (typeKey === "TimeBased" && reward.baseDurationMinutes) {
    return formatFocusMinutes(reward.baseDurationMinutes);
  }
  if (pkgKey !== "NONE") {
    return formatPackageLabel
      ? formatPackageLabel(pkgKey)
      : String(reward.packageLevel);
  }
  return reward.title;
}

export function normalizeRewardTitleKey(baseTitle: string): string {
  return baseTitle
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export type RewardGroupIndexEntry = {
  id: string;
  pkgKey: PackageMessageKey;
};

export type RewardGroupIndex = ReadonlyMap<
  string,
  readonly RewardGroupIndexEntry[]
>;

function buildGroupLookupKey(
  typeKey: string,
  categoryKey: string,
  titleKey: string,
): string {
  return `${typeKey}::${categoryKey}::${titleKey}`;
}

/**
 * Pré-indexa recompensas agrupáveis por `tipo::categoria::título-base` em O(N)
 * para consultas O(1) de pacotes em uso durante a digitação no formulário.
 */
export function buildRewardGroupIndex(
  rewards: readonly Reward[],
): RewardGroupIndex {
  const index = new Map<string, RewardGroupIndexEntry[]>();
  for (const r of rewards) {
    const typeKey = toRewardTypeMessageKey(r.type);
    const categoryKey = toCategoryMessageKey(r.category);
    if (
      categoryKey === "DEBT" ||
      (typeKey !== "TimeBased" && typeKey !== "SingleUse")
    ) {
      continue;
    }
    const titleKey = normalizeRewardTitleKey(
      extractRewardGroupBaseTitle(r.title),
    );
    if (!titleKey) continue;
    const key = buildGroupLookupKey(typeKey, categoryKey, titleKey);
    const bucket = index.get(key);
    const entry: RewardGroupIndexEntry = {
      id: r.id,
      pkgKey: toPackageMessageKey(r.packageLevel),
    };
    if (bucket) {
      bucket.push(entry);
    } else {
      index.set(key, [entry]);
    }
  }
  return index;
}

/**
 * Consulta O(1) usando um índice pré-construído por `buildRewardGroupIndex`.
 */
export function findMatchingGroupTierUsageFromIndex(
  index: RewardGroupIndex,
  params: {
    title: string;
    type: RewardType;
    category: RewardCategory;
    excludeRewardId?: string;
  },
): {
  matchingCount: number;
  usedPackageKeys: Set<PackageMessageKey>;
} {
  const usedPackageKeys = new Set<PackageMessageKey>();
  const targetTypeKey = toRewardTypeMessageKey(params.type);
  const targetCatKey = toCategoryMessageKey(params.category);
  if (
    targetCatKey === "DEBT" ||
    (targetTypeKey !== "TimeBased" && targetTypeKey !== "SingleUse")
  ) {
    return { matchingCount: 0, usedPackageKeys };
  }

  const targetTitleKey = normalizeRewardTitleKey(
    extractRewardGroupBaseTitle(params.title),
  );
  if (!targetTitleKey) {
    return { matchingCount: 0, usedPackageKeys };
  }

  const bucket = index.get(
    buildGroupLookupKey(targetTypeKey, targetCatKey, targetTitleKey),
  );
  if (!bucket) {
    return { matchingCount: 0, usedPackageKeys };
  }

  let matchingCount = 0;
  for (const entry of bucket) {
    if (params.excludeRewardId && entry.id === params.excludeRewardId) continue;
    matchingCount += 1;
    if (entry.pkgKey !== "NONE") {
      usedPackageKeys.add(entry.pkgKey);
    }
  }

  return { matchingCount, usedPackageKeys };
}

/**
 * Encontra os pacotes existentes do mesmo card na vitrine e quais níveis nomeados
 * (Básico, Premium, Épico, Lendário) já estão em uso nele.
 */
export function findMatchingGroupTierUsage(
  rewards: Reward[],
  params: {
    title: string;
    type: RewardType;
    category: RewardCategory;
    excludeRewardId?: string;
  },
): {
  matchingCount: number;
  usedPackageKeys: Set<PackageMessageKey>;
} {
  return findMatchingGroupTierUsageFromIndex(
    buildRewardGroupIndex(rewards),
    params,
  );
}

function compareRewardVariants(a: Reward, b: Reward): number {
  const typeA = toRewardTypeMessageKey(a.type);
  if (typeA === "TimeBased") {
    const durA = a.baseDurationMinutes ?? Number.MAX_SAFE_INTEGER;
    const durB = b.baseDurationMinutes ?? Number.MAX_SAFE_INTEGER;
    if (durA !== durB) return durA - durB;
  }

  const rankA = PACKAGE_SORT_ORDER[toPackageMessageKey(a.packageLevel)] ?? 99;
  const rankB = PACKAGE_SORT_ORDER[toPackageMessageKey(b.packageLevel)] ?? 99;
  if (rankA !== rankB) return rankA - rankB;

  return a.price - b.price;
}

export interface DebtEntriesSummary {
  debtEntries: RewardDisplayEntry[];
  debtIds: string[];
  regularEntries: RewardDisplayEntry[];
  sortableItemIds: string[];
  activeDebtsCount: number;
  hardcoreDebtsCount: number;
  debtTotalAmount: number;
  debtTomorrowIncrease: number;
  cheapestAffordableDebt: Reward | null;
  totalShowcaseCards: number;
}

/**
 * Particiona entradas agrupadas entre dívidas e recompensas regulares e calcula métricas
 * agregadas de dívida (total, juros de amanhã, contagem Hardcore e dívida mais barata quitável)
 * em uma única passagem — compartilhado entre RewardsContainer e RewardsCatalogView.
 */
export function summarizeDebtEntries(
  entries: readonly RewardDisplayEntry[],
  resolvedCoins?: number,
): DebtEntriesSummary {
  const debtEntries: RewardDisplayEntry[] = [];
  const debtIds: string[] = [];
  const regularEntries: RewardDisplayEntry[] = [];
  const sortableItemIds: string[] = [];
  let hardcoreDebtsCount = 0;
  let totalDebt = 0;
  let tomorrowIncrease = 0;
  let cheapestAffordableDebt: Reward | null = null;

  for (const entry of entries) {
    if (isDebtReward(entry.primaryReward)) {
      const debt = entry.primaryReward;
      debtEntries.push(entry);
      debtIds.push(entry.groupId);
      totalDebt += debt.price;
      if (debt.hardcoreModeEnabled) {
        hardcoreDebtsCount += 1;
      }
      const interest = debt.debtInterest;
      if (
        interest &&
        !interest.capped &&
        interest.daysUntilNextIncrement === 1 &&
        typeof interest.nextIncrementAmount === "number" &&
        interest.nextIncrementAmount > 0
      ) {
        tomorrowIncrease += interest.nextIncrementAmount;
      }
      if (
        typeof resolvedCoins === "number" &&
        debt.price <= resolvedCoins &&
        (!cheapestAffordableDebt || debt.price < cheapestAffordableDebt.price)
      ) {
        cheapestAffordableDebt = debt;
      }
    } else {
      regularEntries.push(entry);
      sortableItemIds.push(entry.groupId);
    }
  }

  return {
    debtEntries,
    debtIds,
    regularEntries,
    sortableItemIds,
    activeDebtsCount: debtEntries.length,
    hardcoreDebtsCount,
    debtTotalAmount: Math.round(totalDebt * 100) / 100,
    debtTomorrowIncrease: Math.round(tomorrowIncrease * 100) / 100,
    cheapestAffordableDebt,
    totalShowcaseCards: regularEntries.length,
  };
}

/**
 * Resolve a variante padrão exibida para um card agrupado (maior preço quando ordenado por `price-desc`).
 */
export function resolveDefaultEntryVariant(
  entry: RewardDisplayEntry,
  sortBy?: string,
): Reward {
  if (entry.variants.length > 1 && sortBy === "price-desc") {
    return entry.variants.reduce((best, curr) =>
      curr.price > best.price ? curr : best,
    );
  }
  return entry.primaryReward;
}

export function isDebtReward(
  reward: Pick<Reward, "category"> | null | undefined,
): boolean {
  return Boolean(reward && toCategoryMessageKey(reward.category) === "DEBT");
}

/**
 * Ordena uma lista de recompensas colocando Dívidas sempre primeiro no topo,
 * preservando a ordem relativa de cada segmento (Dívidas e Recompensas regulares).
 */
export function sortRewardsWithDebtsFirst<T extends Pick<Reward, "category">>(
  rewards: readonly T[],
): T[] {
  if (rewards.length <= 1) {
    return [...rewards];
  }
  const debts: T[] = [];
  const regulars: T[] = [];
  for (const reward of rewards) {
    if (isDebtReward(reward)) {
      debts.push(reward);
    } else {
      regulars.push(reward);
    }
  }
  return [...debts, ...regulars];
}

export function getRewardQueueGroupKey(reward: Reward): string {
  if (!canGroupReward(reward)) {
    return `solo:${reward.id}`;
  }
  const typeKey = toRewardTypeMessageKey(reward.type);
  const categoryKey = toCategoryMessageKey(reward.category);
  const baseTitle = extractRewardGroupBaseTitle(reward.title);
  return `group:${typeKey}::${categoryKey}::${normalizeRewardTitleKey(baseTitle)}`;
}

/**
 * Verifica se dois ou mais itens formam um grupo legítimo de pacotes
 * (mesmo tipo/categoria/nome-base para TimeBased ou SingleUse comum, nunca Dívida ou Caixa).
 */
function canGroupReward(reward: Reward): boolean {
  const typeKey = toRewardTypeMessageKey(reward.type);
  const categoryKey = toCategoryMessageKey(reward.category);
  if (categoryKey === "DEBT") return false;
  return typeKey === "TimeBased" || typeKey === "SingleUse";
}

export function groupRewardsForShowcase(
  rewards: Reward[],
): RewardDisplayEntry[] {
  const bucketMap = new Map<
    string,
    {
      groupId: string;
      displayTitle: string;
      firstIndex: number;
      items: Reward[];
    }
  >();

  const entries: Array<{ firstIndex: number; entry: RewardDisplayEntry }> = [];

  rewards.forEach((reward, index) => {
    if (!canGroupReward(reward)) {
      entries.push({
        firstIndex: index,
        entry: {
          groupId: reward.id,
          displayTitle: reward.title,
          primaryReward: reward,
          variants: [reward],
        },
      });
      return;
    }

    const typeKey = toRewardTypeMessageKey(reward.type);
    const categoryKey = toCategoryMessageKey(reward.category);
    const displayTitle = extractRewardGroupBaseTitle(reward.title);
    const titleKey = normalizeRewardTitleKey(displayTitle);
    const bucketKey = `${typeKey}::${categoryKey}::${titleKey}`;

    const existing = bucketMap.get(bucketKey);
    if (existing) {
      existing.items.push(reward);
      if (displayTitle.length < existing.displayTitle.length) {
        existing.displayTitle = displayTitle;
      }
    } else {
      bucketMap.set(bucketKey, {
        groupId: `group:${bucketKey}`,
        displayTitle,
        firstIndex: index,
        items: [reward],
      });
    }
  });

  for (const bucket of bucketMap.values()) {
    if (bucket.items.length === 1) {
      const solo = bucket.items[0];
      entries.push({
        firstIndex: bucket.firstIndex,
        entry: {
          groupId: solo.id,
          displayTitle: solo.title,
          primaryReward: solo,
          variants: [solo],
        },
      });
      continue;
    }

    const sortedVariants = [...bucket.items].sort(compareRewardVariants);
    const sharedQueueItems =
      sortedVariants.find((variant) => (variant.queueItems?.length ?? 0) > 0)
        ?.queueItems ?? null;
    const normalizedVariants =
      sharedQueueItems && sharedQueueItems.length > 0
        ? sortedVariants.map((variant) =>
            variant.queueItems && variant.queueItems.length > 0
              ? variant
              : { ...variant, queueItems: sharedQueueItems },
          )
        : sortedVariants;
    const primaryReward = normalizedVariants[0];

    entries.push({
      firstIndex: bucket.firstIndex,
      entry: {
        groupId: bucket.groupId,
        displayTitle: bucket.displayTitle,
        primaryReward,
        variants: normalizedVariants,
      },
    });
  }

  return entries
    .sort((a, b) => a.firstIndex - b.firstIndex)
    .map((item) => item.entry);
}
