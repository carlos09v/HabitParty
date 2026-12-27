import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import createClient, { type Middleware } from "openapi-fetch";
import { cache } from "react";
import type { PaymentConfirmResponse } from "@/actions/paymentActions";
import type {
  AdminOverviewDTO,
  AdminUserDetailDTO,
  AdminUsersPageResponse,
  FocusRewardRecalculationResponseDTO,
} from "@/types/admin";
import type {
  PageTransactionHistoryResponseDTO,
  ReverseTransactionResponseDTO,
  UpdateTransactionNoteResponseDTO,
} from "@/types/history";
import type {
  InventoryItemResponseDTO,
  InventoryPastPageResponseDTO,
} from "@/types/inventory";
import type {
  CheckoutRequestDTO,
  CheckoutResponseDTO,
  FoundersQuotaDTO,
} from "@/types/payment";
import type {
  RewardQueueItemDTO,
  RewardResponseDTO,
  UpdateRewardGroupDTO,
} from "@/types/reward";
import type {
  AchievementItemResponseDTO,
  ProfileHighlightResponseDTO,
  UpdateProfileHighlightsRequestDTO,
  UpdateShowcaseProfileRequestDTO,
  UserShowcaseResponseDTO,
} from "@/types/showcase";
import type {
  FriendsOverviewData,
  PublicUserShowcaseData,
  RespondFriendRequestResponse,
  SearchSocialUserItem,
  SendFriendRequestResponse,
  SocialNotificationsFeed,
  UpdatePrivacySettingsPayload,
  UserRetrospectiveData,
} from "@/types/social";
import type { UserResponseDTO } from "@/types/user";
import { buildSessionExpiredSignInUrl } from "@/utils/authRedirect";
import { getLocaleMode } from "@/utils/cookies";
import { clearAuthCookies, setAuthCookies } from "./authCookies";
import {
  ACCESS_COOKIE_NAME,
  extractForwardIpHeaders,
  isJwtExpiredOrExpiringSoon,
  REFRESH_COOKIE_NAME,
  type RefreshForwardHeaders,
  requestDedupedTokenRefresh,
  SERVER_REFRESH_BUFFER_SECONDS,
} from "./jwtUtils";
import type { paths } from "./schema";

export type ExtendedApiPaths = Omit<
  paths,
  | "/users/password"
  | "/transactions"
  | "/rewards"
  | "/rewards/{rewardId}"
  | "/inventory"
  | "/inventory/{itemId}/consume"
  | "/inventory/{itemId}/use-now"
