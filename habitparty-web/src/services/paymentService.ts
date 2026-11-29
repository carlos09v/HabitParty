import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { publicServerApi } from "@/api/server";
import type { FoundersQuotaDTO } from "@/types/payment";

const DEFAULT_FOUNDERS_QUOTA: FoundersQuotaDTO = {
  maxSlots: 30,
  claimedSlots: 0,
  remainingSlots: 30,
  isAvailable: true,
};

/**
 * Perfil curto aplicado em fallback (build offline ou indisponibilidade transitória da API):
 * mantém `expire >= 300s` para permitir prerender sem erro durante `next build`, mas força
 * revalidação em 15s no runtime para não envenenar o cache com a cota padrão.
 */
export const FOUNDERS_QUOTA_FALLBACK_CACHE_LIFE = {
  stale: 30,
  revalidate: 15,
  expire: 300,
} as const;

export interface FoundersQuotaResult {
  quota: FoundersQuotaDTO;
  isFallback: boolean;
}

/**
 * Consulta a disponibilidade de vagas Founder com `cacheLife` condicional:
 * - Sucesso real da API: `cacheLife("hours")` (1h + invalidação imediata via `updateTag("founders-quota")`).
 * - Falha transitória / build offline: `revalidate: 15s` para recuperação rápida sem quebrar o prerender.
 */
export async function getFoundersQuotaWithStatus(): Promise<FoundersQuotaResult> {
  "use cache";
  cacheTag("founders-quota");

  try {
    const { data, error } = await publicServerApi.GET(
      "/api/v1/payments/founders-quota",
    );
    if (error || !data) {
      cacheLife(FOUNDERS_QUOTA_FALLBACK_CACHE_LIFE);
      return { quota: DEFAULT_FOUNDERS_QUOTA, isFallback: true };
    }
    cacheLife("hours");
    return { quota: data, isFallback: false };
  } catch (err: unknown) {
    unstable_rethrow(err);
    console.error("[PaymentService:getFoundersQuota]", err);
    cacheLife(FOUNDERS_QUOTA_FALLBACK_CACHE_LIFE);
    return { quota: DEFAULT_FOUNDERS_QUOTA, isFallback: true };
  }
}

/**
 * Consulta a disponibilidade e contagem de vagas do plano Membro Fundador.
 */
export async function getFoundersQuota(): Promise<FoundersQuotaDTO> {
  const { quota } = await getFoundersQuotaWithStatus();
  return quota;
}
