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
import type {
  FocusFilteredActivityInitialPage,
  FocusQueueItemInitialPage,
  FocusScopedInitialPage,
} from "@/services/focusService";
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
import {
  type FocusRecordsPageResult,
  mapFocusRecords,
} from "@/utils/focusMapper";
import {
  type DeleteFocusRecordResult,
  executeDeleteFocusRecord,
} from "@/utils/focusRecordMutations";
import {
  adjustBucketTotal,
  buildPaginationBucket,
  buildSortedMergedRecords,
  type FocusRecordOverlay,
  fetchStaleFirstTwoPages,
  GLOBAL_SUMMARY_KEY,
  isDateFullyCoveredInMemory,
  markPaginationBucketsStale,
  mergeUniqueRecords,
  type PaginationBucket,
  removeRecordFromBucketMap,
  type ScopedRecordsFilter,
  updateRecordInActivityBuckets,
  updateRecordInBucketMap,
  updateRecordInDateBuckets,
} from "@/utils/focusRecordsCache";

interface UseFocusRecordsStateParams {
  initialActivities: FocusActivity[];
  initialAllInventoryItems: InventoryItemResponseDTO[];
  initialRecords: FocusRecord[];
  initialFilteredActivityPage?: FocusFilteredActivityInitialPage | null;
  initialScopedPage?: FocusScopedInitialPage | null;
  initialQueueItemPage?: FocusQueueItemInitialPage | null;
  activeQueueItemId?: string | null;
  initialRecordsScope?: FocusRecordsScope;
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
  initialFilteredActivityPage = null,
  initialScopedPage = null,
  initialQueueItemPage = null,
  activeQueueItemId = null,
  initialRecordsScope = "ALL",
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

  const [recordsScope, setRecordsScope] =
    useState<FocusRecordsScope>(initialRecordsScope);
  const prevInitialRecordsScopeRef = useRef(initialRecordsScope);
  useEffect(() => {
    if (prevInitialRecordsScopeRef.current === initialRecordsScope) return;
    prevInitialRecordsScopeRef.current = initialRecordsScope;
    setRecordsScope(initialRecordsScope);
  }, [initialRecordsScope]);

  const initialScopeKey = initialSummaryActivityId ?? GLOBAL_SUMMARY_KEY;
  const activeScopeKey = selectedActivityId ?? GLOBAL_SUMMARY_KEY;

