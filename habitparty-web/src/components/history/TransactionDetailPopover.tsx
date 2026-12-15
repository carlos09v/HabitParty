"use client";

import {
  ArchiveRestore,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  FolderKanban,
  HelpCircle,
  ListChecks,
  RotateCcw,
  Tag,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId } from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { CoinAmount } from "@/components/ui/reward/CoinAmount";
import { XpAmount } from "@/components/ui/reward/XpAmount";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { TRANSACTION_CONTEXT_ROUTE_MAP } from "@/constants/history";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { TransactionHistoryResponseDTO } from "@/types/history";
import type { DateFormat, TimeFormat } from "@/types/ui";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date";
import { formatCoins } from "@/utils/economy";
import {
  resolveTransactionMetadata,
  type TransactionMetadataLabels,
} from "@/utils/historyUtils";
import { TransactionNoteSection } from "./TransactionNoteSection";

interface TransactionDetailPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: TransactionHistoryResponseDTO | null;
  isHiddenView?: boolean;
  isRestoring?: boolean;
  /** Solicita exclusão (a confirmação é exibida pelo componente pai). */
  onRequestDelete?: (transaction: TransactionHistoryResponseDTO) => void;
  /** Solicita estorno real (a confirmação é exibida pelo componente pai). */
  onRequestReverse?: (transaction: TransactionHistoryResponseDTO) => void;
  /** Restaura registro oculto no extrato. */
  onRequestRestore?: (transaction: TransactionHistoryResponseDTO) => void;
  /** Aplica filtro exato por tag e fecha o drawer. */
  onFilterByTag?: (tag: string) => void;
  /** Rótulo acessível para botões de filtro por tag. */
  getFilterByTagAria?: (tag: string) => string;
  /** Persiste edição inline de descrição/anotação da transação. */
  onUpdateNote?: (
    transactionId: string,
    note: string | null,
  ) => Promise<boolean>;
  /** Suspende o fechamento por clique-fora/ESC (ex.: modal de confirmação aberto por cima). */
  suspendDismiss?: boolean;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
  userTimeZone?: string | null;
  metadataLabels?: TransactionMetadataLabels;
}

interface TransactionDetailPopoverContentProps
  extends Omit<TransactionDetailPopoverProps, "isOpen" | "transaction"> {
  transaction: TransactionHistoryResponseDTO;
}

/**
 * Painel de detalhes da transação em formato Slide-over Drawer (desktop) / Bottom Sheet (mobile),
 * usando `<dialog>` nativo para focus trap, top-layer, tecla Escape e restauração de foco.
 * Wrapper fino impede execução de hooks e assinaturas de store enquanto fechado.
 */
export function TransactionDetailPopover(props: TransactionDetailPopoverProps) {
  if (!props.isOpen || !props.transaction) return null;
  return (
    <TransactionDetailPopoverContent
      onClose={props.onClose}
      transaction={props.transaction}
      isHiddenView={props.isHiddenView}
      isRestoring={props.isRestoring}
      onRequestDelete={props.onRequestDelete}
      onRequestReverse={props.onRequestReverse}
      onRequestRestore={props.onRequestRestore}
      onFilterByTag={props.onFilterByTag}
      getFilterByTagAria={props.getFilterByTagAria}
      onUpdateNote={props.onUpdateNote}
      suspendDismiss={props.suspendDismiss}
      dateFormat={props.dateFormat}
      timeFormat={props.timeFormat}
      userTimeZone={props.userTimeZone}
      metadataLabels={props.metadataLabels}
    />
  );
}

