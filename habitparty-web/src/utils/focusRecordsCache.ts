import type { ActionState } from "@/actions/types";
import type {
  FocusActivity,
  FocusInventoryItemStatus,
  FocusRecord,
  FocusRecordsScope,
} from "@/types/focus";
import { resolveDayKeyFromDateString } from "@/utils/dateGrouping";
import { parseFocusTimestamp } from "@/utils/focusFormatters";
import type { FocusRecordsPageResult } from "@/utils/focusMapper";

export const GLOBAL_SUMMARY_KEY = "__GLOBAL__";

export type ScopedRecordsFilter = Exclude<FocusRecordsScope, "ALL">;

export interface PaginationBucket {
  nextPage: number;
  hasMore: boolean;
  totalElements: number;
  initialized: boolean;
  stale?: boolean;
}

export interface FocusRecordOverlay {
  activityById: ReadonlyMap<string, FocusActivity>;
  deletedRecordIds: ReadonlySet<string>;
  editedRecordsById: Readonly<Record<string, FocusRecord>>;
  deletedActivityIds: ReadonlySet<string>;
  preservedActivityIds: ReadonlySet<string>;
  inventoryStatusOverrides: Readonly<Record<string, FocusInventoryItemStatus>>;
}

export function mergeUniqueRecords(
  prev: FocusRecord[],
  incoming: FocusRecord[],
): FocusRecord[] {
  if (incoming.length === 0) return prev;
  const existingIds = new Set(prev.map((r) => r.id));
  const nextNew = incoming.filter((r) => !existingIds.has(r.id));
  return nextNew.length > 0 ? [...prev, ...nextNew] : prev;
}

export function sortFocusRecordsDesc(records: FocusRecord[]): FocusRecord[] {
  const withEndMs = records.map((rec) => ({
    rec,
    endMs: parseFocusTimestamp(rec.endTime)?.getTime() ?? 0,
  }));
  withEndMs.sort((a, b) => b.endMs - a.endMs);
  return withEndMs.map((item) => item.rec);
}

export function buildPaginationBucket(
  pageData: Pick<
    FocusRecordsPageResult,
    "currentPage" | "hasMore" | "totalElements"
  >,
): PaginationBucket {
  return {
    nextPage: pageData.currentPage + 1,
    hasMore: pageData.hasMore,
    totalElements: pageData.totalElements,
    initialized: true,
    stale: false,
  };
}

export function markPaginationBucketsStale<K extends string>(
  buckets: Partial<Record<K, PaginationBucket>>,
): Partial<Record<K, PaginationBucket>> {
  const next: Partial<Record<K, PaginationBucket>> = {};
  for (const [key, bucket] of Object.entries(buckets) as Array<
    [K, PaginationBucket | undefined]
  >) {
    if (!bucket) continue;
    next[key] = {
      ...bucket,
      initialized: false,
      stale: true,
    };
  }
  return next;
}

export function applyFocusRecordOverlay(
  rec: FocusRecord,
  overlay: FocusRecordOverlay,
): FocusRecord | null {
  if (overlay.deletedRecordIds.has(rec.id)) {
    return null;
  }
  // Aplica edições ANTES de checar deletedActivityIds (ex.: registro movido de/para atividade excluída)
  let current = overlay.editedRecordsById[rec.id] ?? rec;
  if (
    current.focusActivityId &&
    overlay.deletedActivityIds.has(current.focusActivityId)
  ) {
    return null;
  }
  if (
    current.focusActivityId &&
    overlay.preservedActivityIds.has(current.focusActivityId)
  ) {
    current = {
      ...current,
      focusActivityId: undefined,
      activityName: undefined,
      activityIcon: undefined,
    };
  } else if (current.focusActivityId) {
    const liveActivity = overlay.activityById.get(current.focusActivityId);
    if (
      liveActivity &&
      (current.activityName !== liveActivity.name ||
        current.activityIcon !== liveActivity.icon)
    ) {
      current = {
        ...current,
        activityName: liveActivity.name,
        activityIcon: liveActivity.icon,
      };
    }
  }
  if (current.inventoryItemId) {
    const statusOverride =
      overlay.inventoryStatusOverrides[current.inventoryItemId];
    if (statusOverride && current.itemStatus !== statusOverride) {
      current = {
        ...current,
        itemStatus: statusOverride,
      };
    }
  }
  return current;
}

export function buildSortedMergedRecords(params: {
  lists: readonly (readonly FocusRecord[])[];
  overlay: FocusRecordOverlay;
  forceSort?: boolean;
  predicate?: (record: FocusRecord) => boolean;
}): FocusRecord[] {
  let needsSort = Boolean(params.forceSort);
  const seen = new Set<string>();
  const merged: FocusRecord[] = [];

  for (const rawList of params.lists) {
    for (const rawRec of rawList) {
      if (seen.has(rawRec.id)) continue;
      seen.add(rawRec.id);
      const transformed = applyFocusRecordOverlay(rawRec, params.overlay);
      if (!transformed) continue;
      if (params.predicate && !params.predicate(transformed)) continue;
      if (transformed.endTime !== rawRec.endTime) {
        needsSort = true;
      }
      merged.push(transformed);
    }
  }

  return needsSort ? sortFocusRecordsDesc(merged) : merged;
}

export function removeRecordFromBucketMap<K extends string>(
  prev: Partial<Record<K, FocusRecord[]>>,
  recordId: string,
): Partial<Record<K, FocusRecord[]>> {
  let changed = false;
  const next: Partial<Record<K, FocusRecord[]>> = {};
  for (const [key, list] of Object.entries(prev) as Array<
    [K, FocusRecord[] | undefined]
  >) {
    if (!list) continue;
    const filtered = list.filter((r) => r.id !== recordId);
    if (filtered.length !== list.length) changed = true;
    next[key] = filtered;
  }
  return changed ? next : prev;
}

