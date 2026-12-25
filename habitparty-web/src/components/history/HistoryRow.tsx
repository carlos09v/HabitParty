import {
  ArchiveRestore,
  FolderKanban,
  ListChecks,
  MessageSquare,
  RotateCcw,
  Timer,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { CoinAmount } from "@/components/ui/reward/CoinAmount";
import { XpAmount } from "@/components/ui/reward/XpAmount";
import {
  HISTORY_GRID_COLS,
  HISTORY_GRID_COLS_SELECTABLE,
  HISTORY_GRID_COLS_WITH_DATE,
  HISTORY_GRID_COLS_WITH_DATE_SELECTABLE,
} from "@/constants/history";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type {
  TransactionHistoryResponseDTO,
  TransactionMetadata,
} from "@/types/history";
import type { DateFormat, TimeFormat } from "@/types/ui";
import { cn } from "@/utils/cn";
import { formatCoins } from "@/utils/economy";
import {
  resolveTransactionMetadata,
  type TransactionMetadataLabels,
} from "@/utils/historyUtils";

const MAX_VISIBLE_ROW_TAGS = 2;

interface HistoryRowProps {
  transaction: TransactionHistoryResponseDTO;
  showTimeOnly?: boolean;
  isHiddenView?: boolean;
  onSelectTransaction?: (tx: TransactionHistoryResponseDTO) => void;
  onRequestDelete?: (transaction: TransactionHistoryResponseDTO) => void;
  onRequestReverse?: (transaction: TransactionHistoryResponseDTO) => void;
  onRequestRestore?: (transaction: TransactionHistoryResponseDTO) => void;
  onFilterByTag?: (tag: string) => void;
  isRestoring?: boolean;
  selectable?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (transaction: TransactionHistoryResponseDTO) => void;
  dateFormat?: DateFormat;
  timeFormat?: TimeFormat;
  userTimeZone?: string | null;
  metadataLabels?: TransactionMetadataLabels;
}

function TransactionSubtext({
  columnName,
  columnLabel,
  priceSnapshot,
  debtPrincipalSnapshot,
  debtInterestSnapshot,
  debtRemainingSnapshot,
  listPriceLabel,
  debtBaseLabel,
  debtInterestLabel,
  debtNoInterestLabel,
  debtRemainingLabel,
  locale,
}: {
  columnName?: string | null;
  columnLabel: string;
  priceSnapshot?: number | null;
  debtPrincipalSnapshot?: number | null;
  debtInterestSnapshot?: number | null;
  debtRemainingSnapshot?: number | null;
  listPriceLabel: string;
  debtBaseLabel: string;
  debtInterestLabel: string;
  debtNoInterestLabel: string;
  debtRemainingLabel: string;
  locale: AppLocale;
}) {
  if (columnName) {
    return (
      <span className="text-tiny leading-tight text-neutral-400 font-normal inline-flex items-center gap-1 min-w-0">
        <FolderKanban size={10} className="shrink-0" aria-hidden="true" />
        <span className="sr-only">{columnLabel}</span>
        <span className="truncate">{columnName}</span>
      </span>
    );
  }
  if (debtPrincipalSnapshot != null && debtPrincipalSnapshot >= 0) {
    const hasInterest =
      typeof debtInterestSnapshot === "number" && debtInterestSnapshot > 0;
    const hasRemaining =
      typeof debtRemainingSnapshot === "number" && debtRemainingSnapshot > 0;
    return (
      <span className="text-tiny leading-tight text-neutral-400 font-normal inline-flex items-center gap-1 font-mono tabular-nums flex-wrap">
        <span>
          {debtBaseLabel} {formatCoins(debtPrincipalSnapshot, { locale })}
        </span>
        <span aria-hidden="true">•</span>
        {hasInterest ? (
          <span className="text-danger-500 dark:text-rose-300 font-semibold">
            {debtInterestLabel} +{formatCoins(debtInterestSnapshot, { locale })}
          </span>
        ) : (
          <span className="text-success-300 dark:text-emerald-400">
            {debtNoInterestLabel}
          </span>
        )}
        {hasRemaining && (
          <>
            <span aria-hidden="true">•</span>
            <span className="text-gold-ink dark:text-amber-300 font-medium">
              {debtRemainingLabel}{" "}
              {formatCoins(debtRemainingSnapshot, { locale })}
            </span>
          </>
        )}
        <CoinIcon size={10} withGlow={false} />
      </span>
    );
  }
  if (priceSnapshot != null && priceSnapshot > 0) {
    return (
      <span className="text-tiny leading-tight text-neutral-400 font-normal inline-flex items-center gap-1 font-mono tabular-nums">
        {listPriceLabel} {formatCoins(priceSnapshot, { locale })}{" "}
        <CoinIcon size={10} withGlow={false} />
      </span>
    );
  }
  return null;
}

function TransactionMetaBadges({
  metadata,
  isGamified,
  effortUnits,
  checklistCompleted,
  checklistCompletedTitle,
  filterByTagAria,
  onFilterByTag,
  showEmptyDash = false,
}: {
  metadata: TransactionMetadata;
  isGamified: boolean;
  effortUnits?: number | null;
  checklistCompleted?: boolean | null;
  checklistCompletedTitle: string;
  filterByTagAria: (tag: string) => string;
  onFilterByTag?: (tag: string) => void;
  showEmptyDash?: boolean;
}) {
  const tags = metadata.displayTags;
  const showRewardMeta = metadata.hasRewardMetadata;
  const hasRewardMeta =
    showRewardMeta &&
    Boolean(
      metadata.durationLabel ||
        metadata.rewardTypeLabel ||
        metadata.rewardCategoryLabel,
    );
  const showEffortBadge = typeof effortUnits === "number" && effortUnits > 1;
  const showChecklistBadge = checklistCompleted === true;

  const secondaryBadge = metadata.difficultyLabel || metadata.packageLabel;
  const visibleTags = tags.slice(0, MAX_VISIBLE_ROW_TAGS);
  const overflowTags = tags.slice(MAX_VISIBLE_ROW_TAGS);

  const hasAnyBadge = Boolean(
    metadata.focusDurationLabel ||
      hasRewardMeta ||
      secondaryBadge ||
      showEffortBadge ||
      showChecklistBadge ||
      tags.length > 0,
  );

  return (
    <>
      {metadata.focusDurationLabel && (
        <span
          className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-label-g font-mono font-semibold tabular-nums",
            isGamified
              ? "bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold"
              : "bg-sky-500/12 border-sky-500/30 text-sky-700 dark:bg-info/15 dark:border-info/30 dark:text-info",
          )}
        >
          <Timer size={11} className="shrink-0" aria-hidden="true" />
          {metadata.focusDurationLabel}
        </span>
      )}

      {showRewardMeta &&
        (metadata.durationLabel ? (
          <span
            title={metadata.rewardTypeLabel ?? undefined}
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-label-g font-mono font-semibold tabular-nums",
              metadata.rewardTypeBadgeClass ||
                "bg-sky-500/12 border-sky-500/30 text-sky-700 dark:text-sky-300",
            )}
          >
            <Timer size={11} className="shrink-0" aria-hidden="true" />
            {metadata.durationLabel}
          </span>
        ) : metadata.rewardTypeLabel ? (
          <span
            className={cn(
              "inline-flex items-center px-1.5 py-0.5 rounded-md border text-label-g font-semibold",
              metadata.rewardTypeBadgeClass ||
                "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200",
            )}
          >
            {metadata.rewardTypeLabel}
          </span>
        ) : null)}

      {showRewardMeta && metadata.rewardCategoryLabel && (
        <span
          className={cn(
            "inline-flex items-center px-1.5 py-0.5 rounded-md border text-label-g font-semibold",
            metadata.rewardCategoryBadgeClass ||
              "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200",
          )}
        >
          {metadata.rewardCategoryLabel}
        </span>
      )}

      {secondaryBadge && (
        <span
          className={cn(
            "inline-flex items-center px-1.5 py-0.5 rounded-md border text-label-g font-semibold",
            metadata.secondaryBadgeClass ||
              "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200",
          )}
        >
          {secondaryBadge}
        </span>
      )}

      {showEffortBadge && (
        <span
          className={cn(
            "inline-flex items-center px-1.5 py-0.5 rounded-md border text-tiny font-mono font-semibold tabular-nums",
            isGamified
              ? "bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold"
              : "bg-sky-500/12 border-sky-500/30 text-sky-700 dark:bg-info/15 dark:border-info/30 dark:text-info",
          )}
        >
          {effortUnits}x
        </span>
      )}

      {showChecklistBadge && (
        <span
          title={checklistCompletedTitle}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/30 text-success-300 dark:text-emerald-300 text-tiny font-semibold"
        >
          <ListChecks size={10} aria-hidden="true" />
        </span>
      )}

      {visibleTags.map((tag) =>
        onFilterByTag ? (
          <button
            key={tag}
            type="button"
            onClick={() => onFilterByTag(tag)}
            aria-label={filterByTagAria(tag)}
            className="relative z-20 pointer-events-auto inline-flex items-center justify-center min-h-6 min-w-6 pointer-coarse:min-h-9 px-1.5 py-0.5 rounded-md bg-surface/80 dark:bg-white/5 border border-neutral-700/70 dark:border-white/10 text-neutral-300 hover:text-primary dark:hover:text-primary-light hover:border-primary/40 dark:hover:border-primary-light/40 text-tiny truncate max-w-24 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            #{tag}
          </button>
        ) : (
          <span
            key={tag}
            className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface/80 dark:bg-white/5 border border-neutral-700/70 dark:border-white/10 text-neutral-300 text-tiny truncate max-w-24"
          >
            #{tag}
          </span>
        ),
      )}

      {overflowTags.length > 0 && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface/80 dark:bg-white/10 border border-neutral-700/70 dark:border-white/15 text-neutral-300 text-tiny font-mono font-semibold tabular-nums">
          +{overflowTags.length}
        </span>
      )}

      {showEmptyDash && !hasAnyBadge && (
        <span className="hidden md:inline text-neutral-500 text-xs">−</span>
      )}
    </>
  );
}

