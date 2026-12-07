import {
  AlertTriangle,
  Clock,
  Lock,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { TIER_CHIP_STYLES } from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type {
  CatalogItemVariant,
  DebtInterestResponseDTO,
} from "@/types/reward";
import { cn, formatCoins, STOP_DRAG_PROPAGATION_PROPS } from "@/utils";
import {
  formatBackpackItemRemainingTime,
  formatFocusMinutes,
} from "@/utils/focusFormatters";
import { toPackageMessageKey } from "@/utils/rewardMapper";

interface CatalogItemDurationBadgeProps {
  remainingSeconds?: number | null;
  baseDurationMinutes?: number | null;
  variant?: "pill" | "inline";
  tone?: "default" | "debt";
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
            "inline-flex items-center gap-1 truncate font-semibold text-label-g",
            isDepleted
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-amber-700 dark:text-gold",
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
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-bold tracking-tight leading-none text-label-g",
          isDepleted
            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
            : "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:bg-gold/15 dark:border-gold/40 dark:text-gold dark:shadow-glow-gold-xs",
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
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-extrabold tracking-tight leading-none text-label-g tabular-nums",
          isDebtTone
            ? "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300"
            : "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300",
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
              : "text-emerald-700 dark:text-emerald-400",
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
          ? "bg-surface/80 border-neutral-700/80 text-neutral-300 dark:bg-white/5 dark:border-white/10 dark:text-neutral-300"
          : variant === "debt"
            ? "bg-rose-500/12 border-rose-500/35 text-rose-800 dark:bg-rose-500/15 dark:border-rose-400/35 dark:text-rose-100"
            : isGamified
              ? "bg-amber-500/10 border-amber-500/25 text-neutral-50 dark:bg-gold/10 dark:border-gold/25 dark:text-neutral-100"
              : "bg-sky-500/10 border-sky-500/25 text-sky-900 dark:bg-sky-500/15 dark:border-sky-400/30 dark:text-sky-100",
        className,
      )}
    >
      <CoinIcon size={size === "sm" ? 14 : 15} withGlow={canAfford} />
      {showOriginalStruck && (
        <span className="text-[10px] font-semibold line-through opacity-65 tabular-nums">
          {formatCoins(originalPrice, { locale })}
        </span>
      )}
      <span className="text-xs font-extrabold tabular-nums">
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
        "inline-flex items-center gap-1 font-bold rounded-md border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap bg-danger-500/15 border-danger-500/45 text-danger-400",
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
        "inline-flex items-center font-bold border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap tabular-nums bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300",
        variant === "row" ? "rounded" : "rounded-md",
        className,
      )}
    >
      {t("paidSoFarBadge", { amount: formattedPaidSoFar })}
    </span>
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
        "flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-[10.5px] leading-tight tabular-nums",
        tone === "capped" || tone === "accruing"
          ? "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-200"
          : tone === "lastGraceDay"
            ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"
            : "bg-surface/70 border-neutral-700/70 dark:bg-white/[0.04] dark:border-white/10 text-neutral-300",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1 min-w-0 font-semibold">
        {tone === "grace" ? (
          <ShieldCheck
            size={11}
            className="shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
        ) : tone === "lastGraceDay" ? (
          <AlertTriangle
            size={11}
            className="shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
        ) : (
          <TrendingUp
            size={11}
            className="shrink-0 text-rose-600 dark:text-rose-400"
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

      <span className="shrink-0 text-[10px] font-medium opacity-85">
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
        variants.length <= 4 ? "grid-flow-col auto-cols-fr" : "grid-cols-4",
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
              "inline-flex items-center gap-1 border font-semibold leading-tight transition-[color,background-color,border-color,box-shadow] cursor-pointer select-none pointer-coarse:min-h-10 focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-1",
              isRow
                ? "px-1.5 py-0.5 rounded-md text-[11px] tabular-nums"
                : "justify-center min-h-6 px-1.5 py-1 rounded-lg text-[10.5px] min-w-0",
              isSelected ? chipStyle.selectedClass : chipStyle.unselectedClass,
              disabled && "opacity-60 cursor-not-allowed",
            )}
          >
            {hasNamedTier && chipStyle.dotColor && (
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full shrink-0",
                  chipStyle.dotColor,
                )}
                aria-hidden="true"
              />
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
