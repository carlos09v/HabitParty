/**
 * Utilitários de inspeção de expiração de JWT e renovação deduplicada de tokens.
 * Compatível com runtime Node.js e Edge (usa apenas APIs padrão Web).
 */

export const ACCESS_COOKIE_NAME = "habitparty_token";
export const REFRESH_COOKIE_NAME = "habitparty_refresh_token";
export const ONBOARDING_PENDING_COOKIE_NAME = "hp_onboarding_pending";

/**
 * Margem de segurança (60s) descontada do `maxAge` do cookie do access token em relação ao `exp`
 * do JWT para evitar que o navegador envie um token já expirado por latência ou clock skew.
 */
export const ACCESS_COOKIE_SKEW_BUFFER_SECONDS = 60;

/**
 * TTL padrão de fallback do cookie do access token: 14min (usado caso o claim `exp` não esteja legível).
 */
export const ACCESS_COOKIE_MAX_AGE_SECONDS =
  60 * 15 - ACCESS_COOKIE_SKEW_BUFFER_SECONDS;

/**
 * TTL deslizante do cookie de refresh token: 14 dias (alinhado ao backend).
 */
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

/** Margem proativa de renovação no proxy.ts (2 min antes do vencimento do JWT). */
export const PROXY_REFRESH_BUFFER_SECONDS = 120;

/** Margem proativa de renovação em Server Actions e Route Handlers (1 min). */
export const SERVER_REFRESH_BUFFER_SECONDS = 60;

/** Margem proativa de renovação no endpoint /api/auth/session (3 min). */
export const SESSION_KEEP_ALIVE_BUFFER_SECONDS = 180;

export interface RefreshedTokenPair {
  accessToken: string;
  refreshToken: string | null;
}

export interface RefreshForwardHeaders {
  cfConnectingIp?: string | null;
  xForwardedFor?: string | null;
  xRealIp?: string | null;
}

export interface MutableAuthCookieStore {
  set(
    name: string,
    value: string,
    options?: {
      httpOnly?: boolean;
      secure?: boolean;
      sameSite?: "lax" | "strict" | "none";
      path?: string;
      maxAge?: number;
    },
  ): unknown;
  delete(name: string): unknown;
}

/**
 * Extrai os cabeçalhos de IP de encaminhamento (Cloudflare/Proxy) de um objeto Headers-like.
 */
export function extractForwardIpHeaders(headersLike: {
  get(name: string): string | null;
}): RefreshForwardHeaders {
  return {
    cfConnectingIp: headersLike.get("cf-connecting-ip"),
    xForwardedFor: headersLike.get("x-forwarded-for"),
    xRealIp: headersLike.get("x-real-ip"),
  };
}

/**
 * Deriva o `maxAge` (segundos) do cookie do access token a partir do claim `exp` do JWT,
 * acompanhando alterações em `JWT_ACCESS_TTL_MINUTES` no backend.
 */
export function resolveAccessCookieMaxAgeSeconds(accessToken: string): number {
  const expSeconds = readJwtExpirationSeconds(accessToken);
  if (expSeconds === null) {
    return ACCESS_COOKIE_MAX_AGE_SECONDS;
  }
  const remainingSeconds = Math.floor(expSeconds - Date.now() / 1000);
  if (remainingSeconds <= 0) {
    return 0;
  }
  if (remainingSeconds > ACCESS_COOKIE_SKEW_BUFFER_SECONDS) {
    return remainingSeconds - ACCESS_COOKIE_SKEW_BUFFER_SECONDS;
  }
  return remainingSeconds;
}

/**
 * Aplica os cookies HTTP-only de autenticação (access + opcionalmente refresh) em um store mutável
 * (`NextResponse.cookies` ou `await cookies()`).
 */
export function applyAuthCookiesToStore(
  cookieStore: MutableAuthCookieStore,
  tokens: RefreshedTokenPair,
) {
  const isProduction = process.env.NODE_ENV === "production";
  cookieStore.set(ACCESS_COOKIE_NAME, tokens.accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: resolveAccessCookieMaxAgeSeconds(tokens.accessToken),
  });

  if (tokens.refreshToken) {
    cookieStore.set(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
    });
  }
}