> & {
  "/users/password": {
    patch: {
      requestBody: {
        content: {
          "application/json": {
            currentPassword: string;
            newPassword: string;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": {
              accessToken?: string;
              refreshToken?: string;
            };
          };
        };
        204: {
          content?: never;
        };
      };
    };
  };
  "/users/theme": {
    patch: {
      requestBody: {
        content: {
          "application/json": {
            theme: string;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserResponseDTO;
          };
        };
      };
    };
  };
  "/users/ui-style": {
    patch: {
      requestBody: {
        content: {
          "application/json": {
            uiStyle: "CLEAN" | "COLORFUL";
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserResponseDTO;
          };
        };
      };
    };
  };
  "/showcase/me": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": UserShowcaseResponseDTO;
          };
        };
      };
    };
  };
  "/showcase/highlights": {
    put: {
      requestBody: {
        content: {
          "application/json": UpdateProfileHighlightsRequestDTO;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": ProfileHighlightResponseDTO[];
          };
        };
      };
    };
  };
  "/showcase/profile": {
    patch: {
      requestBody: {
        content: {
          "application/json": UpdateShowcaseProfileRequestDTO;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": Record<string, unknown>;
          };
        };
      };
    };
  };
  "/showcase/achievements/unseen": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": AchievementItemResponseDTO[];
          };
        };
      };
    };
  };
  "/showcase/achievements/seen": {
    post: {
      responses: {
        200: {
          content?: never;
        };
        204: {
          content?: never;
        };
      };
    };
  };
  "/showcase/artifacts/seen": {
    post: {
      responses: {
        200: {
          content?: never;
        };
        204: {
          content?: never;
        };
      };
    };
  };
  "/showcase/users/{username}": {
    get: {
      parameters: {
        path: {
          username: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": PublicUserShowcaseData;
          };
        };
      };
    };
  };
  "/showcase/me/retrospective": {
    get: {
      parameters: {
        query?: {
          year?: number;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserRetrospectiveData;
          };
        };
      };
    };
  };
  "/showcase/users/{username}/retrospective": {
    get: {
      parameters: {
        path: {
          username: string;
        };
        query?: {
          year?: number;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserRetrospectiveData;
          };
        };
      };
    };
  };
  "/users/me/friend-code/regenerate": {
    post: {
      responses: {
        200: {
          content: {
            "application/json": UserResponseDTO;
          };
        };
      };
    };
  };
  "/users/me/privacy": {
    patch: {
      requestBody: {
        content: {
          "application/json": UpdatePrivacySettingsPayload;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserResponseDTO;
          };
        };
      };
    };
  };
  "/friends": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": FriendsOverviewData;
          };
        };
      };
    };
  };
  "/friends/search": {
    get: {
      parameters: {
        query: {
          q: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": SearchSocialUserItem[];
          };
        };
      };
    };
  };
  "/friends/requests": {
    post: {
      requestBody: {
        content: {
          "application/json": {
            username?: string;
            friendCode?: string;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": SendFriendRequestResponse;
          };
        };
        201: {
          content: {
            "application/json": SendFriendRequestResponse;
          };
        };
      };
    };
  };
  "/friends/requests/{friendshipId}": {
    patch: {
      parameters: {
        path: {
          friendshipId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            accept: boolean;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RespondFriendRequestResponse;
          };
        };
      };
    };
  };
  "/friends/{friendshipId}": {
    delete: {
      parameters: {
        path: {
          friendshipId: string;
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/friends/block/{userId}": {
    post: {
      parameters: {
        path: {
          userId: string;
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/friends/notifications": {
    get: {
      parameters: {
        query?: {
          limit?: number;
          unseenOnly?: boolean;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": SocialNotificationsFeed;
          };
        };
      };
    };
  };
  "/friends/notifications/seen": {
    post: {
      requestBody?: {
        content: {
          "application/json": {
            notificationId?: string;
          };
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/api/v1/payments/founders-quota": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": FoundersQuotaDTO;
          };
        };
      };
    };
  };
  "/api/v1/payments/checkout": {
    post: {
      requestBody: {
        content: {
          "application/json": CheckoutRequestDTO;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": CheckoutResponseDTO;
          };
        };
      };
    };
  };
  "/api/v1/payments/portal": {
    post: {
      responses: {
        200: {
          content: {
            "application/json": { portalUrl: string };
          };
        };
      };
    };
  };
  "/api/v1/payments/confirm": {
    post: {
      requestBody: {
        content: {
          "application/json": { sessionId: string };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": PaymentConfirmResponse;
          };
        };
      };
    };
  };
  "/api/v1/admin/overview": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": AdminOverviewDTO;
          };
        };
      };
    };
  };
  "/api/v1/admin/users": {
    get: {
      parameters: {
        query?: {
          search?: string;
          filter?: string;
          page?: number;
          size?: number;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": AdminUsersPageResponse;
          };
        };
      };
    };
  };
  "/api/v1/admin/users/{userId}": {
    get: {
      parameters: {
        path: {
          userId: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": AdminUserDetailDTO;
          };
        };
      };
    };
  };
  "/api/v1/admin/users/{userId}/role": {
    patch: {
      parameters: {
        path: {
          userId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            role: "USER" | "ADMIN";
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UserResponseDTO;
          };
        };
      };
    };
  };
  "/api/v1/admin/focus/recalculate-rewards": {
    post: {
      parameters: {
        query?: {
          dryRun?: boolean;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": FocusRewardRecalculationResponseDTO;
          };
        };
      };
    };
  };
  "/rewards/group": {
    put: {
      requestBody: {
        content: {
          "application/json": UpdateRewardGroupDTO;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RewardResponseDTO[];
          };
        };
      };
    };
    delete: {
      parameters: {
        query: {
          ids: string;
          deleteHistory?: boolean;
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/rewards/group/has-history": {
    get: {
      parameters: {
        query: {
          ids: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": {
              hasHistory?: boolean;
            };
          };
        };
      };
    };
  };
  "/transactions": {
    get: Omit<paths["/transactions"]["get"], "responses"> & {
      responses: {
        200: {
          content: {
            "application/json": PageTransactionHistoryResponseDTO;
          };
        };
      };
    };
  };
  "/transactions/{id}/reverse": {
    post: {
      parameters: {
        path: {
          id: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": ReverseTransactionResponseDTO;
          };
        };
      };
    };
  };
  "/transactions/{id}/note": {
    patch: {
      parameters: {
        path: {
          id: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            note?: string | null;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": UpdateTransactionNoteResponseDTO;
          };
        };
      };
    };
  };
  "/rewards": {
    get: Omit<paths["/rewards"]["get"], "responses"> & {
      responses: {
        200: {
          content: {
            "application/json": RewardResponseDTO[];
          };
        };
      };
    };
    post: Omit<paths["/rewards"]["post"], "responses"> & {
      responses: {
        201: {
          content: {
            "application/json": RewardResponseDTO;
          };
        };
      };
    };
  };
  "/rewards/{rewardId}": {
    put: Omit<paths["/rewards/{rewardId}"]["put"], "responses"> & {
      responses: {
        200: {
          content: {
            "application/json": RewardResponseDTO;
          };
        };
      };
    };
  };
  "/rewards/{rewardId}/goal": {
    put: {
      parameters: {
        path: {
          rewardId: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RewardResponseDTO;
          };
        };
      };
    };
  };
  "/rewards/goal": {
    delete: {
      responses: {
        204: {
          content: never;
        };
      };
    };
  };
  "/rewards/{rewardId}/queue": {
    get: {
      parameters: {
        path: {
          rewardId: string;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RewardQueueItemDTO[];
          };
        };
      };
    };
    post: {
      parameters: {
        path: {
          rewardId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            title: string;
            url?: string | null;
            trackTime?: boolean;
          };
        };
      };
      responses: {
        201: {
          content: {
            "application/json": RewardQueueItemDTO;
          };
        };
      };
    };
  };
  "/rewards/{rewardId}/queue/batch": {
    post: {
      parameters: {
        path: {
          rewardId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            items: Array<{
              title: string;
              url?: string | null;
              trackTime?: boolean;
            }>;
          };
        };
      };
      responses: {
        201: {
          content: {
            "application/json": RewardQueueItemDTO[];
          };
        };
      };
    };
  };
  "/rewards/queue/{queueItemId}": {
    patch: {
      parameters: {
        path: {
          queueItemId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            title?: string;
            url?: string | null;
            completed?: boolean;
            trackTime?: boolean;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RewardQueueItemDTO;
          };
        };
      };
    };
    delete: {
      parameters: {
        path: {
          queueItemId: string;
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/rewards/{rewardId}/queue/reorder": {
    put: {
      parameters: {
        path: {
          rewardId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            orderedIds: string[];
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": RewardQueueItemDTO[];
          };
        };
      };
    };
  };
  "/rewards/{rewardId}/queue/completed": {
    delete: {
      parameters: {
        path: {
          rewardId: string;
        };
        query?: {
          keepTracked?: boolean;
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/inventory/past": {
    get: {
      parameters: {
        query?: {
          status?: "ALL" | "CONSUMED" | "DISCARDED";
          search?: string;
          page?: number;
          size?: number;
        };
      };
      responses: {
        200: {
          content: {
            "application/json": InventoryPastPageResponseDTO;
          };
        };
      };
    };
  };
  "/inventory": {
    get: Omit<paths["/inventory"]["get"], "responses"> & {
      responses: {
        200: {
          content: {
            "application/json": InventoryItemResponseDTO[];
          };
        };
      };
    };
  };
  "/inventory/{itemId}/consume": {
    post: {
      parameters: {
        path: {
          itemId: string;
        };
      };
      requestBody?: {
        content: {
          "application/json": {
            queueItemId?: string | null;
            clearQueueItem?: boolean;
            markQueueItemCompleted?: boolean;
            customNote?: string | null;
          };
        };
      };
      responses: {
        204: {
          content?: never;
        };
      };
    };
  };
  "/inventory/{itemId}/use-now": {
    post: Omit<paths["/inventory/{itemId}/use-now"]["post"], "requestBody"> & {
      requestBody?: {
        content: {
          "application/json": {
            queueItemId?: string | null;
            clearQueueItem?: boolean;
            markQueueItemCompleted?: boolean;
            customNote?: string | null;
          };
        };
      };
    };
  };
  "/inventory/{itemId}/queue-selection": {
    patch: {
      parameters: {
        path: {
          itemId: string;
        };
      };
      requestBody: {
        content: {
          "application/json": {
            queueItemId: string | null;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": InventoryItemResponseDTO;
          };
        };
      };
    };
  };
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const RETRYABLE_SAFE_STATUSES = new Set([502, 503, 504]);
const SAFE_FETCH_RETRY_DELAYS_MS = [200, 500];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getSafeRequestPathname(input: RequestInfo | URL): string {
  try {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    return new URL(rawUrl).pathname;
  } catch {
    return "unknown";
  }
}

/**
 * Wrapper de `fetch` com retry curto exclusivamente para métodos seguros/idempotentes (`GET`/`HEAD`)
 * diante de falhas transitórias de gateway (`502`/`503`/`504`) ou queda de socket (`ECONNRESET`),
 * registrando o status/erro real nos logs do servidor antes de propagar.
 */
const resilientServerFetch: typeof fetch = async (input, init) => {
  const method = (
    init?.method ?? (input instanceof Request ? input.method : "GET")
  ).toUpperCase();
  const isSafeIdempotent = method === "GET" || method === "HEAD";

  if (!isSafeIdempotent) {
    return globalThis.fetch(input, init);
  }

  const totalAttempts = SAFE_FETCH_RETRY_DELAYS_MS.length + 1;
  let lastError: unknown;

  for (let attempt = 0; attempt < totalAttempts; attempt++) {
    const attemptInput = input instanceof Request ? input.clone() : input;
    try {
      const response = await globalThis.fetch(attemptInput, init);
      if (
        !RETRYABLE_SAFE_STATUSES.has(response.status) ||
        attempt === totalAttempts - 1
      ) {
        if (response.status >= 500) {
          console.error(
            `[serverApi] ${method} ${getSafeRequestPathname(input)} -> HTTP ${response.status}`,
          );
        }
        return response;
      }

      console.warn(
        `[serverApi:retry] ${method} ${getSafeRequestPathname(input)} -> HTTP ${response.status} (tentativa ${attempt + 1}/${totalAttempts})`,
      );
      await response.body?.cancel().catch(() => {});
    } catch (err) {
      lastError = err;
      const isAborted =
        (input instanceof Request && input.signal?.aborted) ||
        Boolean(init?.signal?.aborted);
      if (isAborted) {
        throw err;
      }
      if (attempt === totalAttempts - 1) {
        console.error(
          `[serverApi] ${method} ${getSafeRequestPathname(input)} erro de rede:`,
          err instanceof Error ? err.message : String(err),
        );
        throw err;
      }
      console.warn(
        `[serverApi:retry] ${method} ${getSafeRequestPathname(input)} erro de rede (tentativa ${attempt + 1}/${totalAttempts}):`,
        err instanceof Error ? err.message : String(err),
      );
    }

    await sleep(SAFE_FETCH_RETRY_DELAYS_MS[attempt] ?? 300);
  }

  throw lastError;
};

/**
 * Erro tipado para respostas HTTP 401 (sessão expirada/revogada) provenientes da API.
 * Usado por serviços com `"use cache: private"` para impedir o cacheamento de falhas de autenticação
 * e permitir redirecionamento seguro para `/signIn?sessionExpired=1`.
 */
export class UnauthorizedApiError extends Error {
  readonly status = 401;

  constructor(message = "API_UNAUTHORIZED") {
    super(message);
    this.name = "UnauthorizedApiError";
  }
}

export function isUnauthorizedApiError(
  err: unknown,
): err is UnauthorizedApiError {
  return (
    err instanceof UnauthorizedApiError ||
    (typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name?: unknown }).name === "UnauthorizedApiError")
  );
}

const readForwardIpHeaders = cache(async (): Promise<RefreshForwardHeaders> => {
  try {
    const incomingHeaders = await headers();
    return extractForwardIpHeaders(incomingHeaders);
  } catch {
    return {};
  }
});

export type ServerRefreshOutcome =
  | { status: "refreshed"; accessToken: string; refreshToken: string | null }
  | { status: "invalid" }
  | { status: "transient" };

/**
 * Força a renovação do access token via `/auth/refresh` (deduplicada entre chamadas concorrentes).
 * Deve ser chamada EXCLUSIVAMENTE em contextos mutáveis (Server Actions e Route Handlers),
 * onde `Set-Cookie` pode ser persistido com segurança para o navegador.
 */
export async function refreshServerAccessTokenWithStatus(): Promise<ServerRefreshOutcome> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!refreshToken) {
    return { status: "invalid" };
  }

  const forwardHeaders = await readForwardIpHeaders();
  const result = await requestDedupedTokenRefresh(
    refreshToken,
    API_BASE_URL,
    forwardHeaders,
  );

  if (result.status !== "refreshed") {
    if (result.status === "invalid") {
      try {
        await clearAuthCookies();
      } catch {
        // Ignora caso chamado em contexto somente-leitura
      }
    }
    return { status: result.status };
  }

  try {
    await setAuthCookies(result.tokens.accessToken, result.tokens.refreshToken);
  } catch (err) {
    console.error(
      "[serverApi:refreshServerAccessToken] Falha ao persistir cookies rotacionados:",
      err,
    );
  }

  return {
    status: "refreshed",
    accessToken: result.tokens.accessToken,
    refreshToken: result.tokens.refreshToken,
  };
}

