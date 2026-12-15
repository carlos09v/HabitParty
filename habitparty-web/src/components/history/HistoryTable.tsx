"use client";

import {
  Calendar,
  History as HistoryIcon,
  ReceiptText,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { CatalogEmptyState } from "@/components/ui/CatalogEmptyState";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import {
  HISTORY_GRID_COLS,
  HISTORY_GRID_COLS_SELECTABLE,
  HISTORY_GRID_COLS_WITH_DATE,
  HISTORY_GRID_COLS_WITH_DATE_SELECTABLE,
} from "@/constants/history";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useHistoryMutations } from "@/hooks/useHistoryMutations";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  HistorySortOption,
  TransactionDayGroup,
  TransactionHistoryResponseDTO,
} from "@/types/history";
import type { DateFormat, TimeFormat } from "@/types/ui";
import { cn } from "@/utils/cn";
import {
  buildHistoryHref,
  groupTransactionsByDay,
  hasActiveHistoryFilters,
  isChronologicalHistorySort,
  type NormalizedHistoryQuery,
  resolveLocalizedTransactionName,
  type TransactionDayLabels,
  type TransactionMetadataLabels,
} from "@/utils/historyUtils";
import { HistoryBulkActionBar } from "./HistoryBulkActionBar";
import { HistoryRow } from "./HistoryRow";
import { ReverseTransactionConfirmModal } from "./ReverseTransactionConfirmModal";
import { TransactionDetailPopover } from "./TransactionDetailPopover";

interface HistoryTableProps {
  transactions: TransactionHistoryResponseDTO[];
  initialGroups?: TransactionDayGroup[];
  initialDateFormat?: DateFormat;
  initialTimeFormat?: TimeFormat;
  initialTimeZone?: string | null;
  sort?: HistorySortOption;
  hasActiveFilters?: boolean;
  isHiddenView?: boolean;
  query?: NormalizedHistoryQuery;
  /** Habilita seleção múltipla com "Selecionar tudo" e exclusão/restauração em lote. */
  selectable?: boolean;
}

