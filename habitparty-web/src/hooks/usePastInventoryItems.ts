"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listPastInventoryItems } from "@/actions/inventoryActions";
import type { PastStatusFilter } from "@/components/inventory/InventoryPastItemsView";
import type { InventoryPastPageResponseDTO } from "@/types/inventory";

interface UsePastInventoryItemsParams {
  enabled: boolean;
  loadErrorFallback: string;
}

/**
 * Isola estado, debounce de busca e proteção contra respostas fora de ordem
 * da aba "Usados / Descartados" na tela de Inventário.
 */
export function usePastInventoryItems({
  enabled,
  loadErrorFallback,
}: UsePastInventoryItemsParams) {
  const [pastStatusFilter, setPastStatusFilter] =
    useState<PastStatusFilter>("ALL");
  const [pastSearchQuery, setPastSearchQuery] = useState("");
  const [pastPage, setPastPage] = useState(0);
  const [pastPageData, setPastPageData] =
    useState<InventoryPastPageResponseDTO | null>(null);
  const [isLoadingPastItems, setIsLoadingPastItems] = useState(false);
  const [pastItemsError, setPastItemsError] = useState<string | null>(null);
  const pastRequestSeqRef = useRef(0);

  const loadPastItems = useCallback(
    async (opts?: {
      status?: PastStatusFilter;
      search?: string;
      page?: number;
    }) => {
      const targetStatus = opts?.status ?? pastStatusFilter;
      const targetSearch = opts?.search ?? pastSearchQuery;
      const targetPage = opts?.page ?? pastPage;
      const reqSeq = ++pastRequestSeqRef.current;

      setIsLoadingPastItems(true);
      setPastItemsError(null);
      try {
        const res = await listPastInventoryItems({
          status: targetStatus,
          search: targetSearch,
          page: targetPage,
          size: 24,
        });
        if (reqSeq !== pastRequestSeqRef.current) return;
        if (!res.success || !res.data) {
          setPastItemsError((!res.success && res.error) || loadErrorFallback);
        } else {
          setPastPageData(res.data);
        }
      } catch {
        if (reqSeq !== pastRequestSeqRef.current) return;
        setPastItemsError(loadErrorFallback);
      } finally {
        if (reqSeq === pastRequestSeqRef.current) {
          setIsLoadingPastItems(false);
        }
      }
    },
    [pastPage, pastSearchQuery, pastStatusFilter, loadErrorFallback],
  );

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(
      () => {
        void loadPastItems({
          status: pastStatusFilter,
          search: pastSearchQuery,
          page: pastPage,
        });
      },
      pastSearchQuery ? 250 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [enabled, pastStatusFilter, pastSearchQuery, pastPage, loadPastItems]);

  const handleStatusFilterChange = useCallback((next: PastStatusFilter) => {
    setPastStatusFilter(next);
    setPastPage(0);
  }, []);

  const handleSearchQueryChange = useCallback((next: string) => {
    setPastSearchQuery(next);
    setPastPage(0);
  }, []);

  const handleRefresh = useCallback(() => {
    void loadPastItems();
  }, [loadPastItems]);

  return {
    pastStatusFilter,
    pastSearchQuery,
    pastPage,
    pastPageData,
    isLoadingPastItems,
    pastItemsError,
    setPastPage,
    handleStatusFilterChange,
    handleSearchQueryChange,
    handleRefresh,
  };
}