/**
 * Wrapper simplificado de `refreshServerAccessTokenWithStatus()` que retorna apenas o novo JWT ou `null`.
 */
export async function refreshServerAccessToken(): Promise<string | null> {
  const outcome = await refreshServerAccessTokenWithStatus();
  return outcome.status === "refreshed" ? outcome.accessToken : null;
}

/**
 * Lê o access token atual em modo SOMENTE-LEITURA (seguro para Server Components e `"use cache: private"`).
 * Nunca rotaciona o refresh token em Server Components (onde `cookies().set()` não é permitido e
 * causaria revogação do token antigo no backend sem entrega do novo cookie ao navegador).
 * A renovação proativa de páginas SSR é responsabilidade exclusiva do `proxy.ts`.
 */
export const getServerAuthToken = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  if (!token || isJwtExpiredOrExpiringSoon(token, 0)) {
    return null;
  }
  return token;
});

/**
 * Obtém ou renova proativamente o access token em contextos mutáveis (Server Actions e Route Handlers),
 * persistindo os cookies rotacionados no navegador.
 */
export async function getMutableServerAuthToken(options?: {
  redirectOnInvalid?: boolean;
}): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  if (
    token &&
    !isJwtExpiredOrExpiringSoon(token, SERVER_REFRESH_BUFFER_SECONDS)
  ) {
    return token;
  }

  const refreshOutcome = await refreshServerAccessTokenWithStatus();
  if (refreshOutcome.status === "refreshed") {
    return refreshOutcome.accessToken;
  }

  if (refreshOutcome.status === "transient") {
    if (token && !isJwtExpiredOrExpiringSoon(token, 0)) {
      return token;
    }
    throw new Error("AUTH_REFRESH_TRANSIENT_FAILURE");
  }

  if (options?.redirectOnInvalid) {
    redirect(buildSessionExpiredSignInUrl());
  }
  return null;
}

