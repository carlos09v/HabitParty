"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  getFocusActivityRecordsPage,
  getFocusRecordsPage,
  getFocusSummary,
} from "@/actions/focusActions";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusAnalytics } from "@/hooks/useFocusAnalytics";
import { dispatchTaskFocusRecorded } from "@/hooks/useFocusTaskSync";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusInventoryItemStatus,
  FocusRecord,
  FocusRecordsScope,
  FocusSummaryData,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { getTodayDateString } from "@/utils/date";
import { resolveDayKeyFromDateString } from "@/utils/dateGrouping";
import { mapFocusRecords } from "@/utils/focusMapper";
import {
  type DeleteFocusRecordResult,
  executeDeleteFocusRecord,
} from "@/utils/focusRecordMutations";

const GLOBAL_SUMMARY_KEY = "__GLOBAL__";

type ScopedRecordsFilter = Exclude<FocusRecordsScope, "ALL">;

function mergeUniqueRecords(
  prev: FocusRecord[],
  incoming: FocusRecord[],
): FocusRecord[] {
  if (incoming.length === 0) return prev;
  const existingIds = new Set(prev.map((r) => r.id));
  const nextNew = incoming.filter((r) => !existingIds.has(r.id));
  return nextNew.length > 0 ? [...prev, ...nextNew] : prev;
}

interface PaginationBucket {
  nextPage: number;
  hasMore: boolean;
  totalElements: number;
  initialized: boolean;
  stale?: boolean;
}

interface UseFocusRecordsStateParams {
  initialActivities: FocusActivity[];
  initialAllInventoryItems: InventoryItemResponseDTO[];
  initialRecords: FocusRecord[];
  initialSummary?: FocusSummaryData | null;
  initialSummaryActivityId?: string | null;
  initialTotalRecordsCount?: number;
  initialHasMoreRecords?: boolean;
  initialLoadedRecordsPage?: number;
  initialRecordsPageSize?: number;
  initialTimeZone?: string | null;
  selectedActivityId: string | null;
}

/**
 * Gerencia resumo agregado do backend (`GET /focus-records/summary`), paginação por escopo,
 * patches otimistas, reconciliação de registros e virada da meia-noite da tela de Foco.
 */
