import { cacheLife, cacheTag } from "next/cache";
import { getServerAuthToken, serverApi } from "@/api/server";
import { ADMIN_DEFAULT_PAGE_SIZE } from "@/constants/admin";
import type { AdminOverviewDTO, AdminUsersPageResponse } from "@/types/admin";

async function fetchAdminOverviewCached(): Promise<AdminOverviewDTO> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("admin-overview");

  const { data, error } = await serverApi.GET("/api/v1/admin/overview");
  if (error || !data) {
    throw new Error("ADMIN_OVERVIEW_FETCH_FAILED");
  }
  return data;
}

/**
 * Obtém as métricas gerais do sistema (Resend, Usuários, Banco) com cache privado (`privateShort`, 3 min com invalidação imediata via `updateTag`).
 * Nunca armazena falhas transitórias ou sessões não autenticadas no cache privado.
 */
export async function getAdminOverview(): Promise<AdminOverviewDTO | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchAdminOverviewCached();
  } catch (err) {
    console.error("[AdminService:getAdminOverview]", err);
    return null;
  }
}

export interface GetAdminUsersParams {
  search?: string;
  filter?: string;
  page?: number;
  size?: number;
}

async function fetchAdminUsersCached(
  search: string,
  filter: string,
  page: number,
  size: number,
): Promise<AdminUsersPageResponse> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("admin-users");

  const { data, error } = await serverApi.GET("/api/v1/admin/users", {
    params: {
      query: {
        search,
        filter,
        page,
        size,
      },
    },
  });
  if (error || !data) {
    throw new Error("ADMIN_USERS_FETCH_FAILED");
  }
  return data;
}

/**
 * Lista usuários paginados com métricas de e-mail e armazenamento via cache privado (`privateShort`, 3 min com invalidação imediata via `updateTag`).
 * Nunca armazena falhas transitórias ou sessões não autenticadas no cache privado.
 */
export async function getAdminUsers({
  search = "",
  filter = "ALL",
  page = 0,
  size = ADMIN_DEFAULT_PAGE_SIZE,
}: GetAdminUsersParams = {}): Promise<AdminUsersPageResponse | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchAdminUsersCached(search.trim(), filter, page, size);
  } catch (err) {
    console.error("[AdminService:getAdminUsers]", err);
    return null;
  }
}
