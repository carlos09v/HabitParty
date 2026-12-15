import { cacheLife, cacheTag } from "next/cache";
import { getServerAuthToken, serverApi } from "@/api/server";
import { DEFAULT_HISTORY_PAGE_SIZE } from "@/constants/history";
import type { PageTransactionHistoryResponseDTO } from "@/types/history";
import {
  type NormalizedHistoryQuery,
  normalizeHistoryQuery,
  serializeHistorySearchParams,
} from "@/utils/historyUtils";

export interface GetHistoryParams {
  tab?: string;
  period?: string;
  from?: string;
  to?: string;
  search?: string;
  direction?: string;
  sort?: string;
  rewardType?: string;
  rewardCategory?: string;
  includeOperational?: boolean;
  tag?: string;
  eventType?: string;
  status?: string;
  visibility?: string;
  page?: number;
  size?: number;
}

export interface HistoryDataResult {
  data: PageTransactionHistoryResponseDTO;
  error: boolean;
}

/**
 * Consulta cacheada no escopo privado (`privateShort`).
 * Lança exceção em caso de erro de rede/HTTP para impedir que falhas transitórias sejam cacheadas.
 */
async function fetchHistoryDataCached(
  normalized: NormalizedHistoryQuery,
): Promise<PageTransactionHistoryResponseDTO> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("transactions");

  const backendParams = serializeHistorySearchParams(normalized, {
    forBackend: true,
  });

  const pageIndex = Math.max(0, normalized.page - 1);
  const pageSize = normalized.size;

  const tab = backendParams.get("tab") ?? undefined;
  const period = backendParams.get("period") ?? undefined;
  const from = backendParams.get("from") ?? undefined;
  const to = backendParams.get("to") ?? undefined;
  const search = backendParams.get("search") ?? undefined;
  const direction = backendParams.get("direction") ?? undefined;
  const sort = backendParams.get("sort") ?? undefined;
  const rewardType = backendParams.get("rewardType") ?? undefined;
  const rewardCategory = backendParams.get("rewardCategory") ?? undefined;
  const tag = backendParams.get("tag") ?? undefined;
  const eventType = backendParams.get("eventType") ?? undefined;
  const status = backendParams.get("status") ?? undefined;
  const visibility = backendParams.get("visibility") ?? undefined;
  const includeOperational =
    backendParams.get("includeOperational") === "true" ? true : undefined;

  const queryParams = {
    page: pageIndex,
    size: pageSize,
    ...(tab ? { tab } : {}),
    ...(period ? { period } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(search ? { search } : {}),
    ...(direction ? { direction } : {}),
    ...(sort ? { sort } : {}),
    ...(rewardType ? { rewardType } : {}),
    ...(rewardCategory ? { rewardCategory } : {}),
    ...(tag ? { tag } : {}),
    ...(eventType ? { eventType } : {}),
    ...(status ? { status } : {}),
    ...(visibility ? { visibility } : {}),
    ...(includeOperational ? { includeOperational } : {}),
  } as Record<string, string | number | boolean | undefined>;

  const { data, error } = await serverApi.GET("/transactions", {
    params: {
      query: queryParams,
    },
  });

  if (error || !data) {
    throw new Error("HISTORY_FETCH_FAILED");
  }

  return data as PageTransactionHistoryResponseDTO;
}

function toNormalizedQuery(
  params?: NormalizedHistoryQuery | GetHistoryParams,
  alreadyNormalized = false,
): NormalizedHistoryQuery {
  if (alreadyNormalized && params) {
    return params as NormalizedHistoryQuery;
  }
  return normalizeHistoryQuery({
    tab: params?.tab,
    period: params?.period,
    from: params?.from,
    to: params?.to,
    search: params?.search,
    direction: params?.direction,
    sort: params?.sort,
    rewardType: params?.rewardType,
    rewardCategory: params?.rewardCategory,
    includeOperational: params?.includeOperational ? "true" : undefined,
    tag: params?.tag,
    eventType: params?.eventType,
    status: params?.status,
    visibility: params?.visibility,
    page: params?.page !== undefined ? String(params.page) : undefined,
    size: params?.size !== undefined ? String(params.size) : undefined,
  });
}

/**
 * Consulta o histórico paginado de transações do usuário diretamente no servidor,
 * retornando erro explícito sem poluir o cache privado em caso de falha.
 */
export async function getHistoryData(
  params?: NormalizedHistoryQuery | GetHistoryParams,
  options?: { alreadyNormalized?: boolean },
): Promise<HistoryDataResult> {
  const normalized = toNormalizedQuery(params, options?.alreadyNormalized);
  const pageIndex = Math.max(0, normalized.page - 1);
  const pageSize = normalized.size ?? DEFAULT_HISTORY_PAGE_SIZE;

  const token = await getServerAuthToken();
  if (!token) {
    return {
      error: true,
      data: {
        content: [],
        totalElements: 0,
        totalPages: 1,
        size: pageSize,
        number: pageIndex,
      },
    };
  }

  try {
    const data = await fetchHistoryDataCached(normalized);
    return { data, error: false };
  } catch (err) {
    console.error("[historyService:getHistoryData]", err);
    return {
      error: true,
      data: {
        content: [],
        totalElements: 0,
        totalPages: 1,
        size: pageSize,
        number: pageIndex,
      },
    };
  }
}
