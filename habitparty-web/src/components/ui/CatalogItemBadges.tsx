import {
  AlertTriangle,
  Calendar,
  Clock,
  ExternalLink,
  ListChecks,
  Lock,
  ShieldCheck,
  Target,
  TrendingUp,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { TIER_CHIP_STYLES } from "@/constants/reward";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  CatalogItemVariant,
  DebtInterestResponseDTO,
} from "@/types/reward";
import { cn, formatCoins, STOP_DRAG_PROPAGATION_PROPS } from "@/utils";
import {
  formatDateTime,
  formatNumericCalendarDate,
  formatTimeParts,
  getDatePartsInTimeZone,
  parseServerDate,
} from "@/utils/date";
import {
  formatBackpackItemRemainingTime,
  formatDurationMinSec,
  formatFocusMinutes,
} from "@/utils/focusFormatters";
import { toPackageMessageKey } from "@/utils/rewardMapper";
import { toSafeExternalUrl } from "@/utils/url";

interface CatalogItemDurationBadgeProps {
  remainingSeconds?: number | null;
  baseDurationMinutes?: number | null;
  variant?: "pill" | "inline";
  tone?: "default" | "debt";
  isGamified?: boolean;
  className?: string;
}

/**
 * Badge unificado de duração (cupom fechado ou dívida de tempo) ou tempo restante (item da Mochila/Foco),
 * compartilhado entre GamifiedItemCard e ItemRow.
 */
export function CatalogItemDurationBadge({
  remainingSeconds,
  baseDurationMinutes,
  variant = "pill",
  tone = "default",
  isGamified = true,
  className,
}: CatalogItemDurationBadgeProps) {
  const t = useTranslations("ui.itemCatalog");
  const locale = useLocale() as AppLocale;

  if (remainingSeconds !== undefined && remainingSeconds !== null) {
    const isDepleted = remainingSeconds <= 1;
    if (variant === "inline") {
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1 truncate font-mono font-semibold tabular-nums text-label-g",
            isDepleted
              ? "text-success-300 dark:text-emerald-400"
              : isGamified
                ? "text-gold-ink dark:text-gold"
                : "text-sky-700 dark:text-info",
            className,
          )}
        >
          <Clock size={12} className="shrink-0" aria-hidden="true" />
          <span className="truncate">
            {formatBackpackItemRemainingTime(remainingSeconds, locale)}
          </span>
        </span>
      );
    }

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-mono font-semibold tabular-nums leading-none text-label-g",
          isDepleted
            ? "bg-emerald-500/12 border-emerald-500/40 text-success-300 dark:text-emerald-300"
            : isGamified
              ? "bg-amber-500/12 border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 dark:text-gold"
              : "bg-sky-500/12 border-sky-600/40 text-sky-700 dark:bg-info/15 dark:border-info/40 dark:text-info",
          className,
        )}
      >
        <Clock size={12} className="shrink-0" aria-hidden="true" />
        <span className="truncate">
          {formatBackpackItemRemainingTime(remainingSeconds, locale)}
        </span>
      </span>
    );
  }

  if (baseDurationMinutes) {
    const isDebtTone = tone === "debt";
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono font-semibold leading-none text-label-g tabular-nums",
          isDebtTone
            ? "bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300"
            : "bg-emerald-500/12 border-emerald-500/40 text-success-300 dark:text-emerald-300",
          className,
        )}
        title={t("durationTitle", { minutes: baseDurationMinutes })}
      >
        <Clock
          size={12}
          className={cn(
            "shrink-0",
            isDebtTone
              ? "text-rose-700 dark:text-rose-300"
              : "text-success-300 dark:text-emerald-400",
          )}
          aria-hidden="true"
        />
        <span className="truncate">
          {formatFocusMinutes(baseDurationMinutes)}
        </span>
      </span>
    );
  }

  return null;
}

interface CatalogItemPricePillProps {
  price: number;
  originalPrice?: number;
  size?: "sm" | "md";
  canAfford?: boolean;
  isGamified?: boolean;
  variant?: "default" | "debt";
  className?: string;
}