function TransactionDetailPopoverContent({
  onClose,
  transaction,
  isHiddenView = false,
  isRestoring = false,
  onRequestDelete,
  onRequestReverse,
  onRequestRestore,
  onFilterByTag,
  getFilterByTagAria,
  onUpdateNote,
  suspendDismiss = false,
  dateFormat,
  timeFormat,
  userTimeZone,
  metadataLabels,
}: TransactionDetailPopoverContentProps) {
  const t = useTranslations("history.detailPopover");
  const tUtils = useTranslations("history.utils");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;

  const titleId = useId();
  const {
    copied: copiedId,
    copy: copyId,
    reset: resetCopiedId,
  } = useCopyFeedback();

  // Reseta estado visual de "copiado" ao trocar a transação exibida
  // biome-ignore lint/correctness/useExhaustiveDependencies: Reseta estado visual ao mudar de registro
  useEffect(() => {
    resetCopiedId();
  }, [transaction.id, resetCopiedId]);

  const metadata = resolveTransactionMetadata(
    transaction,
    locale,
    dateFormat,
    timeFormat,
    userTimeZone,
    metadataLabels,
    "datetime",
  );
  const IconComponent = metadata.icon || HelpCircle;

  const gold = transaction.goldAmount ?? 0;
  const xp = transaction.xpAmount ?? 0;
  const isReversed = Boolean(transaction.reversedAt);
  const canReverse = Boolean(
    !isHiddenView &&
      !isReversed &&
      transaction.reversible &&
      onRequestReverse &&
      transaction.id,
  );
  const canRestore = Boolean(
    isHiddenView && onRequestRestore && transaction.id,
  );
  const canEditNote = Boolean(
    !isHiddenView &&
      !isReversed &&
      transaction.noteEditable !== false &&
      onUpdateNote &&
      transaction.id,
  );
  const priceSnapshot = transaction.priceSnapshot;
  const isDebtPaid = transaction.transactionType === "DEBT_PAID";
  const debtPrincipal =
    isDebtPaid && typeof transaction.debtPrincipalSnapshot === "number"
      ? transaction.debtPrincipalSnapshot
      : null;
  const debtInterest =
    isDebtPaid && typeof transaction.debtInterestSnapshot === "number"
      ? transaction.debtInterestSnapshot
      : null;
  const debtRemaining =
    isDebtPaid && typeof transaction.debtRemainingSnapshot === "number"
      ? transaction.debtRemainingSnapshot
      : null;
  const isPartialDebtPayment = debtRemaining !== null && debtRemaining > 0;
  const tags = metadata.displayTags;
  const description = metadata.displayDescription;
  const showEffortRow =
    typeof transaction.effortUnits === "number" && transaction.effortUnits > 1;
  const showChecklistRow = transaction.checklistCompleted === true;

  const handleCopyId = () => {
    void copyId(transaction.id, {
      success: t("copiedToast"),
      error: t("copyFailedToast"),
    });
  };

  const isTimeCouponConsumed =
    metadata.resolvedType === "ITEM_CONSUMED" &&
    transaction.rewardType === "TIME_BASED";
  const showRewardMeta = metadata.hasRewardMetadata;
  const isSessionNotesBlock = metadata.isFocus || isTimeCouponConsumed;

  const focusSearchTerm = transaction.name?.trim();
  const rawFocusQuery = focusSearchTerm?.split(" • ")[0]?.trim();
  const focusQuery =
    rawFocusQuery && rawFocusQuery !== "Sessão de Foco Livre"
      ? rawFocusQuery
      : "";
  const routeConfig = transaction.referenceId
    ? isTimeCouponConsumed
      ? {
          href: focusSearchTerm
            ? `/focus?scope=INVENTORY&q=${encodeURIComponent(focusSearchTerm)}`
            : "/focus?scope=INVENTORY",
          routeKey: "focus" as const,
        }
      : metadata.resolvedType === "FOCUS_COMPLETED"
        ? {
            href: focusQuery
              ? `/focus?q=${encodeURIComponent(focusQuery)}`
              : "/focus",
            routeKey: "focus" as const,
          }
        : TRANSACTION_CONTEXT_ROUTE_MAP[metadata.resolvedType]
    : undefined;
  const contextualRouteLabel = routeConfig
    ? routeConfig.routeKey === "inventory"
      ? isGamified
        ? tUtils("contextRoutes.inventoryGamified")
        : tUtils("contextRoutes.inventoryProductivity")
      : routeConfig.routeKey === "rewards"
        ? isGamified
          ? tUtils("contextRoutes.rewardsGamified")
          : tUtils("contextRoutes.rewardsProductivity")
        : tUtils(`contextRoutes.${routeConfig.routeKey}`)
    : undefined;

  return (
    <SlideOverDrawer
      isOpen
      onClose={onClose}
      ariaLabelledBy={titleId}
      responsiveBottomSheet
      preventClose={suspendDismiss}
      panelClassName=""
    >
      {/* Indicador de alça mobile */}
      <div
        aria-hidden="true"
        className="md:hidden flex justify-center pt-2 pb-1 bg-surface/65 dark:bg-white/[0.03]"
      >
        <span className="w-10 h-1 rounded-full bg-neutral-600/60" />
      </div>

      {/* CABEÇALHO DO DRAWER */}
      <header className="p-4 sm:p-5 border-b border-neutral-700/75 dark:border-white/10 flex items-start justify-between gap-3 bg-surface/65 dark:bg-white/[0.02]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              "size-10 rounded-xl flex items-center justify-center shrink-0 border",
              metadata.badgeClass,
            )}
          >
            <IconComponent size={19} aria-hidden="true" />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              <span
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded-md border text-tiny font-semibold",
                  metadata.badgeClass,
                )}
              >
                {metadata.label}
              </span>

              {isReversed && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-neutral-600/70 bg-surface dark:border-white/15 dark:bg-white/10 text-neutral-200 text-tiny font-semibold">
                  {t("reversedBadge")}
                </span>
              )}

              {transaction.id && (
                <button
                  type="button"
                  onClick={handleCopyId}
                  title={t("copyIdTitle")}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-tiny font-mono tabular-nums text-neutral-400 bg-surface dark:bg-white/5 hover:bg-surface-hover dark:hover:bg-white/10 hover:text-neutral-100 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {copiedId ? (
                    <Check
                      size={10}
                      aria-hidden="true"
                      className="text-success-300 dark:text-emerald-400"
                    />
                  ) : (
                    <Copy size={10} aria-hidden="true" />
                  )}
                  <span>#{transaction.id.slice(0, 8)}</span>
                </button>
              )}
            </div>

            <h2
              id={titleId}
              className="text-base font-bold text-neutral-50 leading-snug wrap-break-word"
            >
              {metadata.displayName || t("defaultTransactionName")}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeAria")}
          className="min-w-8 min-h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 p-1.5 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors cursor-pointer shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      {/* CORPO COM SCROLL */}
      <div className="p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto overscroll-contain flex-1 custom-scrollbar">
        {/* PAINEL DE IMPACTO FINANCEIRO / XP (faixa única hairline) */}
        <div className="app-card rounded-xl overflow-hidden grid grid-cols-2 divide-x divide-neutral-700/70 dark:divide-white/[0.09] shrink-0">
          <div className="flex flex-col gap-1.5 px-3.5 py-3">
            <span className="metric-label flex items-center gap-1">
              {gold > 0 ? (
                <ArrowUpRight
                  size={12}
                  aria-hidden="true"
                  className="text-success-300 dark:text-emerald-400 shrink-0"
                />
              ) : gold < 0 ? (
                <ArrowDownLeft
                  size={12}
                  aria-hidden="true"
                  className="text-danger-500 dark:text-rose-400 shrink-0"
                />
              ) : null}
              <span className="truncate">
                {isGamified
                  ? t("coinChangeLabel")
                  : t("coinChangeLabelProductivity")}
              </span>
            </span>
            <div
              className={cn(
                "flex items-center gap-1",
                isReversed && gold !== 0 && "line-through opacity-65",
              )}
            >
              <CoinAmount amount={gold} size="lg" withGlow={false} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 px-3.5 py-3">
            <span className="metric-label truncate">
              {isGamified ? t("xpLabel") : t("xpLabelProductivity")}
            </span>
            <div
              className={cn(
                "flex items-center gap-1",
                isReversed && xp !== 0 && "line-through opacity-65",
              )}
            >
              <XpAmount amount={xp} size="lg" withIcon />
            </div>
          </div>
        </div>

        <TransactionNoteSection
          key={transaction.id ?? "tx-note"}
          transactionId={transaction.id}
          rawDescription={transaction.description}
          description={description}
          isSessionNotesBlock={isSessionNotesBlock}
          canEditNote={canEditNote}
          onUpdateNote={onUpdateNote}
        />

        {/* DETALHES CONTEXTUAIS */}
        <dl className="flex flex-col gap-1.5 text-xs text-neutral-300">
          {debtPrincipal !== null && (
            <>
              <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
                <dt className="text-neutral-400">
                  {isPartialDebtPayment
                    ? t("debtPrincipalPartialLabel")
                    : t("debtPrincipalLabel")}
                </dt>
                <dd className="font-mono font-semibold text-neutral-100 inline-flex items-center gap-1 tabular-nums">
                  {formatCoins(debtPrincipal, { locale })}{" "}
                  <CoinIcon size={12} withGlow={false} />
                </dd>
              </div>
              {debtInterest !== null && (
                <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
                  <dt className="text-neutral-400">
                    {isGamified
                      ? t("debtInterestLabel")
                      : t("debtInterestLabelProductivity")}
                  </dt>
                  <dd
                    className={cn(
                      "inline-flex items-center gap-1 font-mono tabular-nums",
                      debtInterest > 0
                        ? "font-semibold text-danger-500 dark:text-rose-300"
                        : "font-semibold text-success-300 dark:text-emerald-400",
                    )}
                  >
                    {debtInterest > 0 ? (
                      <>
                        +{formatCoins(debtInterest, { locale })}{" "}
                        <CoinIcon size={12} withGlow={false} />
                      </>
                    ) : (
                      <span className="font-sans">
                        {isGamified
                          ? t("debtInterestZeroLabel")
                          : t("debtInterestZeroLabelProductivity")}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {isPartialDebtPayment && debtRemaining !== null && (
                <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
                  <dt className="text-neutral-400">
                    {t("debtRemainingAfterLabel")}
                  </dt>
                  <dd className="font-mono font-semibold text-gold-ink dark:text-amber-300 inline-flex items-center gap-1 tabular-nums">
                    {formatCoins(debtRemaining, { locale })}{" "}
                    <CoinIcon size={12} withGlow={false} />
                  </dd>
                </div>
              )}
            </>
          )}

          {priceSnapshot != null && priceSnapshot > 0 && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">
                {debtPrincipal !== null
                  ? isPartialDebtPayment
                    ? t("debtPartialPaidLabel")
                    : t("debtTotalPaidLabel")
                  : t("originalListPriceLabel")}
              </dt>
              <dd className="font-mono font-semibold text-neutral-100 inline-flex items-center gap-1 tabular-nums">
                {formatCoins(priceSnapshot, { locale })}{" "}
                <CoinIcon size={12} withGlow={false} />
              </dd>
            </div>
          )}

          {transaction.columnName && (
            <div className="flex items-center justify-between gap-3 py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400 shrink-0">{t("columnLabel")}</dt>
              <dd
                className="inline-flex items-center gap-1 min-w-0 px-2 py-0.5 rounded-md border font-semibold text-label-g bg-surface border-neutral-700/75 dark:bg-white/10 dark:border-white/15 text-neutral-100"
                title={transaction.columnName}
              >
                <FolderKanban
                  size={12}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{transaction.columnName}</span>
              </dd>
            </div>
          )}

          {metadata.difficultyLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">
                {isGamified
                  ? t("taskDifficultyLabel")
                  : t("taskDifficultyLabelProductivity")}
              </dt>
              <dd
                className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded-md border font-semibold text-label-g",
                  metadata.secondaryBadgeClass ||
                    "bg-surface border-neutral-700/75 dark:bg-white/10 dark:border-white/15 text-neutral-100",
                )}
              >
                {metadata.difficultyLabel}
              </dd>
            </div>
          )}

          {showRewardMeta && metadata.rewardTypeLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">{t("rewardTypeLabel")}</dt>
              <dd
                className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded-md border font-semibold text-label-g",
                  metadata.rewardTypeBadgeClass ||
                    "bg-surface border-neutral-700/75 dark:bg-white/10 dark:border-white/15 text-neutral-100",
                )}
              >
                {metadata.rewardTypeLabel}
              </dd>
            </div>
          )}

          {showRewardMeta && metadata.rewardCategoryLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">{t("rewardCategoryLabel")}</dt>
              <dd
                className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded-md border font-semibold text-label-g",
                  metadata.rewardCategoryBadgeClass ||
                    "bg-surface border-neutral-700/75 dark:bg-white/10 dark:border-white/15 text-neutral-100",
                )}
              >
                {metadata.rewardCategoryLabel}
              </dd>
            </div>
          )}

          {showRewardMeta && metadata.durationLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">{t("rewardDurationLabel")}</dt>
              <dd
                className={cn(
                  "inline-flex items-center gap-1 font-mono font-semibold px-2 py-0.5 rounded-md border text-label-g tabular-nums",
                  metadata.rewardTypeBadgeClass ||
                    "bg-sky-500/12 border-sky-500/30 text-sky-700 dark:text-sky-300",
                )}
              >
                <Timer size={12} aria-hidden="true" />
                {metadata.durationLabel}
              </dd>
            </div>
          )}

          {metadata.packageLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400">{t("packageRarityLabel")}</dt>
              <dd
                className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded-md border font-semibold text-label-g",
                  metadata.secondaryBadgeClass ||
                    "bg-surface border-neutral-700/75 dark:bg-white/10 dark:border-white/15 text-neutral-100",
                )}
              >
                {metadata.packageLabel}
              </dd>
            </div>
          )}

          {showEffortRow && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/7">
              <dt className="text-neutral-400">{t("effortUnitsLabel")}</dt>
              <dd className="inline-flex items-center px-2 py-0.5 rounded-md border border-amber-500/35 dark:border-gold/30 bg-amber-500/12 dark:bg-gold/12 text-gold-ink dark:text-gold font-mono font-semibold text-label-g tabular-nums">
                {transaction.effortUnits}x
              </dd>
            </div>
          )}

          {showChecklistRow && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/7">
              <dt className="text-neutral-400">{t("checklistLabel")}</dt>
              <dd className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/12 text-success-300 dark:text-emerald-300 font-semibold text-label-g">
                <ListChecks size={12} aria-hidden="true" />
                <span>{t("checklistCompletedValue")}</span>
              </dd>
            </div>
          )}

          {metadata.focusDurationLabel && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/7">
              <dt className="text-neutral-400">{t("sessionDurationLabel")}</dt>
              <dd className="inline-flex items-center gap-1 font-mono font-semibold text-gold-ink dark:text-gold bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/30 px-2 py-0.5 rounded-md border text-label-g tabular-nums">
                <Timer size={12} aria-hidden="true" />
                {metadata.focusDurationLabel}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
            <dt className="text-neutral-400 flex items-center gap-1.5">
              <Calendar size={12} aria-hidden="true" /> {t("recordedAtLabel")}
            </dt>
            <dd className="font-mono font-medium text-neutral-200 text-label-g tabular-nums">
              {formatDateTime(transaction.createdAt, {
                includeSeconds: true,
                includeYearFull: true,
                locale,
                dateFormat,
                timeFormat,
                timeZone: userTimeZone,
              })}
            </dd>
          </div>

          {transaction.reversedAt && (
            <div className="flex items-center justify-between py-1.5 border-b border-neutral-700/60 dark:border-white/[0.07]">
              <dt className="text-neutral-400 flex items-center gap-1.5">
                <RotateCcw size={12} aria-hidden="true" />{" "}
                {t("reversedAtLabel")}
              </dt>
              <dd className="font-mono font-medium text-neutral-300 text-label-g tabular-nums">
                {formatDateTime(transaction.reversedAt, {
                  includeSeconds: true,
                  includeYearFull: true,
                  locale,
                  dateFormat,
                  timeFormat,
                  timeZone: userTimeZone,
                })}
              </dd>
            </div>
          )}
        </dl>

        {tags.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-neutral-400 flex items-center gap-1 text-label-g font-semibold">
              <Tag size={12} aria-hidden="true" /> {t("linkedTagsLabel")}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {tags.map((tag) =>
                onFilterByTag ? (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onFilterByTag(tag)}
                    aria-label={getFilterByTagAria?.(tag)}
                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface border border-neutral-700/75 dark:bg-white/5 dark:border-white/10 text-neutral-200 hover:text-primary dark:hover:text-primary-light hover:border-primary/40 dark:hover:border-primary-light/40 font-medium text-tiny transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    #{tag}
                  </button>
                ) : (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface border border-neutral-700/75 dark:bg-white/5 dark:border-white/10 text-neutral-200 font-medium text-tiny"
                  >
                    #{tag}
                  </span>
                ),
              )}
            </div>
          </div>
        )}

        {routeConfig && contextualRouteLabel && (
          <div className="pt-1">
            <Link
              href={routeConfig.href}
              className={cn(
                APP_ACTION_SECONDARY,
                "w-full justify-center py-2 group",
              )}
              onClick={onClose}
            >
              <span>{contextualRouteLabel}</span>
              <ExternalLink
                size={12}
                aria-hidden="true"
                className="group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none"
              />
            </Link>
          </div>
        )}
      </div>

      {/* RODAPÉ */}
      <footer className="p-3.5 sm:p-4 border-t border-neutral-700/75 dark:border-white/10 flex items-center justify-between gap-2 bg-surface/50 dark:bg-white/2 shrink-0">
        <div className="flex items-center gap-1.5">
          {canRestore && (
            <button
              type="button"
              disabled={isRestoring}
              onClick={() => onRequestRestore?.(transaction)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-on-primary transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ArchiveRestore size={13} aria-hidden="true" />
              <span>{t("restoreButton")}</span>
            </button>
          )}
          {canReverse && (
            <button
              type="button"
              onClick={() => onRequestReverse?.(transaction)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-gold-ink dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{t("reverseButton")}</span>
            </button>
          )}
          {!isHiddenView && onRequestDelete && transaction.id && (
            <button
              type="button"
              onClick={() => onRequestDelete(transaction)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-danger-500 dark:text-rose-400 hover:bg-danger-500/10 border border-transparent hover:border-danger-500/25 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>{t("deleteButton")}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className={APP_ACTION_SECONDARY}
        >
          {t("closeButton")}
        </button>
      </footer>
    </SlideOverDrawer>
  );
}
