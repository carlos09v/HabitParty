import {
  Calendar,
  ChevronDown,
  Clock,
  History,
  ListTodo,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_ICON_BUTTON,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { PartialReversalWarningBox } from "@/components/ui/PartialReversalWarningBox";
import { Select } from "@/components/ui/Select";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useRovingTabIndex } from "@/hooks/useRovingTabIndex";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { FocusRecord, FocusRecordsScope } from "@/types/focus";
import type { PartialReversalConfirmationData } from "@/types/task";
import type { TimeFormat } from "@/types/ui";
import { cn, formatCoins, removeBrowserQueryParam } from "@/utils";
import { formatShortDate } from "@/utils/date";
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
import { resolveFocusRecordTitle } from "@/utils/focusRecordDisplay";
import type { DeleteFocusRecordResult } from "@/utils/focusRecordMutations";
import { evaluateClientPartialReversal } from "@/utils/partialReversal";

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then(
      (mod) => mod.ConfirmationModal,
    ),
  { ssr: false },
);

const ContextMenu = dynamic(
  () => import("@/components/ui/ContextMenu").then((mod) => mod.ContextMenu),
  { ssr: false },
);

const FocusRecordDetailsPopover = dynamic(
  () =>
    import("./FocusRecordDetailsPopover").then(
      (mod) => mod.FocusRecordDetailsPopover,
    ),
  { ssr: false },
);

const INITIAL_FOLD_COUNT = 10;

interface FocusRecentRecordItemLabels {
  freeSession: string;
  defaultItemName: string;
  rowTooltip: string;
  leisureLabel: string;
  couponStatusConsumed: string;
  couponStatusDiscarded: string;
  editRecordAria: string;
  deleteRecordAria: string;
  formatPomos: (count: number) => string;
}

interface FocusRecentRecordItemProps {
  record: FocusRecord;
  isBelowInitialFold: boolean;
  isGamified: boolean;
  locale: AppLocale;
  timeFormat: TimeFormat;
  userTimeZone?: string | null;
  labels: FocusRecentRecordItemLabels;
  onRowClick: (
    e: React.MouseEvent<HTMLButtonElement>,
    record: FocusRecord,
  ) => void;
  onContextMenu: (e: React.MouseEvent, record: FocusRecord) => void;
  onRequestEdit?: (record: FocusRecord) => void;
  onRequestDelete?: (record: FocusRecord) => void;
}