/**
 * Pílula unificada de preço em Moedas/Créditos compartilhada entre GamifiedItemCard e ItemRow.
 */
export function CatalogItemPricePill({
  price,
  originalPrice,
  size = "md",
  canAfford = true,
  isGamified = true,
  variant = "default",
  className,
}: CatalogItemPricePillProps) {
  const locale = useLocale() as AppLocale;
  const showOriginalStruck =
    typeof originalPrice === "number" &&
    originalPrice > 0 &&
    originalPrice < price;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 rounded-lg border transition-colors shrink-0",
        size === "sm" ? "px-2 py-0.5" : "px-2.5 py-1",
        !canAfford
          ? "bg-surface/80 border-neutral-700/75 text-neutral-300 dark:bg-white/5 dark:border-white/10 dark:text-neutral-300"
          : variant === "debt"
            ? "bg-rose-500/12 border-rose-500/35 text-rose-800 dark:bg-rose-500/15 dark:border-rose-400/35 dark:text-rose-100"
            : isGamified
              ? "bg-amber-500/10 border-amber-500/30 text-neutral-50 dark:bg-gold/10 dark:border-gold/25 dark:text-neutral-100"
              : "bg-sky-500/10 border-sky-500/30 text-sky-900 dark:bg-sky-500/15 dark:border-sky-400/30 dark:text-sky-100",
        className,
      )}
    >
      <CoinIcon size={size === "sm" ? 14 : 15} withGlow={false} />
      {showOriginalStruck && (
        <span className="font-mono text-tiny font-medium line-through opacity-85 tabular-nums">
          {formatCoins(originalPrice, { locale })}
        </span>
      )}
      <span className="font-mono text-xs font-semibold tabular-nums">
        {formatCoins(price, { locale })}
      </span>
    </div>
  );
}

/**
 * Badge unificado de Modo Hardcore em Dívidas, compartilhado entre GamifiedItemCard e ItemRow.
 */
export function CatalogDebtHardcoreBadge({
  isGamified = true,
  className,
}: {
  isGamified?: boolean;
  className?: string;
}) {
  const t = useTranslations("ui.itemCatalog.debtInterest");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-bold rounded-md border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap bg-danger-500/15 border-danger-500/45 text-danger-300",
        className,
      )}
      title={
        isGamified
          ? t("hardcoreBadgeTooltip")
          : t("hardcoreBadgeTooltipProductivity")
      }
    >
      <Lock size={9} className="shrink-0" aria-hidden="true" />
      <span>
        {isGamified ? t("hardcoreBadge") : t("hardcoreBadgeProductivity")}
      </span>
    </span>
  );
}

/**
 * Badge unificado de juros já acumulados em uma Dívida.
 */
export function CatalogDebtAccruedBadge({
  accruedInterest,
  isGamified = true,
  tone = "amber",
  title,
  className,
}: {
  accruedInterest: number;
  isGamified?: boolean;
  tone?: "amber" | "rose";
  title?: string;
  className?: string;
}) {
  const t = useTranslations("ui.itemCatalog.debtInterest");
  const locale = useLocale() as AppLocale;
  if (accruedInterest <= 0) return null;

  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center font-bold border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap tabular-nums",
        tone === "rose"
          ? "rounded bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-200"
          : "rounded-md bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300",
        className,
      )}
    >
      {t(isGamified ? "accruedBadge" : "accruedBadgeProductivity", {
        amount: formatCoins(accruedInterest, { locale }),
      })}
    </span>
  );
}

/**
 * Badge unificado de total já abatido (pago parcialmente) em uma Dívida.
 */