export function HistoryTable({
  transactions,
  initialGroups,
  initialDateFormat,
  initialTimeFormat,
  initialTimeZone,
  sort = "NEWEST",
  hasActiveFilters = false,
  isHiddenView = false,
  query,
  selectable = false,
}: HistoryTableProps) {
  const t = useTranslations("history.table");
  const tRow = useTranslations("history.row");
  const tUtils = useTranslations("history.utils");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useUIStore((s) => s.hydrated);
  const storeUserTimeZone = useUserStore((s) => s.user?.timezone);
  const { dateFormat: storeDateFormat } = useDateFormat();
  const { timeFormat: storeTimeFormat } = useTimeFormat();

  const dateFormat = hydrated
    ? storeDateFormat
    : (initialDateFormat ?? storeDateFormat);
  const timeFormat = hydrated
    ? storeTimeFormat
    : (initialTimeFormat ?? storeTimeFormat);
  const userTimeZone = hydrated
    ? (storeUserTimeZone ?? initialTimeZone)
    : initialTimeZone !== undefined
      ? initialTimeZone
      : storeUserTimeZone;

  const [selectedTransaction, setSelectedTransaction] =
    useState<TransactionHistoryResponseDTO | null>(null);

  const selectableIds = useMemo(
    () =>
      transactions.map((tx) => tx.id).filter((id): id is string => Boolean(id)),
    [transactions],
  );
  const selectableIdsSignature = useMemo(
    () => selectableIds.join(","),
    [selectableIds],
  );

  const handleCloseDrawer = useCallback(() => {
    setSelectedTransaction(null);
  }, []);

  const handleSelectTransaction = useCallback(
    (tx: TransactionHistoryResponseDTO) => {
      setSelectedTransaction(tx);
    },
    [],
  );

  const handleFilterByTag = useCallback(
    (tag: string) => {
      const baseQuery: Partial<NormalizedHistoryQuery> = query
        ? { ...query, tag, page: 1 }
        : { tag, page: 1 };
      setSelectedTransaction(null);
      router.replace(buildHistoryHref(pathname, baseQuery), { scroll: false });
    },
    [pathname, query, router],
  );

  const getFilterByTagAria = useCallback(
    (tag: string) => tRow("filterByTagAria", { tag }),
    [tRow],
  );

  const hasNonVisibilityFilters = query
    ? hasActiveHistoryFilters({ ...query, visibility: "VISIBLE" })
    : hasActiveFilters && !isHiddenView;

  const {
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
  } = useHistoryMutations({
    selectableIds,
    selectableIdsSignature,
    selectedTransaction,
    setSelectedTransaction,
    onCloseDrawer: handleCloseDrawer,
  });

  const showSelection = selectable && selectableIds.length > 0;

  const dayLabels = useMemo<TransactionDayLabels>(
    () => ({
      unknownDate: tUtils("unknownDate"),
      today: tUtils("today"),
      yesterday: tUtils("yesterday"),
    }),
    [tUtils],
  );

  const metadataLabels = useMemo<TransactionMetadataLabels>(
    () => ({
      defaultTransactionLabel: tUtils("defaultTransactionLabel"),
      getTransactionTypeLabel: (resolvedType: string) => {
        if (!isGamified) {
          const productivityKey =
            `transactionTypes.${resolvedType}_PRODUCTIVITY` as Parameters<
              typeof tUtils.has
            >[0];
          if (tUtils.has(productivityKey)) {
            return tUtils(productivityKey as Parameters<typeof tUtils>[0]);
          }
        }
        return tUtils.has(
          `transactionTypes.${resolvedType}` as Parameters<
            typeof tUtils.has
          >[0],
        )
          ? tUtils(
              `transactionTypes.${resolvedType}` as Parameters<
                typeof tUtils
              >[0],
            )
          : tUtils("defaultTransactionLabel");
      },
      getDifficultyLabel: (difficulty: string) =>
        tUtils.has(
          `difficulties.${difficulty}` as Parameters<typeof tUtils.has>[0],
        )
          ? tUtils(`difficulties.${difficulty}` as Parameters<typeof tUtils>[0])
          : difficulty,
      getPackageLabel: (packageLevel: string) =>
        tUtils.has(
          `packages.${packageLevel}` as Parameters<typeof tUtils.has>[0],
        )
          ? tUtils(`packages.${packageLevel}` as Parameters<typeof tUtils>[0])
          : packageLevel,
      getRewardTypeLabel: (rewardType: string, resolvedType?: string) => {
        if (rewardType === "TIME_BASED" && resolvedType === "DEBT_PAID") {
          return tUtils("rewardTypes.TIME_BASED_DEBT");
        }
        if (rewardType === "MISTERY_BOX") {
          return isGamified
            ? tUtils("rewardTypes.MISTERY_BOX_GAMIFIED")
            : tUtils("rewardTypes.MISTERY_BOX_PRODUCTIVITY");
        }
        return tUtils.has(
          `rewardTypes.${rewardType}` as Parameters<typeof tUtils.has>[0],
        )
          ? tUtils(`rewardTypes.${rewardType}` as Parameters<typeof tUtils>[0])
          : rewardType;
      },
      getRewardCategoryLabel: (rewardCategory: string) =>
        tUtils.has(
          `rewardCategories.${rewardCategory}` as Parameters<
            typeof tUtils.has
          >[0],
        )
          ? tUtils(
              `rewardCategories.${rewardCategory}` as Parameters<
                typeof tUtils
              >[0],
            )
          : rewardCategory,
      formatBoxOpenedName: (itemName: string) =>
        isGamified
          ? tUtils("localizedNames.boxOpenedGamified", { name: itemName })
          : tUtils("localizedNames.boxOpenedProductivity", { name: itemName }),
      formatBadHabitPenaltyName: (taskName: string) =>
        isGamified
          ? tUtils("localizedNames.badHabitPenaltyGamified", { name: taskName })
          : tUtils("localizedNames.badHabitPenaltyProductivity", {
              name: taskName,
            }),
      formatMissedDeadlineName: (taskName: string) =>
        isGamified
          ? tUtils("localizedNames.missedDeadlineGamified", { name: taskName })
          : tUtils("localizedNames.missedDeadlineProductivity", {
              name: taskName,
            }),
      formatFailedTaskName: (taskName: string) =>
        isGamified
          ? tUtils("localizedNames.failedTaskGamified", { name: taskName })
          : tUtils("localizedNames.failedTaskProductivity", { name: taskName }),
      freeFocusSessionLabel: tUtils("localizedNames.freeFocusSession"),
      formatStreakProtectionName: (days: string) =>
        tUtils("localizedNames.streakProtection", { days }),
      formatArtifactDropDescription: (code: string) =>
        tUtils("localizedNames.artifactDrop", { code }),
      formatProtectedDayDescription: (date: string, days: string) =>
        tUtils("localizedNames.protectedDay", { date, days }),
    }),
    [tUtils, isGamified],
  );

  const isChronological = isChronologicalHistorySort(sort);

  // `timeFormat` não afeta agrupamento por dia (somente `dateFormat` e `userTimeZone`)
  const canReuseInitialGroups =
    isChronological &&
    Boolean(initialGroups) &&
    (!hydrated ||
      ((initialDateFormat === undefined || dateFormat === initialDateFormat) &&
        (initialTimeZone === undefined ||
          (userTimeZone ?? null) === (initialTimeZone ?? null))));

  const groupedTransactions = useMemo(() => {
    if (!isChronological) {
      return [];
    }
    if (canReuseInitialGroups && initialGroups) {
      return initialGroups;
    }
    return groupTransactionsByDay(
      transactions,
      new Date(),
      locale,
      dateFormat,
      userTimeZone,
      dayLabels,
    );
  }, [
    isChronological,
    canReuseInitialGroups,
    initialGroups,
    transactions,
    locale,
    dateFormat,
    userTimeZone,
    dayLabels,
  ]);

  return (
    <section
      className="flex flex-col gap-2 w-full"
      aria-label={t("sectionAria")}
    >
      {/* CONTROLE COMPACTO DE SELEÇÃO MOBILE (no desktop fica integrado ao cabeçalho da tabela) */}
      {showSelection && (
        <div className="flex md:hidden items-center justify-between px-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 cursor-pointer select-none">
            <input
              ref={mobileSelectAllRef}
              type="checkbox"
              checked={isAllSelected}
              onChange={handleToggleSelectAll}
              aria-label={t("headers.selectAllAria")}
              className="checkbox-custom"
            />
            <span>{t("bulk.selectAll")}</span>
          </label>
        </div>
      )}

      {/* WRAPPER DA TABELA */}
      <div className="w-full overflow-x-visible md:overflow-x-auto pb-0.5">
        <div className="min-w-0 md:min-w-[700px] flex flex-col gap-1.5">
          {/* CABEÇALHO DA TABELA (Desktop/tablet, com checkbox Selecionar tudo integrado) */}
          {transactions.length > 0 && (
            <div
              className={cn(
                "hidden md:grid items-center border-l-[3px] border-r border-transparent text-label-g font-semibold text-neutral-400 select-none gap-3 px-3.5 py-1.5",
                showSelection
                  ? isChronological
                    ? HISTORY_GRID_COLS_SELECTABLE
                    : HISTORY_GRID_COLS_WITH_DATE_SELECTABLE
                  : isChronological
                    ? HISTORY_GRID_COLS
                    : HISTORY_GRID_COLS_WITH_DATE,
              )}
            >
              {showSelection && (
                <div className="flex items-center justify-center">
                  <input
                    ref={desktopSelectAllRef}
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleToggleSelectAll}
                    aria-label={t("headers.selectAllAria")}
                    className="checkbox-custom"
                  />
                </div>
              )}
              <span>{t("headers.eventItem")}</span>
              <span>{t("headers.eventType")}</span>
              <span>
                {isGamified
                  ? t("headers.difficultyTags")
                  : t("headers.difficultyTagsProductivity")}
              </span>
              <span>
                {isGamified
                  ? t("headers.coins")
                  : t("headers.coinsProductivity")}
              </span>
              <span>
                {isGamified ? t("headers.xp") : t("headers.xpProductivity")}
              </span>
              <span className="text-right">
                {isChronological ? t("headers.time") : t("headers.dateTime")}
              </span>
              <span className="sr-only">{t("headers.actions")}</span>
            </div>
          )}

          {/* LISTA AGRUPADA POR DIA OU ESTADO VAZIO DIFERENCIADO */}
          {transactions.length === 0 ? (
            <CatalogEmptyState
              icon={hasNonVisibilityFilters ? HistoryIcon : ReceiptText}
              title={
                isHiddenView && !hasNonVisibilityFilters
                  ? t("emptyHiddenTitle")
                  : hasNonVisibilityFilters
                    ? t("emptyFilteredTitle")
                    : t("emptyTitle")
              }
              description={
                isHiddenView && !hasNonVisibilityFilters
                  ? t("emptyHiddenDescription")
                  : hasNonVisibilityFilters
                    ? isGamified
                      ? t("emptyFilteredDescription")
                      : t("emptyFilteredDescriptionProductivity")
                    : isGamified
                      ? t("emptyDescription")
                      : t("emptyDescriptionProductivity")
              }
              action={
                hasNonVisibilityFilters ? (
                  <button
                    type="button"
                    onClick={() =>
                      router.replace(
                        isHiddenView
                          ? buildHistoryHref(pathname, { visibility: "HIDDEN" })
                          : pathname,
                        { scroll: false },
                      )
                    }
                    className={APP_ACTION_SECONDARY}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>{t("emptyFilteredClear")}</span>
                  </button>
                ) : isHiddenView ? (
                  <button
                    type="button"
                    onClick={() => router.replace(pathname, { scroll: false })}
                    className={APP_ACTION_SECONDARY}
                  >
                    <span>{t("emptyHiddenBackToStatement")}</span>
                  </button>
                ) : (
                  <Link href="/tasks" className={APP_ACTION_PRIMARY}>
                    {t("emptyCtaTasks")}
                  </Link>
                )
              }
            />
          ) : !isChronological ? (
            <div className="flex flex-col gap-1.5">
              {transactions.map((tx) => (
                <HistoryRow
                  key={tx.id || `${tx.createdAt}-${tx.name}`}
                  transaction={tx}
                  showTimeOnly={false}
                  isHiddenView={isHiddenView}
                  onSelectTransaction={handleSelectTransaction}
                  onRequestDelete={handleRequestDelete}
                  onRequestReverse={handleRequestReverse}
                  onRequestRestore={handleRequestRestore}
                  onFilterByTag={handleFilterByTag}
                  isRestoring={Boolean(tx.id && restoringId === tx.id)}
                  selectable={showSelection}
                  isSelected={Boolean(tx.id && visibleSelectedIds.has(tx.id))}
                  onToggleSelect={handleToggleSelect}
                  dateFormat={dateFormat}
                  timeFormat={timeFormat}
                  userTimeZone={userTimeZone}
                  metadataLabels={metadataLabels}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {groupedTransactions.map((group, groupIdx) => (
                <div
                  key={group.dateKey}
                  className={cn(
                    "flex flex-col gap-1.5",
                    groupIdx > 0 && "deferred-history-group",
                  )}
                >
                  <div className="flex items-center gap-2 px-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-surface dark:bg-popover border border-neutral-700/75 dark:border-white/12 text-label-g font-semibold text-neutral-200">
                      <Calendar
                        size={11}
                        aria-hidden="true"
                        className="text-neutral-400 shrink-0"
                      />
                      <span>{group.label}</span>
                    </span>
                    <div className="h-px flex-1 bg-neutral-700/60 dark:bg-white/[0.08]" />
                    <span className="font-mono text-label-g text-neutral-400 font-medium tabular-nums">
                      {group.items.length}{" "}
                      {group.items.length === 1
                        ? t("recordSingular")
                        : t("recordPlural")}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {group.items.map((tx) => (
                      <HistoryRow
                        key={tx.id || `${tx.createdAt}-${tx.name}`}
                        transaction={tx}
                        showTimeOnly
                        isHiddenView={isHiddenView}
                        onSelectTransaction={handleSelectTransaction}
                        onRequestDelete={handleRequestDelete}
                        onRequestReverse={handleRequestReverse}
                        onRequestRestore={handleRequestRestore}
                        onFilterByTag={handleFilterByTag}
                        isRestoring={Boolean(tx.id && restoringId === tx.id)}
                        selectable={showSelection}
                        isSelected={Boolean(
                          tx.id && visibleSelectedIds.has(tx.id),
                        )}
                        onToggleSelect={handleToggleSelect}
                        dateFormat={dateFormat}
                        timeFormat={timeFormat}
                        userTimeZone={userTimeZone}
                        metadataLabels={metadataLabels}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BARRA FLUTUANTE DE AÇÕES EM LOTE (exibida somente quando selectedCount > 0) */}
      {showSelection && (
        <HistoryBulkActionBar
          selectedCount={selectedCount}
          mode={isHiddenView ? "restore" : "delete"}
          isProcessing={isHiddenView ? isBulkRestoring : isBulkDeleting}
          onClearSelection={handleClearSelection}
          onPrimaryAction={
            isHiddenView
              ? () => {
                  void handleConfirmBulkRestore();
                }
              : () => setIsBulkModalOpen(true)
          }
        />
      )}

      {/* SLIDE-OVER DRAWER / BOTTOM SHEET DE DETALHES */}
      <TransactionDetailPopover
        isOpen={Boolean(selectedTransaction)}
        onClose={handleCloseDrawer}
        transaction={selectedTransaction}
        isHiddenView={isHiddenView}
        isRestoring={Boolean(
          selectedTransaction?.id && restoringId === selectedTransaction.id,
        )}
        onRequestDelete={handleRequestDelete}
        onRequestReverse={handleRequestReverse}
        onRequestRestore={handleRequestRestore}
        onFilterByTag={handleFilterByTag}
        getFilterByTagAria={getFilterByTagAria}
        onUpdateNote={handleUpdateNote}
        suspendDismiss={Boolean(pendingDelete || pendingReverse)}
        dateFormat={dateFormat}
        timeFormat={timeFormat}
        userTimeZone={userTimeZone}
        metadataLabels={metadataLabels}
      />

      {/* CONFIRMAÇÃO DE ESTORNO REAL */}
      <ReverseTransactionConfirmModal
        transaction={pendingReverse}
        isGamified={isGamified}
        locale={locale}
        isReversing={isReversing}
        metadataLabels={metadataLabels}
        onClose={() => setPendingReverse(null)}
        onConfirm={handleConfirmReverse}
      />

      {/* CONFIRMAÇÃO DE REMOÇÃO UNITÁRIA */}
      {pendingDelete && (
        <LazyConfirmationModal
          isOpen
          onClose={() => !isDeleting && setPendingDelete(null)}
          onConfirm={handleConfirmDelete}
          title={t("deleteModal.title")}
          description={t.rich(
            isGamified
              ? "deleteModal.description"
              : "deleteModal.descriptionProductivity",
            {
              name:
                resolveLocalizedTransactionName(
                  pendingDelete.name,
                  pendingDelete.transactionType || "TASK_COMPLETED",
                  metadataLabels,
                ) || t("deleteModal.defaultItemName"),
              bold: (chunks) => <strong>{chunks}</strong>,
            },
          )}
          confirmText={
            isDeleting
              ? t("deleteModal.deleting")
              : t("deleteModal.confirmText")
          }
          cancelText={t("deleteModal.cancelText")}
          variant="danger"
          isLoading={isDeleting}
        />
      )}

      {/* CONFIRMAÇÃO DE REMOÇÃO EM LOTE */}
      {isBulkModalOpen && (
        <LazyConfirmationModal
          isOpen
          onClose={() => !isBulkDeleting && setIsBulkModalOpen(false)}
          onConfirm={handleConfirmBulkDelete}
          title={t("bulk.modalTitle")}
          description={t.rich(
            isGamified
              ? "bulk.modalDescription"
              : "bulk.modalDescriptionProductivity",
            {
              count: selectedCount,
              bold: (chunks) => <strong>{chunks}</strong>,
            },
          )}
          confirmText={
            isBulkDeleting ? t("deleteModal.deleting") : t("bulk.confirmText")
          }
          cancelText={t("deleteModal.cancelText")}
          variant="danger"
          isLoading={isBulkDeleting}
        />
      )}
    </section>
  );
}
