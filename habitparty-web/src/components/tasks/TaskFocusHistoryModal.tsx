"use client";

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileText,
  History,
  Loader2,
  Pencil,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getFocusRecordsPage,
  getTaskFocusRecords,
  listFocusActivities,
} from "@/actions/focusActions";
import { BaseModal } from "@/components/ui/BaseModal";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import { Pagination } from "@/components/ui/Pagination";
import { PartialReversalWarningBox } from "@/components/ui/PartialReversalWarningBox";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { dispatchTaskFocusRecorded } from "@/hooks/useFocusTaskSync";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusRecord,
} from "@/types/focus";
import type { PartialReversalConfirmationData, Task } from "@/types/task";
import { formatCoins, formatDateTime } from "@/utils";
import {
  formatFocusMinutes,
  formatFocusRecordDuration,
} from "@/utils/focusFormatters";
import { mapFocusRecords } from "@/utils/focusMapper";
import { resolveFocusRecordTitle } from "@/utils/focusRecordDisplay";
import { executeDeleteFocusRecord } from "@/utils/focusRecordMutations";
import { evaluateClientPartialReversal } from "@/utils/partialReversal";

const FocusManualRecordModal = dynamic(
  () =>
    import("@/components/focus/modals/FocusManualRecordModal").then(
      (mod) => mod.FocusManualRecordModal,
    ),
  { ssr: false },
);

export interface TaskFocusHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  isReadOnly?: boolean;
  onTaskUpdate?: (updatedTask: Task) => void;
}

