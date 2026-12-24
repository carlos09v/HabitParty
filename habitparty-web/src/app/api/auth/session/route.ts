import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE_NAME,
  applyAuthCookiesToStore,
  clearAuthCookiesFromStore,
  extractForwardIpHeaders,
  isJwtExpiredOrExpiringSoon,
  REFRESH_COOKIE_NAME,
  readJwtExpirationSeconds,
  requestDedupedTokenRefresh,
  SESSION_KEEP_ALIVE_BUFFER_SECONDS,
} from "@/api/jwtUtils";
import { API_BASE_URL } from "@/api/server";

/**
 * Endpoint leve de keep-alive / verificação de saúde da sessão para abas abertas por muito tempo.
 * - Se o access token ainda tem > 3 min de validade, responde 200 imediatamente sem chamar o backend.
 * - Se está perto de vencer ou já expirou, renova via `/auth/refresh` e atualiza os cookies HttpOnly.
 * - Só retorna 401 e limpa cookies quando a sessão foi efetivamente expirada/revogada (400/401);
 *   falhas transitórias (429/5xx/rede) retornam 503 sem deslogar o usuário.
 */
export async function POST() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (
    accessToken &&
    !isJwtExpiredOrExpiringSoon(accessToken, SESSION_KEEP_ALIVE_BUFFER_SECONDS)
  ) {
    const expSeconds = readJwtExpirationSeconds(accessToken);
    return NextResponse.json(
      {
        authenticated: true,
        refreshed: false,
        expiresAt: expSeconds ? expSeconds * 1000 : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (refreshToken) {
    const incomingHeaders = await headers();
    const result = await requestDedupedTokenRefresh(
      refreshToken,
      API_BASE_URL,
      extractForwardIpHeaders(incomingHeaders),
    );

    if (result.status === "refreshed") {
      const expSeconds = readJwtExpirationSeconds(result.tokens.accessToken);
      const response = NextResponse.json(
        {
          authenticated: true,
          refreshed: true,
          expiresAt: expSeconds ? expSeconds * 1000 : null,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
      applyAuthCookiesToStore(response.cookies, result.tokens);
      return response;
    }

    if (result.status === "invalid") {
      const response = NextResponse.json(
        { authenticated: false, reason: "session_expired" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
      clearAuthCookiesFromStore(response.cookies);
      return response;
    }

    // Falha transitória: não limpa cookies nem desloga o usuário
    const transientHeaders: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    if (typeof result.retryAfterMs === "number") {
      transientHeaders["Retry-After"] = String(
        Math.ceil(result.retryAfterMs / 1000),
      );
    }

    if (accessToken && !isJwtExpiredOrExpiringSoon(accessToken, 0)) {
      const expSeconds = readJwtExpirationSeconds(accessToken);
      return NextResponse.json(
        {
          authenticated: true,
          refreshed: false,
          transient: true,
          ...(typeof result.retryAfterMs === "number"
            ? { retryAfterMs: result.retryAfterMs }
            : {}),
          expiresAt: expSeconds ? expSeconds * 1000 : null,
        },
        { headers: transientHeaders },
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        transient: true,
        ...(typeof result.retryAfterMs === "number"
          ? { retryAfterMs: result.retryAfterMs }
          : {}),
      },
      { status: 503, headers: transientHeaders },
    );
  }

  if (accessToken && !isJwtExpiredOrExpiringSoon(accessToken, 0)) {
    const expSeconds = readJwtExpirationSeconds(accessToken);
    return NextResponse.json(
      {
        authenticated: true,
        refreshed: false,
        expiresAt: expSeconds ? expSeconds * 1000 : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json(
    { authenticated: false, reason: "session_expired" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
  if (accessToken || refreshToken) {
    clearAuthCookiesFromStore(response.cookies);
  }
  return response;
}
