import type { PartialReversalConfirmationData } from "@/types/task";
import { getCurrentLevel } from "@/utils/levels";

const COIN_EPSILON = 1e-9;

function roundCoins(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Avalia localmente (sem mutar estado) se o usuário possui moedas e XP acima do piso
 * do nível atual suficientes para cobrir um estorno. Retorna `null` se for integral.
 */
export function evaluateClientPartialReversal(
  requiredXpRaw: number,
  requiredCoinsRaw: number,
  user?: {
    totalXp?: number | null;
    currentCoins?: number | null;
  } | null,
): PartialReversalConfirmationData | null {
  if (!user) return null;

  const requiredXp = Math.max(0, Math.round(requiredXpRaw || 0));
  const requiredCoins = Math.max(0, roundCoins(Number(requiredCoinsRaw || 0)));
  if (requiredXp === 0 && requiredCoins <= COIN_EPSILON) {
    return null;
  }

  const totalXp = Math.max(0, Math.round(user.totalXp ?? 0));
  const minXpForLevel = getCurrentLevel(totalXp).minXpRequired;
  const availableXp = Math.max(0, totalXp - minXpForLevel);
  const missingXp = Math.max(0, requiredXp - availableXp);
  const insufficientXp = missingXp > 0;

  const availableCoins = Math.max(
    0,
    roundCoins(Number(user.currentCoins ?? 0)),
  );
  const rawMissingCoins = requiredCoins - availableCoins;
  const insufficientCoins = rawMissingCoins > COIN_EPSILON;
  const missingCoins = insufficientCoins ? roundCoins(rawMissingCoins) : 0;

  if (!insufficientXp && !insufficientCoins) {
    return null;
  }

  return {
    requiredXp,
    availableXp,
    missingXp,
    requiredCoins,
    availableCoins,
    missingCoins,
    insufficientXp,
    insufficientCoins,
  };
}
