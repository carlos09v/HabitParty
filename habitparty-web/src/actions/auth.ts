"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { invalidateSessionCacheTags } from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { clearAuthCookies, setAuthCookies } from "@/api/authCookies";
import {
  clearAuthCookiesFromStore,
  evictDedupedRefreshToken,
  ONBOARDING_PENDING_COOKIE_NAME,
  parseRetryAfterMs,
  REFRESH_COOKIE_NAME,
} from "@/api/jwtUtils";
import { actionApi, getServerAuthToken, serverApi } from "@/api/server";
import {
  DARK_THEME_ID,
  DEFAULT_POLARITY,
  DEFAULT_THEME_ID,
  getThemePolarity,
  isValidThemeId,
} from "@/constants/themes";
import type { CreateUserDTO, UserResponseDTO } from "@/types/user";
import {
  BOARD_LAYOUT_MAP_COOKIE_NAME,
  VIEW_MODE_MAP_COOKIE_NAME,
} from "@/utils/boardPreferences";
import { VISIBLE_COLUMNS_MAP_COOKIE_NAME } from "@/utils/columnVisibility";
import { isValidIanaTimeZone, TIMEZONE_COOKIE } from "@/utils/date";
import {
  clearCustomThemeCookies,
  clearUiStyleCookie,
  PREFERENCE_COOKIE_OPTIONS,
  writeThemePreferenceCookies,
  writeUiStylePreferenceCookie,
} from "@/utils/themeCookies";

function resolveRateLimitError(
  response: Response | undefined,
  t: Awaited<ReturnType<typeof getTranslations<"auth.errors">>>,
): string | null {
  if (response?.status !== 429) {
    return null;
  }
  const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"));
  if (retryAfterMs !== null) {
    const wait =
      retryAfterMs >= 60_000
        ? t("waitMinutes", { count: Math.ceil(retryAfterMs / 60_000) })
        : t("waitSeconds", { count: Math.ceil(retryAfterMs / 1000) });
    return t("rateLimitedWithWait", { wait });
  }
  return t("rateLimited");
}

/**
 * Persiste o fuso horário IANA do usuário no cookie de sessão.
 */
async function setTimezoneCookieIfValid(timezone?: string | null) {
  if (!isValidIanaTimeZone(timezone)) return;
  const cookieStore = await cookies();
  cookieStore.set(TIMEZONE_COOKIE, timezone, PREFERENCE_COOKIE_OPTIONS);
}

/**
 * Sincroniza os cookies visuais de tema a partir do perfil retornado pelo backend.
 */
async function setThemeCookiesFromUser(user?: UserResponseDTO) {
  if (!user) return;
  const cookieStore = await cookies();
  const applied = writeThemePreferenceCookies(cookieStore, user.theme, {
    isPremium: Boolean(user.isPremium),
    resetOppositePolarity: true,
  });

  if (!applied) {
    clearCustomThemeCookies(cookieStore);
  }

  writeUiStylePreferenceCookie(cookieStore, user.uiStyle);
}

function shouldApplyPreSignupDarkTheme(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  user: UserResponseDTO,
): boolean {
  const hasExplicitTheme = Boolean(cookieStore.get("theme")?.value);
  const rawSitePolarity = cookieStore.get("sitePolarity")?.value;
  return Boolean(
    !hasExplicitTheme &&
      rawSitePolarity === "dark" &&
      (!user.theme || user.theme === DEFAULT_THEME_ID),
  );
}

async function resolvePreSignupDarkThemeIfSelected(
  accessToken: string,
  user: UserResponseDTO,
): Promise<UserResponseDTO> {
  const cookieStore = await cookies();
  if (!shouldApplyPreSignupDarkTheme(cookieStore, user)) {
    return user;
  }

  try {
    const res = await serverApi.PUT("/users", {
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { theme: DARK_THEME_ID },
      cache: "no-store",
    });
    if (!res.error && res.data) {
      return res.data as UserResponseDTO;
    }
  } catch {
    // Fallback silencioso: preserva a escolha escura pré-cadastro ao menos localmente
  }

  return { ...user, theme: DARK_THEME_ID };
}

/**
 * Finaliza a configuração de uma sessão autenticada (validação opcional do perfil em /users/me,
 * cookies de token, sincronização de fuso horário e tema, checagem opcional de workspaces
 * e invalidação de cache).
 */
