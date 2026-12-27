"use client";

import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CoinAmount } from "@/components/ui/reward/CoinAmount";
import { XpAmount } from "@/components/ui/reward/XpAmount";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import type { RewardEstimate } from "@/types/reward";
import { cn } from "@/utils";
import { formatCreditsLeisureEquivalence } from "@/utils/rewardEconomy";

export interface RewardPreviewProps {
  estimate: RewardEstimate;
  /** Variante visual: "panel" (padrão, expande inline em bloco), "inline" (compacto para rodapés de cards) ou "popover" (painel flutuante em Portal sem alterar a altura do modal). */
  variant?: "panel" | "inline" | "popover";
  /** Alinhamento horizontal preferido quando `variant="popover"`. */
  popoverAlign?: "left" | "right" | "center";
  /** Rótulo customizado do gatilho */
  label?: string;
  className?: string;
  /** Estado controlado opcional */
  isOpen?: boolean;
  onToggle?: (isOpen: boolean) => void;
}

/**
 * Componente unificado e reutilizável de prévia e cálculo de recompensas (Foco + Tarefas).
 * Inicia fechado (collapsed) por padrão para manter o layout limpo e sob demanda em ambos os modos.
 */
export function RewardPreview({
  estimate,
  variant = "panel",
  popoverAlign = "left",
  label,
  className,
  isOpen: controlledIsOpen,
  onToggle,
}: RewardPreviewProps) {
  const t = useTranslations("ui.rewardPreview");
  const { isGamified, isProductivity } = useExperienceMode();
  const resolvedLabel =
    label ??
    (variant === "inline"
      ? isGamified
        ? t("defaultInlineTitle")
        : t("defaultInlineTitleProductivity")
      : isGamified
        ? t("defaultTitle")
        : t("defaultTitleProductivity"));
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isControlled = controlledIsOpen !== undefined;
  const isPopover = variant === "popover";
  const skipControlledCloseCallbackRef = useRef(false);

  const handlePopoverClose = useCallback(() => {
    if (skipControlledCloseCallbackRef.current) {
      skipControlledCloseCallbackRef.current = false;
      return;
    }
    if (isControlled && controlledIsOpen) {
      onToggle?.(false);
    }
  }, [isControlled, controlledIsOpen, onToggle]);

  const floating = useFloatingPopover<
    HTMLDivElement,
    HTMLButtonElement,
    HTMLElement
  >({
    align: popoverAlign,
    preferredPlacement: "top",
    estimatedHeight: 280,
    estimatedWidth: 384,
    maxAllowedHeight: 420,
    minAllowedHeight: 160,
    offset: 8,
    margin: 12,
    zIndex: 140,
    usePortal: isPopover,
    disabled: !isPopover,
    restoreFocusOnEscape: true,
    onClose: handlePopoverClose,
  });

  useEffect(() => {
    if (!isPopover || !isControlled) return;
    if (controlledIsOpen && !floating.isOpen) {
      floating.open();
    } else if (!controlledIsOpen && floating.isOpen) {
      skipControlledCloseCallbackRef.current = true;
      floating.close();
    }
  }, [
    isPopover,
    isControlled,
    controlledIsOpen,
    floating.isOpen,
    floating.open,
    floating.close,
  ]);

  const isExpanded = isControlled
    ? controlledIsOpen
    : isPopover
      ? floating.isOpen
      : internalIsOpen;

  const triggerId = useId();
  const contentId = useId();

  const handleToggle = () => {
    const next = !isExpanded;
    if (isPopover) {
      if (isControlled) {
        onToggle?.(next);
      } else {
        floating.toggle();
      }
      return;
    }
    if (!isControlled) {
      setInternalIsOpen(next);
    }
    onToggle?.(next);
  };

  const hasWarning = estimate.notices?.some((n) => n.tone === "warning");
  const isZero = estimate.gold === 0 && estimate.xp === 0;
  const TriggerIcon = isGamified ? Zap : TrendingUp;
  const expandedButtonClass = isGamified
    ? "bg-amber-500/12 border-amber-500/45 text-gold-ink dark:bg-gold/12 dark:border-gold/45 dark:text-gold font-bold"
    : "bg-sky-500/12 border-sky-500/45 text-sky-700 dark:bg-info/15 dark:border-info/45 dark:text-info font-bold";
  const idleButtonHoverClass = isGamified
    ? "hover:text-gold-ink dark:hover:text-gold hover:border-amber-500/40 dark:hover:border-gold/40"
    : "hover:text-sky-700 dark:hover:text-info hover:border-sky-500/40 dark:hover:border-info/40";
  const expandedAccentText = isGamified
    ? "text-gold-ink dark:text-gold"
    : "text-sky-700 dark:text-info";
  const triggerFocusRing = isGamified
    ? "focus-visible:ring-focus-ring"
    : "focus-visible:ring-sky-500";
  const leisureEquivalence =
    isProductivity && estimate.gold > 0
      ? formatCreditsLeisureEquivalence(estimate.gold)
      : null;

  if (variant === "inline") {
    return (
      <div className={cn("inline-flex items-center gap-2", className)}>
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isExpanded}
          aria-controls={contentId}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer select-none shrink-0 outline-hidden focus-visible:ring-2",
            triggerFocusRing,
            isExpanded
              ? expandedButtonClass
              : cn(
                  "bg-card dark:bg-surface border-neutral-700 dark:border-white/15 text-neutral-300 hover:bg-surface-hover",
                  idleButtonHoverClass,
                ),
            hasWarning &&
              !isExpanded &&
              "border-amber-500/50 text-gold-ink dark:border-amber-400/50 dark:text-amber-300",
          )}
        >
          <TriggerIcon
            size={13}
            className={cn(
              "shrink-0",
              isExpanded
                ? expandedAccentText
                : hasWarning
                  ? "text-amber-800 dark:text-amber-400"
                  : "text-neutral-400",
            )}
          />
          <span>{resolvedLabel}</span>
          <ChevronDown
            size={13}
            className={cn(
              "transition-transform duration-200",
              isExpanded
                ? cn("rotate-180", expandedAccentText)
                : "text-neutral-400",
            )}
          />
        </button>

        {isExpanded && (
          <div
            id={contentId}
            className="flex items-center gap-2 animate-in fade-in zoom-in-95 duration-150 flex-wrap"
          >
            {isZero && estimate.zeroReason ? (
              <span
                title={estimate.zeroReason}
                className="text-label-g font-medium px-2 py-0.5 rounded-md border border-neutral-700/80 dark:border-white/12 bg-surface/80 dark:bg-white/5 text-neutral-300"
              >
                {estimate.stageLabel ||
                  (isGamified
                    ? t("zeroGainDefault")
                    : t("zeroGainDefaultProductivity"))}
              </span>
            ) : (
              <>
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-0.5 rounded-md border",
                    isGamified
                      ? "bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/40"
                      : "bg-sky-500/10 dark:bg-info/12 border-sky-500/35 dark:border-info/35",
                  )}
                >
                  <CoinAmount
                    amount={estimate.gold}
                    size="xs"
                    className={
                      isGamified && estimate.gold > 0
                        ? "text-gold-ink dark:text-gold"
                        : undefined
                    }
                  />
                </div>
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-0.5 rounded-md border",
                    isGamified
                      ? "bg-magenta/15 border-magenta/40"
                      : "bg-sky-500/10 dark:bg-info/12 border-sky-500/35 dark:border-info/35",
                  )}
                >
                  <XpAmount amount={estimate.xp} size="xs" />
                </div>
                {leisureEquivalence && (
                  <span className="font-mono text-tiny font-medium px-1.5 py-0.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 tabular-nums">
                    {t("leisureEquivalentChip", {
                      duration: leisureEquivalence,
                    })}
                  </span>
                )}

                {estimate.stageLabel && (
                  <span
                    className={cn(
                      "text-tiny font-semibold px-1.5 py-0.5 rounded border",
                      estimate.status === "boosted"
                        ? "text-success-300 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/30"
                        : "text-neutral-200 bg-surface/80 dark:bg-white/[0.06] border-neutral-700/75 dark:border-white/14",
                    )}
                  >
                    {estimate.stageLabel}
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  const renderDetailedPanelContent = () => (
    <>
      {/* Cabeçalho com Total Estimado */}
      <div className="flex items-center justify-between pb-2 border-b border-neutral-700/75 dark:border-white/8 gap-2 flex-wrap">
        <span className="metric-label">
          {isGamified
            ? t("expectedYieldHeader")
            : t("expectedYieldHeaderProductivity")}
        </span>

        {isZero ? (
          <span className="text-xs text-neutral-400 italic">
            {estimate.zeroReason ||
              (isGamified
                ? t("zeroGainDefault")
                : t("zeroGainDefaultProductivity"))}
          </span>
        ) : (
          <div className="flex items-center gap-2.5 flex-wrap">
            <CoinAmount amount={estimate.gold} size="sm" />
            <span className="text-neutral-400 dark:text-neutral-600">•</span>
            <XpAmount amount={estimate.xp} size="sm" withIcon={isGamified} />
            {leisureEquivalence && (
              <span className="font-mono text-label-g font-medium px-1.5 py-0.5 rounded-sm bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 tabular-nums">
                {t("leisureEquivalentChip", {
                  duration: leisureEquivalence,
                })}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Discriminação / Breakdown */}
      {estimate.breakdown && estimate.breakdown.length > 0 && (
        <div className="flex flex-col gap-1.5 text-xs text-neutral-300">
          {estimate.breakdown.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 text-xs py-0.5"
            >
              <span className="text-neutral-400 min-w-0">{item.label}</span>
              <span className="font-mono tabular-nums font-semibold text-neutral-200 shrink-0">
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Avisos e Alertas (ex: Anti-exploit, Teto de 120m, Modo Hardcore) */}
      {estimate.notices && estimate.notices.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          {estimate.notices.map((notice) => (
            <div
              key={notice.title}
              className={cn(
                "flex items-start gap-2 p-2 rounded-lg border text-xs leading-snug",
                notice.tone === "warning"
                  ? "bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200"
                  : notice.tone === "success"
                    ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200"
                    : "bg-sky-500/10 dark:bg-blue-500/10 border-sky-500/30 dark:border-blue-500/30 text-sky-800 dark:text-blue-200",
              )}
            >
              {notice.tone === "warning" ? (
                <AlertTriangle
                  size={14}
                  className="shrink-0 text-amber-800 dark:text-amber-400 mt-0.5"
                  aria-hidden="true"
                />
              ) : notice.tone === "success" ? (
                <TrendingUp
                  size={14}
                  className="shrink-0 text-emerald-800 dark:text-emerald-400 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={14}
                  className="shrink-0 text-sky-700 dark:text-blue-400 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="flex flex-col gap-0.5 min-w-0">
                <strong className="font-bold text-label-g">
                  {notice.title}
                </strong>
                <span className="text-xs opacity-90">{notice.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  if (isPopover) {
    const placement = floating.coords?.placement ?? "top";
    const PopoverChevron = placement === "top" ? ChevronUp : ChevronDown;

    return (
      <div
        ref={floating.containerRef}
        className={cn("inline-flex items-center", className)}
      >
        <button
          id={triggerId}
          ref={floating.triggerRef}
          type="button"
          onClick={handleToggle}
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? contentId : undefined}
          className={cn(
            "inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer select-none outline-hidden focus-visible:ring-2",
            triggerFocusRing,
            isExpanded
              ? expandedButtonClass
              : cn(
                  "bg-card dark:bg-surface/70 border-neutral-700 dark:border-white/15 text-neutral-300 hover:bg-surface",
                  idleButtonHoverClass,
                ),
            isZero && !isExpanded && "opacity-80 text-neutral-400",
          )}
        >
          <TriggerIcon
            size={14}
            className={cn(
              "shrink-0",
              isExpanded
                ? expandedAccentText
                : hasWarning
                  ? "text-amber-800 dark:text-amber-400"
                  : "text-neutral-400",
            )}
            aria-hidden="true"
          />
          <span>{resolvedLabel}</span>
          {hasWarning && !isExpanded && (
            <span
              className="size-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"
              title={t("yieldWarningTitle")}
            />
          )}
          <PopoverChevron
            size={14}
            className={cn(
              "transition-transform duration-200 shrink-0",
              isExpanded
                ? cn("rotate-180", expandedAccentText)
                : "text-neutral-400",
            )}
            aria-hidden="true"
          />
        </button>

        {isExpanded &&
          floating.shouldRenderPortal &&
          floating.coords &&
          floating.portalContainer &&
          createPortal(
            <section
              ref={floating.popoverRef}
              id={contentId}
              data-select-for={triggerId}
              aria-label={resolvedLabel}
              style={floating.floatingStyle}
              className="w-96 max-w-[calc(100vw-1.5rem)] overflow-y-auto overflow-x-hidden wrap-break-word custom-scrollbar rounded-xl p-3.5 bg-popover border border-neutral-700/75 dark:border-white/14 shadow-2xl flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-150 pointer-events-auto"
            >
              {renderDetailedPanelContent()}
            </section>,
            floating.portalContainer,
          )}
      </div>
    );
  }

  return (
    <div className={cn("w-full flex flex-col gap-2", className)}>
      {/* Botão Gatilho Discreto e Elegante (inicialmente sem exibir valores) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isExpanded}
          aria-controls={contentId}
          className={cn(
            "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer select-none outline-hidden focus-visible:ring-2",
            triggerFocusRing,
            isExpanded
              ? expandedButtonClass
              : cn(
                  "bg-card dark:bg-surface/70 border-neutral-700 dark:border-white/15 text-neutral-300 hover:bg-surface",
                  idleButtonHoverClass,
                ),
            isZero && !isExpanded && "opacity-80 text-neutral-400",
          )}
        >
          <TriggerIcon
            size={14}
            className={cn(
              "shrink-0",
              isExpanded
                ? expandedAccentText
                : hasWarning
                  ? "text-amber-800 dark:text-amber-400"
                  : "text-neutral-400",
            )}
          />
          <span>{resolvedLabel}</span>
          {hasWarning && !isExpanded && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400"
              title={t("yieldWarningTitle")}
            />
          )}
          <ChevronDown
            size={14}
            className={cn(
              "transition-transform duration-200",
              isExpanded
                ? cn("rotate-180", expandedAccentText)
                : "text-neutral-400",
            )}
          />
        </button>
      </div>

      {/* Painel Expansível Detalhado */}
      {isExpanded && (
        <div
          id={contentId}
          className={cn(
            "app-card rounded-xl p-3 flex flex-col gap-2.5",
            "animate-in fade-in duration-150",
          )}
        >
          {renderDetailedPanelContent()}
        </div>
      )}
    </div>
  );
}