const FocusRecentRecordItem = memo(function FocusRecentRecordItem({
  record: rec,
  isBelowInitialFold,
  isGamified,
  locale,
  timeFormat,
  userTimeZone,
  labels,
  onRowClick,
  onContextMenu,
  onRequestEdit,
  onRequestDelete,
}: FocusRecentRecordItemProps) {
  const isInventory = Boolean(rec.inventoryItemId);
  const isDiscardedItem = isInventory && rec.itemStatus === "DISCARDED";
  const canEditRecord = Boolean(onRequestEdit && !isDiscardedItem);
  const {
    title: displayTitle,
    subtitle: displaySubtitle,
    IconComp,
  } = resolveFocusRecordDisplay(
    rec,
    labels.freeSession,
    labels.defaultItemName,
  );
  const fullTitle = displaySubtitle
    ? `${displayTitle} • ${displaySubtitle}`
    : displayTitle;
  const durationLabel = formatFocusRecordDuration(
    rec.startTime,
    rec.endTime,
    rec.durationMinutes,
  );
  const inventoryMetaLabel =
    rec.itemStatus === "CONSUMED"
      ? `${labels.leisureLabel} • ${labels.couponStatusConsumed}`
      : rec.itemStatus === "DISCARDED"
        ? `${labels.leisureLabel} • ${labels.couponStatusDiscarded}`
        : labels.leisureLabel;

  return (
    <article
      onContextMenu={(e) => onContextMenu(e, rec)}
      className={cn(
        "app-card group/row rounded-xl flex flex-wrap min-[420px]:flex-nowrap items-center justify-between gap-1.5 hover:bg-card-hover dark:hover:bg-surface/80 transition-colors select-none p-2",
        isInventory
          ? "border-cyan-600/30 dark:border-cyan-400/25 hover:border-cyan-600/50 dark:hover:border-cyan-400/45"
          : "hover:border-neutral-500/80 dark:hover:border-white/20",
        // Aplica content-visibility apenas nos itens abaixo da dobra inicial (após "Ver mais")
        isBelowInitialFold &&
          "[content-visibility:auto] [contain-intrinsic-size:auto_none_auto_54px]",
      )}
    >
      <button
        type="button"
        onClick={(e) => onRowClick(e, rec)}
        title={labels.rowTooltip}
        className="flex items-center justify-between gap-2 min-w-[170px] flex-1 text-left cursor-pointer rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className={cn(
              "size-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors",
              isInventory
                ? "bg-cyan-500/10 border-cyan-600/30 dark:border-cyan-400/30 text-cyan-700 dark:text-cyan-300"
                : "bg-primary/10 dark:bg-white/6 border-primary/20 dark:border-white/12 text-primary dark:text-neutral-200",
            )}
          >
            <IconComp size={14} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-body-s font-semibold text-neutral-50 truncate">
                {fullTitle}
              </span>
              {rec.notes && rec.notes.trim() !== "" && (
                <span
                  title={rec.notes}
                  className="text-neutral-400 group-hover/row:text-neutral-200 transition-colors shrink-0 p-0.5"
                >
                  <MessageSquare size={12} aria-hidden="true" />
                </span>
              )}
            </div>
            <span className="font-mono text-tiny text-neutral-400 truncate tabular-nums">
              {formatFocusSessionTimeRange(rec.startTime, rec.endTime, {
                timeFormat,
                locale,
                timeZone: userTimeZone,
              })}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span
            className={cn(
              "font-mono text-body-s font-semibold tabular-nums",
              isInventory
                ? "text-cyan-700 dark:text-cyan-300"
                : isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-sky-700 dark:text-info",
            )}
          >
            {durationLabel}
          </span>
          {!isInventory &&
          ((rec.xpEarned ?? 0) > 0 || (rec.coinsEarned ?? 0) > 0) ? (
            <span className="font-mono text-tiny text-neutral-400 font-medium inline-flex items-center gap-1 tabular-nums">
              <span>
                +{rec.xpEarned ?? 0} {isGamified ? "XP" : "pts"}
              </span>
              <span>•</span>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-semibold",
                  isGamified
                    ? "text-gold-ink dark:text-gold"
                    : "text-sky-700 dark:text-info",
                )}
              >
                +{formatCoins(rec.coinsEarned ?? 0, { locale })}
                <CoinIcon size={10} />
              </span>
            </span>
          ) : rec.completedPomos && rec.completedPomos > 0 ? (
            <span className="font-mono text-tiny text-neutral-400 tabular-nums">
              {labels.formatPomos(rec.completedPomos)}
            </span>
          ) : isInventory ? (
            <span className="text-tiny text-sky-700 dark:text-cyan-300 font-medium">
              {inventoryMetaLabel}
            </span>
          ) : null}
        </div>
      </button>

      {(canEditRecord || onRequestDelete) && (
        <div className="flex items-center gap-0.5 shrink-0 ml-auto [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:group-focus-within/row:opacity-100 transition-opacity duration-150">
          {canEditRecord && onRequestEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestEdit(rec);
              }}
              className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded flex items-center justify-center text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={labels.editRecordAria}
              aria-label={labels.editRecordAria}
            >
              <Pencil size={13} aria-hidden="true" />
            </button>
          )}

          {onRequestDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete(rec);
              }}
              className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded flex items-center justify-center text-neutral-400 hover:text-danger-400 hover:bg-danger-500/12 transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-danger-400/70"
              title={labels.deleteRecordAria}
              aria-label={labels.deleteRecordAria}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </article>
  );
});

const SCOPE_ORDER: readonly FocusRecordsScope[] = [
  "ALL",
  "PRODUCTIVE",
  "INVENTORY",
];

interface FocusRecentRecordsProps {
  records: FocusRecord[];
  searchableRecords?: FocusRecord[];
  totalRecordsCount?: number;
  recordsScope?: FocusRecordsScope;
  onRecordsScopeChange?: (scope: FocusRecordsScope) => void;
  isLoadingScope?: boolean;
  hasMoreRecords?: boolean;
  isLoadingMore?: boolean;
  onShowMore?: () => void;
  hasAvailableBackpackItems?: boolean;
  onAddRecord?: (scope?: FocusRecordsScope) => void;
  onOptionsClick?: (scope: FocusRecordsScope) => void;
  onEditRecord?: (record: FocusRecord) => void;
  /** Exclui o registro; `deleteHistory` remove também o registro correspondente no Histórico. */
  onDeleteRecord?: (
    recordId: string,
    deleteHistory: boolean,
    confirmPartialReversal?: boolean,
  ) => Promise<DeleteFocusRecordResult> | DeleteFocusRecordResult | undefined;
  onRecordUpdated?: (updatedRecord: FocusRecord) => void;
  selectedActivityName?: string | null;
  onClearSelectedActivity?: () => void;
  selectedDateKey?: string | null;
  onClearSelectedDateKey?: () => void;
  initialSearchQuery?: string;
  queueItemFilterTitle?: string | null;
  onClearQueueItemFilter?: () => void;
}