export function TaskFocusHistoryModal({
  isOpen,
  onClose,
  task,
  isReadOnly = false,
  onTaskUpdate,
}: TaskFocusHistoryModalProps) {
  const t = useTranslations("tasks.detailsPopover.focusHistoryModal");
  const tPartialReversal = useTranslations(
    "ui.confirmationModal.partialReversal",
  );
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const { dateFormat } = useDateFormat();
  const { timeFormat } = useTimeFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const userTotalXp = useUserStore((s) => s.user?.totalXp ?? 0);
  const userCurrentCoins = useUserStore((s) => s.user?.currentCoins ?? 0);

  const [page, setPage] = useState(0);
  const [records, setRecords] = useState<FocusRecord[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const [activities, setActivities] = useState<FocusActivity[]>([]);
  const activitiesRef = useRef<FocusActivity[]>([]);
  const [dailyQuotaRecords, setDailyQuotaRecords] = useState<FocusRecord[]>([]);
  const quotaRecordsLoadedRef = useRef(false);
  const [editingRecord, setEditingRecord] = useState<FocusRecord | null>(null);

  const [localMinutes, setLocalMinutes] = useState(
    task?.totalFocusMinutes ?? 0,
  );
  const [localCycles, setLocalCycles] = useState(task?.focusCyclesCount ?? 0);

  const [pendingDeleteRecord, setPendingDeleteRecord] =
    useState<FocusRecord | null>(null);
  const [deletePartialReversalConflict, setDeletePartialReversalConflict] =
    useState<PartialReversalConfirmationData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const localDeletePartialReversal = useMemo(() => {
    if (!pendingDeleteRecord || pendingDeleteRecord.inventoryItemId) {
      return null;
    }
    return evaluateClientPartialReversal(
      pendingDeleteRecord.xpEarned ?? 0,
      Number(pendingDeleteRecord.coinsEarned ?? 0),
      { totalXp: userTotalXp, currentCoins: userCurrentCoins },
    );
  }, [pendingDeleteRecord, userTotalXp, userCurrentCoins]);

  const activeDeletePartialReversal =
    deletePartialReversalConflict ?? localDeletePartialReversal;

  useEffect(() => {
    if (task) {
      setLocalMinutes(task.totalFocusMinutes ?? 0);
      setLocalCycles(task.focusCyclesCount ?? 0);
    }
  }, [task]);

  const loadPage = useCallback(
    async (pageToLoad: number, knownActivities?: FocusActivity[]) => {
      if (!task?.id) return;
      const reqSeq = ++loadSeqRef.current;
      setLoadError(null);
      setIsLoading(true);
      try {
        const res = await getTaskFocusRecords(task.id, pageToLoad);
        if (reqSeq !== loadSeqRef.current) return;
        if (res.success && res.data) {
          setRecords(
            mapFocusRecords(
              res.data.records,
              knownActivities ?? activitiesRef.current,
              userTimeZone,
            ),
          );
          setTotalPages(res.data.totalPages);
          setTotalElements(res.data.totalElements);
        } else {
          setLoadError(
            (!res.success ? res.error : undefined) || t("loadErrorTitle"),
          );
        }
      } catch {
        if (reqSeq === loadSeqRef.current) {
          setLoadError(t("loadErrorTitle"));
        }
      } finally {
        if (reqSeq === loadSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [task?.id, userTimeZone, t],
  );

  useEffect(() => {
    if (!isOpen || !task?.id) {
      loadSeqRef.current += 1;
      quotaRecordsLoadedRef.current = false;
      setLoadError(null);
      return;
    }
    let cancelled = false;
    const reqSeq = ++loadSeqRef.current;
    quotaRecordsLoadedRef.current = false;
    setPage(0);
    setLoadError(null);
    setIsLoading(true);

    void (async () => {
      try {
        const [actRes, recordsRes] = await Promise.all([
          listFocusActivities(),
          getTaskFocusRecords(task.id, 0),
        ]);
        if (cancelled || reqSeq !== loadSeqRef.current) return;
        const loadedActivities =
          actRes.success && actRes.data ? actRes.data : [];
        if (actRes.success && actRes.data) {
          activitiesRef.current = actRes.data;
          setActivities(actRes.data);
        }
        if (recordsRes.success && recordsRes.data) {
          setRecords(
            mapFocusRecords(
              recordsRes.data.records,
              loadedActivities,
              userTimeZone,
            ),
          );
          setTotalPages(recordsRes.data.totalPages);
          setTotalElements(recordsRes.data.totalElements);
        } else {
          setLoadError(
            (!recordsRes.success ? recordsRes.error : undefined) ||
              t("loadErrorTitle"),
          );
        }
      } catch {
        if (!cancelled && reqSeq === loadSeqRef.current) {
          setLoadError(t("loadErrorTitle"));
        }
      } finally {
        if (!cancelled && reqSeq === loadSeqRef.current) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      loadSeqRef.current += 1;
    };
  }, [isOpen, task?.id, userTimeZone, t]);

  const ensureDailyQuotaLoaded = useCallback(async () => {
    if (quotaRecordsLoadedRef.current) return;
    quotaRecordsLoadedRef.current = true;
    const quotaRes = await getFocusRecordsPage(0, 100);
    if (quotaRes.success && quotaRes.data) {
      setDailyQuotaRecords(
        mapFocusRecords(
          quotaRes.data.records,
          activitiesRef.current,
          userTimeZone,
        ),
      );
    } else {
      quotaRecordsLoadedRef.current = false;
    }
  }, [userTimeZone]);

  const focusableTasksForModal = useMemo<FocusableTaskItem[]>(() => {
    if (!task) return [];
    return [
      {
        id: task.id,
        title: task.title,
        type: task.type === "daily" ? "daily" : "todo",
        totalFocusMinutes: localMinutes,
        focusCyclesCount: localCycles,
        completed: task.completed,
      },
    ];
  }, [task, localMinutes, localCycles]);

  const handlePageChange = (newPageOneBased: number) => {
    const nextZeroBased = Math.max(0, newPageOneBased - 1);
    setPage(nextZeroBased);
    void loadPage(nextZeroBased);
  };

  const handleRequestEdit = (record: FocusRecord) => {
    if (isReadOnly) return;
    setEditingRecord(record);
    void ensureDailyQuotaLoaded();
  };

  const handleRecordUpdated = (updatedRecord: FocusRecord) => {
    if (isReadOnly || !editingRecord || !task) return;
    const oldMins = Math.max(1, editingRecord.durationMinutes);
    const oldPomos = editingRecord.completedPomos ?? 0;

    setDailyQuotaRecords((prev) =>
      prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)),
    );

    // `applyUpdatedFocusRecordSideEffects` (no FocusManualRecordModal) já disparou
    // `dispatchTaskFocusRecorded` com o delta exato para tarefa antiga e nova — não duplicar aqui.
    if (updatedRecord.taskId !== task.id) {
      const nextMins = Math.max(0, localMinutes - oldMins);
      const nextCycles = Math.max(0, localCycles - oldPomos);
      setLocalMinutes(nextMins);
      setLocalCycles(nextCycles);
      onTaskUpdate?.({
        ...task,
        totalFocusMinutes: nextMins,
        focusCyclesCount: nextCycles,
      });

      if (records.length <= 1 && page > 0) {
        const previousPage = page - 1;
        setPage(previousPage);
        void loadPage(previousPage);
      } else {
        void loadPage(page);
      }
      return;
    }

    const newMins = Math.max(1, updatedRecord.durationMinutes);
    const newPomos = updatedRecord.completedPomos ?? 0;
    const deltaMins = newMins - oldMins;
    const deltaPomos = newPomos - oldPomos;
    const nextMins = Math.max(0, localMinutes + deltaMins);
    const nextCycles = Math.max(0, localCycles + deltaPomos);
    setLocalMinutes(nextMins);
    setLocalCycles(nextCycles);
    onTaskUpdate?.({
      ...task,
      totalFocusMinutes: nextMins,
      focusCyclesCount: nextCycles,
    });
    void loadPage(page);
  };

  const handleRequestDelete = (record: FocusRecord) => {
    if (isReadOnly) return;
    setDeletePartialReversalConflict(null);
    setPendingDeleteRecord(record);
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setPendingDeleteRecord(null);
    setDeletePartialReversalConflict(null);
  };

  const handleConfirmDelete = async () => {
    if (isReadOnly || !pendingDeleteRecord || !task) return;
    const recordToDelete = pendingDeleteRecord;
    const confirmPartialReversal = Boolean(activeDeletePartialReversal);
    setIsDeleting(true);
    try {
      const result = await executeDeleteFocusRecord(
        recordToDelete.id,
        {
          success: t("deleteRecordSuccess"),
          error: t("deleteRecordError"),
        },
        () => {
          const removedMins = Math.max(1, recordToDelete.durationMinutes);
          const removedPomos = recordToDelete.completedPomos ?? 0;
          const nextMins = Math.max(0, localMinutes - removedMins);
          const nextCycles = Math.max(0, localCycles - removedPomos);

          setDailyQuotaRecords((prev) =>
            prev.filter((r) => r.id !== recordToDelete.id),
          );
          setLocalMinutes(nextMins);
          setLocalCycles(nextCycles);

          dispatchTaskFocusRecorded({
            taskId: task.id,
            durationMinutes: -removedMins,
            cycles: -removedPomos,
          });

          onTaskUpdate?.({
            ...task,
            totalFocusMinutes: nextMins,
            focusCyclesCount: nextCycles,
          });

          if (records.length <= 1 && page > 0) {
            const previousPage = page - 1;
            setPage(previousPage);
            void loadPage(previousPage);
          } else {
            void loadPage(page);
          }
        },
        true,
        recordToDelete,
        confirmPartialReversal,
      );
      if (result.status === "partial_reversal_required") {
        setDeletePartialReversalConflict(result.details);
        return;
      }
      if (result.status === "deleted") {
        setPendingDeleteRecord(null);
        setDeletePartialReversalConflict(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="max-w-2xl"
        title={t("title")}
        description={task.title}
        headerExtra={
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:bg-gold/15 dark:border-gold/40 flex items-center justify-center dark:text-gold shrink-0">
            <History size={16} />
          </div>
        }
      >
        <div className="flex flex-col gap-3 mt-1">
          {/* Barra de Resumo de Esforço Acumulado */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-surface/70 border border-neutral-700 dark:border-primary/25">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:bg-gold/15 dark:border-gold/30 dark:text-gold flex items-center justify-center shrink-0">
                <Timer size={15} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-tiny text-neutral-400">
                  {t("totalAccumulated")}
                </span>
                <span className="text-xs font-bold text-neutral-100 truncate">
                  {formatFocusMinutes(localMinutes)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 text-primary dark:bg-primary-dark/40 dark:border-primary/30 dark:text-primary-light flex items-center justify-center shrink-0">
                <CheckCircle2 size={15} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-tiny text-neutral-400">
                  {t("cyclesLabel", { cycles: localCycles })}
                </span>
                <span className="text-xs font-bold text-neutral-100 truncate">
                  {localCycles}
                </span>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 flex items-center gap-2 pt-1.5 sm:pt-0 border-t border-neutral-700/60 dark:border-white/8 sm:border-t-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Calendar size={15} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-tiny text-neutral-400">
                  {t("sessionsCount", { count: totalElements })}
                </span>
                <span className="text-xs font-bold text-neutral-100 truncate">
                  {totalElements}
                </span>
              </div>
            </div>
          </div>

          {/* Lista de Registros */}
          <div className="flex flex-col gap-2 min-h-[220px] max-h-[360px] overflow-y-auto custom-scrollbar pr-1">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-neutral-400">
                <Loader2
                  size={24}
                  className="animate-spin text-primary dark:text-gold"
                  aria-hidden="true"
                />
                <span className="text-xs">{t("loading")}</span>
              </div>
            ) : loadError ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border border-dashed border-red-500/35 bg-red-500/5 gap-2.5">
                <AlertCircle
                  size={26}
                  className="text-danger-400"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-neutral-200">
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={() => void loadPage(page)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface hover:bg-surface-hover border border-neutral-700 dark:border-white/15 text-neutral-100 transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{t("retryButton")}</span>
                </button>
              </div>
            ) : records.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border border-dashed border-neutral-700 dark:border-primary/30 bg-card/40">
                <History
                  size={28}
                  className="text-neutral-500 mb-2"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-neutral-200">
                  {t("emptyTitle")}
                </span>
                <p className="text-tiny text-neutral-400 mt-1 max-w-sm">
                  {t("emptyDescription")}
                </p>
              </div>
            ) : (
              records.map((rec) => {
                const durationFormatted = formatFocusRecordDuration(
                  rec.startTime,
                  rec.endTime,
                  rec.durationMinutes,
                );

                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-card dark:bg-surface/60 border border-neutral-700/80 dark:border-primary/20 hover:border-amber-500/40 dark:hover:border-gold/40 transition-colors"
                  >
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-neutral-100 truncate">
                          {
                            resolveFocusRecordTitle(rec, t("directTaskFocus"))
                              .title
                          }
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-tiny font-bold bg-amber-500/15 border border-amber-500/35 text-gold-ink dark:bg-gold/15 dark:border-gold/30 dark:text-gold shrink-0">
                          {durationFormatted}
                        </span>
                        {rec.completedPomos && rec.completedPomos > 0 ? (
                          <span className="px-1.5 py-0.5 rounded text-tiny font-semibold bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-400 shrink-0">
                            ✓ {rec.completedPomos} Pomo
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 text-tiny text-neutral-400 mt-0.5 flex-wrap">
                        <span>
                          {formatDateTime(rec.endTime || rec.startTime, {
                            isLocal: true,
                            timeZone: userTimeZone,
                            locale,
                            dateFormat,
                            timeFormat,
                          })}
                        </span>

                        {((rec.xpEarned ?? 0) > 0 ||
                          (rec.coinsEarned ?? 0) > 0) && (
                          <span className="inline-flex items-center gap-1.5 text-neutral-300">
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-primary dark:text-primary-light font-semibold">
                              <Sparkles size={10} aria-hidden="true" />+
                              {rec.xpEarned ?? 0} {isGamified ? "XP" : "pts"}
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-gold-ink dark:text-gold font-semibold">
                              +{formatCoins(rec.coinsEarned ?? 0, { locale })}
                              <CoinIcon size={10} />
                            </span>
                          </span>
                        )}
                      </div>

                      {rec.notes && (
                        <div className="flex items-start gap-1 mt-1 text-tiny text-neutral-300 bg-surface/70 dark:bg-white/5 rounded-md px-2 py-1 border border-neutral-700/60 dark:border-white/5">
                          <FileText
                            size={11}
                            className="text-neutral-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2 italic">
                            "{rec.notes}"
                          </span>
                        </div>
                      )}
                    </div>

                    {!isReadOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRequestEdit(rec)}
                          title={t("editRecordAria")}
                          aria-label={t("editRecordAria")}
                          className="p-1.5 rounded-lg border border-transparent hover:border-amber-500/40 dark:hover:border-gold/40 text-neutral-400 hover:text-amber-700 dark:hover:text-gold hover:bg-amber-500/10 dark:hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 transition-colors cursor-pointer shrink-0"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRequestDelete(rec)}
                          title={t("deleteRecordAria")}
                          aria-label={t("deleteRecordAria")}
                          className="p-1.5 rounded-lg border border-transparent hover:border-red-500/40 text-neutral-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Paginação */}
          {totalPages > 1 && (
            <Pagination
              currentPage={page + 1}
              totalPages={totalPages}
              totalItems={totalElements}
              itemsPerPage={20}
              itemLabel={t("paginationItemLabel")}
              isCompact
              onPageChange={handlePageChange}
            />
          )}
        </div>
      </BaseModal>

      {/* Modal de Edição Completa de Registro */}
      {!isReadOnly && editingRecord && (
        <FocusManualRecordModal
          isOpen={editingRecord !== null}
          onClose={() => setEditingRecord(null)}
          activities={activities}
          backpackItems={[]}
          focusableTasks={focusableTasksForModal}
          records={dailyQuotaRecords}
          editingRecord={editingRecord}
          onRecordUpdated={handleRecordUpdated}
        />
      )}

      {/* Confirmação de Exclusão de Registro */}
      {!isReadOnly && pendingDeleteRecord && (
        <ConfirmationModal
          isOpen={pendingDeleteRecord !== null}
          onClose={handleCloseDeleteModal}
          onConfirm={handleConfirmDelete}
          isLoading={isDeleting}
          title={t("deleteConfirmTitle")}
          description={
            <div className="flex flex-col gap-3">
              <p>
                {t.rich("deleteConfirmDescription", {
                  duration: formatFocusMinutes(
                    pendingDeleteRecord.durationMinutes,
                  ),
                  strong: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </p>
              {activeDeletePartialReversal && (
                <PartialReversalWarningBox
                  details={activeDeletePartialReversal}
                  showShortfallSummary
                />
              )}
            </div>
          }
          confirmText={
            activeDeletePartialReversal
              ? tPartialReversal("deleteAnyway")
              : t("deleteConfirmButton")
          }
          variant="danger"
        />
      )}
    </>
  );
}
