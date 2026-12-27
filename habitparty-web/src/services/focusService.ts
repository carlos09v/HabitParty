import { cacheLife, cacheTag } from "next/cache";
import { getServerAuthToken, serverApi } from "@/api/server";
import { getRequestLocale } from "@/i18n/request";
import { getRawInventoryItems } from "@/services/inventoryService";
import type {
  FocusActivity,
  FocusActivityResponseDTO,
  FocusableTaskItem,
  FocusColumnOption,
  FocusRecord,
  FocusRecordResponseDTO,
  FocusRecordsScope,
  FocusSummaryData,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import {
  type FocusRecordsPageResult,
  mapFocusActivities,
  mapFocusRecords,
  normalizeFocusRecordsPage,
  normalizeFocusSummary,
} from "@/utils/focusMapper";

export type { FocusRecordsPageResult };

export const INITIAL_FOCUS_RECORDS_PAGE_SIZE = 20;

export interface FocusCriticalPageData {
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  allInventoryItems: InventoryItemResponseDTO[];
  focusableTasks: FocusableTaskItem[];
  columnOptions: FocusColumnOption[];
}

export interface FocusFilteredActivityInitialPage {
  activityId: string;
  records: FocusRecord[];
  currentPage: number;
  hasMore: boolean;
  totalElements: number;
}

export interface FocusScopedInitialPage {
  scope: Exclude<FocusRecordsScope, "ALL">;
  records: FocusRecord[];
  currentPage: number;
  hasMore: boolean;
  totalElements: number;
}

export interface FocusQueueItemInitialPage {
  queueItemId: string;
  records: FocusRecord[];
  currentPage: number;
  hasMore: boolean;
  totalElements: number;
}

export interface FocusInitialHistoryBundle {
  initialSummary: FocusSummaryData | null;
  initialSummaryActivityId: string | null;
  initialRecords: FocusRecord[];
  initialFilteredActivityPage?: FocusFilteredActivityInitialPage | null;
  initialScopedPage?: FocusScopedInitialPage | null;
  initialQueueItemPage?: FocusQueueItemInitialPage | null;
  totalRecordsCount: number;
  hasMoreRecords: boolean;
  initialLoadedRecordsPage: number;
  initialRecordsPageSize: number;
}

async function fetchRawFocusActivitiesCached(): Promise<
  FocusActivityResponseDTO[]
> {
  "use cache: private";
  cacheLife("catalog");
  cacheTag("focus-activities");

  const { data, error } = await serverApi.GET("/focus-activities");

  if (error || !data) {
    throw new Error("FOCUS_ACTIVITIES_FETCH_FAILED");
  }

  return data;
}

/**
 * Busca a lista bruta de atividades de foco do usuário.
 * Cacheada no Client Router Cache do navegador por 5 minutos (`catalog`).
 * Nunca armazena falhas transitórias ou sessões não autenticadas no cache privado.
 */
export async function getRawFocusActivities(): Promise<
  FocusActivityResponseDTO[]
> {
  const token = await getServerAuthToken();
  if (!token) {
    return [];
  }

  try {
    return await fetchRawFocusActivitiesCached();
  } catch (err) {
    console.error("[FocusService:getRawFocusActivities]", err);
    return [];
  }
}

/**
 * Carrega atividades cadastradas e itens da mochila com status IN_FOCUS.
 * Reutiliza `getRawInventoryItems()` (deduplicado com o layout `(main)`) e filtra
 * em memória os itens em foco, evitando uma chamada HTTP separada.
 */
export async function getFocusActivitiesAndItems(): Promise<{
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  allInventoryItems: InventoryItemResponseDTO[];
}> {
  const [rawActivities, allInventoryItems, locale] = await Promise.all([
    getRawFocusActivities(),
    getRawInventoryItems(),
    getRequestLocale(),
  ]);

  const activities = mapFocusActivities(rawActivities, locale);
  const backpackItems: InventoryItemResponseDTO[] = allInventoryItems.filter(
    (item) => item.status === "IN_FOCUS",
  );

  return { activities, backpackItems, allInventoryItems };
}

async function fetchFocusSummaryCached(
  normalizedActivityId?: string,
): Promise<FocusSummaryData> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("focus-records");

  const { data, error } = await serverApi.GET("/focus-records/summary", {
    params: normalizedActivityId
      ? { query: { activityId: normalizedActivityId } }
      : undefined,
  });

  if (error || !data) {
    throw new Error("FOCUS_SUMMARY_FETCH_FAILED");
  }

  const normalized = normalizeFocusSummary(data);
  if (!normalized) {
    throw new Error("FOCUS_SUMMARY_NORMALIZE_FAILED");
  }

  return normalized;
}

