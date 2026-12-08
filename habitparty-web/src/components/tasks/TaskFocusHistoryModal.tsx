"use client";

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  History,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { normalizeTaskType } from "@/constants/task";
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
import type { TimeFormat } from "@/types/ui";
import { cn, formatCoins } from "@/utils";
import { getTodayDateString } from "@/utils/date";
import {
  groupItemsByDay,
  type RelativeDayLabels,
  resolveDayKeyFromDateString,
} from "@/utils/dateGrouping";
import {
  formatFocusMinutes,
  formatFocusRecordDuration,
  formatFocusSessionTimeRange,
} from "@/utils/focusFormatters";
import { resolveFocusRecordDisplay } from "@/utils/focusIcons";
import { mapFocusRecords } from "@/utils/focusMapper";
import { executeDeleteFocusRecord } from "@/utils/focusRecordMutations";
import { evaluateClientPartialReversal } from "@/utils/partialReversal";
import { resolveTaskBaselineEffortTier } from "@/utils/taskEffortPolicy";

const FocusManualRecordModal = dynamic(
  () =>
    import("@/components/focus/modals/FocusManualRecordModal").then(
      (mod) => mod.FocusManualRecordModal,
    ),
  { ssr: false },
);

const TASK_HISTORY_PAGE_SIZE = 10;

interface TaskFocusRecordRowProps {
  rec: FocusRecord;
  timeFormat: TimeFormat;
  locale: AppLocale;
  userTimeZone?: string | null;
  isGamified: boolean;
  isReadOnly: boolean;
  isNoteExpanded: boolean;
  onToggleNote: (recordId: string) => void;
  onEdit: (rec: FocusRecord) => void;
  onDelete: (rec: FocusRecord) => void;
  labels: {
    directTaskFocus: string;
    pomoCount: (count: number) => string;
    pomodoroBadge: string;
    stopwatchBadge: string;
    expandNote: string;
    collapseNote: string;
    editRecordAria: string;
    deleteRecordAria: string;
  };
}

