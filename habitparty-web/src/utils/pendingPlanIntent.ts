import type { PlanType } from "@/types/payment";

export type SignUpPlanIntent = "founder" | "guardian";

export const PENDING_PLAN_INTENT_KEY = "hp_pending_plan";
const PENDING_PLAN_COOKIE_MAX_AGE_SECONDS = 60 * 30; // 30 minutos

function isValidSignUpPlanIntent(
  value: string | null | undefined,
): value is SignUpPlanIntent {
  return value === "founder" || value === "guardian";
}

function mapIntentToPlanType(intent: SignUpPlanIntent): PlanType {
  return intent === "founder" ? "FOUNDER_ANNUAL" : "ANNUAL";
}

function readCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  try {
    for (const part of document.cookie.split(";")) {
      const trimmed = part.trim();
      if (trimmed.startsWith(`${name}=`)) {
        return decodeURIComponent(trimmed.slice(name.length + 1));
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Persiste o plano selecionado na landing (`/signUp?plan=founder|guardian`) para
 * reabrir o modal de assinatura já pré-selecionado após o onboarding inicial.
 */
export function setPendingPlanIntent(plan: SignUpPlanIntent): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PENDING_PLAN_INTENT_KEY, plan);
  } catch {
    // Ignora caso sessionStorage esteja indisponível
  }
  try {
    const secureSuffix =
      window.location.protocol === "https:" ? "; secure" : "";
    // biome-ignore lint/suspicious/noDocumentCookie: Preserva o plano escolhido entre /signUp, OAuth e /firstStep até o Dashboard
    document.cookie = `${PENDING_PLAN_INTENT_KEY}=${encodeURIComponent(plan)}; path=/; max-age=${PENDING_PLAN_COOKIE_MAX_AGE_SECONDS}; samesite=lax${secureSuffix}`;
  } catch {
    // Ignora caso cookies estejam bloqueados
  }
}

export function clearPendingPlanIntent(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_PLAN_INTENT_KEY);
  } catch {
    // Ignora erro de storage
  }
  try {
    const secureSuffix =
      window.location.protocol === "https:" ? "; secure" : "";
    // biome-ignore lint/suspicious/noDocumentCookie: Remove o cookie temporário de intenção de plano após consumo ou logout
    document.cookie = `${PENDING_PLAN_INTENT_KEY}=; path=/; max-age=0; samesite=lax${secureSuffix}`;
  } catch {
    // Ignora erro de cookie
  }
}

/**
 * Consome (leitura única) o plano pendente escolhido durante o cadastro e retorna
 * o `PlanType` correspondente para pré-selecionar no `UpgradePremiumModal`.
 */
export function consumePendingPlanIntent(): PlanType | null {
  if (typeof window === "undefined") return null;

  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(PENDING_PLAN_INTENT_KEY);
  } catch {
    raw = null;
  }
  if (!isValidSignUpPlanIntent(raw)) {
    raw = readCookieValue(PENDING_PLAN_INTENT_KEY);
  }

  clearPendingPlanIntent();
  return isValidSignUpPlanIntent(raw) ? mapIntentToPlanType(raw) : null;
}