/**
 * Busca o resumo agregado completo de métricas de foco diretamente no backend (`GET /focus-records/summary`),
 * eliminando o download de centenas de registros só para calcular totais, ofensiva e gráfico semanal.
 * Nunca armazena falhas transitórias ou `null` no cache privado.
 */
export async function fetchFocusSummary(
  activityId?: string | null,
): Promise<FocusSummaryData | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  const normalizedActivityId = activityId?.trim() || undefined;
  try {
    return await fetchFocusSummaryCached(normalizedActivityId);
  } catch (err) {
    console.error("[FocusService:fetchFocusSummary]", err);
    return null;
  }
}

async function fetchFocusRecordsPageStrict(
  page = 0,
  size = INITIAL_FOCUS_RECORDS_PAGE_SIZE,
  scope?: FocusRecordsScope,
  queueItemId?: string,
): Promise<FocusRecordsPageResult> {
  const safePage = Math.max(page, 0);
  const safeSize = Math.min(Math.max(size, 1), 100);
  const normalizedQueueItemId = queueItemId?.trim() || undefined;
  const { data: myRecordsPage, error } = await serverApi.GET(
    "/focus-records/me",
    {
      params: {
        query: {
          page: safePage,
          size: safeSize,
          ...(scope && scope !== "ALL" ? { scope } : {}),
          ...(normalizedQueueItemId
            ? { queueItemId: normalizedQueueItemId }
            : {}),
        },
      },
    },
  );

  if (error || !myRecordsPage?.content) {
    throw new Error("FOCUS_RECORDS_PAGE_FETCH_FAILED");
  }

  return normalizeFocusRecordsPage(myRecordsPage, safePage);
}

async function fetchFocusActivityRecordsPageCached(
  activityId: string,
  safePage: number,
): Promise<FocusRecordsPageResult> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("focus-records");

  const { data, error } = await serverApi.GET(
    "/focus-records/activity/{activityId}",
    {
      params: {
        path: { activityId },
        query: { page: safePage },
      },
    },
  );

  if (error || !data?.content) {
    throw new Error("FOCUS_ACTIVITY_RECORDS_PAGE_FETCH_FAILED");
  }

  return normalizeFocusRecordsPage(data, safePage);
}

async function fetchFocusActivityRecordsPage(
  activityId: string,
  page = 0,
): Promise<FocusRecordsPageResult | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchFocusActivityRecordsPageCached(
      activityId,
      Math.max(page, 0),
    );
  } catch (err) {
    console.error("[FocusService:fetchFocusActivityRecordsPage]", err);
    return null;
  }
}

async function fetchUserFocusRecordsPageCached(
  safePage: number,
  safeSize: number,
  scope?: FocusRecordsScope,
  queueItemId?: string,
): Promise<FocusRecordsPageResult> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("focus-records");

  return fetchFocusRecordsPageStrict(safePage, safeSize, scope, queueItemId);
}

/**
 * Busca uma página bruta de registros de foco do usuário com metadados de paginação (`privateShort`).
 * Nunca armazena falhas transitórias ou `null` no cache privado.
 */
export async function fetchUserFocusRecordsPage(
  page = 0,
  size = 100,
  scope?: FocusRecordsScope,
  queueItemId?: string,
): Promise<FocusRecordsPageResult | null> {
  const token = await getServerAuthToken();
  if (!token) {
    return null;
  }

  try {
    return await fetchUserFocusRecordsPageCached(
      Math.max(page, 0),
      Math.min(Math.max(size, 1), 100),
      scope,
      queueItemId,
    );
  } catch (err) {
    console.error("[FocusService:fetchUserFocusRecordsPage]", err);
    return null;
  }
}

/**
 * Busca os DTOs brutos de registros recentes de foco do usuário (atividades e tarefas)
 * delegando para a consulta cacheada de registros.
 */
export async function fetchRawUserFocusRecords(): Promise<
  FocusRecordResponseDTO[]
> {
  const firstPage = await fetchUserFocusRecordsPage(0, 100);
  return firstPage ? firstPage.records : [];
}

/**
 * Carrega os registros recentes de foco (atividades, tarefas e cupons) para visualização na sidebar.
 */