export function CatalogDebtPaidSoFarBadge({
  totalPaidSoFar,
  variant = "card",
  className,
}: {
  totalPaidSoFar: number;
  variant?: "card" | "row";
  className?: string;
}) {
  const t = useTranslations("ui.itemCatalog.debtInterest");
  const locale = useLocale() as AppLocale;
  if (totalPaidSoFar <= 0) return null;

  const formattedPaidSoFar = formatCoins(totalPaidSoFar, { locale });
  return (
    <span
      title={t("paidSoFarTooltip", { amount: formattedPaidSoFar })}
      className={cn(
        "inline-flex items-center font-bold border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap tabular-nums bg-emerald-500/12 border-emerald-500/35 text-success-300 dark:text-emerald-300",
        variant === "row" ? "rounded" : "rounded-md",
        className,
      )}
    >
      {t("paidSoFarBadge", { amount: formattedPaidSoFar })}
    </span>
  );
}

function parseIsoWallDateTime(raw: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} | null {
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (!year || !month || !day) return null;
  return { year, month, day, hour, minute };
}

export function CatalogDebtCreatedBadge({
  createdAt,
  variant = "card",
  className,
}: {
  createdAt?: string | null;
  variant?: "card" | "row";
  className?: string;
}) {
  const t = useTranslations("ui.itemCatalog");
  const locale = useLocale() as AppLocale;
  const hydrated = useUIStore((s) => s.hydrated);
  const { dateFormat: storeDateFormat } = useDateFormat();
  const { timeFormat: storeTimeFormat } = useTimeFormat();
  const storeUserTimeZone = useUserStore((s) => s.user?.timezone);

  const formattedDates = useMemo(() => {
    if (!createdAt) return null;
    const parsed = parseServerDate(createdAt);
    if (!parsed) return null;

    const effectiveDateFormat = hydrated
      ? storeDateFormat
      : locale === "en"
        ? "MM/DD/YYYY"
        : "DD/MM/YYYY";
    const effectiveTimeFormat = hydrated
      ? storeTimeFormat
      : locale === "en"
        ? "12h"
        : "24h";
    const effectiveTimeZone = hydrated ? storeUserTimeZone : undefined;

    if (effectiveTimeZone) {
      const parts = getDatePartsInTimeZone(parsed, effectiveTimeZone);
      return {
        shortDate: formatNumericCalendarDate(
          parts.year,
          parts.month,
          parts.day,
          effectiveDateFormat,
          {
            includeYear: true,
            shortYear: effectiveDateFormat !== "YYYY-MM-DD",
          },
        ),
        fullDateTime: formatDateTime(createdAt, {
          locale,
          dateFormat: effectiveDateFormat,
          timeFormat: effectiveTimeFormat,
          timeZone: effectiveTimeZone,
        }),
      };
    }

    const wall = parseIsoWallDateTime(createdAt);
    const parts = wall ?? getDatePartsInTimeZone(parsed, "UTC");
    const shortDate = formatNumericCalendarDate(
      parts.year,
      parts.month,
      parts.day,
      effectiveDateFormat,
      {
        includeYear: true,
        shortYear: effectiveDateFormat !== "YYYY-MM-DD",
      },
    );
    const fullDate = formatNumericCalendarDate(
      parts.year,
      parts.month,
      parts.day,
      effectiveDateFormat,
      { includeYear: true },
    );
    const timeStr = formatTimeParts(parts.hour, parts.minute, {
      timeFormat: effectiveTimeFormat,
    });
    return { shortDate, fullDateTime: `${fullDate}, ${timeStr}` };
  }, [
    createdAt,
    hydrated,
    storeDateFormat,
    storeTimeFormat,
    storeUserTimeZone,
    locale,
  ]);

  if (!formattedDates) return null;

  const { shortDate, fullDateTime } = formattedDates;

  return (
    <span
      title={t("debtCreatedAtTooltip", { date: fullDateTime })}
      className={cn(
        "inline-flex items-center gap-1 font-medium border text-tiny leading-none shrink-0 whitespace-nowrap tabular-nums bg-surface/80 border-neutral-700/75 text-neutral-300 dark:bg-white/5 dark:border-white/10",
        variant === "row"
          ? "rounded-sm px-1.5 py-0.5"
          : "rounded-md px-1.5 py-0.5",
        className,
      )}
    >
      <Calendar size={10} className="shrink-0 opacity-80" aria-hidden="true" />
      <span>{t("debtCreatedAtBadge", { date: shortDate })}</span>
    </span>
  );
}