export const HistoryRow = memo(function HistoryRow({
  transaction,
  showTimeOnly = false,
  isHiddenView = false,
  onSelectTransaction,
  onRequestDelete,
  onRequestReverse,
  onRequestRestore,
  onFilterByTag,
  isRestoring = false,
  selectable = false,
  isSelected = false,
  onToggleSelect,
  dateFormat,
  timeFormat,
  userTimeZone,
  metadataLabels,
}: HistoryRowProps) {
  const t = useTranslations("history.row");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const metadata = resolveTransactionMetadata(
    transaction,
    locale,
    dateFormat,
    timeFormat,
    userTimeZone,
    metadataLabels,
    showTimeOnly ? "time" : "datetime",
  );
  const IconComponent = metadata.icon;

  const gold = transaction.goldAmount ?? 0;
  const xp = transaction.xpAmount ?? 0;
  const priceSnapshot = transaction.priceSnapshot;
  const canDelete = Boolean(!isHiddenView && onRequestDelete && transaction.id);
  const canRestore = Boolean(
    isHiddenView && onRequestRestore && transaction.id,
  );
  const isReversed = Boolean(transaction.reversedAt);
  const canReverse = Boolean(
    !isHiddenView &&
      !isReversed &&
      transaction.reversible &&
      onRequestReverse &&
      transaction.id,
  );
  const displayDateText = showTimeOnly
    ? metadata.formattedTime
    : metadata.formattedDate;

  const canSelect = Boolean(selectable && onToggleSelect && transaction.id);
  const rowName = metadata.displayName || t("defaultTransactionName");
  const trimmedDescription = metadata.displayDescription;

  const subtext = (
    <TransactionSubtext
      columnName={transaction.columnName}
      columnLabel={t("columnLabel")}
      priceSnapshot={priceSnapshot}
      debtPrincipalSnapshot={
        transaction.transactionType === "DEBT_PAID"
          ? transaction.debtPrincipalSnapshot
          : undefined
      }
      debtInterestSnapshot={
        transaction.transactionType === "DEBT_PAID"
          ? transaction.debtInterestSnapshot
          : undefined
      }
      debtRemainingSnapshot={
        transaction.transactionType === "DEBT_PAID"
          ? transaction.debtRemainingSnapshot
          : undefined
      }
      listPriceLabel={t("listPriceLabel")}
      debtBaseLabel={t("debtBaseLabel")}
      debtInterestLabel={
        isGamified ? t("debtInterestLabel") : t("debtInterestLabelProductivity")
      }
      debtNoInterestLabel={
        isGamified
          ? t("debtNoInterestLabel")
          : t("debtNoInterestLabelProductivity")
      }
      debtRemainingLabel={t("debtRemainingLabel")}
      locale={locale}
    />
  );

  const openDetails = () => onSelectTransaction?.(transaction);

  const rowBorderClass =
    metadata.isFocus &&
    !isGamified &&
    metadata.borderClass.includes("border-l-amber-500")
      ? "border-l-sky-500 dark:border-l-info"
      : metadata.borderClass;
  const rowBadgeClass =
    metadata.isFocus && !isGamified
      ? "bg-sky-500/12 border-sky-500/30 text-sky-700 dark:bg-info/15 dark:border-info/30 dark:text-info"
      : metadata.badgeClass;

  return (
    <article
      className={cn(
        "app-card group relative w-full rounded-xl border-l-[3px] transition-colors select-none text-left",
        "hover:border-y-neutral-500/80 hover:border-r-neutral-500/80 dark:hover:border-y-white/18 dark:hover:border-r-white/18 colorful:hover:border-y-primary/45 colorful:hover:border-r-primary/45 colorful:dark:hover:border-y-primary-light/40 colorful:dark:hover:border-r-primary-light/40 hover:bg-card-hover dark:hover:bg-surface/70",
        rowBorderClass,
        isSelected &&
          "border-y-primary border-r-primary dark:border-y-primary-light/60 dark:border-r-primary-light/60",
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1.5 p-2.5",
        "md:grid md:items-center",
        canSelect
          ? showTimeOnly
            ? HISTORY_GRID_COLS_SELECTABLE
            : HISTORY_GRID_COLS_WITH_DATE_SELECTABLE
          : showTimeOnly
            ? HISTORY_GRID_COLS
            : HISTORY_GRID_COLS_WITH_DATE,
        "md:gap-3 md:px-3.5 md:py-2 md:text-xs",
      )}
    >
      {/* Checkbox + Identidade (Col 1 on mobile, Cols 1-2 on desktop) */}
      <div className="max-md:col-start-1 max-md:row-start-1 flex items-center gap-2 min-w-0 md:contents">
        {canSelect && (
          <div className="shrink-0 relative z-20 md:flex md:items-center md:justify-center">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect?.(transaction)}
              aria-label={t("selectRowAria", { name: rowName })}
              className="checkbox-custom"
            />
          </div>
        )}

        <button
          type="button"
          onClick={openDetails}
          aria-label={t("rowTitle", { name: rowName })}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring after:content-[''] after:absolute after:inset-0 after:z-10"
        >
          <div className="w-7 h-7 md:w-6 md:h-6 rounded-lg md:rounded-md bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/10 colorful:bg-primary/10 colorful:dark:bg-primary/20 colorful:border-primary/25 colorful:dark:border-primary-light/25 colorful:text-primary colorful:dark:text-primary-light flex items-center justify-center shrink-0 text-neutral-300 md:group-hover:border-primary/40 dark:md:group-hover:border-white/20 transition-colors">
            <IconComponent size={13} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-neutral-50 max-md:text-xs leading-tight truncate md:group-hover:text-primary dark:md:group-hover:text-primary-light transition-colors">
                {rowName}
              </span>
              {trimmedDescription && (
                <span
                  title={trimmedDescription}
                  className="relative z-20 text-neutral-400 md:group-hover:text-primary dark:md:group-hover:text-primary-light transition-colors shrink-0 inline-flex items-center"
                >
                  <MessageSquare size={11} aria-hidden="true" />
                </span>
              )}
            </div>
            {subtext}
          </div>
        </button>
      </div>

      {/* Tipo & Metadados (Row 2 col 1 on mobile, Cols 3-4 on desktop) */}
      <div className="max-md:col-start-1 max-md:row-start-2 flex items-center gap-1 flex-wrap text-xs md:contents pointer-events-none">
        <div className="min-w-0 flex items-center gap-1 flex-wrap">
          <span
            className={cn(
              "inline-flex items-center px-1.5 py-0.5 rounded-md border font-semibold text-label-g leading-tight truncate",
              rowBadgeClass,
            )}
          >
            {metadata.label}
          </span>
          {isReversed && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-neutral-600/70 bg-surface dark:border-white/15 dark:bg-white/10 text-neutral-200 font-semibold text-tiny leading-none shrink-0">
              {t("reversedBadge")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 flex-wrap min-w-0">
          <TransactionMetaBadges
            metadata={metadata}
            isGamified={isGamified}
            effortUnits={transaction.effortUnits}
            checklistCompleted={transaction.checklistCompleted}
            checklistCompletedTitle={t("checklistCompletedTitle")}
            filterByTagAria={(tag) => t("filterByTagAria", { tag })}
            onFilterByTag={onFilterByTag}
            showEmptyDash
          />
        </div>
      </div>

      {/* Ouro & XP (Col 2 row 1 on mobile, Cols 5-6 on desktop) */}
      <div className="max-md:col-start-2 max-md:row-start-1 flex flex-col items-end shrink-0 gap-0.5 md:contents pointer-events-none">
        <div
          className={cn(
            "md:flex md:items-center",
            gold === 0 && xp !== 0 && "max-md:hidden",
            isReversed && gold !== 0 && "line-through opacity-65",
          )}
        >
          <CoinAmount amount={gold} size="sm" showZeroAsDash withGlow={false} />
        </div>

        <div
          className={cn(
            "md:flex md:items-center",
            xp === 0 && "max-md:hidden",
            isReversed && xp !== 0 && "line-through opacity-65",
          )}
        >
          <XpAmount amount={xp} size="sm" showZeroAsDash />
        </div>
      </div>

      {/* Horário & Exclusão / Estorno (Col 2 row 2 on mobile, Cols 7-8 on desktop) */}
      <div className="max-md:col-start-2 max-md:row-start-2 flex items-center justify-end gap-1.5 md:contents">
        <span className="font-mono text-neutral-400 text-label-g md:text-xs font-medium md:text-right md:whitespace-nowrap tabular-nums pointer-events-none">
          {displayDateText}
        </span>

        <div className="relative z-20 flex items-center justify-end gap-0.5">
          {canRestore && (
            <button
              type="button"
              onClick={() => onRequestRestore?.(transaction)}
              disabled={isRestoring}
              title={t("restoreRecordTitle")}
              aria-label={t("restoreRecordAria", { name: rowName })}
              className="inline-flex items-center justify-center text-primary dark:text-primary-light hover:bg-primary/12 p-1 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-md transition-colors duration-150 cursor-pointer disabled:opacity-50 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ArchiveRestore size={13} aria-hidden="true" />
            </button>
          )}
          {canReverse && (
            <button
              type="button"
              onClick={() => onRequestReverse?.(transaction)}
              title={t("reverseRecordTitle")}
              aria-label={t("reverseRecordAria", { name: rowName })}
              className="inline-flex items-center justify-center text-neutral-400 hover:text-gold-ink dark:hover:text-amber-300 p-1 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-md hover:bg-amber-500/10 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,color,background-color] duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <RotateCcw size={13} aria-hidden="true" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete?.(transaction)}
              title={t("deleteRecordTitle")}
              aria-label={t("deleteRecordAria", { name: rowName })}
              className="inline-flex items-center justify-center text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 p-1 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-md hover:bg-danger-500/10 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,color,background-color] duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