export async function getFocusInitialRecords(
  activities: FocusActivity[],
  prefetchedRawRecords?: FocusRecordResponseDTO[],
  inventoryItems: InventoryItemResponseDTO[] = [],
  timeZone?: string | null,
): Promise<FocusRecord[]> {
  const rawRecords =
    prefetchedRawRecords !== undefined
      ? prefetchedRawRecords
      : await fetchRawUserFocusRecords();
  const initialRecords = mapFocusRecords(
    rawRecords,
    activities,
    timeZone,
    inventoryItems,
  );

  // Ordena do mais recente para o mais antigo
  initialRecords.sort(
    (a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime(),
  );

  return initialRecords;
}

async function fetchFocusableTasksCached(): Promise<FocusableTaskItem[]> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag(
    "tasks",
    "kanban",
    "workspaces",
    "board_columns",
    "focus-activities",
    "user",
  );

  const { data, error } = await serverApi.GET("/tasks/focusable");
  if (error || !Array.isArray(data)) {
    throw new Error("FOCUSABLE_TASKS_FETCH_FAILED");
  }
  return data;
}

/**
 * Carrega as tarefas Diárias e Afazeres pendentes do usuário para vínculo rápido no Palco de Foco.
 * Respeita o limite de ambientes ativos no plano Free (somente-leitura não recebe novas sessões concluídas).
 * Nunca armazena falhas transitórias ou listas vazias por erro no cache privado.
 */
export async function getFocusableTasks(): Promise<FocusableTaskItem[]> {
  const token = await getServerAuthToken();
  if (!token) {
    return [];
  }

  try {
    return await fetchFocusableTasksCached();
  } catch (err) {
    console.error("[FocusService:getFocusableTasks]", err);
    return [];
  }
}

async function fetchUserBoardColumnOptionsCached(): Promise<
  FocusColumnOption[]
> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("board_columns", "workspaces", "focus-activities", "user");

  const { data, error } = await serverApi.GET("/board_columns/me");
  if (error || !Array.isArray(data)) {
    throw new Error("BOARD_COLUMN_OPTIONS_FETCH_FAILED");
  }
  return data;
}

/**
 * Carrega todas as colunas do usuário com metadados de vínculo e visibilidade no Modo Foco.
 */
export async function getUserBoardColumnOptions(): Promise<
  FocusColumnOption[]
> {
  const token = await getServerAuthToken();
  if (!token) {
    return [];
  }

  try {
    return await fetchUserBoardColumnOptionsCached();
  } catch (err) {
    console.error("[FocusService:getUserBoardColumnOptions]", err);
    return [];
  }
}

/**
 * Carrega os dados críticos imediatos para renderizar o Palco de Foco, Atividades e Mochila sem bloquear TTFB.
 */
export async function getFocusCriticalPageData(): Promise<FocusCriticalPageData> {
  const [
    { activities, backpackItems, allInventoryItems },
    focusableTasks,
    columnOptions,
  ] = await Promise.all([
    getFocusActivitiesAndItems(),
    getFocusableTasks(),
    getUserBoardColumnOptions(),
  ]);

  return {
    activities,
    backpackItems,
    allInventoryItems,
    focusableTasks,
    columnOptions,
  };
}

/**
 * Carrega o resumo agregado exato (`GET /focus-records/summary`) + apenas a 1ª página leve (20 registros)
 * para alimentar a sidebar direita e os indicadores do dia via streaming `<Suspense>`.
 */