async function attachCommonForwardHeaders(targetHeaders: Headers) {
  try {
    const locale = await getLocaleMode();
    if (!targetHeaders.has("Accept-Language")) {
      targetHeaders.set("Accept-Language", locale);
    }

    const { cfConnectingIp, xForwardedFor, xRealIp } =
      await readForwardIpHeaders();

    if (cfConnectingIp && !targetHeaders.has("CF-Connecting-IP")) {
      targetHeaders.set("CF-Connecting-IP", cfConnectingIp);
    }
    if (xForwardedFor && !targetHeaders.has("X-Forwarded-For")) {
      targetHeaders.set("X-Forwarded-For", xForwardedFor);
    }
    if (xRealIp && !targetHeaders.has("X-Real-IP")) {
      targetHeaders.set("X-Real-IP", xRealIp);
    }
  } catch {
    // Ignora caso headers() seja chamado fora de um contexto de request HTTP
  }
}

/**
 * Middleware SOMENTE-LEITURA para Server Components e serviços `"use cache: private"`.
 */
const serverAuthMiddleware: Middleware = {
  async onRequest({ request }) {
    if (!request.headers.has("Authorization")) {
      const token = await getServerAuthToken();
      if (token) {
        request.headers.set("Authorization", `Bearer ${token}`);
      }
    }

    await attachCommonForwardHeaders(request.headers);
    return request;
  },
};