async function finalizeAuthenticatedSession(
  accessToken: string,
  refreshToken: string,
  options?: {
    checkWorkspaces?: boolean;
    initialIsNewUser?: boolean;
    calledFromRouteHandler?: boolean;
    requireVerifiedUser?: boolean;
    browserTimezone?: string;
  },
): Promise<{ verified: boolean; isNewUser: boolean }> {
  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
  };

  let isNewUser = Boolean(options?.initialIsNewUser);
  let meData: UserResponseDTO | undefined;
  let userVerified = false;
  const validBrowserTimezone = isValidIanaTimeZone(options?.browserTimezone)
    ? options.browserTimezone.trim()
    : undefined;

  try {
    const shouldFetchWorkspaces = options?.checkWorkspaces && !isNewUser;
    const [wsResult, meResult] = await Promise.all([
      shouldFetchWorkspaces
        ? serverApi.GET("/workspaces", {
            headers: authHeaders,
            cache: "no-store",
          })
        : Promise.resolve(null),
      serverApi.GET("/users/me", {
        headers: authHeaders,
        cache: "no-store",
      }),
    ]);

    if (wsResult?.data) {
      isNewUser = Array.isArray(wsResult.data) && wsResult.data.length === 0;
    }

    const candidateUser = meResult.data as UserResponseDTO | undefined;
    if (!meResult.error && meResult.response?.ok && candidateUser?.id) {
      meData = candidateUser;
      userVerified = true;
    }
  } catch {
    userVerified = false;
  }

  if (options?.requireVerifiedUser && !userVerified) {
    await clearAuthCookies();
    return { verified: false, isNewUser: false };
  }

  await setAuthCookies(accessToken, refreshToken);
  const cookieStore = await cookies();
  if (isNewUser) {
    cookieStore.set(
      ONBOARDING_PENDING_COOKIE_NAME,
      "1",
      PREFERENCE_COOKIE_OPTIONS,
    );
    cookieStore.delete("activeWorkspaceId");
  } else {
    cookieStore.delete(ONBOARDING_PENDING_COOKIE_NAME);
  }

  if (meData) {
    const needsTimezoneSync = Boolean(
      validBrowserTimezone &&
        (isNewUser || !meData.timezone) &&
        meData.timezone !== validBrowserTimezone,
    );
    const needsPreSignupDarkTheme =
      isNewUser && shouldApplyPreSignupDarkTheme(cookieStore, meData);

    if (needsTimezoneSync || needsPreSignupDarkTheme) {
      try {
        const updateRes = await serverApi.PUT("/users", {
          headers: authHeaders,
          body: {
            ...(needsTimezoneSync ? { timezone: validBrowserTimezone } : {}),
            ...(needsPreSignupDarkTheme ? { theme: DARK_THEME_ID } : {}),
          },
          cache: "no-store",
        });
        if (!updateRes.error && updateRes.data) {
          meData = updateRes.data as UserResponseDTO;
        } else if (needsPreSignupDarkTheme) {
          meData = { ...meData, theme: DARK_THEME_ID };
        }
      } catch {
        if (needsPreSignupDarkTheme) {
          meData = { ...meData, theme: DARK_THEME_ID };
        }
      }
    }

    try {
      await Promise.all([
        setTimezoneCookieIfValid(meData.timezone || validBrowserTimezone),
        setThemeCookiesFromUser(meData),
      ]);
    } catch {
      // Fallback silencioso caso o fuso ou tema sejam sincronizados posteriormente no cliente
    }
  } else if (validBrowserTimezone) {
    try {
      await setTimezoneCookieIfValid(validBrowserTimezone);
    } catch {
      // Fallback silencioso
    }
  }

  if (!options?.calledFromRouteHandler) {
    invalidateSessionCacheTags();
  }
  return { verified: userVerified, isNewUser };
}

/**
 * Realiza autenticação do usuário e grava a sessão.
 */