export function updateRecordInBucketMap<K extends string>(
  prev: Partial<Record<K, FocusRecord[]>>,
  updatedRecord: FocusRecord,
): Partial<Record<K, FocusRecord[]>> {
  let changed = false;
  const next: Partial<Record<K, FocusRecord[]>> = {};
  for (const [key, list] of Object.entries(prev) as Array<
    [K, FocusRecord[] | undefined]
  >) {
    if (!list) continue;
    if (list.some((r) => r.id === updatedRecord.id)) {
      changed = true;
      next[key] = list.map((r) =>
        r.id === updatedRecord.id ? updatedRecord : r,
      );
    } else {
      next[key] = list;
    }
  }
  return changed ? next : prev;
}

export function updateRecordInActivityBuckets(
  prev: Record<string, FocusRecord[]>,
  updatedRecord: FocusRecord,
): Record<string, FocusRecord[]> {
  if (Object.keys(prev).length === 0) return prev;
  const newActivityId = updatedRecord.focusActivityId;
  let changed = false;
  const next: Record<string, FocusRecord[]> = {};
  for (const [actId, list] of Object.entries(prev)) {
    const exists = list.some((r) => r.id === updatedRecord.id);
    if (actId === newActivityId) {
      changed = true;
      next[actId] = exists
        ? list.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
        : [updatedRecord, ...list];
    } else if (exists) {
      changed = true;
      next[actId] = list.filter((r) => r.id !== updatedRecord.id);
    } else {
      next[actId] = list;
    }
  }
  return changed ? next : prev;
}

export function adjustBucketTotal<K extends string>(
  prev: Partial<Record<K, PaginationBucket>>,
  key: K,
  delta: number,
): Partial<Record<K, PaginationBucket>> {
  const current = prev[key];
  if (!current) return prev;
  return {
    ...prev,
    [key]: {
      ...current,
      totalElements: Math.max(0, current.totalElements + delta),
    },
  };
}

/**
 * Recarrega páginas 0 e 1 sincronizadas de um bucket marcado como stale
 * para manter a ordenação consistente ao clicar em "Ver mais" logo após revalidação.
 */
export async function fetchStaleFirstTwoPages(
  fetchPage: (page: number) => Promise<ActionState<FocusRecordsPageResult>>,
  mapRecords: (raw: FocusRecordsPageResult["records"]) => FocusRecord[],
): Promise<
  | { ok: true; records: FocusRecord[]; bucket: PaginationBucket }
  | { ok: false; error?: string }
> {
  const [page0Res, page1Res] = await Promise.all([fetchPage(0), fetchPage(1)]);
  if (!page0Res.success || !page0Res.data) {
    return {
      ok: false,
      error: !page0Res.success ? page0Res.error : undefined,
    };
  }
  const mapped0 = mapRecords(page0Res.data.records);
  const page1Data = page1Res.success ? page1Res.data : undefined;
  const mapped1 = page1Data ? mapRecords(page1Data.records) : [];
  const finalPageData = page1Data ?? page0Res.data;

  return {
    ok: true,
    records: mergeUniqueRecords(mapped0, mapped1),
    bucket: buildPaginationBucket(finalPageData),
  };
}

function subtractCalendarDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1));
  dt.setUTCDate(dt.getUTCDate() - days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Verifica se a janela geral carregada (`scope=ALL` contígua em ordem decrescente)
 * garante cobertura completa de 100% dos registros do dia `targetDateKey` (`YYYY-MM-DD`).
 *
 * Usa margem de 2 dias além de `targetDateKey` para cobrir sessões que cruzam a meia-noite
 * entre `start_time` (ordenação da paginação) e `end_time` (agrupamento diário).
 */
export function isDateFullyCoveredInMemory(params: {
  records: readonly FocusRecord[];
  hasMoreServerRecords: boolean;
  targetDateKey: string;
  timeZone?: string | null;
}): boolean {
  if (!params.hasMoreServerRecords) {
    return true;
  }
  if (params.records.length === 0) {
    return false;
  }
  const safeCutoffKey = subtractCalendarDays(params.targetDateKey, 2);
  for (const rec of params.records) {
    const dayKey = resolveDayKeyFromDateString(rec.endTime || rec.startTime, {
      isLocal: true,
      timeZone: params.timeZone,
    });
    if (dayKey && dayKey <= safeCutoffKey) {
      return true;
    }
  }
  return false;
}

export function updateRecordInDateBuckets(
  prev: Record<string, FocusRecord[]>,
  updatedRecord: FocusRecord,
  timeZone?: string | null,
): Record<string, FocusRecord[]> {
  if (Object.keys(prev).length === 0) return prev;
  const nextDateKey = resolveDayKeyFromDateString(
    updatedRecord.endTime || updatedRecord.startTime,
    { isLocal: true, timeZone },
  );
  let changed = false;
  const next: Record<string, FocusRecord[]> = {};
  for (const [dateKey, list] of Object.entries(prev)) {
    const exists = list.some((r) => r.id === updatedRecord.id);
    if (dateKey === nextDateKey) {
      changed = true;
      next[dateKey] = exists
        ? list.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
        : sortFocusRecordsDesc([updatedRecord, ...list]);
    } else if (exists) {
      changed = true;
      next[dateKey] = list.filter((r) => r.id !== updatedRecord.id);
    } else {
      next[dateKey] = list;
    }
  }
  return changed ? next : prev;
}