const TaskFocusRecordRow = memo(function TaskFocusRecordRow({
  rec,
  timeFormat,
  locale,
  userTimeZone,
  isGamified,
  isReadOnly,
  isNoteExpanded,
  onToggleNote,
  onEdit,
  onDelete,
  labels,
}: TaskFocusRecordRowProps) {
  const durationFormatted = formatFocusRecordDuration(
    rec.startTime,
    rec.endTime,
    rec.durationMinutes,
  );
  const timeRangeLabel = formatFocusSessionTimeRange(
    rec.startTime,
    rec.endTime,
    { timeFormat, locale, timeZone: userTimeZone },
  );
  const { title: displayTitle, IconComp } = resolveFocusRecordDisplay(
    rec,
    labels.directTaskFocus,
    labels.directTaskFocus,
  );
  const isPomo = rec.recordType === "POMO";
  const trimmedNote = rec.notes?.trim() ?? "";
  const isExpandableNote =
    trimmedNote.length > 90 || trimmedNote.includes("\n");

  return (
    <div className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-card dark:bg-surface/60 border border-neutral-700/80 dark:border-primary/20 hover:border-amber-500/40 dark:hover:border-gold/40 transition-colors">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div className="w-8 h-8 rounded-lg border bg-primary-dark/35 border-primary/30 text-primary-light flex items-center justify-center shrink-0 mt-0.5">
          <IconComp size={14} aria-hidden="true" />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-neutral-100 truncate">
              {displayTitle}
            </span>
            <span className="px-1.5 py-0.5 rounded text-tiny font-bold bg-amber-500/15 border border-amber-500/35 text-gold-ink dark:bg-gold/15 dark:border-gold/30 dark:text-gold shrink-0 tabular-nums">
              {durationFormatted}
            </span>
            {rec.completedPomos && rec.completedPomos > 0 ? (
              <span className="px-1.5 py-0.5 rounded text-tiny font-semibold bg-emerald-500/15 border border-emerald-500/35 text-success-300 dark:text-emerald-400 shrink-0 tabular-nums">
                ✓ {labels.pomoCount(rec.completedPomos)}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded text-label-m font-medium bg-surface/80 dark:bg-white/5 border border-neutral-700/70 dark:border-white/10 text-neutral-400 shrink-0">
                {isPomo ? labels.pomodoroBadge : labels.stopwatchBadge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-tiny text-neutral-400 mt-0.5 flex-wrap">
            {timeRangeLabel && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock
                  size={10}
                  className="shrink-0 opacity-75"
                  aria-hidden="true"
                />
                <span>{timeRangeLabel}</span>
              </span>
            )}

            {((rec.xpEarned ?? 0) > 0 || (rec.coinsEarned ?? 0) > 0) && (
              <span className="inline-flex items-center gap-1.5 text-neutral-300 tabular-nums">
                {timeRangeLabel && <span>•</span>}
                <span className="inline-flex items-center gap-0.5 text-primary dark:text-primary-light font-semibold">
                  <Sparkles size={10} aria-hidden="true" />+{rec.xpEarned ?? 0}{" "}
                  {isGamified ? "XP" : "pts"}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-0.5 text-gold-ink dark:text-gold font-semibold">
                  +{formatCoins(rec.coinsEarned ?? 0, { locale })}
                  <CoinIcon size={10} />
                </span>
              </span>
            )}
          </div>

          {trimmedNote &&
            (isExpandableNote ? (
              <button
                type="button"
                onClick={() => onToggleNote(rec.id)}
                aria-expanded={isNoteExpanded}
                title={isNoteExpanded ? labels.collapseNote : labels.expandNote}
                className="flex items-start gap-1.5 mt-1.5 text-left text-tiny text-neutral-300 bg-surface/70 dark:bg-white/5 rounded-md px-2 py-1 border border-neutral-700/60 dark:border-white/5 hover:border-amber-500/35 dark:hover:border-gold/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring transition-colors cursor-pointer"
              >
                <FileText
                  size={11}
                  className="text-neutral-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "italic whitespace-pre-wrap break-words",
                    !isNoteExpanded && "line-clamp-2",
                  )}
                >
                  &ldquo;{trimmedNote}&rdquo;
                </span>
              </button>
            ) : (
              <div className="flex items-start gap-1.5 mt-1.5 text-left text-tiny text-neutral-300 bg-surface/70 dark:bg-white/5 rounded-md px-2 py-1 border border-neutral-700/60 dark:border-white/5">
                <FileText
                  size={11}
                  className="text-neutral-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="italic whitespace-pre-wrap break-words">
                  &ldquo;{trimmedNote}&rdquo;
                </span>
              </div>
            ))}
        </div>
      </div>

      {!isReadOnly && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(rec)}
            title={labels.editRecordAria}
            aria-label={labels.editRecordAria}
            className="p-1.5 rounded-lg border border-transparent hover:border-amber-500/40 dark:hover:border-gold/40 text-neutral-400 hover:text-gold-ink dark:hover:text-gold hover:bg-amber-500/10 dark:hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring transition-colors cursor-pointer shrink-0"
          >
            <Pencil size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(rec)}
            title={labels.deleteRecordAria}
            aria-label={labels.deleteRecordAria}
            className="p-1.5 rounded-lg border border-transparent hover:border-danger-500/40 text-neutral-400 hover:text-danger-400 dark:hover:text-danger-300 hover:bg-danger-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-400/70 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
});

export interface TaskFocusHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  isReadOnly?: boolean;
  linkedFocusActivity?: FocusActivity;
  initialFocusActivities?: FocusActivity[];
}