/**
 * Remove os cookies HTTP-only de autenticação de um store mutável (`NextResponse.cookies` ou `await cookies()`).
 */
export function clearAuthCookiesFromStore(cookieStore: MutableAuthCookieStore) {
  cookieStore.delete(ACCESS_COOKIE_NAME);
  cookieStore.delete(REFRESH_COOKIE_NAME);
  cookieStore.delete(ONBOARDING_PENDING_COOKIE_NAME);
}

export type TokenRefreshResult =
  | { status: "refreshed"; tokens: RefreshedTokenPair }
  | { status: "invalid" }
  | { status: "transient"; retryAfterMs?: number };

const MIN_RETRY_AFTER_MS = 5_000;
const MAX_RETRY_AFTER_MS = 15 * 60_000;

/**
 * Converte o header HTTP `Retry-After` (segundos ou HTTP-date) para milissegundos,
 * limitado a uma janela segura entre 5s e 15min.
 */
export function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;

  const numericSeconds = Number(trimmed);
  if (Number.isFinite(numericSeconds) && numericSeconds >= 0) {
    return Math.min(
      MAX_RETRY_AFTER_MS,
      Math.max(MIN_RETRY_AFTER_MS, Math.round(numericSeconds * 1000)),
    );
  }

  const targetTimestamp = Date.parse(trimmed);
  if (Number.isFinite(targetTimestamp)) {
    const deltaMs = targetTimestamp - Date.now();
    if (deltaMs > 0) {
      return Math.min(
        MAX_RETRY_AFTER_MS,
        Math.max(MIN_RETRY_AFTER_MS, deltaMs),
      );
    }
  }
  return null;
}

// Alinhado estritamente abaixo da grace window de 10s do backend para evitar replay pós-janela.
const RECENT_REFRESH_TTL_MS = 8_000;
const REFRESH_FETCH_TIMEOUT_MS = 15_000;
const EVICTED_REFRESH_TTL_MS = REFRESH_FETCH_TIMEOUT_MS + RECENT_REFRESH_TTL_MS;
const MAX_RECENT_REFRESH_ENTRIES = 500;

interface SharedRefreshDedupState {
  inFlightRefreshes: Map<string, Promise<TokenRefreshResult>>;
  recentRefreshes: Map<
    string,
    { tokens: RefreshedTokenPair; expiresAt: number }
  >;
  evictedRefreshKeys: Map<string, number>;
}

const GLOBAL_REFRESH_DEDUP_SYMBOL = Symbol.for(
  "habitparty.auth.refreshDedupState",
);

/**
 * Mantém os mapas de deduplicação ancorados via `Symbol.for` em `globalThis` para que `proxy.ts`,
 * Route Handlers (`/api/auth/session`, `/api/tasks/move`) e Server Actions (`actionApi`)
 * compartilhem o mesmo estado no processo Node.js sem expor propriedades enumeráveis.
 */
function getSharedRefreshDedupState(): SharedRefreshDedupState {
  const globalRecord = globalThis as unknown as Record<
    symbol,
    SharedRefreshDedupState | undefined
  >;
  let state = globalRecord[GLOBAL_REFRESH_DEDUP_SYMBOL];
  if (!state) {
    state = {
      inFlightRefreshes: new Map(),
      recentRefreshes: new Map(),
      evictedRefreshKeys: new Map(),
    };
    globalRecord[GLOBAL_REFRESH_DEDUP_SYMBOL] = state;
  } else if (!state.evictedRefreshKeys) {
    state.evictedRefreshKeys = new Map();
  }
  return state;
}

/**
 * Gera uma chave opaca SHA-256 (Web Crypto) para indexar o refresh token na deduplicação
 * sem manter o segredo bruto como chave de Map em `globalThis`.
 */
async function hashRefreshTokenKey(refreshToken: string): Promise<string> {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.subtle?.digest === "function" &&
    typeof TextEncoder !== "undefined"
  ) {
    try {
      const digest = await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(refreshToken),
      );
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // Fallback determinístico caso SubtleCrypto não esteja disponível
    }
  }
  return refreshToken;
}

