"use client";

import { useTranslations } from "next-intl";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  deleteTransactionAction,
  deleteTransactionsBatchAction,
  restoreTransactionsBatchAction,
  reverseTransactionAction,
  updateTransactionNoteAction,
} from "@/actions/historyActions";
import { useUserStore } from "@/store/userStore";
import type { TransactionHistoryResponseDTO } from "@/types/history";

interface UseHistoryMutationsParams {
  selectableIds: string[];
  selectableIdsSignature: string;
  selectedTransaction: TransactionHistoryResponseDTO | null;
  setSelectedTransaction: Dispatch<
    SetStateAction<TransactionHistoryResponseDTO | null>
  >;
  onCloseDrawer: () => void;
}

export function useHistoryMutations({
  selectableIds,
  selectableIdsSignature,
  selectedTransaction,
  setSelectedTransaction,
  onCloseDrawer,
}: UseHistoryMutationsParams) {
  const t = useTranslations("history.table");
  const updateUserPartial = useUserStore((s) => s.updateUserPartial);

  const [pendingDelete, setPendingDelete] =
    useState<TransactionHistoryResponseDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingReverse, setPendingReverse] =
    useState<TransactionHistoryResponseDTO | null>(null);
  const [isReversing, setIsReversing] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkRestoring, setIsBulkRestoring] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const desktopSelectAllRef = useRef<HTMLInputElement>(null);
  const mobileSelectAllRef = useRef<HTMLInputElement>(null);
  const selectedTransactionIdRef = useRef<string | null>(
    selectedTransaction?.id ?? null,
  );
  const restoringIdRef = useRef<string | null>(null);
  const isBulkRestoringRef = useRef(false);

  useEffect(() => {
    selectedTransactionIdRef.current = selectedTransaction?.id ?? null;
  }, [selectedTransaction?.id]);

  useEffect(() => {
    restoringIdRef.current = restoringId;
  }, [restoringId]);

  useEffect(() => {
    isBulkRestoringRef.current = isBulkRestoring;
  }, [isBulkRestoring]);

  // Limpa seleções obsoletas ao mudar de página ou filtros (evita reaparecimento fantasma ao voltar para a página anterior)
  // biome-ignore lint/correctness/useExhaustiveDependencies: Limpa seleção sempre que o conjunto visível de IDs muda
  useEffect(() => {
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, [selectableIdsSignature]);

  // Interseção derivada diretamente no render: evita 1 frame com seleção obsoleta ou `isAllSelected` falso ao trocar página/filtro
  const visibleSelectedIds = useMemo(() => {
    if (selectedIds.size === 0) return selectedIds;
    const visible = new Set(selectableIds);
    const filtered = new Set<string>();
    for (const id of selectedIds) {
      if (visible.has(id)) filtered.add(id);
    }
    return filtered;
  }, [selectedIds, selectableIds]);

  const selectedCount = visibleSelectedIds.size;
  const isAllSelected =
    selectableIds.length > 0 && selectedCount === selectableIds.length;
  const isPartiallySelected = selectedCount > 0 && !isAllSelected;

  useEffect(() => {
    if (desktopSelectAllRef.current) {
      desktopSelectAllRef.current.indeterminate = isPartiallySelected;
    }
    if (mobileSelectAllRef.current) {
      mobileSelectAllRef.current.indeterminate = isPartiallySelected;
    }
  }, [isPartiallySelected]);

  const handleToggleSelect = useCallback(
    (tx: TransactionHistoryResponseDTO) => {
      const id = tx.id;
      if (!id) return;
      setSelectedIds((prev) => {
        const visible = new Set(selectableIds);
        const next = new Set([...prev].filter((item) => visible.has(item)));
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [selectableIds],
  );

  const handleToggleSelectAll = useCallback(() => {
    setSelectedIds(isAllSelected ? new Set() : new Set(selectableIds));
  }, [isAllSelected, selectableIds]);

  const handleClearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const showUndoRestoreToast = useCallback(
    (message: string, idsToRestore: string[]) => {
      let restoring = false;
      toast.success(message, {
        duration: 7000,
        action: {
          label: t("toasts.undoAction"),
          onClick: () => {
            if (restoring) return;
            restoring = true;
            const loadingToastId = toast.loading(t("toasts.restoring"));
            void (async () => {
              try {
                const restoreRes =
                  await restoreTransactionsBatchAction(idsToRestore);
                if (!restoreRes.success) {
                  restoring = false;
                  toast.error(restoreRes.error || t("toasts.restoreError"), {
                    id: loadingToastId,
                  });
                  return;
                }
                const restoredCount =
                  restoreRes.data?.affectedCount ?? idsToRestore.length;
                toast.success(
                  t("toasts.restoreSuccess", { count: restoredCount }),
                  { id: loadingToastId },
                );
              } catch {
                restoring = false;
                toast.error(t("toasts.restoreError"), { id: loadingToastId });
              }
            })();
          },
        },
      });
    },
    [t],
  );

  const handleConfirmBulkDelete = useCallback(async () => {
    const ids = [...visibleSelectedIds];
    if (ids.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const res = await deleteTransactionsBatchAction(ids);
      if (!res.success) {
        toast.error(res.error || t("bulk.deleteError"));
        return;
      }
      const affectedCount = res.data?.affectedCount ?? ids.length;
      if (affectedCount === 0) {
        toast.info(t("bulk.nothingDeleted"));
      } else {
        showUndoRestoreToast(
          t("bulk.deleteSuccess", { count: affectedCount }),
          ids,
        );
      }
      if (
        selectedTransaction?.id &&
        visibleSelectedIds.has(selectedTransaction.id)
      ) {
        onCloseDrawer();
      }
      setSelectedIds(new Set());
      setIsBulkModalOpen(false);
    } catch {
      toast.error(t("bulk.deleteError"));
    } finally {
      setIsBulkDeleting(false);
    }
  }, [
    onCloseDrawer,
    selectedTransaction?.id,
    showUndoRestoreToast,
    t,
    visibleSelectedIds,
  ]);

  const handleRequestRestore = useCallback(
    async (tx: TransactionHistoryResponseDTO) => {
      const id = tx.id;
      if (!id || restoringIdRef.current || isBulkRestoringRef.current) return;
      restoringIdRef.current = id;
      setRestoringId(id);
      try {
        const res = await restoreTransactionsBatchAction([id]);
        if (!res.success) {
          toast.error(res.error || t("toasts.restoreError"));
          return;
        }
        const restoredCount = res.data?.affectedCount ?? 1;
        toast.success(t("toasts.restoreSuccess", { count: restoredCount }));
        setSelectedIds((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        if (selectedTransactionIdRef.current === id) {
          onCloseDrawer();
        }
      } catch {
        toast.error(t("toasts.restoreError"));
      } finally {
        restoringIdRef.current = null;
        setRestoringId(null);
      }
    },
    [onCloseDrawer, t],
  );

  const handleConfirmBulkRestore = useCallback(async () => {
    const ids = [...visibleSelectedIds];
    if (
      ids.length === 0 ||
      isBulkRestoringRef.current ||
      restoringIdRef.current
    ) {
      return;
    }
    isBulkRestoringRef.current = true;
    setIsBulkRestoring(true);
    try {
      const res = await restoreTransactionsBatchAction(ids);
      if (!res.success) {
        toast.error(res.error || t("toasts.restoreError"));
        return;
      }
      const restoredCount = res.data?.affectedCount ?? ids.length;
      toast.success(t("toasts.restoreSuccess", { count: restoredCount }));
      if (
        selectedTransactionIdRef.current &&
        visibleSelectedIds.has(selectedTransactionIdRef.current)
      ) {
        onCloseDrawer();
      }
      setSelectedIds(new Set());
    } catch {
      toast.error(t("toasts.restoreError"));
    } finally {
      isBulkRestoringRef.current = false;
      setIsBulkRestoring(false);
    }
  }, [onCloseDrawer, t, visibleSelectedIds]);

  const handleRequestDelete = useCallback(
    (tx: TransactionHistoryResponseDTO) => setPendingDelete(tx),
    [],
  );

  const handleRequestReverse = useCallback(
    (tx: TransactionHistoryResponseDTO) => setPendingReverse(tx),
    [],
  );

  const handleConfirmReverse = useCallback(async () => {
    if (!pendingReverse?.id) return;
    const txId = pendingReverse.id;
    setIsReversing(true);
    try {
      const res = await reverseTransactionAction(txId);
      if (!res.success) {
        toast.error(res.error || t("toasts.reverseError"));
        return;
      }
      if (!res.data) {
        toast.error(t("toasts.reverseError"));
        return;
      }
      if (typeof res.data.currentCoins === "number") {
        updateUserPartial({ currentCoins: res.data.currentCoins });
      }
      const reversedAt = res.data.reversedAt ?? new Date().toISOString();
      setSelectedTransaction((prev) =>
        prev && prev.id === txId
          ? {
              ...prev,
              reversedAt,
              reversible: false,
              noteEditable: false,
            }
          : prev,
      );
      setPendingReverse(null);
      toast.success(t("toasts.reverseSuccess"));
    } catch {
      toast.error(t("toasts.reverseError"));
    } finally {
      setIsReversing(false);
    }
  }, [pendingReverse?.id, setSelectedTransaction, t, updateUserPartial]);

  const handleUpdateNote = useCallback(
    async (txId: string, note: string | null): Promise<boolean> => {
      try {
        const res = await updateTransactionNoteAction(txId, note);
        if (!res.success) {
          toast.error(res.error || t("toasts.noteSaveError"));
          return false;
        }
        if (!res.data) {
          toast.error(t("toasts.noteSaveError"));
          return false;
        }
        setSelectedTransaction((prev) =>
          prev && prev.id === txId
            ? { ...prev, description: res.data?.description ?? undefined }
            : prev,
        );
        toast.success(t("toasts.noteSaved"));
        return true;
      } catch {
        toast.error(t("toasts.noteSaveError"));
        return false;
      }
    },
    [setSelectedTransaction, t],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete?.id) return;
    const deletedId = pendingDelete.id;
    setIsDeleting(true);
    try {
      const res = await deleteTransactionAction(deletedId);
      if (!res.success) {
        toast.error(res.error || t("toasts.deleteError"));
        return;
      }
      showUndoRestoreToast(t("toasts.deleteSuccess"), [deletedId]);

      setSelectedIds((prev) => {
        if (!prev.has(deletedId)) return prev;
        const next = new Set(prev);
        next.delete(deletedId);
        return next;
      });
      if (selectedTransaction?.id === deletedId) {
        onCloseDrawer();
      }
      setPendingDelete(null);
    } catch {
      toast.error(t("toasts.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  }, [
    onCloseDrawer,
    pendingDelete?.id,
    selectedTransaction?.id,
    showUndoRestoreToast,
    t,
  ]);

  return {
    pendingDelete,
    setPendingDelete,
    isDeleting,
    pendingReverse,
    setPendingReverse,
    isReversing,
    visibleSelectedIds,
    selectedCount,
    isAllSelected,
    isBulkModalOpen,
    setIsBulkModalOpen,
    isBulkDeleting,
    isBulkRestoring,
    restoringId,
    desktopSelectAllRef,
    mobileSelectAllRef,
    handleToggleSelect,
    handleToggleSelectAll,
    handleClearSelection,
    handleConfirmBulkDelete,
    handleConfirmBulkRestore,
    handleRequestRestore,
    handleRequestDelete,
    handleRequestReverse,
    handleConfirmReverse,
    handleUpdateNote,
    handleConfirmDelete,
  };
}