function createMutableAuthMiddleware(options: {
  redirectOnInvalid: boolean;
}): Middleware {
  return {
    async onRequest({ request }) {
      if (!request.headers.has("Authorization")) {
        const token = await getMutableServerAuthToken({
          redirectOnInvalid: options.redirectOnInvalid,
        });
        if (token) {
          request.headers.set("Authorization", `Bearer ${token}`);
        }
      }

      await attachCommonForwardHeaders(request.headers);
      return request;
    },
  };
}

/**
 * Wrapper de `fetch` para contextos mutáveis (Server Actions e Route Handlers) com retry único
 * em HTTP 401 via refresh token (clonando o Request antes do primeiro envio para preservar o body).
 */
function createMutableAuthFetch(options: {
  redirectOnInvalid: boolean;
}): typeof fetch {
  return async (input, init) => {
    const retryClone = input instanceof Request ? input.clone() : null;
    let response = await resilientServerFetch(input, init);

    if (response.status !== 401) {
      return response;
    }

    await response.body?.cancel().catch(() => {});
    const refreshOutcome = await refreshServerAccessTokenWithStatus();

    if (refreshOutcome.status === "refreshed") {
      if (retryClone) {
        retryClone.headers.set(
          "Authorization",
          `Bearer ${refreshOutcome.accessToken}`,
        );
        response = await resilientServerFetch(retryClone);
      } else {
        const retryHeaders = new Headers(init?.headers);
        retryHeaders.set(
          "Authorization",
          `Bearer ${refreshOutcome.accessToken}`,
        );
        response = await resilientServerFetch(input, {
          ...init,
          headers: retryHeaders,
        });
      }

      if (response.status === 401) {
        await response.body?.cancel().catch(() => {});
        try {
          await clearAuthCookies();
        } catch {
          // Ignora fora de contexto mutável
        }
        if (options.redirectOnInvalid) {
          redirect(buildSessionExpiredSignInUrl());
        }
      }
      return response;
    }

    if (refreshOutcome.status === "transient") {
      throw new Error("AUTH_REFRESH_TRANSIENT_FAILURE");
    }

    if (options.redirectOnInvalid) {
      redirect(buildSessionExpiredSignInUrl());
    }

    return new Response(
      JSON.stringify({
        error: "Sessão expirada. Faça login novamente.",
        code: "SESSION_EXPIRED",
      }),
      {
        status: 401,
        headers: { "Content-Type": "application/json;charset=UTF-8" },
      },
    );
  };
}