export function TaskFocusHistoryModal({
  isOpen,
  onClose,
  task,
  isReadOnly = false,
  linkedFocusActivity,
  initialFocusActivities,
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
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  const quotaSeqRef = useRef(0);
  const listScrollRef = useRef<HTMLDivElement>(null);

  const [activities, setActivities] = useState<FocusActivity[]>(
    () => initialFocusActivities ?? [],
  );
  const activitiesRef = useRef<FocusActivity[]>(initialFocusActivities ?? []);

  useEffect(() => {
    if (initialFocusActivities !== undefined) {
      activitiesRef.current = initialFocusActivities;
      setActivities(initialFocusActivities);
    }
  }, [initialFocusActivities]);
  const [dailyQuotaRecords, setDailyQuotaRecords] = useState<FocusRecord[]>([]);
  const quotaRecordsLoadedRef = useRef(false);
  const [editingRecord, setEditingRecord] = useState<FocusRecord | null>(null);
  const [isCreatingManualRecord, setIsCreatingManualRecord] = useState(false);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(
    () => new Set(),
  );

  const [localMinutes, setLocalMinutes] = useState(
    task?.totalFocusMinutes ?? 0,
  );
  const [localTodayMinutes, setLocalTodayMinutes] = useState(
    task?.todayFocusMinutes ?? 0,
  );
  const [localCycles, setLocalCycles] = useState(task?.focusCyclesCount ?? 0);

  const [pendingDeleteRecord, setPendingDeleteRecord] =
    useState<FocusRecord | null>(null);
  const [deletePartialReversalConflict, setDeletePartialReversalConflict] =
    useState<PartialReversalConfirmationData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isDailyTask = Boolean(task && normalizeTaskType(task) === "daily");
  const showTodayStat = isDailyTask || localTodayMinutes > 0;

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
      setLocalTodayMinutes(task.todayFocusMinutes ?? 0);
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
        const res = await getTaskFocusRecords(
          task.id,
          pageToLoad,
          TASK_HISTORY_PAGE_SIZE,
        );
        if (reqSeq !== loadSeqRef.current) return;
        if (res.success && res.data) {
          if (
            res.data.records.length === 0 &&
            pageToLoad > 0 &&
            res.data.totalPages > 0
          ) {
            const clampedPage = Math.max(0, res.data.totalPages - 1);
            setPage(clampedPage);
            void loadPage(clampedPage, knownActivities);
            return;
          }
          setRecords(
            mapFocusRecords(
              res.data.records,
              knownActivities ?? activitiesRef.current,
              userTimeZone,
            ),
          );
          setTotalPages(res.data.totalPages);
          setTotalElements(res.data.totalElements);
          setHasLoadedOnce(true);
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

  const hasInitialFocusActivities = initialFocusActivities !== undefined;

  useEffect(() => {
    if (!isOpen || !task?.id) {
      loadSeqRef.current += 1;
      quotaSeqRef.current += 1;
      quotaRecordsLoadedRef.current = false;
      setRecords([]);
      setTotalPages(0);
      setTotalElements(0);
      setHasLoadedOnce(false);
      setLoadError(null);
      setEditingRecord(null);
      setIsCreatingManualRecord(false);
      setPendingDeleteRecord(null);
      setDeletePartialReversalConflict(null);
      setDailyQuotaRecords([]);
      setExpandedNoteIds(new Set());
      return;
    }
    let cancelled = false;
    const reqSeq = ++loadSeqRef.current;
    quotaSeqRef.current += 1;
    quotaRecordsLoadedRef.current = false;
    setPage(0);
    setRecords([]);
    setTotalPages(0);
    setTotalElements(0);
    setHasLoadedOnce(false);
    setLoadError(null);
    setIsLoading(true);
    setEditingRecord(null);
    setIsCreatingManualRecord(false);
    setPendingDeleteRecord(null);
    setDeletePartialReversalConflict(null);
    setDailyQuotaRecords([]);
    setExpandedNoteIds(new Set());

    void (async () => {
      try {
        const [actRes, recordsRes] = await Promise.all([
          hasInitialFocusActivities
            ? Promise.resolve(null)
            : listFocusActivities(),
          getTaskFocusRecords(task.id, 0, TASK_HISTORY_PAGE_SIZE),
        ]);
        if (cancelled || reqSeq !== loadSeqRef.current) return;
        const loadedActivities = hasInitialFocusActivities
          ? activitiesRef.current
          : actRes?.success && actRes.data
            ? actRes.data
            : [];
        if (!hasInitialFocusActivities && actRes?.success && actRes.data) {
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
          setHasLoadedOnce(true);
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
      quotaSeqRef.current += 1;
    };
  }, [isOpen, task?.id, userTimeZone, hasInitialFocusActivities, t]);

  const ensureDailyQuotaLoaded = useCallback(async () => {
    if (quotaRecordsLoadedRef.current) return;
    quotaRecordsLoadedRef.current = true;
    const reqSeq = ++quotaSeqRef.current;
    const quotaRes = await getFocusRecordsPage(0, 100);
    if (reqSeq !== quotaSeqRef.current) return;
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

  const dayLabels = useMemo<RelativeDayLabels>(
    () => ({
      today: t("todayLabel"),
      yesterday: t("yesterdayLabel"),
      unknownDate: t("unknownDateLabel"),
    }),
    [t],
  );

  const rowLabels = useMemo(
    () => ({
      directTaskFocus: t("directTaskFocus"),
      pomoCount: (count: number) => t("pomoCount", { count }),
      pomodoroBadge: t("pomodoroBadge"),
      stopwatchBadge: t("stopwatchBadge"),
      expandNote: t("expandNote"),
      collapseNote: t("collapseNote"),
      editRecordAria: t("editRecordAria"),
      deleteRecordAria: t("deleteRecordAria"),
    }),
    [t],
  );

  const groupedRecords = useMemo(() => {
    const groups = groupItemsByDay(
      records,
      (rec) => rec.endTime || rec.startTime,
      {
        isLocal: true,
        locale,
        dateFormat,
        timeZone: userTimeZone,
        dayLabels,
      },
    );
    return groups.map((group) => {
      let dayMinutes = 0;
      for (const rec of group.items) {
        dayMinutes += Math.max(0, rec.durationMinutes);
      }
      return {
        ...group,
        totalMinutes: dayMinutes,
      };
    });
  }, [records, locale, dateFormat, userTimeZone, dayLabels]);

  const focusableTasksForModal = useMemo<FocusableTaskItem[]>(() => {
    if (!task) return [];
    const baseline = resolveTaskBaselineEffortTier(task);
    return [
      {
        id: task.id,
        title: task.title,
        type: normalizeTaskType(task) === "daily" ? "daily" : "todo",
        totalFocusMinutes: localMinutes,
        todayFocusMinutes: localTodayMinutes,
        focusCyclesCount: localCycles,
        completed: task.completed,
        difficulty: baseline?.difficulty ?? task.difficulty,
        effortUnits: baseline?.effortUnits ?? 1,
      },
    ];
  }, [task, localMinutes, localTodayMinutes, localCycles]);

  const handlePageChange = (newPageOneBased: number) => {
    if (isLoading) return;
    const nextZeroBased = Math.max(0, newPageOneBased - 1);
    setPage(nextZeroBased);
    listScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    void loadPage(nextZeroBased);
  };

  const handleRequestCreate = () => {
    if (isReadOnly || isLoading) return;
    setEditingRecord(null);
    setIsCreatingManualRecord(true);
    void ensureDailyQuotaLoaded();
  };

  const handleRecordCreated = () => {
    quotaRecordsLoadedRef.current = false;
    setDailyQuotaRecords([]);
    setIsCreatingManualRecord(false);
    setPage(0);
    listScrollRef.current?.scrollTo({ top: 0 });
    void loadPage(0);
  };

  const handleRequestEdit = useCallback(
    (record: FocusRecord) => {
      if (isReadOnly) return;
      setIsCreatingManualRecord(false);
      setEditingRecord(record);
      void ensureDailyQuotaLoaded();
    },
    [ensureDailyQuotaLoaded, isReadOnly],
  );

  const handleRecordUpdated = (updatedRecord: FocusRecord) => {
    if (isReadOnly || !editingRecord || !task) return;
    const oldMins = Math.max(1, editingRecord.durationMinutes);
    const oldPomos = editingRecord.completedPomos ?? 0;
    const todayKey = getTodayDateString(new Date(), userTimeZone);
    const wasToday =
      resolveDayKeyFromDateString(
        editingRecord.endTime || editingRecord.startTime,
        { isLocal: true, timeZone: userTimeZone },
      ) === todayKey;
    const isNowToday =
      resolveDayKeyFromDateString(
        updatedRecord.endTime || updatedRecord.startTime,
        { isLocal: true, timeZone: userTimeZone },
      ) === todayKey;

    setDailyQuotaRecords((prev) =>
      prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)),
    );

    // `applyUpdatedFocusRecordSideEffects` (no FocusManualRecordModal) já disparou
    // `dispatchTaskFocusRecorded` com o delta exato para tarefa antiga e nova (incluindo limpeza de effortSuggestion).
    if (updatedRecord.taskId !== task.id) {
      const nextMins = Math.max(0, localMinutes - oldMins);
      const nextTodayMins = Math.max(
        0,
        localTodayMinutes - (wasToday ? oldMins : 0),
      );
      const nextCycles = Math.max(0, localCycles - oldPomos);
      setLocalMinutes(nextMins);
      setLocalTodayMinutes(nextTodayMins);
      setLocalCycles(nextCycles);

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
    const deltaTodayMins =
      (isNowToday ? newMins : 0) - (wasToday ? oldMins : 0);
    const deltaPomos = newPomos - oldPomos;
    setLocalMinutes((prev) => Math.max(0, prev + deltaMins));
    setLocalTodayMinutes((prev) => Math.max(0, prev + deltaTodayMins));
    setLocalCycles((prev) => Math.max(0, prev + deltaPomos));
    void loadPage(page);
  };

  const handleRequestDelete = useCallback(
    (record: FocusRecord) => {
      if (isReadOnly) return;
      setDeletePartialReversalConflict(null);
      setPendingDeleteRecord(record);
    },
    [isReadOnly],
  );

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setPendingDeleteRecord(null);
    setDeletePartialReversalConflict(null);
  };

  const handleConfirmDelete = async () => {
    if (isReadOnly || !pendingDeleteRecord || !task) return;
    const recordToDelete = pendingDeleteRecord;
    const confirmPartialReversal = Boolean(activeDeletePartialReversal);
    const todayKey = getTodayDateString(new Date(), userTimeZone);
    const isDeletedToday =
      resolveDayKeyFromDateString(
        recordToDelete.endTime || recordToDelete.startTime,
        { isLocal: true, timeZone: userTimeZone },
      ) === todayKey;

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
          const removedTodayMins = isDeletedToday ? removedMins : 0;
          const removedPomos = recordToDelete.completedPomos ?? 0;

          setDailyQuotaRecords((prev) =>
            prev.filter((r) => r.id !== recordToDelete.id),
          );
          setLocalMinutes((prev) => Math.max(0, prev - removedMins));
          setLocalTodayMinutes((prev) => Math.max(0, prev - removedTodayMins));
          setLocalCycles((prev) => Math.max(0, prev - removedPomos));

          dispatchTaskFocusRecorded({
            taskId: task.id,
            durationMinutes: -removedMins,
            todayDurationMinutes: -removedTodayMins,
            cycles: -removedPomos,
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

  const toggleNoteExpanded = useCallback((recordId: string) => {
    setExpandedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  }, []);

  if (!isOpen || !task) return null;

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="max-w-2xl"
        title={t("title")}
        description={task.title}
        headerIcon={<History size={18} aria-hidden="true" />}
      >
        <div className="flex flex-col gap-3 mt-1">
          {/* Barra de Resumo de Esforço Acumulado + CTA de Registro */}
          <div className="flex flex-col gap-2">
            <div
              className={cn(
                "grid gap-2 p-2.5 rounded-xl bg-surface/70 border border-neutral-700 dark:border-primary/25",
                showTodayStat
                  ? "grid-cols-2 sm:grid-cols-4"
                  : "grid-cols-2 sm:grid-cols-3",
              )}
            >
              {showTodayStat && (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 text-gold-ink dark:bg-gold/20 dark:border-gold/40 dark:text-gold flex items-center justify-center shrink-0">
                    <Flame size={15} aria-hidden="true" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-tiny text-neutral-400">
                      {t("todayAccumulated")}
                    </span>
                    <span className="text-xs font-bold text-amber-800 dark:text-gold truncate tabular-nums">
                      {formatFocusMinutes(localTodayMinutes)}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-gold-ink dark:bg-gold/15 dark:border-gold/30 dark:text-gold flex items-center justify-center shrink-0">
                  <Timer size={15} aria-hidden="true" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-tiny text-neutral-400">
                    {t("totalAccumulated")}
                  </span>
                  <span className="text-xs font-bold text-neutral-100 truncate tabular-nums">
                    {formatFocusMinutes(localMinutes)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 text-primary dark:bg-primary-dark/40 dark:border-primary/30 dark:text-primary-light flex items-center justify-center shrink-0">
                  <CheckCircle2 size={15} aria-hidden="true" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-tiny text-neutral-400">
                    {t("cyclesHeader")}
                  </span>
                  <span className="text-xs font-bold text-neutral-100 truncate tabular-nums">
                    {localCycles}
                  </span>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-center gap-2",
                  !showTodayStat &&
                    "col-span-2 sm:col-span-1 pt-1.5 sm:pt-0 border-t border-neutral-700/60 dark:border-white/8 sm:border-t-0",
                )}
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-success-300 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Calendar size={15} aria-hidden="true" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-tiny text-neutral-400">
                    {t("sessionsHeader")}
                  </span>
                  <span className="text-xs font-bold text-neutral-100 truncate tabular-nums">
                    {!hasLoadedOnce && isLoading ? "—" : totalElements}
                  </span>
                </div>
              </div>
            </div>

            {!isReadOnly && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleRequestCreate}
                  aria-label={t("addSessionButton")}
                  title={t("addSessionButton")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold/15 hover:bg-gold text-amber-800 dark:text-gold hover:text-on-gold border border-amber-500/40 dark:border-gold/40 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>{t("addSessionButton")}</span>
                </button>
              </div>
            )}
          </div>

          {/* Lista de Registros Agrupada por Dia */}
          <div
            ref={listScrollRef}
            className="flex flex-col gap-3 min-h-[240px] max-h-[min(460px,55dvh)] overflow-y-auto scroll-pt-10 overscroll-contain custom-scrollbar pr-1"
          >
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-14 gap-2 text-neutral-400">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface hover:bg-surface-hover border border-neutral-700 dark:border-white/15 text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 dark:focus-visible:ring-gold/70"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{t("retryButton")}</span>
                </button>
              </div>
            ) : records.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border border-dashed border-neutral-700 dark:border-primary/30 bg-card/40 gap-2">
                <History
                  size={28}
                  className="text-neutral-500"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-neutral-200">
                  {t("emptyTitle")}
                </span>
                <p className="text-tiny text-neutral-400 max-w-sm">
                  {t("emptyDescription")}
                </p>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={handleRequestCreate}
                    className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold text-on-gold hover:bg-gold-hover text-xs font-bold transition-colors cursor-pointer shadow-glow-gold-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>{t("addFirstSessionButton")}</span>
                  </button>
                )}
              </div>
            ) : (
              groupedRecords.map((group, groupIndex) => {
                const isBoundaryGroup =
                  totalPages > 1 &&
                  ((groupIndex === 0 && page > 0) ||
                    (groupIndex === groupedRecords.length - 1 &&
                      page + 1 < totalPages));

                return (
                  <div
                    key={group.dateKey}
                    className="flex flex-col gap-1.5 [overflow-anchor:none]"
                  >
                    {/* Divisor sticky por dia no padrão da tela de History */}
                    <div className="sticky top-0 z-10 flex items-center gap-2 py-1 px-0.5 bg-popover/95 backdrop-blur-xs">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface/90 border border-neutral-700/80 dark:border-primary/30 text-label-g font-bold text-neutral-200 shadow-2xs shrink-0">
                        <Calendar
                          size={11}
                          aria-hidden="true"
                          className="text-amber-800 dark:text-gold shrink-0"
                        />
                        <span>{group.label}</span>
                      </span>
                      <div className="h-px flex-1 bg-neutral-700/60 dark:bg-white/10" />
                      <span
                        title={
                          isBoundaryGroup ? t("daySubtotalTooltip") : undefined
                        }
                        className="inline-flex items-center gap-1.5 text-tiny text-neutral-400 font-medium tabular-nums shrink-0"
                      >
                        <strong className="text-amber-800 dark:text-gold font-bold">
                          {formatFocusMinutes(group.totalMinutes)}
                        </strong>
                        <span>•</span>
                        <span>
                          {t("daySessionsCount", { count: group.items.length })}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {group.items.map((rec) => (
                        <TaskFocusRecordRow
                          key={rec.id}
                          rec={rec}
                          timeFormat={timeFormat}
                          locale={locale}
                          userTimeZone={userTimeZone}
                          isGamified={isGamified}
                          isReadOnly={isReadOnly}
                          isNoteExpanded={expandedNoteIds.has(rec.id)}
                          onToggleNote={toggleNoteExpanded}
                          onEdit={handleRequestEdit}
                          onDelete={handleRequestDelete}
                          labels={rowLabels}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Paginação (10 registros por página) */}
          {totalPages > 1 && !isLoading && (
            <Pagination
              currentPage={page + 1}
              totalPages={totalPages}
              totalItems={totalElements}
              itemsPerPage={TASK_HISTORY_PAGE_SIZE}
              itemLabel={t("paginationItemLabel")}
              isCompact
              onPageChange={handlePageChange}
            />
          )}
        </div>
      </BaseModal>

      {/* Modal de Criação / Edição Manual de Registro */}
      {!isReadOnly && (editingRecord || isCreatingManualRecord) && (
        <FocusManualRecordModal
          isOpen={editingRecord !== null || isCreatingManualRecord}
          onClose={() => {
            setEditingRecord(null);
            setIsCreatingManualRecord(false);
          }}
          activities={activities}
          backpackItems={[]}
          focusableTasks={focusableTasksForModal}
          records={dailyQuotaRecords}
          editingRecord={editingRecord}
          initialTaskId={editingRecord ? undefined : task.id}
          initialActivityId={
            editingRecord ? undefined : linkedFocusActivity?.id
          }
          onSuccess={editingRecord ? undefined : handleRecordCreated}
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
                {t.rich(
                  isGamified
                    ? "deleteConfirmDescription"
                    : "deleteConfirmDescriptionProductivity",
                  {
                    duration: formatFocusMinutes(
                      pendingDeleteRecord.durationMinutes,
                    ),
                    strong: (chunks) => (
                      <strong className="text-neutral-100">{chunks}</strong>
                    ),
                  },
                )}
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