export async function getFocusInitialHistoryBundle(
  activities: FocusActivity[],
  allInventoryItems: InventoryItemResponseDTO[],
  options?: {
    initialActivityId?: string | null;
    initialQueueItemId?: string | null;
    initialRecordsScope?: Exclude<FocusRecordsScope, "ALL">;
    initialSearchQuery?: string | null;
    timeZone?: string | null;
  },
): Promise<FocusInitialHistoryBundle> {
  const requestedActivityId = options?.initialActivityId?.trim() || null;
  const hasValidActivityFilter = Boolean(
    requestedActivityId &&
      activities.some((act) => act.id === requestedActivityId),
  );
  const effectiveActivityId = hasValidActivityFilter
    ? requestedActivityId
    : null;
  const effectiveQueueItemId = !effectiveActivityId
    ? options?.initialQueueItemId?.trim() || null
    : null;
  const effectiveScopedPrefetch =
    !effectiveActivityId &&
    !effectiveQueueItemId &&
    options?.initialRecordsScope
      ? options.initialRecordsScope
      : null;

  const [
    initialSummary,
    firstRecordsPage,
    filteredFirstPage,
    scopedFirstPage,
    queueItemFirstPage,
  ] = await Promise.all([
    fetchFocusSummary(effectiveActivityId),
    fetchUserFocusRecordsPage(0, INITIAL_FOCUS_RECORDS_PAGE_SIZE),
    effectiveActivityId
      ? fetchFocusActivityRecordsPage(effectiveActivityId, 0)
      : Promise.resolve(null),
    effectiveScopedPrefetch
      ? fetchUserFocusRecordsPage(
          0,
          INITIAL_FOCUS_RECORDS_PAGE_SIZE,
          effectiveScopedPrefetch,
        )
      : Promise.resolve(null),
    effectiveQueueItemId
      ? fetchUserFocusRecordsPage(
          0,
          INITIAL_FOCUS_RECORDS_PAGE_SIZE,
          "INVENTORY",
          effectiveQueueItemId,
        )
      : Promise.resolve(null),
  ]);

  const initialQueueItemPage: FocusQueueItemInitialPage | null =
    effectiveQueueItemId && queueItemFirstPage
      ? {
          queueItemId: effectiveQueueItemId,
          records: await getFocusInitialRecords(
            activities,
            queueItemFirstPage.records,
            allInventoryItems,
            options?.timeZone,
          ),
          currentPage: queueItemFirstPage.currentPage,
          hasMore: queueItemFirstPage.hasMore,
          totalElements: queueItemFirstPage.totalElements,
        }
      : null;

  let initialScopedPage: FocusScopedInitialPage | null = null;
  if (effectiveScopedPrefetch && scopedFirstPage) {
    const scopedRawRecords: FocusRecordResponseDTO[] = [
      ...scopedFirstPage.records,
    ];
    let lastPage = scopedFirstPage;
    if (options?.initialSearchQuery?.trim() && scopedFirstPage.hasMore) {
      const extraPageCount = Math.min(
        4,
        Math.max(0, scopedFirstPage.totalPages - 1),
      );
      if (extraPageCount > 0) {
        const extraPages = await Promise.all(
          Array.from({ length: extraPageCount }, (_, idx) =>
            fetchUserFocusRecordsPage(
              idx + 1,
              INITIAL_FOCUS_RECORDS_PAGE_SIZE,
              effectiveScopedPrefetch,
            ),
          ),
        );
        for (const page of extraPages) {
          if (!page) break;
          scopedRawRecords.push(...page.records);
          lastPage = page;
          if (!page.hasMore) break;
        }
      }
    }
    const seenScopedIds = new Set<string>();
    const dedupedScopedRaw = scopedRawRecords.filter((rec) => {
      if (!rec.id) return true;
      if (seenScopedIds.has(rec.id)) return false;
      seenScopedIds.add(rec.id);
      return true;
    });
    initialScopedPage = {
      scope: effectiveScopedPrefetch,
      records: await getFocusInitialRecords(
        activities,
        dedupedScopedRaw,
        allInventoryItems,
        options?.timeZone,
      ),
      currentPage: lastPage.currentPage,
      hasMore: lastPage.hasMore,
      totalElements: scopedFirstPage.totalElements,
    };
  }

  // Mapeia a página filtrada uma única vez e reaproveita em `initialRecords` sem duplicar trabalho
  const filteredMappedRecords =
    effectiveActivityId && filteredFirstPage
      ? await getFocusInitialRecords(
          activities,
          filteredFirstPage.records,
          allInventoryItems,
          options?.timeZone,
        )
      : null;

  const filteredIds = new Set(
    (filteredFirstPage?.records ?? [])
      .map((rec) => rec.id)
      .filter((id): id is string => Boolean(id)),
  );
  const uniqueFirstPageRaw = (firstRecordsPage?.records ?? []).filter(
    (rec) => !rec.id || !filteredIds.has(rec.id),
  );
  const firstPageMapped = await getFocusInitialRecords(
    activities,
    uniqueFirstPageRaw,
    allInventoryItems,
    options?.timeZone,
  );

  const initialRecords = filteredMappedRecords
    ? [...firstPageMapped, ...filteredMappedRecords].sort(
        (a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime(),
      )
    : firstPageMapped;

  const initialFilteredActivityPage: FocusFilteredActivityInitialPage | null =
    effectiveActivityId && filteredFirstPage && filteredMappedRecords
      ? {
          activityId: effectiveActivityId,
          records: filteredMappedRecords,
          currentPage: filteredFirstPage.currentPage,
          hasMore: filteredFirstPage.hasMore,
          totalElements: filteredFirstPage.totalElements,
        }
      : null;

  return {
    initialSummary,
    initialSummaryActivityId: effectiveActivityId,
    initialRecords,
    initialFilteredActivityPage,
    initialScopedPage,
    initialQueueItemPage,
    totalRecordsCount: firstRecordsPage
      ? firstRecordsPage.totalElements
      : initialRecords.length,
    hasMoreRecords: firstRecordsPage ? firstRecordsPage.hasMore : false,
    initialLoadedRecordsPage: firstRecordsPage
      ? firstRecordsPage.currentPage
      : 0,
    initialRecordsPageSize: INITIAL_FOCUS_RECORDS_PAGE_SIZE,
  };
}