export async function signIn(
  formData: FormData,
): Promise<ActionState<{ isNewUser: boolean }>> {
  const t = await getTranslations("auth.errors");
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();
  const turnstileToken = formData.get("turnstileToken")?.toString().trim();

  if (!email || !password) {
    return {
      success: false,
      error: t("missingCredentials"),
    };
  }

  try {
    const customHeaders: Record<string, string> = {};
    if (turnstileToken) {
      customHeaders["X-Turnstile-Token"] = turnstileToken;
    }

    const { data, error, response } = await serverApi.POST("/auth/login", {
      body: { email, password },
      headers: customHeaders,
    });

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (error || !data?.accessToken || !data?.refreshToken) {
      return {
        success: false,
        error: getErrorMessage(error, t("invalidCredentials")),
      };
    }

    const { isNewUser } = await finalizeAuthenticatedSession(
      data.accessToken,
      data.refreshToken,
      { checkWorkspaces: true },
    );

    return { success: true, data: { isNewUser } };
  } catch (err) {
    console.error("[AuthAction:SignIn]", err);
    return {
      success: false,
      error: t("connectionError"),
    };
  }
}

/**
 * Cadastra um novo usuário e utiliza a sessão emitida na mesma requisição para iniciar o onboarding.
 */
export async function signUpAction(
  payload: CreateUserDTO,
  botProtection?: { honeypot?: string; turnstileToken?: string },
): Promise<ActionState<{ user: UserResponseDTO; autoSignedIn: boolean }>> {
  const t = await getTranslations("auth.errors");

  if (botProtection?.honeypot) {
    return {
      success: false,
      error: t("botDetected"),
    };
  }

  try {
    const customHeaders: Record<string, string> = {};
    if (botProtection?.turnstileToken) {
      customHeaders["X-Turnstile-Token"] = botProtection.turnstileToken;
    }

    const {
      data: createdPayload,
      error: createError,
      response,
    } = await serverApi.POST("/users", {
      body: payload,
      headers: customHeaders,
    });

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (createError || !createdPayload) {
      return {
        success: false,
        error: getErrorMessage(createError, t("signUpFailed")),
      };
    }

    const rawResponse = createdPayload as {
      user?: UserResponseDTO;
      accessToken?: string;
      refreshToken?: string;
    } & Partial<UserResponseDTO>;

    const newUser = (rawResponse.user ?? rawResponse) as UserResponseDTO;
    let accessToken = rawResponse.accessToken;
    let refreshToken = rawResponse.refreshToken;

    // Fallback para instâncias legadas da API que ainda não retornem tokens em POST /users
    // (evita chamada extra fadada a 403 quando Turnstile já foi exigido e consumido no cadastro)
    if ((!accessToken || !refreshToken) && !botProtection?.turnstileToken) {
      const { data: authData } = await serverApi.POST("/auth/login", {
        body: { email: payload.email, password: payload.password },
      });
      accessToken = authData?.accessToken;
      refreshToken = authData?.refreshToken;
    }

    const autoSignedIn = Boolean(accessToken && refreshToken);
    if (accessToken && refreshToken) {
      await setAuthCookies(accessToken, refreshToken);
      const effectiveUser = await resolvePreSignupDarkThemeIfSelected(
        accessToken,
        newUser,
      );
      const cookieStore = await cookies();
      cookieStore.set(
        ONBOARDING_PENDING_COOKIE_NAME,
        "1",
        PREFERENCE_COOKIE_OPTIONS,
      );
      cookieStore.delete("activeWorkspaceId");
      cookieStore.delete(VISIBLE_COLUMNS_MAP_COOKIE_NAME);
      cookieStore.delete(VIEW_MODE_MAP_COOKIE_NAME);
      cookieStore.delete(BOARD_LAYOUT_MAP_COOKIE_NAME);
      await setThemeCookiesFromUser(effectiveUser);
    }

    const userTimezone = newUser.timezone || payload.timezone;
    await setTimezoneCookieIfValid(userTimezone);
    invalidateSessionCacheTags();

    return {
      success: true,
      data: {
        user: newUser,
        autoSignedIn,
      },
    };
  } catch (err) {
    console.error("[AuthAction:SignUp]", err);
    return {
      success: false,
      error: t("signUpConnectionError"),
    };
  }
}

/**
 * Encerra a sessão atual, revoga o refresh token no servidor e redireciona para a tela de login.
 */
