import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE_NAME,
  applyAuthCookiesToStore,
  clearAuthCookiesFromStore,
  extractForwardIpHeaders,
  isJwtExpiredOrExpiringSoon,
  ONBOARDING_PENDING_COOKIE_NAME,
  PROXY_REFRESH_BUFFER_SECONDS,
  REFRESH_COOKIE_NAME,
  type RefreshedTokenPair,
  requestDedupedTokenRefresh,
  type TokenRefreshResult,
} from "@/api/jwtUtils";
import {
  detectLocaleFromAcceptLanguage,
  isValidLocale,
  LOCALE_COOKIE_NAME,
} from "@/i18n/config";
import { buildSessionExpiredSignInUrl } from "@/utils/authRedirect";

const AUTH_ROUTES = [
  "/signIn",
  "/signUp",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/auth/callback",
];
const THEME_SCOPE_HEADER = "x-habitparty-theme-scope";
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

type ThemeScope = "default" | "app";

function buildCookieHeaderWithUpdates(
  request: NextRequest,
  updates: Record<string, string | null>,
): string {
  const cookieMap = new Map<string, string>();
  for (const cookie of request.cookies.getAll()) {
    cookieMap.set(cookie.name, cookie.value);
  }
  for (const [name, value] of Object.entries(updates)) {
    if (value === null) {
      cookieMap.delete(name);
    } else {
      cookieMap.set(name, value);
    }
  }
  return Array.from(cookieMap.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

function createNextWithScope(
  request: NextRequest,
  themeScope: ThemeScope,
  refreshedHeaders: Headers | null,
  refreshedTokens: RefreshedTokenPair | null,
  shouldClearAuthCookies = false,
): NextResponse {
  const headers = refreshedHeaders
    ? new Headers(refreshedHeaders)
    : new Headers(request.headers);
  headers.set(THEME_SCOPE_HEADER, themeScope);

  const response = NextResponse.next({
    request: { headers },
  });

  if (shouldClearAuthCookies) {
    clearAuthCookiesFromStore(response.cookies);
  } else if (refreshedTokens) {
    applyAuthCookiesToStore(response.cookies, refreshedTokens);
  }

  return attachLocaleCookieIfMissing(request, response);
}

function resolveRequestLocale(request: NextRequest): "en" | "pt-BR" {
  const existingLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  if (isValidLocale(existingLocale)) {
    return existingLocale;
  }
  return detectLocaleFromAcceptLanguage(request.headers.get("accept-language"));
}

function attachLocaleCookieIfMissing(
  request: NextRequest,
  response: NextResponse,
): NextResponse {
  const existingLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  if (!isValidLocale(existingLocale)) {
    const detected = detectLocaleFromAcceptLanguage(
      request.headers.get("accept-language"),
    );
    response.cookies.set(LOCALE_COOKIE_NAME, detected, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365, // 1 ano
      sameSite: "lax",
    });
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rotas públicas estáticas (/en e /pt-BR) passam direto sem silent refresh
  if (pathname === "/en" || pathname === "/pt-BR") {
    return NextResponse.next();
  }

  const isCallbackRoute = pathname.startsWith("/auth/callback");
  const isResetPasswordRoute = pathname.startsWith("/reset-password");
  const isVerifyEmailRoute = pathname.startsWith("/verify-email");
  const isForgotPasswordRoute = pathname.startsWith("/forgot-password");
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
  const isRootRoute = pathname === "/";
  const isPrefetchRequest =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch" ||
    (request.headers.get("sec-purpose")?.includes("prefetch") ?? false);
  const isServerAction =
    request.method === "POST" && request.headers.has("next-action");

  // 1. Lendo os cookies de autenticação
  const rawAccessToken = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
  let token = rawAccessToken;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  let refreshedHeaders: Headers | null = null;
  let refreshedTokens: RefreshedTokenPair | null = null;
  let shouldClearDeadCookies = false;
  let refreshStatus: TokenRefreshResult["status"] | null = null;

  const isSessionExpiredSignIn =
    pathname.startsWith("/signIn") &&
    (request.nextUrl.searchParams.get("sessionExpired") === "1" ||
      request.nextUrl.searchParams.get("error") === "session_expired");

  const isTokenStrictlyExpired = token
    ? isJwtExpiredOrExpiringSoon(token, 0)
    : false;
  const isTokenExpiringSoon = token
    ? isJwtExpiredOrExpiringSoon(token, PROXY_REFRESH_BUFFER_SECONDS)
    : true;

  const skipRefreshForAuthFlow =
    isCallbackRoute ||
    isResetPasswordRoute ||
    isVerifyEmailRoute ||
    isForgotPasswordRoute;

  if (isSessionExpiredSignIn) {
    token = undefined;
    shouldClearDeadCookies = Boolean(rawAccessToken || refreshToken);
  } else if (isPrefetchRequest) {
    // Nunca dispara rotação de refresh token em prefetches de fundo (evita tempestades de refresh
    // e perda de cookie em prefetches abortados). Se o JWT expirou em rota privada, devolve 204
    // para que o Router Cache não armazene redirect e a navegação real renove a sessão no clique.
    if (isTokenStrictlyExpired) {
      token = undefined;
    }
    if (!token && !isAuthRoute && !isRootRoute) {
      return new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    }
  } else if (skipRefreshForAuthFlow) {
    if (isTokenStrictlyExpired) {
      token = undefined;
    }
  } else {
    // 2. Silent Refresh proativo (antes ou após expiração do JWT), encaminhando IP real do cliente
    if (refreshToken && (!token || isTokenExpiringSoon)) {
      const result = await requestDedupedTokenRefresh(
        refreshToken,
        API_BASE_URL,
        extractForwardIpHeaders(request.headers),
      );
      refreshStatus = result.status;

      if (result.status === "refreshed") {
        token = result.tokens.accessToken;
        refreshedTokens = result.tokens;

        const cookieUpdates: Record<string, string | null> = {
          [ACCESS_COOKIE_NAME]: result.tokens.accessToken,
        };
        if (result.tokens.refreshToken) {
          cookieUpdates[REFRESH_COOKIE_NAME] = result.tokens.refreshToken;
        }

        // Atualiza os headers da requisição interna para que os Server Components e Server Actions
        // já recebam ambos os cookies atualizados nesta mesma requisição
        const requestHeaders = new Headers(request.headers);
        requestHeaders.set(
          "cookie",
          buildCookieHeaderWithUpdates(request, cookieUpdates),
        );
        refreshedHeaders = requestHeaders;
      } else if (result.status === "invalid") {
        // Sessão efetivamente revogada/expirada (400/401): limpa cookies mortos mesmo quando
        // habitparty_token já tiver sumido do navegador após 29min
        token = undefined;
        shouldClearDeadCookies = true;
        const requestHeaders = new Headers(request.headers);
        requestHeaders.set(
          "cookie",
          buildCookieHeaderWithUpdates(request, {
            [ACCESS_COOKIE_NAME]: null,
            [REFRESH_COOKIE_NAME]: null,
          }),
        );
        refreshedHeaders = requestHeaders;
      } else if (isTokenStrictlyExpired) {
        // Falha transitória (429/5xx/rede): preserva cookies para recuperação assim que a API voltar
        token = undefined;
      }
    } else if (isTokenStrictlyExpired) {
      token = undefined;
      shouldClearDeadCookies = true;
    }
  }

  // 3. Usuário autenticado acessando tela de login/cadastro ou a raiz -> vai pro Dashboard
  // Exceção: Permite acesso a /reset-password, /verify-email, /auth/callback e /signIn?sessionExpired=1
  if (
    token &&
    ((isAuthRoute &&
      !isCallbackRoute &&
      !isResetPasswordRoute &&
      !isVerifyEmailRoute &&
      !isSessionExpiredSignIn) ||
      isRootRoute)
  ) {
    const isOnboardingPending =
      request.cookies.get(ONBOARDING_PENDING_COOKIE_NAME)?.value === "1" &&
      !request.cookies.get("activeWorkspaceId")?.value;
    const redirectResponse = NextResponse.redirect(
      new URL(isOnboardingPending ? "/firstStep" : "/dashboard", request.url),
    );

    if (refreshedTokens) {
      applyAuthCookiesToStore(redirectResponse.cookies, refreshedTokens);
    }
    return attachLocaleCookieIfMissing(request, redirectResponse);
  }

  // 4. Visitante não autenticado acessando a raiz `/` -> redireciona para `/{locale}` estático
  if (isRootRoute) {
    const targetLocale = resolveRequestLocale(request);
    const localeUrl = new URL(
      `/${targetLocale}${request.nextUrl.search}`,
      request.url,
    );
    const response = NextResponse.redirect(localeUrl);
    if (shouldClearDeadCookies) {
      clearAuthCookiesFromStore(response.cookies);
    }
    return attachLocaleCookieIfMissing(request, response);
  }

  // 5. Visitante acessando telas de login/cadastro -> permite visualização com tema padrão
  if (isAuthRoute) {
    return createNextWithScope(
      request,
      "default",
      refreshedHeaders,
      refreshedTokens,
      shouldClearDeadCookies,
    );
  }

  // 6. Proteção das rotas privadas (incluindo /firstStep): se não tiver token válido
  if (!token) {
    // Em Server Action com falha transitória do backend (429/5xx/rede), deixa seguir sem apagar
    // cookies para que a action retorne erro de comunicação amigável em vez de deslogar o usuário
    if (isServerAction && refreshStatus === "transient") {
      return createNextWithScope(request, "app", refreshedHeaders, null, false);
    }

    const returnPath = `${pathname}${request.nextUrl.search}`;
    const hadPreviousSession = Boolean(refreshToken || shouldClearDeadCookies);
    const signInPath = hadPreviousSession
      ? buildSessionExpiredSignInUrl(returnPath)
      : pathname !== "/dashboard"
        ? `/signIn?returnTo=${encodeURIComponent(returnPath)}`
        : "/signIn";

    // Em Server Actions (POST com Next-Action), um HTTP 307 quebra o protocolo RSC do Next.js
    // ("An unexpected response was received from the server"). Usar `x-action-redirect` instrui
    // o cliente do Next.js a redirecionar suavemente para /signIn sem acionar o Error Boundary.
    if (isServerAction) {
      const actionRedirectResponse = new NextResponse(null, {
        status: 200,
        headers: {
          "x-action-redirect": `${signInPath};replace`,
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      });
      if (shouldClearDeadCookies) {
        clearAuthCookiesFromStore(actionRedirectResponse.cookies);
      }
      return attachLocaleCookieIfMissing(request, actionRedirectResponse);
    }

    const signInUrl = new URL(signInPath, request.url);
    const redirectResponse = NextResponse.redirect(signInUrl);
    if (shouldClearDeadCookies) {
      clearAuthCookiesFromStore(redirectResponse.cookies);
    }
    return attachLocaleCookieIfMissing(request, redirectResponse);
  }

  return createNextWithScope(request, "app", refreshedHeaders, refreshedTokens);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.json|sitemap.xml|robots.txt|en$|pt-BR$|assets|.*\\.svg|.*\\.png).*)",
  ],
};