/**
 * Constrói os cabeçalhos padrão de forwarding (Authorization, Accept-Language e IPs do cliente)
 * para chamadas diretas ao backend em Route Handlers e Server Actions multipart/streaming.
 */
export async function buildServerForwardHeaders(options?: {
  allowRefresh?: boolean;
  redirectOnInvalid?: boolean;
}): Promise<Headers> {
  const out = new Headers();
  const token = options?.allowRefresh
    ? await getMutableServerAuthToken({
        redirectOnInvalid: options.redirectOnInvalid,
      })
    : await getServerAuthToken();
  if (token) {
    out.set("Authorization", `Bearer ${token}`);
  }

  await attachCommonForwardHeaders(out);
  return out;
}

export type MutableAuthFetchResult =
  | { status: "ok"; response: Response }
  | { status: "invalid" }
  | { status: "transient" };

/**
 * Executa um `fetch` autenticado para o backend em contextos mutáveis (Server Actions multipart
 * ou Route Handlers streaming) com renovação proativa e retry único em HTTP 401 via refresh token.
 */
export async function fetchWithMutableAuthRetry(
  url: string,
  init: Omit<RequestInit, "headers"> & { headers?: HeadersInit },
  options: { redirectOnInvalid: boolean },
): Promise<MutableAuthFetchResult> {
  let forwardHeaders: Headers;
  try {
    forwardHeaders = await buildServerForwardHeaders({
      allowRefresh: true,
      redirectOnInvalid: options.redirectOnInvalid,
    });
  } catch (err) {
    if (
      err instanceof Error &&
      err.message === "AUTH_REFRESH_TRANSIENT_FAILURE"
    ) {
      return { status: "transient" };
    }
    throw err;
  }

  if (!forwardHeaders.has("Authorization")) {
    if (options.redirectOnInvalid) {
      redirect(buildSessionExpiredSignInUrl());
    }
    return { status: "invalid" };
  }

  if (init.headers) {
    const extra = new Headers(init.headers);
    extra.forEach((value, key) => {
      forwardHeaders.set(key, value);
    });
  }

  let response = await fetch(url, {
    ...init,
    headers: forwardHeaders,
  });

  if (response.status === 401) {
    await response.body?.cancel().catch(() => {});
    const refreshOutcome = await refreshServerAccessTokenWithStatus();
    if (refreshOutcome.status === "refreshed") {
      forwardHeaders.set(
        "Authorization",
        `Bearer ${refreshOutcome.accessToken}`,
      );
      response = await fetch(url, {
        ...init,
        headers: forwardHeaders,
      });
    } else if (refreshOutcome.status === "transient") {
      return { status: "transient" };
    } else {
      if (options.redirectOnInvalid) {
        redirect(buildSessionExpiredSignInUrl());
      }
      return { status: "invalid" };
    }
  }

  if (response.status === 401) {
    await response.body?.cancel().catch(() => {});
    if (options.redirectOnInvalid) {
      try {
        await clearAuthCookies();
      } catch {
        // Ignora fora de contexto mutável
      }
      redirect(buildSessionExpiredSignInUrl());
    }
    return { status: "invalid" };
  }

  return { status: "ok", response };
}