  const [summaryByScope, setSummaryByScope] = useState<
    Record<string, FocusSummaryData | null>
  >(() => (initialSummary ? { [initialScopeKey]: initialSummary } : {}));
  const summaryByScopeRef = useRef(summaryByScope);
  useEffect(() => {
    summaryByScopeRef.current = summaryByScope;
  }, [summaryByScope]);
  const [staleSummaryKeys, setStaleSummaryKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const staleSummaryKeysRef = useRef(staleSummaryKeys);
  useEffect(() => {
    staleSummaryKeysRef.current = staleSummaryKeys;
  }, [staleSummaryKeys]);

  const [extraRecords, setExtraRecords] = useState<FocusRecord[]>([]);
  const [scopedRecordsByFilter, setScopedRecordsByFilter] = useState<
    Partial<Record<ScopedRecordsFilter, FocusRecord[]>>
  >(() =>
    initialScopedPage
      ? { [initialScopedPage.scope]: initialScopedPage.records }
      : {},
  );
  const scopedRecordsByFilterRef = useRef(scopedRecordsByFilter);
  useEffect(() => {
    scopedRecordsByFilterRef.current = scopedRecordsByFilter;
  }, [scopedRecordsByFilter]);

  const [activityRecordsById, setActivityRecordsById] = useState<
    Record<string, FocusRecord[]>
  >(() =>
    initialFilteredActivityPage
      ? {
          [initialFilteredActivityPage.activityId]:
            initialFilteredActivityPage.records,
        }
      : {},
  );
  const activityRecordsByIdRef = useRef(activityRecordsById);
  useEffect(() => {
    activityRecordsByIdRef.current = activityRecordsById;
  }, [activityRecordsById]);

  const [queueItemRecordsById, setQueueItemRecordsById] = useState<
    Record<string, FocusRecord[]>
  >(() =>
    initialQueueItemPage
      ? { [initialQueueItemPage.queueItemId]: initialQueueItemPage.records }
      : {},
  );
  const [queueItemPagination, setQueueItemPagination] = useState<
    Record<string, PaginationBucket>
  >(() =>
    initialQueueItemPage
      ? {
          [initialQueueItemPage.queueItemId]:
            buildPaginationBucket(initialQueueItemPage),
        }
      : {},
  );
  const queueItemPaginationRef = useRef(queueItemPagination);
  useEffect(() => {
    queueItemPaginationRef.current = queueItemPagination;
  }, [queueItemPagination]);
  const [isLoadingQueueItem, setIsLoadingQueueItem] = useState(false);
  const queueItemRequestSeqRef = useRef(0);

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
  >(() =>
    initialFilteredActivityPage
      ? {
          [initialFilteredActivityPage.activityId]: buildPaginationBucket(
            initialFilteredActivityPage,
          ),
        }
      : {},
  );
  const activityPaginationRef = useRef(activityPagination);
  useEffect(() => {
    activityPaginationRef.current = activityPagination;
  }, [activityPagination]);

  const [scopePagination, setScopePagination] = useState<
    Partial<Record<ScopedRecordsFilter, PaginationBucket>>
  >(() =>
    initialScopedPage
      ? {
          [initialScopedPage.scope]: buildPaginationBucket(initialScopedPage),
        }
      : {},
  );
  const scopePaginationRef = useRef(scopePagination);
  useEffect(() => {
    scopePaginationRef.current = scopePagination;
  }, [scopePagination]);

  const [revalidationEpoch, setRevalidationEpoch] = useState(0);
  const [isLoadingRecordsScope, setIsLoadingRecordsScope] = useState(false);
  const [isLoadingMoreRecords, setIsLoadingMoreRecords] = useState(false);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [recordsByDateKey, setRecordsByDateKey] = useState<
    Record<string, FocusRecord[]>
  >({});
  const recordsByDateKeyRef = useRef(recordsByDateKey);
  useEffect(() => {
    recordsByDateKeyRef.current = recordsByDateKey;
  }, [recordsByDateKey]);
  const [staleDateKeys, setStaleDateKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const staleDateKeysRef = useRef(staleDateKeys);
  useEffect(() => {
    staleDateKeysRef.current = staleDateKeys;
  }, [staleDateKeys]);
  const [loadingDateKey, setLoadingDateKey] = useState<string | null>(null);
  const [failedDateKey, setFailedDateKey] = useState<string | null>(null);
  const isFirstReconcileRef = useRef(true);
  const hasPaginatedBeyondInitialRef = useRef(false);
  const preserveScopedSummariesOnNextReconcileRef = useRef(false);
  const filterRequestSeqRef = useRef(0);
  const scopeRequestSeqRef = useRef(0);
  const loadMoreSeqRef = useRef(0);
  const dateRequestSeqRef = useRef(0);

  const handleSetSelectedDateKey = useCallback((dateKey: string | null) => {
    setFailedDateKey(null);
    setSelectedDateKey(dateKey);
  }, []);

  const mapPageRecords = useCallback(
    (rawRecords: FocusRecordsPageResult["records"]) =>
      mapFocusRecords(
        rawRecords,
        initialActivities,
        effectiveTimeZone,
        initialAllInventoryItems,
      ),
    [initialActivities, effectiveTimeZone, initialAllInventoryItems],
  );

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
    dateRequestSeqRef.current += 1;
    const preserveScopedSummaries =
      preserveScopedSummariesOnNextReconcileRef.current;
    preserveScopedSummariesOnNextReconcileRef.current = false;
    const prevSummaries = summaryByScopeRef.current;
    const nextSummaryByScope: Record<string, FocusSummaryData | null> =
      preserveScopedSummaries
        ? {
            ...prevSummaries,
            ...(initialSummary ? { [initialScopeKey]: initialSummary } : {}),
          }
        : {
            // Mantém o resumo do escopo ativo (e global) como stale-while-revalidate para evitar flash de métricas parciais (+)
            ...prevSummaries,
            ...(initialSummary ? { [initialScopeKey]: initialSummary } : {}),
          };
    const nextStaleSummaries = new Set<string>();
    if (!preserveScopedSummaries) {
      for (const key of Object.keys(nextSummaryByScope)) {
        if (key !== initialScopeKey || !initialSummary) {
          nextStaleSummaries.add(key);
        }
      }
    } else if (staleSummaryKeysRef.current.size > 0) {
      for (const key of staleSummaryKeysRef.current) {
        if (key !== initialScopeKey || !initialSummary) {
          nextStaleSummaries.add(key);
        }
      }
    }

    const staleActivityPagination = markPaginationBucketsStale(
      activityPaginationRef.current,
    ) as Record<string, PaginationBucket>;
    const staleScopePagination = markPaginationBucketsStale(
      scopePaginationRef.current,
    );
    const staleQueueItemPagination = markPaginationBucketsStale(
      queueItemPaginationRef.current,
    ) as Record<string, PaginationBucket>;
    const nextStaleDates = new Set(Object.keys(recordsByDateKeyRef.current));

    // Atualiza refs sincronamente para evitar race com os efeitos de fetch no mesmo commit
    activityPaginationRef.current = staleActivityPagination;
    scopePaginationRef.current = staleScopePagination;
    queueItemPaginationRef.current = staleQueueItemPagination;
    summaryByScopeRef.current = nextSummaryByScope;
    staleSummaryKeysRef.current = nextStaleSummaries;
    staleDateKeysRef.current = nextStaleDates;

    setEditedRecordsById({});
    setDeletedActivityIds(new Set());
    setDeletedRecordIds(new Set());
    setPreservedActivityIds(new Set());
    setInventoryStatusOverrides({});
    setActivityPagination(staleActivityPagination);
    setScopePagination(staleScopePagination);
    setQueueItemPagination(staleQueueItemPagination);
    setStaleSummaryKeys(nextStaleSummaries);
    setStaleDateKeys(nextStaleDates);
    setLoadingDateKey(null);
    setFailedDateKey(null);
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

  const prevInitialScopedPageRef = useRef(initialScopedPage);
  useEffect(() => {
    if (
      !initialScopedPage ||
      prevInitialScopedPageRef.current === initialScopedPage
    ) {
      return;
    }
    prevInitialScopedPageRef.current = initialScopedPage;
    scopePaginationRef.current = {
      ...scopePaginationRef.current,
      [initialScopedPage.scope]: buildPaginationBucket(initialScopedPage),
    };
    setScopedRecordsByFilter((prev) => ({
      ...prev,
      [initialScopedPage.scope]: initialScopedPage.records,
    }));
    setScopePagination(scopePaginationRef.current);
  }, [initialScopedPage]);

  const prevInitialQueueItemPageRef = useRef(initialQueueItemPage);
  useEffect(() => {
    if (
      !initialQueueItemPage ||
      prevInitialQueueItemPageRef.current === initialQueueItemPage
    ) {
      return;
    }
    prevInitialQueueItemPageRef.current = initialQueueItemPage;
    queueItemPaginationRef.current = {
      ...queueItemPaginationRef.current,
      [initialQueueItemPage.queueItemId]:
        buildPaginationBucket(initialQueueItemPage),
    };
    setQueueItemRecordsById((prev) => ({
      ...prev,
      [initialQueueItemPage.queueItemId]: initialQueueItemPage.records,
    }));
    setQueueItemPagination(queueItemPaginationRef.current);
  }, [initialQueueItemPage]);

  useEffect(() => {
    void revalidationEpoch;
    if (!activeQueueItemId || selectedActivityId) {
      setIsLoadingQueueItem(false);
      return;
    }
    const existingBucket = queueItemPaginationRef.current[activeQueueItemId];
    if (existingBucket?.initialized && !existingBucket.stale) {
      setIsLoadingQueueItem(false);
      return;
    }
    const targetQueueItemId = activeQueueItemId;
    const reqSeq = ++queueItemRequestSeqRef.current;
    let cancelled = false;
    setIsLoadingQueueItem(!existingBucket?.initialized);
    void getFocusRecordsPage(0, initialRecordsPageSize, "INVENTORY", {
      queueItemId: targetQueueItemId,
    })
      .then((res) => {
        if (cancelled || reqSeq !== queueItemRequestSeqRef.current) return;
        if (!res.success || !res.data) {
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }
        const mapped = mapPageRecords(res.data.records);
        setQueueItemRecordsById((prev) => ({
          ...prev,
          [targetQueueItemId]: mapped,
        }));
        setQueueItemPagination((prev) => ({
          ...prev,
          [targetQueueItemId]: buildPaginationBucket(res.data),
        }));
      })
      .finally(() => {
        if (!cancelled && reqSeq === queueItemRequestSeqRef.current) {
          setIsLoadingQueueItem(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    revalidationEpoch,
    activeQueueItemId,
    selectedActivityId,
    initialRecordsPageSize,
    mapPageRecords,
    t,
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
        setStaleSummaryKeys((prev) => {
          if (!prev.has(scopeKey)) return prev;
          const next = new Set(prev);
          next.delete(scopeKey);
          return next;
        });
      }
    },
    [],
  );

  // Ao trocar filtro de atividade (ou após revalidação do servidor), busca resumo exato + 1ª página da atividade
  // com token anti-race para descartar respostas obsoletas.
  useEffect(() => {
    void revalidationEpoch;
    const scopeKey = selectedActivityId ?? GLOBAL_SUMMARY_KEY;
    const hasFreshSummary =
      scopeKey in summaryByScopeRef.current &&
      !staleSummaryKeysRef.current.has(scopeKey);
    const hasLoadedActivityPage =
      !selectedActivityId ||
      Boolean(activityPaginationRef.current[selectedActivityId]?.initialized);

    if (hasFreshSummary && hasLoadedActivityPage) {
      return;
    }

    const reqSeq = ++filterRequestSeqRef.current;
    let cancelled = false;

    void (async () => {
      const [summaryRes, activityPageRes] = await Promise.all([
        hasFreshSummary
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
        setStaleSummaryKeys((prev) => {
          if (!prev.has(scopeKey)) return prev;
          const next = new Set(prev);
          next.delete(scopeKey);
          return next;
        });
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
        setActivityRecordsById((prev) => ({
          ...prev,
          [selectedActivityId]: mapPageRecords(pageData.records),
        }));
        setActivityPagination((prev) => ({
          ...prev,
          [selectedActivityId]: buildPaginationBucket(pageData),
        }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedActivityId, revalidationEpoch, mapPageRecords, t]);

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
    if (!(targetScope in scopedRecordsByFilterRef.current)) {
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
        setScopedRecordsByFilter((prev) => ({
          ...prev,
          [targetScope]: mapPageRecords(pageData.records),
        }));
        setScopePagination((prev) => ({
          ...prev,
          [targetScope]: buildPaginationBucket(pageData),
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
    mapPageRecords,
    t,
  ]);

  // Ao virar meia-noite, invalida o cache de resumo e recarrega o resumo do escopo atual
  const prevTodayIsoRef = useRef(todayIso);
  useEffect(() => {
    if (prevTodayIsoRef.current === todayIso) return;
    prevTodayIsoRef.current = todayIso;
    summaryByScopeRef.current = {};
    staleSummaryKeysRef.current = new Set();
    setSummaryByScope({});
    setStaleSummaryKeys(new Set());
    void refreshSummaryForScope(selectedActivityId);
  }, [todayIso, selectedActivityId, refreshSummaryForScope]);

  const activityById = useMemo(
    () => new Map(initialActivities.map((activity) => [activity.id, activity])),
    [initialActivities],
  );

  const recordOverlay = useMemo<FocusRecordOverlay>(
    () => ({
      activityById,
      deletedRecordIds,
      editedRecordsById,
      deletedActivityIds,
      preservedActivityIds,
      inventoryStatusOverrides,
    }),
    [
      activityById,
      deletedRecordIds,
      editedRecordsById,
      deletedActivityIds,
      preservedActivityIds,
      inventoryStatusOverrides,
    ],
  );

  const allRecords = useMemo(
    () =>
      buildSortedMergedRecords({
        lists: [initialRecords, extraRecords],
        overlay: recordOverlay,
        forceSort: extraRecords.length > 0,
      }),
    [initialRecords, extraRecords, recordOverlay],
  );

  // Verifica se a janela geral contígua já garante 100% dos registros do dia selecionado
  const isSelectedDateCoveredInMemory = useMemo(() => {
    if (!selectedDateKey) return true;
    const contiguousGlobalRecords = initialFilteredActivityPage
      ? [...initialRecords.slice(0, initialRecordsPageSize), ...extraRecords]
      : allRecords;
    return isDateFullyCoveredInMemory({
      records: contiguousGlobalRecords,
      hasMoreServerRecords,
      targetDateKey: selectedDateKey,
      timeZone: effectiveTimeZone,
    });
  }, [
    selectedDateKey,
    initialFilteredActivityPage,
    initialRecords,
    initialRecordsPageSize,
    extraRecords,
    allRecords,
    hasMoreServerRecords,
    effectiveTimeZone,
  ]);

  // Busca sob demanda os registros completos de um dia específico (scope=ALL) quando não coberto pela memória
  useEffect(() => {
    void revalidationEpoch;
    if (!selectedDateKey) {
      setLoadingDateKey(null);
      return;
    }

    const hasFreshCache =
      selectedDateKey in recordsByDateKeyRef.current &&
      !staleDateKeysRef.current.has(selectedDateKey);

    if (hasFreshCache || isSelectedDateCoveredInMemory) {
      setLoadingDateKey(null);
      return;
    }

    const targetDateKey = selectedDateKey;
    const reqSeq = ++dateRequestSeqRef.current;
    let cancelled = false;
    const hasStaleCachedData = targetDateKey in recordsByDateKeyRef.current;
    if (!hasStaleCachedData) {
      setLoadingDateKey(targetDateKey);
    }

    void (async () => {
      try {
        const res = await getFocusRecordsPage(0, 100, "ALL", {
          date: targetDateKey,
        });
        if (cancelled || reqSeq !== dateRequestSeqRef.current) return;
        if (!res.success || !res.data) {
          setFailedDateKey(targetDateKey);
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }
        const mapped = mapPageRecords(res.data.records);
        setFailedDateKey((prev) => (prev === targetDateKey ? null : prev));
        setRecordsByDateKey((prev) => ({
          ...prev,
          [targetDateKey]: mapped,
        }));
        setStaleDateKeys((prev) => {
          if (!prev.has(targetDateKey)) return prev;
          const next = new Set(prev);
          next.delete(targetDateKey);
          return next;
        });
      } finally {
        if (!cancelled && reqSeq === dateRequestSeqRef.current) {
          setLoadingDateKey((prev) => (prev === targetDateKey ? null : prev));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    selectedDateKey,
    revalidationEpoch,
    isSelectedDateCoveredInMemory,
    mapPageRecords,
    t,
  ]);

  const selectedDateRecords = useMemo<FocusRecord[] | null>(() => {
    if (!selectedDateKey) return null;

    const hasCachedDay = selectedDateKey in recordsByDateKey;
    const hasFreshCachedDay =
      hasCachedDay && !staleDateKeys.has(selectedDateKey);
    const useMemoryPool = isSelectedDateCoveredInMemory && !hasFreshCachedDay;
    if (!useMemoryPool && !hasCachedDay) {
      return [];
    }

    const sourceLists = useMemoryPool
      ? [allRecords]
      : [recordsByDateKey[selectedDateKey]];

    return buildSortedMergedRecords({
      lists: sourceLists,
      overlay: recordOverlay,
      forceSort: true,
      predicate: (transformed) => {
        const recDayKey = resolveDayKeyFromDateString(
          transformed.endTime || transformed.startTime,
          { isLocal: true, timeZone: effectiveTimeZone },
        );
        if (recDayKey !== selectedDateKey) {
          return false;
        }
        if (selectedActivityId) {
          return transformed.focusActivityId === selectedActivityId;
        }
        if (recordsScope === "PRODUCTIVE") {
          return !transformed.inventoryItemId;
        }
        if (recordsScope === "INVENTORY") {
          return Boolean(transformed.inventoryItemId);
        }
        return true;
      },
    });
  }, [
    selectedDateKey,
    recordsByDateKey,
    staleDateKeys,
    isSelectedDateCoveredInMemory,
    allRecords,
    recordOverlay,
    effectiveTimeZone,
    selectedActivityId,
    recordsScope,
  ]);

  const needsSelectedDateFetch = Boolean(
    selectedDateKey &&
      !(selectedDateKey in recordsByDateKey) &&
      !isSelectedDateCoveredInMemory,
  );
  const isLoadingSelectedDate =
    Boolean(selectedDateKey) &&
    (loadingDateKey === selectedDateKey ||
      (needsSelectedDateFetch && failedDateKey !== selectedDateKey));

  const activeScopedRecords = useMemo<FocusRecord[] | null>(() => {
    const rawBucket = selectedActivityId
      ? activityRecordsById[selectedActivityId]
      : recordsScope !== "ALL"
        ? scopedRecordsByFilter[recordsScope]
        : undefined;

    if (!rawBucket) {
      return null;
    }

    return buildSortedMergedRecords({
      lists: [rawBucket],
      overlay: recordOverlay,
      forceSort: Object.keys(editedRecordsById).length > 0,
      predicate: (transformed) => {
        if (selectedActivityId) {
          return transformed.focusActivityId === selectedActivityId;
        }
        if (recordsScope === "PRODUCTIVE") {
          return !transformed.inventoryItemId;
        }
        if (recordsScope === "INVENTORY") {
          return Boolean(transformed.inventoryItemId);
        }
        return true;
      },
    });
  }, [
    selectedActivityId,
    recordsScope,
    activityRecordsById,
    scopedRecordsByFilter,
    editedRecordsById,
    recordOverlay,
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
  const globalSummary = summaryByScope[GLOBAL_SUMMARY_KEY] ?? null;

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

  const activePaginationBucket = selectedActivityId
    ? selectedActivityPagination
    : recordsScope !== "ALL"
      ? activeRecordsScopePagination
      : undefined;

  const serverHasMoreForCurrentScope =
    activePaginationBucket?.hasMore ?? hasMoreServerRecords;

  const hasMoreRecordsToShow =
    analytics.recentRecords.length < analytics.relevantRecordsCount ||
    serverHasMoreForCurrentScope;

  const displayedTotalRecordsCount = selectedActivityId
    ? Math.max(
        analytics.relevantRecordsCount,
        selectedActivityPagination?.totalElements ??
          activeSummary?.totalRecordsCount ??
          0,
      )
    : recordsScope === "PRODUCTIVE"
      ? Math.max(
          analytics.relevantRecordsCount,
          activeRecordsScopePagination?.totalElements ??
            activeSummary?.totalRecordsCount ??
            0,
        )
      : recordsScope === "INVENTORY"
        ? Math.max(
            analytics.relevantRecordsCount,
            activeRecordsScopePagination?.totalElements ?? 0,
          )
        : Math.max(totalServerRecords, allRecords.length);

  // Com o resumo agregado do backend (`GET /focus-records/summary`), as métricas totais cobrem 100% do histórico
  const isPartialTotalWindow = Boolean(
    !activeSummary &&
      hasMoreServerRecords &&
      (!selectedActivityId || (selectedActivityPagination?.hasMore ?? true)),
  );

  const recentRecordsCount = analytics.recentRecords.length;
  const relevantRecordsCount = analytics.relevantRecordsCount;
  const showMoreAnalyticsRecords = analytics.showMoreRecords;

  const handleShowMoreRecords = useCallback(async () => {
    if (isLoadingMoreRecords) {
      return;
    }

    const nextVisibleTarget = recentRecordsCount + 10;
    if (
      recentRecordsCount < relevantRecordsCount &&
      (nextVisibleTarget <= relevantRecordsCount ||
        !serverHasMoreForCurrentScope)
    ) {
      showMoreAnalyticsRecords(10);
      return;
    }

    if (!serverHasMoreForCurrentScope) {
      showMoreAnalyticsRecords(10);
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
          filterRequestSeqRef.current += 1;
          const reloaded = await fetchStaleFirstTwoPages(
            (page) => getFocusActivityRecordsPage(targetActivityId, page),
            mapPageRecords,
          );
          if (reqSeq !== loadMoreSeqRef.current) return;
          if (!reloaded.ok) {
            toast.error(reloaded.error || t("loadMoreRecordsError"));
            return;
          }
          setActivityRecordsById((prev) => ({
            ...prev,
            [targetActivityId]: reloaded.records,
          }));
          setActivityPagination((prev) => ({
            ...prev,
            [targetActivityId]: reloaded.bucket,
          }));
          showMoreAnalyticsRecords(10);
          return;
        }

        const nextPage =
          currentBucket?.nextPage ?? Math.floor(relevantRecordsCount / 20);
        const res = await getFocusActivityRecordsPage(
          targetActivityId,
          nextPage,
        );
        if (reqSeq !== loadMoreSeqRef.current) return;
        if (!res.success || !res.data) {
          toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
          return;
        }

        const mapped = mapPageRecords(res.data.records);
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
          [targetActivityId]: buildPaginationBucket(res.data),
        }));
        showMoreAnalyticsRecords(10);
        return;
      }

      if (targetScope !== "ALL") {
        const currentBucket = scopePaginationRef.current[targetScope];
        if (currentBucket?.stale) {
          scopeRequestSeqRef.current += 1;
          const reloaded = await fetchStaleFirstTwoPages(
            (page) =>
              getFocusRecordsPage(page, initialRecordsPageSize, targetScope),
            mapPageRecords,
          );
          if (reqSeq !== loadMoreSeqRef.current) return;
          if (!reloaded.ok) {
            toast.error(reloaded.error || t("loadMoreRecordsError"));
            return;
          }
          setScopedRecordsByFilter((prev) => ({
            ...prev,
            [targetScope]: reloaded.records,
          }));
          setScopePagination((prev) => ({
            ...prev,
            [targetScope]: reloaded.bucket,
          }));
          showMoreAnalyticsRecords(10);
          return;
        }

        const nextPage =
          currentBucket?.nextPage ??
          Math.floor(relevantRecordsCount / initialRecordsPageSize);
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

        const mapped = mapPageRecords(res.data.records);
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
          [targetScope]: buildPaginationBucket(res.data),
        }));
        showMoreAnalyticsRecords(10);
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
      const mapped = mapPageRecords(res.data.records);
      if (mapped.length > 0) {
        setExtraRecords((prev) => mergeUniqueRecords(prev, mapped));
      }
      setLoadedRecordsPage(res.data.currentPage);
      setHasMoreServerRecords(res.data.hasMore);
      setTotalServerRecords(res.data.totalElements);
      showMoreAnalyticsRecords(10);
    } finally {
      if (reqSeq === loadMoreSeqRef.current) {
        setIsLoadingMoreRecords(false);
      }
    }
  }, [
    recentRecordsCount,
    relevantRecordsCount,
    showMoreAnalyticsRecords,
    selectedActivityId,
    recordsScope,
    serverHasMoreForCurrentScope,
    isLoadingMoreRecords,
    loadedRecordsPage,
    initialRecordsPageSize,
    mapPageRecords,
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
        allRecordsRef.current.find((r) => r.id === recordId) ??
        Object.values(recordsByDateKeyRef.current)
          .flat()
          .find((r) => r.id === recordId);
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
          setScopedRecordsByFilter((prev) =>
            removeRecordFromBucketMap(prev, recordId),
          );
          setActivityRecordsById(
            (prev) =>
              removeRecordFromBucketMap(prev, recordId) as Record<
                string,
                FocusRecord[]
              >,
          );
          setRecordsByDateKey(
            (prev) =>
              removeRecordFromBucketMap(prev, recordId) as Record<
                string,
                FocusRecord[]
              >,
          );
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
          setScopePagination((prev) =>
            adjustBucketTotal(prev, deletedScopeKey, -1),
          );
          const activityId = deletedRecord?.focusActivityId;
          if (activityId) {
            setActivityPagination(
              (prev) =>
                adjustBucketTotal(prev, activityId, -1) as Record<
                  string,
                  PaginationBucket
                >,
            );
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
          if (!deletedRecord?.inventoryItemId) {
            preserveScopedSummariesOnNextReconcileRef.current = false;
            const nextStale = new Set(Object.keys(summaryByScopeRef.current));
            staleSummaryKeysRef.current = nextStale;
            setStaleSummaryKeys(nextStale);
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
        ) ??
        allRecordsRef.current.find((r) => r.id === updatedRecord.id) ??
        Object.values(recordsByDateKeyRef.current)
          .flat()
          .find((r) => r.id === updatedRecord.id);

      setEditedRecordsById((prev) => ({
        ...prev,
        [updatedRecord.id]: updatedRecord,
      }));
      setExtraRecords((prev) =>
        prev.some((r) => r.id === updatedRecord.id)
          ? prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
          : prev,
      );
      setScopedRecordsByFilter((prev) =>
        updateRecordInBucketMap(prev, updatedRecord),
      );
      setActivityRecordsById((prev) =>
        updateRecordInActivityBuckets(prev, updatedRecord),
      );
      setRecordsByDateKey((prev) =>
        updateRecordInDateBuckets(prev, updatedRecord, effectiveTimeZone),
      );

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

      const oldActivityId = previousRecord?.focusActivityId;
      const newActivityId = updatedRecord.focusActivityId;
      if (previousRecord && oldActivityId !== newActivityId) {
        setActivityPagination((prev) => {
          let next: Partial<Record<string, PaginationBucket>> = prev;
          if (oldActivityId) {
            next = adjustBucketTotal(next, oldActivityId, -1);
          }
          if (newActivityId) {
            next = adjustBucketTotal(next, newActivityId, 1);
          }
          return next as Record<string, PaginationBucket>;
        });
      }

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
        const nextStale = new Set(Object.keys(summaryByScopeRef.current));
        staleSummaryKeysRef.current = nextStale;
        setStaleSummaryKeys(nextStale);
        void refreshSummaryForScope(selectedActivityId);
      } else {
        preserveScopedSummariesOnNextReconcileRef.current = true;
      }
    },
    [selectedActivityId, refreshSummaryForScope, effectiveTimeZone],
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
          ...Object.values(recordsByDateKeyRef.current),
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
        setRecordsByDateKey((prev) => {
          if (Object.keys(prev).length === 0) return prev;
          const next: Record<string, FocusRecord[]> = {};
          for (const [dateKey, list] of Object.entries(prev)) {
            next[dateKey] = list.filter(
              (r) => r.focusActivityId !== activityId,
            );
          }
          return next;
        });
        setTotalServerRecords((prev) => Math.max(0, prev - removedCount));
        setScopePagination((prev) =>
          adjustBucketTotal(prev, "PRODUCTIVE", -removedCount),
        );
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
        setRecordsByDateKey((prev) => {
          if (Object.keys(prev).length === 0) return prev;
          const next: Record<string, FocusRecord[]> = {};
          for (const [dateKey, list] of Object.entries(prev)) {
            next[dateKey] = list.map(clearActivityFromRecord);
          }
          return next;
        });
      }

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

      const nextScopeId =
        selectedActivityId === activityId ? null : selectedActivityId;
      preserveScopedSummariesOnNextReconcileRef.current = false;
      const nextStale = new Set(Object.keys(summaryByScopeRef.current));
      nextStale.delete(activityId);
      staleSummaryKeysRef.current = nextStale;
      setStaleSummaryKeys(nextStale);
      setSummaryByScope((prev) => {
        if (!(activityId in prev)) return prev;
        const next = { ...prev };
        delete next[activityId];
        return next;
      });
      void refreshSummaryForScope(nextScopeId);
    },
    [selectedActivityId, refreshSummaryForScope, effectiveTimeZone],
  );

  const activeQueueItemRecords = useMemo<FocusRecord[] | null>(() => {
    if (!activeQueueItemId) return null;
    const rawBucket = queueItemRecordsById[activeQueueItemId];
    if (!rawBucket) return null;
    return buildSortedMergedRecords({
      lists: [rawBucket],
      overlay: recordOverlay,
      forceSort: Object.keys(editedRecordsById).length > 0,
      predicate: (transformed) => Boolean(transformed.inventoryItemId),
    });
  }, [
    activeQueueItemId,
    queueItemRecordsById,
    recordOverlay,
    editedRecordsById,
  ]);

  const activeQueueItemBucket = activeQueueItemId
    ? queueItemPagination[activeQueueItemId]
    : undefined;
  const activeQueueItemDeletedCount = useMemo(() => {
    if (!activeQueueItemId || deletedRecordIds.size === 0) return 0;
    const rawBucket = queueItemRecordsById[activeQueueItemId] ?? [];
    let count = 0;
    for (const rec of rawBucket) {
      if (deletedRecordIds.has(rec.id)) count += 1;
    }
    return count;
  }, [activeQueueItemId, queueItemRecordsById, deletedRecordIds]);
  const activeQueueItemTotalCount = activeQueueItemId
    ? Math.max(
        activeQueueItemRecords?.length ?? 0,
        (activeQueueItemBucket?.totalElements ?? 0) -
          activeQueueItemDeletedCount,
      )
    : 0;
  const activeQueueItemHasMore = Boolean(activeQueueItemBucket?.hasMore);

  const handleShowMoreQueueItemRecords = useCallback(async () => {
    if (!activeQueueItemId || isLoadingMoreRecords) return;
    const currentBucket = queueItemPaginationRef.current[activeQueueItemId];
    if (!currentBucket?.hasMore) return;
    const reqSeq = ++loadMoreSeqRef.current;
    setIsLoadingMoreRecords(true);
    try {
      const nextPage = currentBucket.nextPage;
      const res = await getFocusRecordsPage(
        nextPage,
        initialRecordsPageSize,
        "INVENTORY",
        { queueItemId: activeQueueItemId },
      );
      if (reqSeq !== loadMoreSeqRef.current) return;
      if (!res.success || !res.data) {
        toast.error(!res.success ? res.error : t("loadMoreRecordsError"));
        return;
      }
      const mapped = mapPageRecords(res.data.records);
      if (mapped.length > 0) {
        setQueueItemRecordsById((prev) => ({
          ...prev,
          [activeQueueItemId]: mergeUniqueRecords(
            prev[activeQueueItemId] ?? [],
            mapped,
          ),
        }));
      }
      setQueueItemPagination((prev) => ({
        ...prev,
        [activeQueueItemId]: buildPaginationBucket(res.data),
      }));
    } finally {
      if (reqSeq === loadMoreSeqRef.current) {
        setIsLoadingMoreRecords(false);
      }
    }
  }, [
    activeQueueItemId,
    isLoadingMoreRecords,
    initialRecordsPageSize,
    mapPageRecords,
    t,
  ]);

  return {
    allRecords,
    analytics,
    recordsScope,
    setRecordsScope,
    selectedDateKey,
    setSelectedDateKey: handleSetSelectedDateKey,
    selectedDateRecords,
    isLoadingSelectedDate,
    isLoadingRecordsScope,
    activeQueueItemRecords,
    activeQueueItemTotalCount,
    activeQueueItemHasMore,
    isLoadingQueueItem,
    handleShowMoreQueueItemRecords,
    todayProductiveMinutes: analytics.globalTodayProductiveMinutes,
    todayRewardableMinutes: analytics.globalTodayRewardableMinutes,
    todayDurationByActivityId: analytics.todayDurationByActivityId,
    globalSummary,
    hasSummary: activeSummary !== null,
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