export function useFocusRecordsState({
  initialActivities,
  initialAllInventoryItems,
  initialRecords,
  initialSummary = null,
  initialSummaryActivityId = null,
  initialTotalRecordsCount,
  initialHasMoreRecords = false,
  initialLoadedRecordsPage = 0,
  initialRecordsPageSize = 20,
  initialTimeZone = null,
  selectedActivityId,
}: UseFocusRecordsStateParams) {
  const t = useTranslations("focus.container");
  const { isGamified } = useExperienceMode();
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const effectiveTimeZone = storeTimeZone ?? initialTimeZone;
  const todayIso = useMidnightRollover(effectiveTimeZone);

  const [recordsScope, setRecordsScope] = useState<FocusRecordsScope>("ALL");

  const initialScopeKey = initialSummaryActivityId ?? GLOBAL_SUMMARY_KEY;
  const activeScopeKey = selectedActivityId ?? GLOBAL_SUMMARY_KEY;

  const [summaryByScope, setSummaryByScope] = useState<
    Record<string, FocusSummaryData | null>
  >(() => (initialSummary ? { [initialScopeKey]: initialSummary } : {}));
  const summaryByScopeRef = useRef(summaryByScope);
  useEffect(() => {
    summaryByScopeRef.current = summaryByScope;
  }, [summaryByScope]);

  const [extraRecords, setExtraRecords] = useState<FocusRecord[]>([]);
  const [scopedRecordsByFilter, setScopedRecordsByFilter] = useState<
    Partial<Record<ScopedRecordsFilter, FocusRecord[]>>
  >({});
  const scopedRecordsByFilterRef = useRef(scopedRecordsByFilter);
  useEffect(() => {
    scopedRecordsByFilterRef.current = scopedRecordsByFilter;
  }, [scopedRecordsByFilter]);

  const [activityRecordsById, setActivityRecordsById] = useState<
    Record<string, FocusRecord[]>
  >({});
  const activityRecordsByIdRef = useRef(activityRecordsById);
  useEffect(() => {
    activityRecordsByIdRef.current = activityRecordsById;
  }, [activityRecordsById]);

  const [editedRecordsById, setEditedRecordsById] = useState<
    Record<string, FocusRecord>
  >({});
  const [deletedActivityIds, setDeletedActivityIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [deletedRecordIds, setDeletedRecordIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [preservedActivityIds, setPreservedActivityIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [inventoryStatusOverrides, setInventoryStatusOverrides] = useState<
    Record<string, FocusInventoryItemStatus>
  >({});
  const [loadedRecordsPage, setLoadedRecordsPage] = useState(
    initialLoadedRecordsPage,
  );
  const [hasMoreServerRecords, setHasMoreServerRecords] = useState(
    initialHasMoreRecords,
  );
  const [totalServerRecords, setTotalServerRecords] = useState(
    initialTotalRecordsCount ?? initialRecords.length,
  );
  const [activityPagination, setActivityPagination] = useState<
    Record<string, PaginationBucket>
  >({});
  const activityPaginationRef = useRef(activityPagination);
  useEffect(() => {
    activityPaginationRef.current = activityPagination;
  }, [activityPagination]);

  const [scopePagination, setScopePagination] = useState<
    Partial<Record<ScopedRecordsFilter, PaginationBucket>>
  >({});
  const scopePaginationRef = useRef(scopePagination);
  useEffect(() => {
    scopePaginationRef.current = scopePagination;
  }, [scopePagination]);

  const [revalidationEpoch, setRevalidationEpoch] = useState(0);
  const [isLoadingRecordsScope, setIsLoadingRecordsScope] = useState(false);
  const [isLoadingMoreRecords, setIsLoadingMoreRecords] = useState(false);
  const isFirstReconcileRef = useRef(true);
  const hasPaginatedBeyondInitialRef = useRef(false);
  const preserveScopedSummariesOnNextReconcileRef = useRef(false);
  const filterRequestSeqRef = useRef(0);
  const scopeRequestSeqRef = useRef(0);
  const loadMoreSeqRef = useRef(0);

  // Reconcilia estado otimista, cache de resumo e páginas extras sempre que o servidor revalidar
  // usando stale-while-revalidate para evitar flicker/colapso da lista ativa (Mochila/Foco/Atividade)
  useEffect(() => {
    if (isFirstReconcileRef.current) {
      isFirstReconcileRef.current = false;
      return;
    }

    filterRequestSeqRef.current += 1;
    scopeRequestSeqRef.current += 1;
    loadMoreSeqRef.current += 1;
    const preserveScopedSummaries =
      preserveScopedSummariesOnNextReconcileRef.current;
    preserveScopedSummariesOnNextReconcileRef.current = false;
    const nextSummaryByScope: Record<string, FocusSummaryData | null> =
      preserveScopedSummaries
        ? {
            ...summaryByScopeRef.current,
            ...(initialSummary ? { [initialScopeKey]: initialSummary } : {}),
          }
        : initialSummary
          ? { [initialScopeKey]: initialSummary }
          : {};

    // Marca paginações cacheadas como stale em vez de zerar os registros já visíveis na tela
    const staleActivityPagination: Record<string, PaginationBucket> = {};
    for (const [actId, bucket] of Object.entries(
      activityPaginationRef.current,
    )) {
      staleActivityPagination[actId] = {
        ...bucket,
        initialized: false,
        stale: true,
      };
    }
    const staleScopePagination: Partial<
      Record<ScopedRecordsFilter, PaginationBucket>
    > = {};
    for (const key of ["PRODUCTIVE", "INVENTORY"] as const) {
      const bucket = scopePaginationRef.current[key];
      if (bucket) {
        staleScopePagination[key] = {
          ...bucket,
          initialized: false,
          stale: true,
        };
      }
    }

    // Atualiza refs sincronamente para evitar race com os efeitos de fetch no mesmo commit
    activityPaginationRef.current = staleActivityPagination;
    scopePaginationRef.current = staleScopePagination;
    summaryByScopeRef.current = nextSummaryByScope;

    setEditedRecordsById({});
    setDeletedActivityIds(new Set());
    setDeletedRecordIds(new Set());
    setPreservedActivityIds(new Set());
    setInventoryStatusOverrides({});
    setActivityPagination(staleActivityPagination);
    setScopePagination(staleScopePagination);
    setIsLoadingRecordsScope(false);
    setTotalServerRecords(initialTotalRecordsCount ?? initialRecords.length);
    setSummaryByScope(nextSummaryByScope);
    setRevalidationEpoch((prev) => prev + 1);

    if (!hasPaginatedBeyondInitialRef.current) {
      setExtraRecords([]);
      setLoadedRecordsPage(initialLoadedRecordsPage);
      setHasMoreServerRecords(initialHasMoreRecords);
    } else {
      const freshInitialIds = new Set(initialRecords.map((rec) => rec.id));
      setExtraRecords((prev) =>
        prev.filter((rec) => !freshInitialIds.has(rec.id)),
      );
      setLoadedRecordsPage((prev) => Math.max(prev, initialLoadedRecordsPage));
      setHasMoreServerRecords((prev) => prev || initialHasMoreRecords);
    }
  }, [
    initialRecords,
    initialSummary,
    initialScopeKey,
    initialHasMoreRecords,
    initialLoadedRecordsPage,
    initialTotalRecordsCount,
  ]);

  const refreshSummaryForScope = useCallback(
    async (activityId: string | null) => {
      const scopeKey = activityId ?? GLOBAL_SUMMARY_KEY;
      const reqSeq = ++filterRequestSeqRef.current;
      const res = await getFocusSummary(activityId);
      if (reqSeq !== filterRequestSeqRef.current) return;
      if (res.success && res.data) {
        setSummaryByScope((prev) => ({
          ...prev,
          [scopeKey]: res.data ?? null,
        }));
      }
    },
    [],
  );

  // Ao trocar filtro de atividade (ou após revalidação do servidor), busca resumo exato + 1ª página da atividade
  // com token anti-race para descartar respostas obsoletas.
  useEffect(() => {
    void revalidationEpoch;
    const scopeKey = selectedActivityId ?? GLOBAL_SUMMARY_KEY;
    const hasCachedSummary = scopeKey in summaryByScopeRef.current;
    const hasLoadedActivityPage =
      !selectedActivityId ||
      Boolean(activityPaginationRef.current[selectedActivityId]?.initialized);

    if (hasCachedSummary && hasLoadedActivityPage) {
      return;
    }

    const reqSeq = ++filterRequestSeqRef.current;
    let cancelled = false;

    void (async () => {
      const [summaryRes, activityPageRes] = await Promise.all([
        hasCachedSummary
          ? Promise.resolve(null)
          : getFocusSummary(selectedActivityId),
        selectedActivityId && !hasLoadedActivityPage
          ? getFocusActivityRecordsPage(selectedActivityId, 0)
          : Promise.resolve(null),
      ]);

      if (cancelled || reqSeq !== filterRequestSeqRef.current) return;

      if (summaryRes?.success && summaryRes.data) {
        setSummaryByScope((prev) => ({
          ...prev,
          [scopeKey]: summaryRes.data ?? null,
        }));
      }

      if (selectedActivityId && activityPageRes) {
        if (!activityPageRes.success || !activityPageRes.data) {
          toast.error(
            !activityPageRes.success
              ? activityPageRes.error
              : t("loadMoreRecordsError"),
          );
          return;
        }
        const pageData = activityPageRes.data;
        const mapped = mapFocusRecords(
          pageData.records,
          initialActivities,
          effectiveTimeZone,
          initialAllInventoryItems,
        );
        setActivityRecordsById((prev) => ({
          ...prev,
          [selectedActivityId]: mapped,
        }));
        setActivityPagination((prev) => ({
          ...prev,
          [selectedActivityId]: {
            nextPage: pageData.currentPage + 1,
            hasMore: pageData.hasMore,
            totalElements: pageData.totalElements,
            initialized: true,
            stale: false,
          },
        }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    selectedActivityId,
    revalidationEpoch,
    initialActivities,
    initialAllInventoryItems,
    effectiveTimeZone,
    t,
  ]);

  // Ao alternar para escopo específico (PRODUCTIVE ou INVENTORY) ou após revalidação, busca a 1ª página exata no servidor
  useEffect(() => {
    void revalidationEpoch;
    if (selectedActivityId || recordsScope === "ALL") {
      setIsLoadingRecordsScope(false);
      return;
    }
    const targetScope: ScopedRecordsFilter = recordsScope;
    if (scopePaginationRef.current[targetScope]?.initialized) {
      setIsLoadingRecordsScope(false);
      return;
    }

    const reqSeq = ++scopeRequestSeqRef.current;
    let cancelled = false;
    const hasCachedScopedRecords =
      targetScope in scopedRecordsByFilterRef.current;
    if (!hasCachedScopedRecords) {
      setIsLoadingRecordsScope(true);
    }

    void (async () => {
      try {
        const res = await getFocusRecordsPage(
          0,
          initialRecordsPageSize,
          targetScope,
        );
        if (cancelled || reqSeq !== scopeRequestSeqRef.current) return;
        if (!res.success || !res.data) {
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }
        const pageData = res.data;
        const mapped = mapFocusRecords(
          pageData.records,
          initialActivities,
          effectiveTimeZone,
          initialAllInventoryItems,
        );
        setScopedRecordsByFilter((prev) => ({
          ...prev,
          [targetScope]: mapped,
        }));
        setScopePagination((prev) => ({
          ...prev,
          [targetScope]: {
            nextPage: pageData.currentPage + 1,
            hasMore: pageData.hasMore,
            totalElements: pageData.totalElements,
            initialized: true,
            stale: false,
          },
        }));
      } finally {
        if (!cancelled && reqSeq === scopeRequestSeqRef.current) {
          setIsLoadingRecordsScope(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    selectedActivityId,
    recordsScope,
    revalidationEpoch,
    initialRecordsPageSize,
    initialActivities,
    initialAllInventoryItems,
    effectiveTimeZone,
    t,
  ]);

  // Ao virar meia-noite, invalida o cache de resumo e recarrega o resumo do escopo atual
  const prevTodayIsoRef = useRef(todayIso);
  useEffect(() => {
    if (prevTodayIsoRef.current === todayIso) return;
    prevTodayIsoRef.current = todayIso;
    setSummaryByScope({});
    void refreshSummaryForScope(selectedActivityId);
  }, [todayIso, selectedActivityId, refreshSummaryForScope]);

  const activityById = useMemo(
    () => new Map(initialActivities.map((activity) => [activity.id, activity])),
    [initialActivities],
  );

  const transformRecord = useCallback(
    (rec: FocusRecord): FocusRecord | null => {
      if (deletedRecordIds.has(rec.id)) {
        return null;
      }
      // Aplica edições ANTES de checar deletedActivityIds (ex.: registro movido de/para atividade excluída)
      let current = editedRecordsById[rec.id] ?? rec;
      if (
        current.focusActivityId &&
        deletedActivityIds.has(current.focusActivityId)
      ) {
        return null;
      }
      if (
        current.focusActivityId &&
        preservedActivityIds.has(current.focusActivityId)
      ) {
        current = {
          ...current,
          focusActivityId: undefined,
          activityName: undefined,
          activityIcon: undefined,
        };
      } else if (current.focusActivityId) {
        const liveActivity = activityById.get(current.focusActivityId);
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
          inventoryStatusOverrides[current.inventoryItemId];
        if (statusOverride && current.itemStatus !== statusOverride) {
          current = {
            ...current,
            itemStatus: statusOverride,
          };
        }
      }
      return current;
    },
    [
      activityById,
      deletedRecordIds,
      editedRecordsById,
      deletedActivityIds,
      preservedActivityIds,
      inventoryStatusOverrides,
    ],
  );

  const allRecords = useMemo(() => {
    let needsSort = extraRecords.length > 0;
    const seen = new Set<string>();
    const merged: FocusRecord[] = [];
    for (const rawList of [initialRecords, extraRecords]) {
      for (const rawRec of rawList) {
        if (seen.has(rawRec.id)) continue;
        seen.add(rawRec.id);
        const transformed = transformRecord(rawRec);
        if (!transformed) continue;
        if (transformed.endTime !== rawRec.endTime) {
          needsSort = true;
        }
        merged.push(transformed);
      }
    }

    if (!needsSort) {
      return merged;
    }

    const withEndMs = merged.map((rec) => ({
      rec,
      endMs: Date.parse(rec.endTime) || 0,
    }));
    withEndMs.sort((a, b) => b.endMs - a.endMs);
    return withEndMs.map((item) => item.rec);
  }, [initialRecords, extraRecords, transformRecord]);

  const activeScopedRecords = useMemo<FocusRecord[] | null>(() => {
    const rawBucket = selectedActivityId
      ? activityRecordsById[selectedActivityId]
      : recordsScope !== "ALL"
        ? scopedRecordsByFilter[recordsScope]
        : undefined;

    if (!rawBucket) {
      return null;
    }

    let needsSort = Object.keys(editedRecordsById).length > 0;
    const seen = new Set<string>();
    const list: FocusRecord[] = [];
    for (const rawRec of rawBucket) {
      if (seen.has(rawRec.id)) continue;
      seen.add(rawRec.id);
      const transformed = transformRecord(rawRec);
      if (!transformed) continue;
      if (
        selectedActivityId &&
        transformed.focusActivityId !== selectedActivityId
      ) {
        continue;
      }
      if (!selectedActivityId && recordsScope === "PRODUCTIVE") {
        if (transformed.inventoryItemId) continue;
      } else if (!selectedActivityId && recordsScope === "INVENTORY") {
        if (!transformed.inventoryItemId) continue;
      }
      if (transformed.endTime !== rawRec.endTime) {
        needsSort = true;
      }
      list.push(transformed);
    }

    if (!needsSort) {
      return list;
    }

    const withEndMs = list.map((rec) => ({
      rec,
      endMs: Date.parse(rec.endTime) || 0,
    }));
    withEndMs.sort((a, b) => b.endMs - a.endMs);
    return withEndMs.map((item) => item.rec);
  }, [
    selectedActivityId,
    recordsScope,
    activityRecordsById,
    scopedRecordsByFilter,
    editedRecordsById,
    transformRecord,
  ]);

  const allRecordsRef = useRef(allRecords);
  useEffect(() => {
    allRecordsRef.current = allRecords;
  }, [allRecords]);

  const activeScopedRecordsRef = useRef(activeScopedRecords);
  useEffect(() => {
    activeScopedRecordsRef.current = activeScopedRecords;
  }, [activeScopedRecords]);

  const activeSummary = summaryByScope[activeScopeKey] ?? null;

  const analytics = useFocusAnalytics({
    initialActivities,
    initialRecords: allRecords,
    selectedActivityId,
    recordsScope,
    scopedRecordsOverride: activeScopedRecords,
    todayDateKey: todayIso,
    initialTimeZone: effectiveTimeZone,
    activeSummary,
  });

  const selectedActivityPagination = selectedActivityId
    ? activityPagination[selectedActivityId]
    : undefined;
  const activeRecordsScopePagination =
    !selectedActivityId && recordsScope !== "ALL"
      ? scopePagination[recordsScope]
      : undefined;

  const hasMoreRecordsToShow = selectedActivityId
    ? analytics.recentRecords.length < analytics.relevantRecordsCount ||
      (selectedActivityPagination
        ? selectedActivityPagination.hasMore
        : hasMoreServerRecords)
    : recordsScope !== "ALL"
      ? analytics.recentRecords.length < analytics.relevantRecordsCount ||
        (activeRecordsScopePagination
          ? activeRecordsScopePagination.hasMore
          : hasMoreServerRecords)
      : analytics.recentRecords.length < analytics.relevantRecordsCount ||
        hasMoreServerRecords;

  const displayedTotalRecordsCount = selectedActivityId
    ? selectedActivityPagination
      ? Math.max(
          analytics.relevantRecordsCount,
          selectedActivityPagination.totalElements,
        )
      : activeSummary
        ? Math.max(
            analytics.relevantRecordsCount,
            activeSummary.totalRecordsCount,
          )
        : analytics.relevantRecordsCount
    : recordsScope === "PRODUCTIVE"
      ? activeRecordsScopePagination
        ? Math.max(
            analytics.relevantRecordsCount,
            activeRecordsScopePagination.totalElements,
          )
        : activeSummary
          ? Math.max(
              analytics.relevantRecordsCount,
              activeSummary.totalRecordsCount,
            )
          : analytics.relevantRecordsCount
      : recordsScope === "INVENTORY"
        ? activeRecordsScopePagination
          ? Math.max(
              analytics.relevantRecordsCount,
              activeRecordsScopePagination.totalElements,
            )
          : analytics.relevantRecordsCount
        : Math.max(totalServerRecords, allRecords.length);

  // Com o resumo agregado do backend (`GET /focus-records/summary`), as métricas totais cobrem 100% do histórico
  const isPartialTotalWindow = Boolean(
    !activeSummary &&
      hasMoreServerRecords &&
      (!selectedActivityId || (selectedActivityPagination?.hasMore ?? true)),
  );

  const handleShowMoreRecords = useCallback(async () => {
    if (isLoadingMoreRecords) {
      return;
    }

    const nextVisibleTarget = analytics.recentRecords.length + 10;
    const serverHasMoreForCurrentScope = selectedActivityId
      ? selectedActivityPagination
        ? selectedActivityPagination.hasMore
        : hasMoreServerRecords
      : recordsScope !== "ALL"
        ? activeRecordsScopePagination
          ? activeRecordsScopePagination.hasMore
          : hasMoreServerRecords
        : hasMoreServerRecords;

    if (
      analytics.recentRecords.length < analytics.relevantRecordsCount &&
      (nextVisibleTarget <= analytics.relevantRecordsCount ||
        !serverHasMoreForCurrentScope)
    ) {
      analytics.showMoreRecords(10);
      return;
    }

    if (!serverHasMoreForCurrentScope) {
      analytics.showMoreRecords(10);
      return;
    }

    const reqSeq = ++loadMoreSeqRef.current;
    const targetActivityId = selectedActivityId;
    const targetScope = recordsScope;
    setIsLoadingMoreRecords(true);
    try {
      if (targetActivityId) {
        const currentBucket = activityPaginationRef.current[targetActivityId];
        if (currentBucket?.stale) {
          // Cancela revalidação de página 0 em andamento e recarrega páginas 0 e 1 sincronizadas sem perder ordem
          filterRequestSeqRef.current += 1;
          const [page0Res, page1Res] = await Promise.all([
            getFocusActivityRecordsPage(targetActivityId, 0),
            getFocusActivityRecordsPage(targetActivityId, 1),
          ]);
          if (reqSeq !== loadMoreSeqRef.current) return;
          if (!page0Res.success || !page0Res.data) {
            toast.error(
              !page0Res.success ? page0Res.error : t("loadMoreRecordsError"),
            );
            return;
          }
          const mapped0 = mapFocusRecords(
            page0Res.data.records,
            initialActivities,
            effectiveTimeZone,
            initialAllInventoryItems,
          );
          const page1Data = page1Res.success ? page1Res.data : undefined;
          const mapped1 = page1Data
            ? mapFocusRecords(
                page1Data.records,
                initialActivities,
                effectiveTimeZone,
                initialAllInventoryItems,
              )
            : [];
          const finalPageData = page1Data ?? page0Res.data;
          setActivityRecordsById((prev) => ({
            ...prev,
            [targetActivityId]: mergeUniqueRecords(mapped0, mapped1),
          }));
          setActivityPagination((prev) => ({
            ...prev,
            [targetActivityId]: {
              nextPage: finalPageData.currentPage + 1,
              hasMore: finalPageData.hasMore,
              totalElements: finalPageData.totalElements,
              initialized: true,
              stale: false,
            },
          }));
          analytics.showMoreRecords(10);
          return;
        }

        const nextPage =
          currentBucket?.nextPage ??
          Math.floor(analytics.relevantRecordsCount / 20);
        const res = await getFocusActivityRecordsPage(
          targetActivityId,
          nextPage,
        );
        if (reqSeq !== loadMoreSeqRef.current) return;
        if (!res.success || !res.data) {
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }

        const mapped = mapFocusRecords(
          res.data.records,
          initialActivities,
          effectiveTimeZone,
          initialAllInventoryItems,
        );
        if (mapped.length > 0) {
          setActivityRecordsById((prev) => {
            const base =
              prev[targetActivityId] ??
              allRecordsRef.current.filter(
                (r) => r.focusActivityId === targetActivityId,
              );
            return {
              ...prev,
              [targetActivityId]: mergeUniqueRecords(base, mapped),
            };
          });
        }
        setActivityPagination((prev) => ({
          ...prev,
          [targetActivityId]: {
            nextPage: res.data.currentPage + 1,
            hasMore: res.data.hasMore,
            totalElements: res.data.totalElements,
            initialized: true,
            stale: false,
          },
        }));
        analytics.showMoreRecords(10);
        return;
      }

      if (targetScope !== "ALL") {
        const currentBucket = scopePaginationRef.current[targetScope];
        if (currentBucket?.stale) {
          // Cancela revalidação de página 0 em andamento e recarrega páginas 0 e 1 sincronizadas
          scopeRequestSeqRef.current += 1;
          const [page0Res, page1Res] = await Promise.all([
            getFocusRecordsPage(0, initialRecordsPageSize, targetScope),
            getFocusRecordsPage(1, initialRecordsPageSize, targetScope),
          ]);
          if (reqSeq !== loadMoreSeqRef.current) return;
          if (!page0Res.success || !page0Res.data) {
            toast.error(
              !page0Res.success ? page0Res.error : t("loadMoreRecordsError"),
            );
            return;
          }
          const mapped0 = mapFocusRecords(
            page0Res.data.records,
            initialActivities,
            effectiveTimeZone,
            initialAllInventoryItems,
          );
          const page1Data = page1Res.success ? page1Res.data : undefined;
          const mapped1 = page1Data
            ? mapFocusRecords(
                page1Data.records,
                initialActivities,
                effectiveTimeZone,
                initialAllInventoryItems,
              )
            : [];
          const finalPageData = page1Data ?? page0Res.data;
          setScopedRecordsByFilter((prev) => ({
            ...prev,
            [targetScope]: mergeUniqueRecords(mapped0, mapped1),
          }));
          setScopePagination((prev) => ({
            ...prev,
            [targetScope]: {
              nextPage: finalPageData.currentPage + 1,
              hasMore: finalPageData.hasMore,
              totalElements: finalPageData.totalElements,
              initialized: true,
              stale: false,
            },
          }));
          analytics.showMoreRecords(10);
          return;
        }

        const nextPage =
          currentBucket?.nextPage ??
          Math.floor(analytics.relevantRecordsCount / initialRecordsPageSize);
        const res = await getFocusRecordsPage(
          nextPage,
          initialRecordsPageSize,
          targetScope,
        );
        if (reqSeq !== loadMoreSeqRef.current) return;
        if (!res.success || !res.data) {
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }

        const mapped = mapFocusRecords(
          res.data.records,
          initialActivities,
          effectiveTimeZone,
          initialAllInventoryItems,
        );
        if (mapped.length > 0) {
          setScopedRecordsByFilter((prev) => {
            const base =
              prev[targetScope] ??
              allRecordsRef.current.filter((r) =>
                targetScope === "INVENTORY"
                  ? Boolean(r.inventoryItemId)
                  : !r.inventoryItemId,
              );
            return {
              ...prev,
              [targetScope]: mergeUniqueRecords(base, mapped),
            };
          });
        }
        setScopePagination((prev) => ({
          ...prev,
          [targetScope]: {
            nextPage: res.data.currentPage + 1,
            hasMore: res.data.hasMore,
            totalElements: res.data.totalElements,
            initialized: true,
            stale: false,
          },
        }));
        analytics.showMoreRecords(10);
        return;
      }

      const res = await getFocusRecordsPage(
        loadedRecordsPage + 1,
        initialRecordsPageSize,
      );
      if (reqSeq !== loadMoreSeqRef.current) return;
      if (!res.success || !res.data) {
        toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
        return;
      }

      hasPaginatedBeyondInitialRef.current = true;
      const mapped = mapFocusRecords(
        res.data.records,
        initialActivities,
        effectiveTimeZone,
        initialAllInventoryItems,
      );
      if (mapped.length > 0) {
        setExtraRecords((prev) => mergeUniqueRecords(prev, mapped));
      }
      setLoadedRecordsPage(res.data.currentPage);
      setHasMoreServerRecords(res.data.hasMore);
      setTotalServerRecords(res.data.totalElements);
      analytics.showMoreRecords(10);
    } finally {
      if (reqSeq === loadMoreSeqRef.current) {
        setIsLoadingMoreRecords(false);
      }
    }
  }, [
    analytics,
    selectedActivityId,
    selectedActivityPagination,
    recordsScope,
    activeRecordsScopePagination,
    hasMoreServerRecords,
    isLoadingMoreRecords,
    loadedRecordsPage,
    initialRecordsPageSize,
    initialActivities,
    initialAllInventoryItems,
    effectiveTimeZone,
    t,
  ]);

  const handleDeleteRecord = useCallback(
    async (
      recordId: string,
      deleteHistory: boolean,
      confirmPartialReversal = false,
    ): Promise<DeleteFocusRecordResult> => {
      const deletedRecord =
        activeScopedRecordsRef.current?.find((r) => r.id === recordId) ??
        allRecordsRef.current.find((r) => r.id === recordId);
      const deleteSuccessMessage = deletedRecord?.inventoryItemId
        ? deletedRecord.itemStatus === "CONSUMED"
          ? t(
              isGamified
                ? "deleteRecordSuccessItemReactivatedGamified"
                : "deleteRecordSuccessItemReactivatedProductivity",
            )
          : deletedRecord.itemStatus === "DISCARDED"
            ? t("deleteRecordSuccess")
            : t("deleteRecordSuccessItemRefunded")
        : t("deleteRecordSuccess");

      return executeDeleteFocusRecord(
        recordId,
        {
          success: deleteSuccessMessage,
          error: t("deleteRecordError"),
        },
        () => {
          setDeletedRecordIds((prev) => new Set(prev).add(recordId));
          setExtraRecords((prev) => prev.filter((r) => r.id !== recordId));
          setScopedRecordsByFilter((prev) => {
            let changed = false;
            const next: Partial<Record<ScopedRecordsFilter, FocusRecord[]>> =
              {};
            for (const key of ["PRODUCTIVE", "INVENTORY"] as const) {
              const list = prev[key];
              if (!list) continue;
              const filtered = list.filter((r) => r.id !== recordId);
              if (filtered.length !== list.length) changed = true;
              next[key] = filtered;
            }
            return changed ? next : prev;
          });
          setActivityRecordsById((prev) => {
            let changed = false;
            const next: Record<string, FocusRecord[]> = {};
            for (const [actId, list] of Object.entries(prev)) {
              const filtered = list.filter((r) => r.id !== recordId);
              if (filtered.length !== list.length) changed = true;
              next[actId] = filtered;
            }
            return changed ? next : prev;
          });
          setEditedRecordsById((prev) => {
            if (!(recordId in prev)) return prev;
            const next = { ...prev };
            delete next[recordId];
            return next;
          });
          const deletedInventoryItemId = deletedRecord?.inventoryItemId;
          if (
            deletedInventoryItemId &&
            deletedRecord?.itemStatus === "CONSUMED"
          ) {
            setInventoryStatusOverrides((prev) => ({
              ...prev,
              [deletedInventoryItemId]: "AVAILABLE",
            }));
          }
          setTotalServerRecords((prev) => Math.max(0, prev - 1));
          const deletedScopeKey: ScopedRecordsFilter =
            deletedRecord?.inventoryItemId ? "INVENTORY" : "PRODUCTIVE";
          setScopePagination((prev) => {
            const current = prev[deletedScopeKey];
            if (!current) return prev;
            return {
              ...prev,
              [deletedScopeKey]: {
                ...current,
                totalElements: Math.max(0, current.totalElements - 1),
              },
            };
          });
          const activityId = deletedRecord?.focusActivityId;
          if (activityId) {
            setActivityPagination((prev) => {
              const current = prev[activityId];
              if (!current) return prev;
              return {
                ...prev,
                [activityId]: {
                  ...current,
                  totalElements: Math.max(0, current.totalElements - 1),
                },
              };
            });
          }
          if (deletedRecord?.taskId) {
            const removedMins = Math.max(1, deletedRecord.durationMinutes);
            const todayKey = getTodayDateString(new Date(), effectiveTimeZone);
            const isDeletedToday =
              resolveDayKeyFromDateString(
                deletedRecord.endTime || deletedRecord.startTime,
                { isLocal: true, timeZone: effectiveTimeZone },
              ) === todayKey;
            dispatchTaskFocusRecorded({
              taskId: deletedRecord.taskId,
              durationMinutes: -removedMins,
              todayDurationMinutes: isDeletedToday ? -removedMins : 0,
              cycles: -(deletedRecord.completedPomos ?? 0),
            });
          }
          // Invalida outros escopos e atualiza o resumo agregado apenas para sessões produtivas
          if (!deletedRecord?.inventoryItemId) {
            preserveScopedSummariesOnNextReconcileRef.current = false;
            setSummaryByScope((prev) => {
              const current = prev[activeScopeKey];
              return current ? { [activeScopeKey]: current } : {};
            });
            void refreshSummaryForScope(selectedActivityId);
          } else {
            preserveScopedSummariesOnNextReconcileRef.current = true;
          }
        },
        deleteHistory,
        deletedRecord,
        confirmPartialReversal,
      );
    },
    [
      t,
      isGamified,
      activeScopeKey,
      selectedActivityId,
      refreshSummaryForScope,
      effectiveTimeZone,
    ],
  );

  const handleRecordUpdated = useCallback(
    (updatedRecord: FocusRecord) => {
      const previousRecord =
        activeScopedRecordsRef.current?.find(
          (r) => r.id === updatedRecord.id,
        ) ?? allRecordsRef.current.find((r) => r.id === updatedRecord.id);

      setEditedRecordsById((prev) => ({
        ...prev,
        [updatedRecord.id]: updatedRecord,
      }));

      setExtraRecords((prev) =>
        prev.some((r) => r.id === updatedRecord.id)
          ? prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
          : prev,
      );

      setScopedRecordsByFilter((prev) => {
        let changed = false;
        const next: Partial<Record<ScopedRecordsFilter, FocusRecord[]>> = {};
        for (const key of ["PRODUCTIVE", "INVENTORY"] as const) {
          const list = prev[key];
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
      });

      const oldActivityId = previousRecord?.focusActivityId;
      const newActivityId = updatedRecord.focusActivityId;
      setActivityRecordsById((prev) => {
        if (Object.keys(prev).length === 0) return prev;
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
      });

      const nextInventoryId = updatedRecord.inventoryItemId;
      const nextItemStatus = updatedRecord.itemStatus;
      const prevInventoryId = previousRecord?.inventoryItemId;
      if (
        (nextInventoryId && nextItemStatus) ||
        (prevInventoryId &&
          prevInventoryId !== nextInventoryId &&
          previousRecord?.itemStatus === "CONSUMED")
      ) {
        setInventoryStatusOverrides((prev) => {
          const next = { ...prev };
          if (nextInventoryId && nextItemStatus) {
            next[nextInventoryId] = nextItemStatus;
          }
          if (
            prevInventoryId &&
            prevInventoryId !== nextInventoryId &&
            previousRecord?.itemStatus === "CONSUMED"
          ) {
            next[prevInventoryId] = "AVAILABLE";
          }
          return next;
        });
      }

      if (previousRecord && oldActivityId !== newActivityId) {
        setActivityPagination((prev) => {
          const hasOld = Boolean(oldActivityId && prev[oldActivityId]);
          const hasNew = Boolean(newActivityId && prev[newActivityId]);
          if (!hasOld && !hasNew) return prev;
          const next = { ...prev };
          if (oldActivityId && next[oldActivityId]) {
            next[oldActivityId] = {
              ...next[oldActivityId],
              totalElements: Math.max(0, next[oldActivityId].totalElements - 1),
            };
          }
          if (newActivityId && next[newActivityId]) {
            next[newActivityId] = {
              ...next[newActivityId],
              totalElements: next[newActivityId].totalElements + 1,
            };
          }
          return next;
        });
      }

      // Recarrega o resumo agregado apenas quando uma sessão produtiva teve alteração relevante de métricas
      const isInventoryRecord = Boolean(updatedRecord.inventoryItemId);
      const isNotesOnlyChange =
        Boolean(previousRecord) &&
        previousRecord?.focusActivityId === updatedRecord.focusActivityId &&
        previousRecord?.durationMinutes === updatedRecord.durationMinutes &&
        previousRecord?.startTime === updatedRecord.startTime &&
        previousRecord?.endTime === updatedRecord.endTime &&
        previousRecord?.completedPomos === updatedRecord.completedPomos &&
        previousRecord?.xpEarned === updatedRecord.xpEarned &&
        previousRecord?.coinsEarned === updatedRecord.coinsEarned;

      if (!isInventoryRecord && !isNotesOnlyChange) {
        preserveScopedSummariesOnNextReconcileRef.current = false;
        setSummaryByScope((prev) => {
          const current = prev[activeScopeKey];
          return current ? { [activeScopeKey]: current } : {};
        });
        void refreshSummaryForScope(selectedActivityId);
      } else {
        preserveScopedSummariesOnNextReconcileRef.current = true;
      }
    },
    [activeScopeKey, selectedActivityId, refreshSummaryForScope],
  );

  const handleActivityDeleted = useCallback(
    (activityId: string, deleteHistory: boolean) => {
      if (deleteHistory) {
        const affectedById = new Map<string, FocusRecord>();
        for (const list of [
          allRecordsRef.current,
          activeScopedRecordsRef.current ?? [],
          scopedRecordsByFilterRef.current.PRODUCTIVE ?? [],
          activityRecordsByIdRef.current[activityId] ?? [],
        ]) {
          for (const rec of list) {
            if (
              rec.focusActivityId === activityId &&
              !affectedById.has(rec.id)
            ) {
              affectedById.set(rec.id, rec);
            }
          }
        }
        const affectedRecords = [...affectedById.values()];
        const removedCount = Math.max(
          affectedRecords.length,
          activityPaginationRef.current[activityId]?.totalElements ?? 0,
        );

        if (typeof window !== "undefined") {
          const todayKey = getTodayDateString(new Date(), effectiveTimeZone);
          const taskDeltas = new Map<
            string,
            { minutes: number; todayMinutes: number; pomos: number }
          >();
          for (const rec of affectedRecords) {
            if (!rec.taskId) continue;
            const recMins = Math.max(1, rec.durationMinutes);
            const isRecToday =
              resolveDayKeyFromDateString(rec.endTime || rec.startTime, {
                isLocal: true,
                timeZone: effectiveTimeZone,
              }) === todayKey;
            const prev = taskDeltas.get(rec.taskId) ?? {
              minutes: 0,
              todayMinutes: 0,
              pomos: 0,
            };
            taskDeltas.set(rec.taskId, {
              minutes: prev.minutes + recMins,
              todayMinutes: prev.todayMinutes + (isRecToday ? recMins : 0),
              pomos: prev.pomos + (rec.completedPomos ?? 0),
            });
          }
          taskDeltas.forEach((delta, taskId) => {
            dispatchTaskFocusRecorded({
              taskId,
              durationMinutes: -delta.minutes,
              todayDurationMinutes: -delta.todayMinutes,
              cycles: -delta.pomos,
            });
          });
          // Se a atividade possuía mais registros no servidor do que os carregados em memória,
          // dispara revalidação global de tarefas para manter métricas de tarefas vinculadas sincronizadas.
          if (removedCount > affectedRecords.length) {
            window.dispatchEvent(new Event("habitparty:tasks-changed"));
          }
        }
        setDeletedActivityIds((prev) => new Set(prev).add(activityId));
        setExtraRecords((prev) =>
          prev.filter((r) => r.focusActivityId !== activityId),
        );
        setScopedRecordsByFilter((prev) => {
          const productive = prev.PRODUCTIVE;
          if (!productive) return prev;
          return {
            ...prev,
            PRODUCTIVE: productive.filter(
              (r) => r.focusActivityId !== activityId,
            ),
          };
        });
        setActivityRecordsById((prev) => {
          if (!(activityId in prev)) return prev;
          const next = { ...prev };
          delete next[activityId];
          return next;
        });
        setTotalServerRecords((prev) => Math.max(0, prev - removedCount));
        setScopePagination((prev) => {
          const current = prev.PRODUCTIVE;
          if (!current) return prev;
          return {
            ...prev,
            PRODUCTIVE: {
              ...current,
              totalElements: Math.max(0, current.totalElements - removedCount),
            },
          };
        });
        setActivityPagination((prev) => {
          if (!(activityId in prev)) return prev;
          const next = { ...prev };
          delete next[activityId];
          return next;
        });
      } else {
        setPreservedActivityIds((prev) => new Set(prev).add(activityId));
        const clearActivityFromRecord = (rec: FocusRecord): FocusRecord =>
          rec.focusActivityId === activityId
            ? {
                ...rec,
                focusActivityId: undefined,
                activityName: undefined,
                activityIcon: undefined,
              }
            : rec;
        setExtraRecords((prev) => prev.map(clearActivityFromRecord));
        setScopedRecordsByFilter((prev) => {
          const productive = prev.PRODUCTIVE;
          if (!productive) return prev;
          return {
            ...prev,
            PRODUCTIVE: productive.map(clearActivityFromRecord),
          };
        });
        setActivityRecordsById((prev) => {
          if (!(activityId in prev)) return prev;
          const next = { ...prev };
          delete next[activityId];
          return next;
        });
        setActivityPagination((prev) => {
          if (!(activityId in prev)) return prev;
          const next = { ...prev };
          delete next[activityId];
          return next;
        });
      }

      const nextScopeId =
        selectedActivityId === activityId ? null : selectedActivityId;
      preserveScopedSummariesOnNextReconcileRef.current = false;
      setSummaryByScope({});
      void refreshSummaryForScope(nextScopeId);
    },
    [selectedActivityId, refreshSummaryForScope, effectiveTimeZone],
  );

  return {
    allRecords,
    analytics,
    recordsScope,
    setRecordsScope,
    isLoadingRecordsScope,
    todayProductiveMinutes: analytics.globalTodayProductiveMinutes,
    todayRewardableMinutes: analytics.globalTodayRewardableMinutes,
    todayDurationByActivityId: analytics.todayDurationByActivityId,
    hasMoreRecordsToShow,
    displayedTotalRecordsCount,
    isPartialTotalWindow,
    isLoadingMoreRecords,
    handleShowMoreRecords,
    handleDeleteRecord,
    handleRecordUpdated,
    handleActivityDeleted,
  };
}