export { API_BASE_URL };

/**
 * Cliente HTTP tipado SOMENTE-LEITURA para Server Components e serviços `"use cache: private"`.
 * Nunca rotaciona o refresh token em contextos onde cookies não podem ser gravados.
 */
export const serverApi = createClient<ExtendedApiPaths>({
  baseUrl: API_BASE_URL,
  fetch: resilientServerFetch,
});

serverApi.use(serverAuthMiddleware);

/**
 * Cliente HTTP tipado para Server Actions autenticadas: renova proativamente o token (60s),
 * retenta 1x em HTTP 401 e redireciona suavemente para `/signIn?error=session_expired` se a sessão morreu.
 */
export const actionApi = createClient<ExtendedApiPaths>({
  baseUrl: API_BASE_URL,
  fetch: createMutableAuthFetch({ redirectOnInvalid: true }),
});

actionApi.use(createMutableAuthMiddleware({ redirectOnInvalid: true }));

/**
 * Cliente HTTP tipado para Route Handlers (`/api/*`): renova proativamente o token (60s),
 * retenta 1x em HTTP 401 e limpa cookies devolvendo HTTP 401 caso a sessão tenha expirado.
 */
export const routeServerApi = createClient<ExtendedApiPaths>({
  baseUrl: API_BASE_URL,
  fetch: createMutableAuthFetch({ redirectOnInvalid: false }),
});

routeServerApi.use(createMutableAuthMiddleware({ redirectOnInvalid: false }));

/**
 * Cliente HTTP tipado para endpoints públicos sem acesso a `cookies()` ou `headers()`,
 * seguro para uso dentro de escopos `"use cache"` e pré-renderização estática.
 */
export const publicServerApi = createClient<ExtendedApiPaths>({
  baseUrl: API_BASE_URL,
  fetch: resilientServerFetch,
});

export default serverApi;