function decodeBase64UrlToUtf8(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLength);
    if (typeof atob === "function") {
      return atob(padded);
    }
    return Buffer.from(padded, "base64").toString("utf-8");
  } catch {
    return null;
  }
}

/**
 * Lê o claim `exp` (segundos Unix) do JWT sem validar assinatura (validação criptográfica
 * permanece responsabilidade do backend). Retorna `null` se o token estiver malformado.
 */
export function readJwtExpirationSeconds(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }
  const decoded = decodeBase64UrlToUtf8(parts[1]);
  if (!decoded) {
    return null;
  }
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp
      : null;
  } catch {
    return null;
  }
}

/**
 * Converte o claim `exp` do JWT em timestamp Unix (ms),
 * retornando `null` caso o token esteja ausente ou malformado.
 */
export function readJwtExpirationMs(token?: string | null): number | null {
  if (!token) return null;
  const expSeconds = readJwtExpirationSeconds(token);
  return expSeconds !== null ? expSeconds * 1000 : null;
}

/**
 * Retorna o tempo restante (ms) até a expiração do JWT medido no servidor, permitindo
 * agendamento no cliente imune a diferenças de relógio (clock skew).
 */
export function readJwtExpiresInMs(token?: string | null): number | null {
  if (!token) return null;
  const expSeconds = readJwtExpirationSeconds(token);
  if (expSeconds === null) return null;
  return Math.max(0, Math.round(expSeconds * 1000 - Date.now()));
}

/**
 * Indica se o JWT já expirou ou expirará dentro de `bufferSeconds`.
 * Tokens malformados (sem claim `exp` legível) são tratados como expirados.
 */
export function isJwtExpiredOrExpiringSoon(
  token: string,
  bufferSeconds = 60,
): boolean {
  const expSeconds = readJwtExpirationSeconds(token);
  if (expSeconds === null) {
    return true;
  }
  const nowSeconds = Date.now() / 1000;
  return expSeconds <= nowSeconds + bufferSeconds;
}

function pruneRecentRefreshes(
  recentRefreshes: SharedRefreshDedupState["recentRefreshes"],
  now: number,
) {
  for (const [key, entry] of recentRefreshes.entries()) {
    if (entry.expiresAt <= now) {
      recentRefreshes.delete(key);
    }
  }
  while (recentRefreshes.size > MAX_RECENT_REFRESH_ENTRIES) {
    const oldestKey = recentRefreshes.keys().next().value;
    if (oldestKey === undefined) break;
    recentRefreshes.delete(oldestKey);
  }
}

function pruneEvictedKeys(
  evictedRefreshKeys: SharedRefreshDedupState["evictedRefreshKeys"],
  now: number,
) {
  for (const [key, expiresAt] of evictedRefreshKeys.entries()) {
    if (expiresAt <= now) {
      evictedRefreshKeys.delete(key);
    }
  }
  while (evictedRefreshKeys.size > MAX_RECENT_REFRESH_ENTRIES) {
    const oldestKey = evictedRefreshKeys.keys().next().value;
    if (oldestKey === undefined) break;
    evictedRefreshKeys.delete(oldestKey);
  }
}

function isDedupKeyEvicted(
  evictedRefreshKeys: SharedRefreshDedupState["evictedRefreshKeys"],
  dedupKey: string,
  now: number,
): boolean {
  const expiresAt = evictedRefreshKeys.get(dedupKey);
  if (expiresAt === undefined) return false;
  if (expiresAt <= now) {
    evictedRefreshKeys.delete(dedupKey);
    return false;
  }
  return true;
}

/**
 * Invalida imediatamente um refresh token no cache de deduplicação em memória e mantém
 * uma lápide curta (23s) para impedir que requisições atrasadas ou em voo ressuscitem
 * cookies antigos após logout, troca/redefinição de senha ou exclusão de conta.
 */