export async function signOut() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  let token: string | null = null;
  try {
    token = await getServerAuthToken();
  } catch {
    token = null;
  }

  // Evicta imediatamente o refresh token do cache de deduplicação para evitar que
  // requisições atrasadas ou de outras abas regravem cookies após o logout.
  await evictDedupedRefreshToken(refreshToken);

  if (refreshToken) {
    try {
      await serverApi.POST("/auth/logout", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: { refreshToken },
      });
    } catch (err) {
      console.error(
        "[AuthAction:SignOut] Erro ao revogar sessão no servidor:",
        err,
      );
    }
  }

  const rawTheme = cookieStore.get("theme")?.value;
  let decodedTheme: string | undefined;
  if (rawTheme) {
    try {
      decodedTheme = decodeURIComponent(rawTheme);
    } catch {
      decodedTheme = rawTheme;
    }
  }
  const rawSitePolarity = cookieStore.get("sitePolarity")?.value;
  const polarityOnSignOut = isValidThemeId(decodedTheme)
    ? getThemePolarity(decodedTheme)
    : rawSitePolarity === "light" || rawSitePolarity === "dark"
      ? rawSitePolarity
      : DEFAULT_POLARITY;

  cookieStore.set("sitePolarity", polarityOnSignOut, PREFERENCE_COOKIE_OPTIONS);
  clearCustomThemeCookies(cookieStore);
  clearUiStyleCookie(cookieStore);
  clearAuthCookiesFromStore(cookieStore);
  cookieStore.delete(TIMEZONE_COOKIE);
  cookieStore.delete("activeWorkspaceId");
  cookieStore.delete(VISIBLE_COLUMNS_MAP_COOKIE_NAME);
  cookieStore.delete(VIEW_MODE_MAP_COOKIE_NAME);
  cookieStore.delete(BOARD_LAYOUT_MAP_COOKIE_NAME);
  invalidateSessionCacheTags();
  redirect("/signIn");
}

/**
 * Solicita redefinição de senha via e-mail.
 */
export async function requestPasswordReset(
  email: string,
  turnstileToken?: string,
): Promise<ActionState<void>> {
  const t = await getTranslations("auth.errors");
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    return {
      success: false,
      error: t("emailRequired"),
    };
  }

  try {
    const customHeaders: Record<string, string> = {};
    if (turnstileToken?.trim()) {
      customHeaders["X-Turnstile-Token"] = turnstileToken.trim();
    }

    const { error, response } = await serverApi.POST("/auth/forgot-password", {
      body: { email: cleanEmail },
      headers: customHeaders,
    });

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("resetRequestFailed")),
      };
    }

    return { success: true, data: undefined };
  } catch (err) {
    console.error("[AuthAction:RequestPasswordReset]", err);
    return {
      success: false,
      error: t("resetRequestConnectionError"),
    };
  }
}

/**
 * Redefine a senha do usuário utilizando o token de recuperação.
 */
export async function resetPassword(payload: {
  token: string;
  password: string;
}): Promise<ActionState<void>> {
  const t = await getTranslations("auth.errors");
  const { token, password } = payload;
  if (!token || !password) {
    return {
      success: false,
      error: t("missingTokenOrPassword"),
    };
  }

  try {
    const { error, response } = await serverApi.POST("/auth/reset-password", {
      body: { token, password },
    });

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("invalidOrExpiredToken")),
      };
    }

    const cookieStore = await cookies();
    await evictDedupedRefreshToken(cookieStore.get(REFRESH_COOKIE_NAME)?.value);
    clearAuthCookiesFromStore(cookieStore);
    invalidateSessionCacheTags();

    return { success: true, data: undefined };
  } catch (err) {
    console.error("[AuthAction:ResetPassword]", err);
    return {
      success: false,
      error: t("resetPasswordConnectionError"),
    };
  }
}

/**
 * Salva os tokens recebidos de um fluxo de login externo (Google OAuth).
 */
export async function completeOAuthLogin(
  accessToken: string,
  refreshToken: string,
  browserTimezone?: string,
  options?: { calledFromRouteHandler?: boolean },
): Promise<ActionState<{ isNewUser: boolean }>> {
  const t = await getTranslations("auth.errors");
  const cleanAccessToken = accessToken?.trim();
  const cleanRefreshToken = refreshToken?.trim();

  if (!cleanAccessToken || !cleanRefreshToken) {
    await clearAuthCookies();
    return { success: false, error: t("invalidOAuthTokens") };
  }

  const { verified, isNewUser } = await finalizeAuthenticatedSession(
    cleanAccessToken,
    cleanRefreshToken,
    {
      checkWorkspaces: true,
      calledFromRouteHandler: options?.calledFromRouteHandler,
      requireVerifiedUser: true,
      browserTimezone,
    },
  );

  if (!verified) {
    return { success: false, error: t("invalidOAuthTokens") };
  }

  return { success: true, data: { isNewUser } };
}