export function CatalogQueueCountBadge({
  queueCount,
  pendingCount,
  nextQueueItemTitle,
  variant = "card",
  className,
}: {
  queueCount: number;
  pendingCount: number;
  nextQueueItemTitle?: string | null;
  variant?: "card" | "row";
  className?: string;
}) {
  const t = useTranslations("ui.itemCatalog");
  if (queueCount <= 0) return null;

  const label =
    pendingCount > 0
      ? t("queuePendingBadge", { pending: pendingCount, total: queueCount })
      : t("queueDoneBadge", { total: queueCount });
  const baseTooltip = t("queueManageTooltip", {
    pending: pendingCount,
    total: queueCount,
  });
  const tooltip = nextQueueItemTitle
    ? `${baseTooltip} • ${t("queueNextTooltip", { title: nextQueueItemTitle })}`
    : baseTooltip;

  return (
    <span
      title={tooltip}
      className={cn(
        "inline-flex items-center gap-1 font-semibold border text-tiny leading-none shrink-0 whitespace-nowrap tabular-nums bg-primary/12 border-primary/35 text-primary dark:bg-primary/15 dark:border-primary/40 dark:text-primary-light",
        variant === "row"
          ? "rounded px-1.5 py-0.5"
          : "rounded-md px-1.5 py-0.5",
        className,
      )}
    >
      <ListChecks size={10} className="shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/**
 * Botão compacto de Lista posicionado ao lado de Comprar/Resgatar nos cards e linhas da Vitrine.
 * Exibe apenas o ícone quando a lista está vazia e `pendentes/total` quando há itens cadastrados.
 */
export function CatalogQueueActionButton({
  variant = "card",
  title,
  queueCount,
  pendingCount,
  nextQueueItemTitle,
  disabled = false,
  onClick,
}: {
  variant?: "card" | "row";
  title: string;
  queueCount: number;
  pendingCount: number;
  nextQueueItemTitle?: string | null;
  disabled?: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("ui.itemCatalog");
  const hasItems = queueCount > 0;
  const hasPending = pendingCount > 0;

  const baseTooltip = hasItems
    ? t("queueManageTooltip", { pending: pendingCount, total: queueCount })
    : t("queueEmptyActionTooltip");
  const tooltip =
    hasPending && nextQueueItemTitle
      ? `${baseTooltip} • ${t("queueNextTooltip", { title: nextQueueItemTitle })}`
      : baseTooltip;
  const ariaLabel = hasItems
    ? t("queueActionAria", { pending: pendingCount, total: queueCount, title })
    : t("queueEmptyActionAria", { title });

  return (
    <button
      type="button"
      {...STOP_DRAG_PROPAGATION_PROPS}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      aria-label={ariaLabel}
      title={tooltip}
      className={cn(
        "inline-flex items-center justify-center gap-1 font-semibold transition-colors duration-150 shrink-0 pointer-coarse:min-h-9 pointer-coarse:min-w-9 text-xs border cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-card focus-visible:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed",
        hasPending
          ? "border-primary/40 bg-primary/10 hover:bg-primary/18 text-primary dark:border-primary-light/35 dark:bg-primary/15 dark:hover:bg-primary/25 dark:text-primary-light"
          : "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface hover:border-neutral-500 dark:hover:border-white/30 text-neutral-300 hover:text-neutral-50",
        variant === "row"
          ? "rounded-md py-1.5 sm:py-1 px-2"
          : "rounded-lg py-1.5 px-2",
      )}
    >
      <ListChecks size={13} className="shrink-0" aria-hidden="true" />
      {hasItems && (
        <span className="font-mono font-semibold tabular-nums leading-none">
          {pendingCount}/{queueCount}
        </span>
      )}
    </button>
  );
}

/**
 * Preview discreto do próximo item pendente da lista na Vitrine (exibido apenas quando há pendentes).
 * Mantém botão de abertura da lista e link externo como irmãos no DOM para evitar interação aninhada.
 */
export function CatalogQueuePreviewStrip({
  nextTitle,
  nextUrl,
  nextTrackedSeconds,
  onOpenQueue,
  variant = "card",
}: {
  nextTitle: string;
  nextUrl?: string | null;
  nextTrackedSeconds?: number | null;
  onOpenQueue: () => void;
  variant?: "card" | "row";
}) {
  const t = useTranslations("ui.itemCatalog");
  const safeUrl = toSafeExternalUrl(nextUrl);
  const trackedDuration =
    typeof nextTrackedSeconds === "number" && nextTrackedSeconds > 0
      ? formatDurationMinSec(nextTrackedSeconds)
      : null;

  if (variant === "row") {
    return (
      <div
        className="inline-flex items-center gap-1.5 mt-1 text-tiny min-w-0 max-w-full"
        {...STOP_DRAG_PROPAGATION_PROPS}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenQueue();
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 min-w-0 text-left hover:underline cursor-pointer rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <ListChecks
            size={11}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
          <span className="text-neutral-400 shrink-0 font-medium">
            {t("queueNextLabel")}
          </span>
          <span className="truncate font-semibold text-neutral-200">
            {nextTitle}
          </span>
          {trackedDuration && (
            <span className="inline-flex items-center gap-0.5 px-1 py-px rounded bg-cyan-500/12 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-mono text-tiny font-medium leading-none shrink-0 tabular-nums">
              <Clock size={9} aria-hidden="true" />
              <span>{trackedDuration}</span>
            </span>
          )}
        </button>
        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            title={nextUrl ?? safeUrl}
            aria-label={t("queueOpenLinkAria", { title: nextTitle })}
            className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded text-primary dark:text-primary-light hover:bg-primary/15 transition-colors shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border border-primary/25 bg-primary/6 dark:border-primary/30 dark:bg-primary/10 text-tiny min-w-0 max-w-full"
      {...STOP_DRAG_PROPAGATION_PROPS}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenQueue();
        }}
        onDoubleClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 min-w-0 min-h-6 pointer-coarse:min-h-9 flex-1 text-left cursor-pointer rounded hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <ListChecks
          size={11}
          className="text-primary dark:text-primary-light shrink-0"
          aria-hidden="true"
        />
        <span className="text-neutral-400 shrink-0 font-medium">
          {t("queueNextLabel")}
        </span>
        <span className="truncate font-semibold text-neutral-100">
          {nextTitle}
        </span>
        {trackedDuration && (
          <span className="inline-flex items-center gap-0.5 px-1 py-px rounded bg-cyan-500/12 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-mono text-tiny font-medium leading-none shrink-0 tabular-nums">
            <Clock size={9} aria-hidden="true" />
            <span>{trackedDuration}</span>
          </span>
        )}
      </button>
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          title={nextUrl ?? safeUrl}
          aria-label={t("queueOpenLinkAria", { title: nextTitle })}
          className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded text-primary dark:text-primary-light hover:bg-primary/15 transition-colors shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <ExternalLink size={11} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

export function CatalogSelectedQueueStrip({
  selectedQueueTitle,
  selectedQueueUrl,
  onSelectQueueItem,
  variant = "card",
}: {
  selectedQueueTitle?: string | null;
  selectedQueueUrl?: string | null;
  onSelectQueueItem?: () => void;
  variant?: "card" | "row";
}) {
  const t = useTranslations("ui.itemCatalog");
  const safeQueueUrl = toSafeExternalUrl(selectedQueueUrl);

  if (variant === "row") {
    return (
      <div
        className="inline-flex items-center gap-1.5 mt-1 text-tiny min-w-0 max-w-full"
        {...STOP_DRAG_PROPAGATION_PROPS}
      >
        <ListChecks
          size={11}
          className="text-primary dark:text-primary-light shrink-0"
          aria-hidden="true"
        />
        {selectedQueueTitle ? (
          <span className="truncate font-semibold text-neutral-200">
            {selectedQueueTitle}
          </span>
        ) : (
          <span className="truncate text-neutral-400">
            {t("queueUnassignedHint")}
          </span>
        )}
        {safeQueueUrl && (
          <a
            href={safeQueueUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            title={selectedQueueUrl ?? safeQueueUrl}
            aria-label={t("queueOpenLinkAria", {
              title: selectedQueueTitle ?? "",
            })}
            className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded text-primary dark:text-primary-light hover:bg-primary/15 transition-colors shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        )}
        {onSelectQueueItem && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectQueueItem();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className="inline-flex items-center min-h-6 pointer-coarse:min-h-9 px-1 rounded font-semibold text-primary dark:text-primary-light hover:underline cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {selectedQueueTitle ? t("queueChangeBtn") : t("queuePickBtn")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border border-primary/25 bg-primary/6 dark:border-primary/30 dark:bg-primary/10 text-tiny min-w-0 max-w-full"
      {...STOP_DRAG_PROPAGATION_PROPS}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <ListChecks
          size={11}
          className="text-primary dark:text-primary-light shrink-0"
          aria-hidden="true"
        />
        {selectedQueueTitle ? (
          <span className="truncate font-semibold text-neutral-100">
            {selectedQueueTitle}
          </span>
        ) : (
          <span className="truncate text-neutral-400">
            {t("queueUnassignedHint")}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {safeQueueUrl && (
          <a
            href={safeQueueUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            title={selectedQueueUrl ?? safeQueueUrl}
            aria-label={t("queueOpenLinkAria", {
              title: selectedQueueTitle ?? "",
            })}
            className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded text-primary dark:text-primary-light hover:bg-primary/15 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        )}
        {onSelectQueueItem && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectQueueItem();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className="inline-flex items-center min-h-6 pointer-coarse:min-h-9 px-1.5 rounded font-semibold text-primary dark:text-primary-light hover:bg-primary/15 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {selectedQueueTitle ? t("queueChangeBtn") : t("queuePickBtn")}
          </button>
        )}
      </div>
    </div>
  );
}

interface CatalogDebtInterestStripProps {
  debtInterest: DebtInterestResponseDTO;
  isGamified?: boolean;
  variant?: "card" | "row";
  className?: string;
}

/**
 * Faixa/pílula de previsão e acúmulo de juros diários da Dívida,
 * compartilhada entre GamifiedItemCard (grade) e ItemRow (lista).
 */
export function CatalogDebtInterestStrip({
  debtInterest,
  isGamified = true,
  variant = "card",
  className,
}: CatalogDebtInterestStripProps) {
  const t = useTranslations("ui.itemCatalog.debtInterest");
  const locale = useLocale() as AppLocale;

  const principal = debtInterest.principalPrice ?? 0;
  const accrued = debtInterest.accruedInterest ?? 0;
  const totalPaidSoFar = debtInterest.totalPaidSoFar ?? 0;
  const nextAmount = debtInterest.nextIncrementAmount ?? 0;
  const daysUntilNext = debtInterest.daysUntilNextIncrement ?? 1;
  const maxInterest = debtInterest.maxInterestAmount ?? 0;
  const dailyRatePercent =
    typeof debtInterest.dailyRate === "number"
      ? Math.round(debtInterest.dailyRate * 1000) / 10
      : 5;
  const isCapped = Boolean(debtInterest.capped);
  const isGrace = Boolean(debtInterest.inGracePeriod);

  const formattedPrincipal = formatCoins(principal, { locale });
  const formattedAccrued = formatCoins(accrued, { locale });
  const formattedNext = formatCoins(nextAmount, { locale });
  const formattedMax = formatCoins(maxInterest, { locale });
  const formattedRate = formatCoins(dailyRatePercent, { locale });

  const tooltip = t(
    isGamified ? "tooltipSummary" : "tooltipSummaryProductivity",
    {
      principal: formattedPrincipal,
      accrued: formattedAccrued,
      rate: formattedRate,
      cap: formattedMax,
    },
  );

  const tone = isCapped
    ? "capped"
    : !isGrace
      ? "accruing"
      : daysUntilNext <= 1
        ? "lastGraceDay"
        : "grace";

  if (variant === "row") {
    const rowLabel =
      tone === "capped"
        ? t(isGamified ? "rowCapped" : "rowCappedProductivity", {
            accrued: formattedAccrued,
          })
        : tone === "accruing"
          ? t("rowTomorrow", { amount: formattedNext })
          : tone === "lastGraceDay"
            ? t("rowTomorrow", { amount: formattedNext })
            : t("rowGrace", { amount: formattedNext, days: daysUntilNext });

    return (
      <div className={cn("flex items-center gap-1 flex-wrap", className)}>
        <span
          title={tooltip}
          className={cn(
            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 border text-tiny font-semibold leading-none tabular-nums whitespace-nowrap",
            tone === "capped" || tone === "accruing"
              ? "bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-300"
              : tone === "lastGraceDay"
                ? "bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-300"
                : "bg-surface/80 border-neutral-700/80 dark:bg-white/5 dark:border-white/15 text-neutral-300",
          )}
        >
          {tone === "grace" ? (
            <Clock size={10} className="shrink-0" aria-hidden="true" />
          ) : tone === "lastGraceDay" ? (
            <AlertTriangle size={10} className="shrink-0" aria-hidden="true" />
          ) : (
            <TrendingUp size={10} className="shrink-0" aria-hidden="true" />
          )}
          <span>{rowLabel}</span>
        </span>
        {accrued > 0 && tone !== "capped" && (
          <CatalogDebtAccruedBadge
            accruedInterest={accrued}
            isGamified={isGamified}
            tone="rose"
            title={tooltip}
          />
        )}
        {totalPaidSoFar > 0 && (
          <CatalogDebtPaidSoFarBadge
            totalPaidSoFar={totalPaidSoFar}
            variant="row"
          />
        )}
      </div>
    );
  }

  return (
    <div
      title={tooltip}
      className={cn(
        "flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-tiny leading-tight tabular-nums",
        tone === "capped" || tone === "accruing"
          ? "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200"
          : tone === "lastGraceDay"
            ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"
            : "bg-surface/70 border-neutral-700/70 dark:bg-white/4 dark:border-white/10 text-neutral-300",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1 min-w-0 font-semibold">
        {tone === "grace" ? (
          <ShieldCheck
            size={11}
            className="shrink-0 text-success-300 dark:text-emerald-400"
            aria-hidden="true"
          />
        ) : tone === "lastGraceDay" ? (
          <AlertTriangle
            size={11}
            className="shrink-0 text-gold-ink dark:text-amber-400"
            aria-hidden="true"
          />
        ) : (
          <TrendingUp
            size={11}
            className="shrink-0 text-rose-700 dark:text-rose-400"
            aria-hidden="true"
          />
        )}
        <span className="truncate">
          {tone === "capped"
            ? t(isGamified ? "cardCapped" : "cardCappedProductivity", {
                accrued: formattedAccrued,
              })
            : tone === "accruing"
              ? t(isGamified ? "cardTomorrow" : "cardTomorrowProductivity", {
                  amount: formattedNext,
                })
              : tone === "lastGraceDay"
                ? t(
                    isGamified
                      ? "cardLastGraceDay"
                      : "cardLastGraceDayProductivity",
                    { amount: formattedNext },
                  )
                : t(isGamified ? "cardGrace" : "cardGraceProductivity", {
                    amount: formattedNext,
                    days: daysUntilNext,
                  })}
        </span>
      </span>

      <span className="shrink-0 font-mono text-tiny font-medium tabular-nums">
        {accrued > 0
          ? t("baseShort", { principal: formattedPrincipal })
          : `${formattedRate}%/d`}
      </span>
    </div>
  );
}

interface CatalogItemVariantChipsProps {
  variants: CatalogItemVariant[];
  activeVariantId: string;
  onSelectVariant: (variantId: string) => void;
  variant?: "card" | "row";
  disabled?: boolean;
  className?: string;
}

/**
 * Seletor segmentado em mini-abas (card) ou pílulas compactas (linha)
 * para escolha de pacote/duração em recompensas agrupadas.
 */
export function CatalogItemVariantChips({
  variants,
  activeVariantId,
  onSelectVariant,
  variant = "card",
  disabled = false,
  className,
}: CatalogItemVariantChipsProps) {
  const t = useTranslations("ui.itemCatalog");
  const locale = useLocale() as AppLocale;

  if (variants.length <= 1) return null;

  const isRow = variant === "row";
  const fieldsetClassName = isRow
    ? cn(
        "flex items-center gap-1 flex-wrap border-0 p-0 m-0 min-w-0",
        className,
      )
    : cn(
        "grid gap-1 border-0 p-0 m-0 min-w-0 w-full",
        variants.length <= 2
          ? "grid-cols-2"
          : variants.length === 3
            ? "grid-cols-2 @[240px]/card:grid-cols-3"
            : "grid-cols-2 @[265px]/card:grid-cols-4",
        className,
      );

  return (
    <fieldset className={fieldsetClassName} {...STOP_DRAG_PROPAGATION_PROPS}>
      <legend className="sr-only">{t("packageVariantsAria")}</legend>
      {variants.map((item) => {
        const pkgKey = toPackageMessageKey(item.packageLevel);
        const chipStyle = TIER_CHIP_STYLES[pkgKey] ?? TIER_CHIP_STYLES.NONE;
        const isSelected = activeVariantId === item.id;
        const hasNamedTier = pkgKey !== "NONE";
        const tierLabel = t(`packages.${pkgKey}`);
        const durationText = item.baseDurationMinutes
          ? formatFocusMinutes(item.baseDurationMinutes)
          : null;
        const formattedPrice = formatCoins(item.price, { locale });
        const accessibleLabel = durationText
          ? t("packageOptionWithDurationAria", {
              tier: tierLabel,
              duration: durationText,
              price: formattedPrice,
            })
          : t("packageOptionWithPriceAria", {
              tier: tierLabel,
              price: formattedPrice,
            });

        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            aria-label={accessibleLabel}
            title={accessibleLabel}
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              onSelectVariant(item.id);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={cn(
              "inline-flex items-center gap-1 border font-semibold leading-tight transition-colors cursor-pointer select-none pointer-coarse:min-h-10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1",
              isRow
                ? "px-1.5 py-0.5 rounded-md text-label-g font-mono tabular-nums"
                : "justify-center min-h-6 px-1.5 py-1 rounded-lg text-tiny min-w-0",
              isSelected ? chipStyle.selectedClass : chipStyle.unselectedClass,
              disabled && "opacity-60 cursor-not-allowed",
            )}
          >
            {item.isGoal ? (
              <Target
                size={10}
                className="shrink-0 text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
            ) : (
              hasNamedTier &&
              chipStyle.dotColor && (
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    chipStyle.dotColor,
                  )}
                  aria-hidden="true"
                />
              )
            )}

            {isRow ? (
              <>
                {hasNamedTier && <span>{tierLabel}</span>}
                {hasNamedTier && durationText && (
                  <span className="opacity-65">·</span>
                )}
                {durationText ? (
                  <span>{durationText}</span>
                ) : (
                  <span className="inline-flex items-center gap-0.5">
                    {hasNamedTier && (
                      <span className="opacity-65 mr-0.5">·</span>
                    )}
                    <CoinIcon size={10} />
                    <span>{formattedPrice}</span>
                  </span>
                )}
              </>
            ) : durationText ? (
              <span className="inline-flex items-center gap-0.5 min-w-0">
                {!(hasNamedTier && chipStyle.dotColor) && (
                  <Clock size={10} className="shrink-0" aria-hidden="true" />
                )}
                <span className="truncate tabular-nums">{durationText}</span>
              </span>
            ) : variants.length <= 2 ? (
              <span className="truncate">{tierLabel}</span>
            ) : (
              <span className="inline-flex items-center gap-0.5 min-w-0 tabular-nums opacity-95">
                <CoinIcon size={10} />
                <span className="truncate">{formattedPrice}</span>
              </span>
            )}
          </button>
        );
      })}
    </fieldset>
  );
}