export function FocusRecentRecords({
  records,
  searchableRecords,
  totalRecordsCount,
  recordsScope = "ALL",
  onRecordsScopeChange,
  isLoadingScope = false,
  hasMoreRecords = false,
  isLoadingMore = false,
  onShowMore,
  hasAvailableBackpackItems = false,
  onAddRecord,
  onOptionsClick,
  onEditRecord,
  onDeleteRecord,
  onRecordUpdated,
  selectedActivityName,
  onClearSelectedActivity,
  selectedDateKey = null,
  onClearSelectedDateKey,
  initialSearchQuery = "",
  queueItemFilterTitle = null,
  onClearQueueItemFilter,
}: FocusRecentRecordsProps) {
  // 6 assinaturas lidas uma única vez no container (em vez de 6N por linha)
  const t = useTranslations("focus.records");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const { timeFormat } = useTimeFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const scopeTabsIdPrefix = useId();
  const { setItemRef: setScopeTabRef, handleKeyDown: handleScopeTabKeyDown } =
    useRovingTabIndex<FocusRecordsScope>({
      items: SCOPE_ORDER,
      activeKey: recordsScope,
      manualActivation: true,
    });

  // Filtros rápidos locais (busca textual + filtro por tarefa vinculada + filtro de dia do gráfico)
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const prevInitialSearchQueryRef = useRef(initialSearchQuery);
  useEffect(() => {
    if (prevInitialSearchQueryRef.current === initialSearchQuery) return;
    prevInitialSearchQueryRef.current = initialSearchQuery;
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);
  const [selectedTaskId, setSelectedTaskId] = useState("");

  const sourcePool = searchableRecords ?? records;
  const availableTasksInRecords = useMemo(() => {
    const taskMap = new Map<string, string>();
    for (const rec of sourcePool) {
      if (rec.taskId && !taskMap.has(rec.taskId)) {
        taskMap.set(rec.taskId, rec.taskNameSnapshot || t("unnamedTask"));
      }
    }
    return Array.from(taskMap.entries()).map(([id, title]) => ({ id, title }));
  }, [sourcePool, t]);

  const taskFilterOptions = useMemo(
    () => [
      { value: "", label: t("allTasksOption") },
      ...availableTasksInRecords.map((task) => ({
        value: task.id,
        label: task.title,
      })),
    ],
    [availableTasksInRecords, t],
  );

  const effectiveSelectedTaskId = availableTasksInRecords.some(
    (task) => task.id === selectedTaskId,
  )
    ? selectedTaskId
    : "";

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedSearch = deferredSearchQuery.trim().toLowerCase();
  const hasLocalFilters = Boolean(
    normalizedSearch || effectiveSelectedTaskId || selectedDateKey,
  );
  const formattedSelectedDate = useMemo(
    () =>
      selectedDateKey
        ? formatShortDate(selectedDateKey, {
            isLocal: true,
            locale,
            dateFormat,
            timeZone: userTimeZone,
          })
        : "",
    [selectedDateKey, locale, dateFormat, userTimeZone],
  );

  const displayedRecords = useMemo(() => {
    if (!hasLocalFilters) {
      return records;
    }
    return sourcePool.filter((rec) => {
      if (effectiveSelectedTaskId && rec.taskId !== effectiveSelectedTaskId) {
        return false;
      }
      if (selectedDateKey) {
        const recDayKey = resolveDayKeyFromDateString(
          rec.endTime || rec.startTime,
          { isLocal: true, timeZone: userTimeZone },
        );
        if (recDayKey !== selectedDateKey) {
          return false;
        }
      }
      if (normalizedSearch) {
        const haystack = [
          rec.activityName,
          rec.taskNameSnapshot,
          rec.itemName,
          rec.queueItemTitleSnapshot,
          rec.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [
    hasLocalFilters,
    records,
    sourcePool,
    effectiveSelectedTaskId,
    selectedDateKey,
    userTimeZone,
    normalizedSearch,
  ]);

  const handleClearSearchQuery = useCallback(() => {
    setSearchQuery("");
    removeBrowserQueryParam("q");
  }, []);

  const handleClearLocalFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedTaskId("");
    removeBrowserQueryParam("q");
    onClearSelectedDateKey?.();
    onClearQueueItemFilter?.();
  }, [onClearSelectedDateKey, onClearQueueItemFilter]);

  const defaultItemName = isGamified
    ? t("defaultItemNameGamified")
    : t("defaultItemNameProductivity");

  const itemLabels = useMemo<FocusRecentRecordItemLabels>(
    () => ({
      freeSession: t("freeSession"),
      defaultItemName,
      rowTooltip: t("rowTooltip"),
      leisureLabel: t("leisureLabel"),
      couponStatusConsumed: t("couponStatusConsumed"),
      couponStatusDiscarded: t("couponStatusDiscarded"),
      editRecordAria: t("editRecordAria"),
      deleteRecordAria: t("deleteRecordAria"),
      formatPomos: (count: number) => t("pomosCount", { count }),
    }),
    [t, defaultItemName],
  );

  const showScopeTabs = Boolean(!selectedActivityName && onRecordsScopeChange);
  const effectiveHistoryScope: FocusRecordsScope = selectedActivityName
    ? "ALL"
    : recordsScope;

  const effectiveCount = hasLocalFilters
    ? displayedRecords.length
    : (totalRecordsCount ?? records.length);
  const countBadgeText = selectedActivityName
    ? t("sessionsCount", { count: effectiveCount })
    : recordsScope === "PRODUCTIVE"
      ? t("sessionsCount", { count: effectiveCount })
      : recordsScope === "INVENTORY"
        ? t("couponUsesCount", { count: effectiveCount })
        : t("recordsTotalCount", { count: effectiveCount });

  const historyButtonLabel =
    effectiveHistoryScope === "INVENTORY"
      ? isGamified
        ? t("viewBackpackHistoryAriaGamified")
        : t("viewBackpackHistoryAriaProductivity")
      : t("viewFullHistoryAria");

  // Popover de edição ancorado (com referência ao elemento para scroll-tracking e foco)
  const [selectedRecordForEdit, setSelectedRecordForEdit] =
    useState<FocusRecord | null>(null);
  const [editAnchorRect, setEditAnchorRect] = useState<DOMRect | null>(null);
  const [editAnchorElement, setEditAnchorElement] =
    useState<HTMLElement | null>(null);

  // Menu de contexto com botão direito
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    record: FocusRecord | null;
    anchorRect: DOMRect | null;
    anchorElement: HTMLElement | null;
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    record: null,
    anchorRect: null,
    anchorElement: null,
  });

  // Confirmação única de exclusão (com alerta integrado de estorno parcial se faltar moedas/XP)
  const tPartialReversal = useTranslations(
    "ui.confirmationModal.partialReversal",
  );
  const userTotalXp = useUserStore((s) => s.user?.totalXp ?? 0);
  const userCurrentCoins = useUserStore((s) => s.user?.currentCoins ?? 0);
  const [pendingDeleteRecord, setPendingDeleteRecord] =
    useState<FocusRecord | null>(null);
  const [deletePartialReversalConflict, setDeletePartialReversalConflict] =
    useState<PartialReversalConfirmationData | null>(null);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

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

  const handleRequestDelete = useCallback((record: FocusRecord) => {
    setDeletePartialReversalConflict(null);
    setPendingDeleteRecord(record);
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    if (isDeletingRecord) return;
    setPendingDeleteRecord(null);
    setDeletePartialReversalConflict(null);
  }, [isDeletingRecord]);

  const handleConfirmDelete = async () => {
    if (!pendingDeleteRecord || !onDeleteRecord) return;
    const confirmPartialReversal = Boolean(activeDeletePartialReversal);
    setIsDeletingRecord(true);
    try {
      const result = await onDeleteRecord(
        pendingDeleteRecord.id,
        !pendingDeleteRecord.inventoryItemId,
        confirmPartialReversal,
      );
      if (result?.status === "partial_reversal_required") {
        setDeletePartialReversalConflict(result.details);
        return;
      }
      if (!result || result.status === "deleted") {
        setPendingDeleteRecord(null);
        setDeletePartialReversalConflict(null);
      }
    } finally {
      setIsDeletingRecord(false);
    }
  };

  const handleRowClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, record: FocusRecord) => {
      const el = e.currentTarget;
      setEditAnchorElement(el);
      setEditAnchorRect(el.getBoundingClientRect());
      setSelectedRecordForEdit(record);
    },
    [],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, record: FocusRecord) => {
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget as HTMLElement;
      setContextMenu({
        isOpen: true,
        position: { x: e.clientX, y: e.clientY },
        record,
        anchorRect: el.getBoundingClientRect(),
        anchorElement: el,
      });
    },
    [],
  );

  const activeScopeTabId = `${scopeTabsIdPrefix}-scope-${recordsScope}`;
  const getDeleteConfirmDescriptionKey = (record: FocusRecord) => {
    if (record.inventoryItemId) {
      if (record.itemStatus === "CONSUMED") {
        return isGamified
          ? "deleteConfirmDescriptionInventoryConsumedGamified"
          : "deleteConfirmDescriptionInventoryConsumedProductivity";
      }
      if (record.itemStatus === "DISCARDED") {
        return "deleteConfirmDescriptionInventoryDiscarded";
      }
      return isGamified
        ? "deleteConfirmDescriptionInventoryActive"
        : "deleteConfirmDescriptionInventoryActiveProductivity";
    }
    return isGamified
      ? "deleteConfirmDescription"
      : "deleteConfirmDescriptionProductivity";
  };

  const emptyStateMessage = hasLocalFilters
    ? t("emptySearchState")
    : queueItemFilterTitle
      ? t("emptyQueueItemState", { title: queueItemFilterTitle })
      : selectedActivityName
        ? t("emptyFilteredState", { name: selectedActivityName })
        : recordsScope === "PRODUCTIVE"
          ? t("emptyProductiveState")
          : recordsScope === "INVENTORY"
            ? isGamified
              ? t("emptyInventoryStateGamified")
              : t("emptyInventoryStateProductivity")
            : t("emptyState");

  const dayLabels = useMemo<RelativeDayLabels>(
    () => ({
      today: t("dayToday"),
      yesterday: t("dayYesterday"),
      unknownDate: t("dayUnknown"),
    }),
    [t],
  );

  const groupedRecords = useMemo(() => {
    const groups = groupItemsByDay(
      displayedRecords,
      (rec) => rec.endTime || rec.startTime,
      {
        isLocal: true,
        locale,
        dateFormat,
        timeZone: userTimeZone,
        dayLabels,
      },
    );
    let runningIndex = 0;
    return groups.map((group) => {
      const startIndex = runningIndex;
      runningIndex += group.items.length;
      let totalMinutes = 0;
      for (const rec of group.items) {
        totalMinutes += Math.max(0, rec.durationMinutes);
      }
      return {
        ...group,
        startIndex,
        totalMinutes,
      };
    });
  }, [displayedRecords, locale, dateFormat, userTimeZone, dayLabels]);

  const listClassName =
    "flex flex-col gap-2.5 [@media(min-width:1280px)_and_(min-height:740px)]:flex-1 [@media(min-width:1280px)_and_(min-height:740px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:740px)]:overflow-y-auto [@media(min-width:1280px)_and_(min-height:740px)]:scroll-pt-8 [@media(min-width:1280px)_and_(min-height:740px)]:overscroll-contain [@media(min-width:1280px)_and_(min-height:740px)]:[scrollbar-gutter:stable] custom-scrollbar [@media(min-width:1280px)_and_(min-height:740px)]:pr-1";

  const filteredTotals = useMemo(() => {
    if (!hasLocalFilters || displayedRecords.length === 0) return null;
    let totalMinutes = 0;
    for (const rec of displayedRecords) {
      totalMinutes += Math.max(0, rec.durationMinutes);
    }
    return {
      count: displayedRecords.length,
      totalMinutes,
    };
  }, [displayedRecords, hasLocalFilters]);

  const listContent =
    displayedRecords.length === 0 && isLoadingScope ? (
      <div className="flex flex-col items-center justify-center p-6 text-center rounded-xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30 gap-2">
        <Loader2
          size={20}
          aria-hidden="true"
          className="motion-safe:animate-spin text-primary dark:text-primary-light"
        />
        <span className="text-xs text-neutral-400">{t("loadingMore")}</span>
      </div>
    ) : displayedRecords.length === 0 ? (
      <div className="flex flex-col items-center justify-center p-6 text-center rounded-xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30 gap-2">
        <Timer size={22} aria-hidden="true" className="text-neutral-400" />
        <p className="text-xs text-neutral-300">{emptyStateMessage}</p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-0.5">
          {hasLocalFilters && (
            <button
              type="button"
              onClick={handleClearLocalFilters}
              className={cn(APP_ACTION_SECONDARY, "min-h-7 px-2.5 py-1")}
            >
              {t("clearFilterButton")}
            </button>
          )}
          {!hasLocalFilters &&
            queueItemFilterTitle &&
            onClearQueueItemFilter && (
              <button
                type="button"
                onClick={onClearQueueItemFilter}
                className={cn(APP_ACTION_SECONDARY, "min-h-7 px-2.5 py-1")}
              >
                {t("clearFilterButton")}
              </button>
            )}
          {!hasLocalFilters &&
            !queueItemFilterTitle &&
            selectedActivityName &&
            onClearSelectedActivity && (
              <button
                type="button"
                onClick={onClearSelectedActivity}
                className={cn(APP_ACTION_SECONDARY, "min-h-7 px-2.5 py-1")}
              >
                {t("clearFilterButton")}
              </button>
            )}
          {!hasLocalFilters &&
            onAddRecord &&
            (effectiveHistoryScope !== "INVENTORY" ||
              hasAvailableBackpackItems) && (
              <button
                type="button"
                onClick={() => onAddRecord(effectiveHistoryScope)}
                className={cn(
                  APP_ACTION_GHOST,
                  "min-h-7 text-primary dark:text-primary-light hover:text-primary dark:hover:text-primary-light",
                )}
              >
                {t("addFirstRecord")}
              </button>
            )}
        </div>
      </div>
    ) : (
      <>
        {filteredTotals && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/8 text-tiny font-mono tabular-nums text-cyan-700 dark:text-cyan-300">
            <span>
              {t("filteredSummaryCount", { count: filteredTotals.count })}
            </span>
            <span className="font-semibold">
              {t("filteredSummaryDuration", {
                duration: formatFocusMinutes(filteredTotals.totalMinutes),
              })}
            </span>
          </div>
        )}
        {groupedRecords.map((group, groupIndex) => {
          const isPartialLastGroup =
            !hasLocalFilters &&
            hasMoreRecords &&
            groupIndex === groupedRecords.length - 1;
          return (
            <div
              key={group.dateKey}
              className="flex flex-col gap-1.5 [overflow-anchor:none]"
            >
              {/* Divisor sticky opaco por dia (sem backdrop-blur em lista densa) */}
              <div className="sticky top-0 z-10 flex items-center gap-2 py-1 px-0.5 bg-surface dark:bg-popover">
                <span className="inline-flex items-center gap-1.5 text-label-g font-semibold text-neutral-200 shrink-0">
                  <Calendar
                    size={11}
                    aria-hidden="true"
                    className="text-neutral-400 shrink-0"
                  />
                  <span>{group.label}</span>
                </span>
                <div className="h-px flex-1 bg-neutral-700/70 dark:bg-white/9" />
                <span
                  title={
                    isPartialLastGroup ? t("daySubtotalTooltip") : undefined
                  }
                  className="font-mono text-tiny font-semibold text-neutral-300 tabular-nums shrink-0"
                >
                  {formatFocusMinutes(group.totalMinutes)}
                </span>
              </div>

              {group.items.map((rec, localIdx) => (
                <FocusRecentRecordItem
                  key={rec.id}
                  record={rec}
                  isBelowInitialFold={
                    group.startIndex + localIdx >= INITIAL_FOLD_COUNT
                  }
                  isGamified={isGamified}
                  locale={locale}
                  timeFormat={timeFormat}
                  userTimeZone={userTimeZone}
                  labels={itemLabels}
                  onRowClick={handleRowClick}
                  onContextMenu={handleContextMenu}
                  onRequestEdit={onEditRecord}
                  onRequestDelete={
                    onDeleteRecord ? handleRequestDelete : undefined
                  }
                />
              ))}
            </div>
          );
        })}
        {hasLocalFilters && hasMoreRecords && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30 text-tiny text-neutral-300">
            <span>
              {t("filteredScopeNotice", { loaded: sourcePool.length })}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {onShowMore && (
                <button
                  type="button"
                  onClick={onShowMore}
                  disabled={isLoadingMore}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "min-h-6 px-2 py-0.5 text-tiny rounded-md",
                  )}
                >
                  {isLoadingMore ? t("loadingMore") : t("loadMoreRecordsShort")}
                </button>
              )}
              {onOptionsClick && (
                <button
                  type="button"
                  onClick={() => onOptionsClick(effectiveHistoryScope)}
                  className={cn(
                    APP_ACTION_GHOST,
                    "min-h-6 px-2 py-0.5 text-tiny text-primary dark:text-primary-light hover:text-primary dark:hover:text-primary-light",
                  )}
                >
                  {t("searchInFullHistory")}
                </button>
              )}
            </div>
          </div>
        )}
        {!hasLocalFilters && hasMoreRecords && onShowMore && (
          <button
            type="button"
            onClick={onShowMore}
            disabled={isLoadingMore}
            className={cn(
              APP_ACTION_SECONDARY,
              "mt-1 w-full justify-center min-h-9 py-2 rounded-xl",
            )}
          >
            {isLoadingMore ? (
              <>
                <Loader2
                  size={13}
                  aria-hidden="true"
                  className="motion-safe:animate-spin text-neutral-300"
                />
                <span>{t("loadingMore")}</span>
              </>
            ) : (
              <>
                <ChevronDown size={14} aria-hidden="true" />
                <span>{t("showMore")}</span>
              </>
            )}
          </button>
        )}
      </>
    );

  return (
    <div className="flex flex-col gap-2.5 w-full [@media(min-width:1280px)_and_(min-height:740px)]:flex-1 [@media(min-width:1280px)_and_(min-height:740px)]:min-h-0">
      {/* Header com Título (<h3>), Contador e Ações */}
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-1.5 text-neutral-300">
          <History
            size={15}
            aria-hidden="true"
            className="text-neutral-300 shrink-0"
          />
          <h3 className="text-body-s font-bold text-neutral-50">
            {t("title")}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-tiny text-neutral-300 font-medium mr-1 tabular-nums">
            {countBadgeText}
          </span>

          {onAddRecord &&
            (effectiveHistoryScope !== "INVENTORY" ||
              hasAvailableBackpackItems) && (
              <button
                type="button"
                onClick={() => onAddRecord(effectiveHistoryScope)}
                title={t("addRecordAria")}
                aria-label={t("addRecordAria")}
                className={cn(APP_ICON_BUTTON, "size-8 rounded-lg")}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            )}

          <button
            type="button"
            onClick={() => onOptionsClick?.(effectiveHistoryScope)}
            title={historyButtonLabel}
            aria-label={historyButtonLabel}
            className={cn(APP_ICON_BUTTON, "size-8 rounded-lg")}
          >
            <History size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filtro compacto por escopo (Todos | Foco | Mochila/Inventário) quando sem filtro de atividade */}
      {showScopeTabs && (
        <div
          role="tablist"
          aria-label={t("scopeTabsAria")}
          className={cn(
            APP_SEGMENT_CONTAINER,
            "flex flex-nowrap w-full shrink-0",
          )}
        >
          {SCOPE_ORDER.map((scope) => {
            const isSelected = recordsScope === scope;
            const tabLabel =
              scope === "ALL"
                ? t("scopeAll")
                : scope === "PRODUCTIVE"
                  ? t("scopeProductive")
                  : isGamified
                    ? t("scopeInventoryGamified")
                    : t("scopeInventoryProductivity");
            return (
              <button
                key={scope}
                id={`${scopeTabsIdPrefix}-scope-${scope}`}
                ref={setScopeTabRef(scope)}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${scopeTabsIdPrefix}-panel`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  removeBrowserQueryParam("scope");
                  if (scope !== "INVENTORY" && queueItemFilterTitle) {
                    onClearQueueItemFilter?.();
                  }
                  onRecordsScopeChange?.(scope);
                }}
                onKeyDown={(e) => handleScopeTabKeyDown(e, scope)}
                className={cn(
                  "flex-1 min-w-0 min-h-7 pointer-coarse:min-h-9 px-2 py-1 text-xs rounded-md transition-colors cursor-pointer truncate focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                )}
              >
                {tabLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Busca compacta, filtro por tarefa e chip de dia selecionado */}
      {(sourcePool.length > 0 ||
        hasLocalFilters ||
        Boolean(queueItemFilterTitle)) && (
        <div className="flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1.5 flex-1 min-w-0 rounded-lg border border-neutral-600/85 dark:border-white/18 bg-card dark:bg-surface/55 px-2 py-1 focus-within:border-primary dark:focus-within:border-primary-light focus-within:ring-2 focus-within:ring-primary/20 dark:focus-within:ring-primary-light/25 transition-colors">
              <Search
                size={12}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setSearchQuery(nextVal);
                  if (!nextVal) {
                    removeBrowserQueryParam("q");
                  }
                }}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="w-full bg-transparent text-base sm:text-xs text-neutral-100 placeholder:text-neutral-400 focus:outline-hidden min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearchQuery}
                  aria-label={t("clearSearchAria")}
                  className="min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center text-neutral-400 hover:text-neutral-100 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>

            {availableTasksInRecords.length > 0 && (
              <Select
                variant="filter"
                compact
                align="right"
                aria-label={t("taskFilterAria")}
                placeholder={t("allTasksOption")}
                icon={<ListTodo size={12} aria-hidden="true" />}
                value={effectiveSelectedTaskId}
                onChange={setSelectedTaskId}
                options={taskFilterOptions}
                className="shrink-0 max-w-[132px]"
                triggerClassName="w-full justify-between gap-1.5 border-neutral-600/85 dark:border-white/18 bg-card dark:bg-surface/55"
              />
            )}
          </div>

          {queueItemFilterTitle && onClearQueueItemFilter && (
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-label-g text-cyan-700 dark:text-cyan-300">
              <span className="inline-flex items-center gap-1 font-semibold truncate">
                <Clock size={11} className="shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t("queueItemFilterActive", { title: queueItemFilterTitle })}
                </span>
              </span>
              <button
                type="button"
                onClick={onClearQueueItemFilter}
                className="inline-flex items-center gap-0.5 font-semibold hover:underline shrink-0 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
              >
                <X size={11} aria-hidden="true" />
                <span>{t("clearFilterButton")}</span>
              </button>
            </div>
          )}

          {selectedDateKey && onClearSelectedDateKey && (
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-label-g text-success-300 dark:text-emerald-300">
              <span className="inline-flex items-center gap-1 font-mono font-semibold truncate tabular-nums">
                <Calendar size={11} className="shrink-0" aria-hidden="true" />
                <span>
                  {t("dayFilterActive", {
                    date: formattedSelectedDate || selectedDateKey,
                  })}
                </span>
              </span>
              <button
                type="button"
                onClick={onClearSelectedDateKey}
                className="inline-flex items-center gap-0.5 font-semibold hover:underline shrink-0 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
              >
                <X size={11} aria-hidden="true" />
                <span>{t("clearFilterButton")}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Lista de Registros */}
      {showScopeTabs ? (
        <div
          id={`${scopeTabsIdPrefix}-panel`}
          role="tabpanel"
          aria-labelledby={activeScopeTabId}
          className={listClassName}
        >
          {listContent}
        </div>
      ) : (
        <div className={listClassName}>{listContent}</div>
      )}

      {/* Popover Ancorado de Detalhes / Anotações (carregado e montado sob demanda) */}
      {selectedRecordForEdit && (
        <FocusRecordDetailsPopover
          isOpen={true}
          onClose={() => {
            setSelectedRecordForEdit(null);
            setEditAnchorRect(null);
            setEditAnchorElement(null);
          }}
          record={selectedRecordForEdit}
          anchorRect={editAnchorRect}
          anchorElement={editAnchorElement}
          onRequestEdit={onEditRecord}
          onRequestDelete={onDeleteRecord ? handleRequestDelete : undefined}
          onRecordUpdated={onRecordUpdated}
        />
      )}

      {/* Confirmação de exclusão (carregada e montada sob demanda) */}
      {pendingDeleteRecord && (
        <ConfirmationModal
          isOpen={true}
          onClose={handleCloseDeleteModal}
          onConfirm={handleConfirmDelete}
          isLoading={isDeletingRecord}
          title={t("deleteConfirmTitle")}
          description={
            <div className="flex flex-col gap-3">
              <p>
                {t.rich(getDeleteConfirmDescriptionKey(pendingDeleteRecord), {
                  name: resolveFocusRecordTitle(
                    pendingDeleteRecord,
                    t("freeSession"),
                    defaultItemName,
                  ).title,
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

      {/* Menu de Contexto (carregado e montado sob demanda) */}
      {contextMenu.isOpen && (
        <ContextMenu
          isOpen={contextMenu.isOpen}
          position={contextMenu.position}
          onClose={() => setContextMenu((prev) => ({ ...prev, isOpen: false }))}
          items={[
            ...(onEditRecord &&
            !(
              contextMenu.record?.inventoryItemId &&
              contextMenu.record?.itemStatus === "DISCARDED"
            )
              ? [
                  {
                    label: t("contextEditRecord"),
                    icon: <Pencil size={14} />,
                    onClick: () => {
                      if (contextMenu.record) {
                        onEditRecord(contextMenu.record);
                      }
                    },
                  },
                ]
              : []),
            {
              label: t("contextEditNotes"),
              icon: <MessageSquare size={14} />,
              onClick: () => {
                if (contextMenu.record) {
                  setEditAnchorElement(contextMenu.anchorElement);
                  setEditAnchorRect(contextMenu.anchorRect);
                  setSelectedRecordForEdit(contextMenu.record);
                }
              },
            },
            ...(onDeleteRecord
              ? [
                  {
                    label: t("contextDeleteRecord"),
                    icon: <Trash2 size={14} />,
                    variant: "destructive" as const,
                    onClick: () => {
                      if (contextMenu.record) {
                        handleRequestDelete(contextMenu.record);
                      }
                    },
                  },
                ]
              : []),
          ]}
        />
      )}
    </div>
  );
}
