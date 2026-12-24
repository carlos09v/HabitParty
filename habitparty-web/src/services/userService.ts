import { cacheLife, cacheTag } from "next/cache";
import type { components } from "@/api/schema";
import {
  getServerAuthToken,
  serverApi,
  UnauthorizedApiError,
} from "@/api/server";
import type { UserResponseDTO } from "@/types/user";

type UserLayoutSummaryResponseDTO =
  components["schemas"]["UserLayoutSummaryResponseDTO"];

async function fetchCurrentUserCached(): Promise<UserResponseDTO> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("user");

  const { data: user, error, response } = await serverApi.GET("/users/me");

  if (response?.status === 401) {
    throw new UnauthorizedApiError("CURRENT_USER_UNAUTHORIZED");
  }

  if (error || !user) {
    throw new Error("CURRENT_USER_FETCH_FAILED");
  }

  return user;
}

/**
 * Carrega os dados do usuário autenticado de forma estrita (propaga 401 via `UnauthorizedApiError`
 * e falhas transitórias) para permitir redirecionamento de sessão revogada sem deslogar em erros 5xx.
 */
export async function getCurrentUserStrict(): Promise<UserResponseDTO> {
  const token = await getServerAuthToken();
  if (!token) {
    throw new UnauthorizedApiError("CURRENT_USER_MISSING_TOKEN");
  }

  return fetchCurrentUserCached();
}

/**
 * Carrega os dados do usuário autenticado com cache privado no Client Router Cache (3 min, `privateShort`)
 * e invalidação imediata via `updateTag("user")` nas Server Actions.
 * Nunca armazena falhas transitórias ou `null` no cache privado.
 */
export async function getCurrentUser(): Promise<UserResponseDTO | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchCurrentUserCached();
  } catch (err) {
    console.error("[UserService:getCurrentUser]", err);
    return null;
  }
}

async function fetchUserLayoutSummaryCached(): Promise<UserLayoutSummaryResponseDTO> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("transactions");
  cacheTag("focus-records");
  cacheTag("tasks");
  cacheTag("dashboard-tasks");

  const { data, error, response } = await serverApi.GET(
    "/users/me/layout-summary",
  );
  if (response?.status === 401) {
    throw new UnauthorizedApiError("USER_LAYOUT_SUMMARY_UNAUTHORIZED");
  }
  if (error || !data) {
    throw new Error("USER_LAYOUT_SUMMARY_FETCH_FAILED");
  }

  return data;
}

/**
 * Carrega apenas o último carimbo de conclusão de tarefa para o `AppLayout`,
 * evitando buscar o extrato completo (100 transações) em todas as páginas.
 * Nunca armazena falhas transitórias no cache privado.
 */
export async function getUserLayoutSummary(): Promise<UserLayoutSummaryResponseDTO | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchUserLayoutSummaryCached();
  } catch (err) {
    console.error("[UserService:getUserLayoutSummary]", err);
    return null;
  }
}