export async function evictDedupedRefreshToken(
  refreshToken?: string | null,
): Promise<void> {
  if (!refreshToken) return;
  const { inFlightRefreshes, recentRefreshes, evictedRefreshKeys } =
    getSharedRefreshDedupState();
  const dedupKey = await hashRefreshTokenKey(refreshToken);
  const now = Date.now();
  recentRefreshes.delete(dedupKey);
  inFlightRefreshes.delete(dedupKey);
  pruneEvictedKeys(evictedRefreshKeys, now);
  evictedRefreshKeys.set(dedupKey, now + EVICTED_REFRESH_TTL_MS);
}

/**
 * Executa `POST /auth/refresh` deduplicando chamadas simultâneas e rajadas curtas (8s)
 * para o mesmo `refreshToken` entre `proxy.ts`, Route Handlers e Server Actions,
 * encaminhando headers de IP do cliente e distinguindo sessão efetivamente inválida
 * (`400`/`401`) de falhas transitórias (`409`/`429`/`5xx`/rede).
 */
export async function requestDedupedTokenRefresh(
  refreshToken: string,
  apiBaseUrl: string,
  forwardHeaders?: RefreshForwardHeaders,
): Promise<TokenRefreshResult> {
  if (!refreshToken) {
    return { status: "invalid" };
  }

  const { inFlightRefreshes, recentRefreshes, evictedRefreshKeys } =
    getSharedRefreshDedupState();
  const dedupKey = await hashRefreshTokenKey(refreshToken);
  const now = Date.now();
  if (isDedupKeyEvicted(evictedRefreshKeys, dedupKey, now)) {
    return { status: "invalid" };
  }

  const recent = recentRefreshes.get(dedupKey);
  if (recent && recent.expiresAt > now) {
    return { status: "refreshed", tokens: recent.tokens };
  }

  const existingPromise = inFlightRefreshes.get(dedupKey);
  if (existingPromise) {
    return existingPromise;
  }

  let refreshPromise: Promise<TokenRefreshResult> | undefined;
  refreshPromise = (async (): Promise<TokenRefreshResult> => {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (forwardHeaders?.cfConnectingIp) {
        headers["CF-Connecting-IP"] = forwardHeaders.cfConnectingIp;
      }
      if (forwardHeaders?.xForwardedFor) {
        headers["X-Forwarded-For"] = forwardHeaders.xForwardedFor;
      }
      if (forwardHeaders?.xRealIp) {
        headers["X-Real-IP"] = forwardHeaders.xRealIp;
      }

      const signal =
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(REFRESH_FETCH_TIMEOUT_MS)
          : undefined;

      const res = await fetch(`${apiBaseUrl}/auth/refresh`, {
        method: "POST",
        headers,
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal,
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 400) {
          return { status: "invalid" };
        }
        const retryAfterMs = parseRetryAfterMs(res.headers.get("retry-after"));
        console.warn(
          `[AuthRefresh:requestDedupedTokenRefresh] Falha transitória HTTP ${res.status}`,
        );
        return retryAfterMs !== null
          ? { status: "transient", retryAfterMs }
          : { status: "transient" };
      }

      const data = (await res.json()) as {
        accessToken?: string;
        token?: string;
        refreshToken?: string;
      };
      const accessToken = data.accessToken || data.token;
      if (!accessToken) {
        return { status: "transient" };
      }

      const pair: RefreshedTokenPair = {
        accessToken,
        refreshToken: data.refreshToken || null,
      };

      const completedAt = Date.now();
      if (isDedupKeyEvicted(evictedRefreshKeys, dedupKey, completedAt)) {
        return { status: "invalid" };
      }
      pruneRecentRefreshes(recentRefreshes, completedAt);
      recentRefreshes.set(dedupKey, {
        tokens: pair,
        expiresAt: completedAt + RECENT_REFRESH_TTL_MS,
      });

      return { status: "refreshed", tokens: pair };
    } catch (err) {
      console.error("[AuthRefresh:requestDedupedTokenRefresh]", err);
      return { status: "transient" };
    } finally {
      if (
        refreshPromise &&
        inFlightRefreshes.get(dedupKey) === refreshPromise
      ) {
        inFlightRefreshes.delete(dedupKey);
      }
    }
  })();

  inFlightRefreshes.set(dedupKey, refreshPromise);
  return refreshPromise;
}
