import type { PartialReversalConfirmationData } from "@/types/task";

export const PARTIAL_REVERSAL_CONFIRMATION_CODE =
  "PARTIAL_REVERSAL_CONFIRMATION_REQUIRED";

export type PartialReversalActionResult<T = void> =
  | (T extends void
      ? { success: true; data?: undefined }
      : { success: true; data: T })
  | {
      success: false;
      error: string;
      requiresPartialReversalConfirmation?: true;
      partialReversal?: PartialReversalConfirmationData;
    };

function toFiniteNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function extractPartialReversalConflict(
  error: unknown,
): PartialReversalConfirmationData | null {
  if (!error || typeof error !== "object") return null;
  const payload = error as Record<string, unknown>;
  if (payload.code !== PARTIAL_REVERSAL_CONFIRMATION_CODE) return null;
  return {
    requiredXp: Math.max(0, Math.round(toFiniteNumber(payload.requiredXp))),
    availableXp: Math.max(0, Math.round(toFiniteNumber(payload.availableXp))),
    missingXp: Math.max(0, Math.round(toFiniteNumber(payload.missingXp))),
    requiredCoins: Math.max(0, toFiniteNumber(payload.requiredCoins)),
    availableCoins: Math.max(0, toFiniteNumber(payload.availableCoins)),
    missingCoins: Math.max(0, toFiniteNumber(payload.missingCoins)),
    insufficientXp: Boolean(payload.insufficientXp),
    insufficientCoins: Boolean(payload.insufficientCoins),
  };
}