/**
 * Troca o código de autorização do Google pelos tokens JWT da aplicação.
 */
export async function exchangeGoogleCode(
  code: string,
  browserTimezone?: string,
  options?: { calledFromRouteHandler?: boolean },
): Promise<ActionState<{ isNewUser: boolean }>> {
  const t = await getTranslations("auth.errors");

  if (!code) {
    return { success: false, error: t("missingAuthCode") };
  }

  try {
    const validTimezone = isValidIanaTimeZone(browserTimezone)
      ? browserTimezone.trim()
      : undefined;

    const { data, error, response } = await serverApi.POST("/auth/google", {
      body: {
        code,
        ...(validTimezone ? { timezone: validTimezone } : {}),
      },
      cache: "no-store",
    });

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    const authResponse = data as
      | { accessToken?: string; refreshToken?: string; isNewUser?: boolean }
      | undefined;

    if (error || !authResponse?.accessToken || !authResponse?.refreshToken) {
      return {
        success: false,
        error: getErrorMessage(error, t("googleAuthFailed")),
      };
    }

    const { isNewUser } = await finalizeAuthenticatedSession(
      authResponse.accessToken,
      authResponse.refreshToken,
      {
        checkWorkspaces: true,
        initialIsNewUser: Boolean(authResponse.isNewUser),
        calledFromRouteHandler: options?.calledFromRouteHandler,
        browserTimezone: validTimezone,
      },
    );

    return {
      success: true,
      data: { isNewUser },
    };
  } catch (err) {
    console.error("[AuthAction:ExchangeGoogleCode]", err);
    return {
      success: false,
      error: t("googleConnectionError"),
    };
  }
}

/**
 * Confirma o e-mail do usuário através do token enviado por e-mail.
 * Pode ser chamada como Server Action ou diretamente na renderização SSR (com skipCacheUpdate = true).
 */
export async function verifyEmailAction(
  token: string,
  options?: { skipCacheUpdate?: boolean },
): Promise<ActionState<{ verified: boolean }>> {
  const t = await getTranslations("auth.errors");
  const cleanToken = token?.trim();
  if (!cleanToken) {
    return {
      success: false,
      error: t("missingVerificationToken"),
    };
  }

  try {
    const { data, error, response } = await serverApi.POST(
      "/auth/verify-email",
      {
        body: { token: cleanToken },
        cache: "no-store",
      },
    );

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (error || !data?.verified) {
      return {
        success: false,
        error: getErrorMessage(error, t("invalidVerificationLink")),
      };
    }

    if (!options?.skipCacheUpdate) {
      updateTag("user");
    }
    return {
      success: true,
      data: { verified: Boolean(data.verified) },
    };
  } catch (err) {
    console.error("[AuthAction:VerifyEmail]", err);
    return {
      success: false,
      error: t("verifyEmailConnectionError"),
    };
  }
}

/**
 * Invalida a tag de cache do usuário e redireciona para o Dashboard após confirmação de e-mail via SSR.
 */
export async function redirectAfterEmailVerificationAction(): Promise<void> {
  updateTag("user");
  redirect("/dashboard");
}

/**
 * Reenvia o e-mail de verificação para o usuário autenticado.
 */
export async function resendVerificationEmailAction(): Promise<
  ActionState<void>
> {
  const t = await getTranslations("auth.errors");

  try {
    const { error, response } = await actionApi.POST(
      "/auth/resend-verification",
      {
        cache: "no-store",
      },
    );

    const rateLimitError = resolveRateLimitError(response, t);
    if (rateLimitError) {
      return { success: false, error: rateLimitError };
    }

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("resendVerificationFailed")),
      };
    }

    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[AuthAction:ResendVerification]", err);
    return {
      success: false,
      error: t("resendVerificationConnectionError"),
    };
  }
}
