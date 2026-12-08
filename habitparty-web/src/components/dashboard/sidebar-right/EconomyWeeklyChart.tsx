"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { EconomyBarData } from "@/types/dashboard";
import { cn, formatCoins } from "@/utils";

interface EconomyWeeklyChartProps {
  weeklyEarnings: number;
  weeklySpent: number;
  displayBars: EconomyBarData[];
}

export function EconomyWeeklyChart({
  weeklyEarnings,
  weeklySpent,
  displayBars,
}: EconomyWeeklyChartProps) {
  const t = useTranslations("dashboard.sidebarRight.economyWidget");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartContainerRef = useRef<HTMLElement>(null);
  const tooltipBaseId = useId();

  useEffect(() => {
    if (hoveredIndex === null) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        chartContainerRef.current &&
        !chartContainerRef.current.contains(e.target as Node)
      ) {
        setHoveredIndex(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setHoveredIndex(null);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [hoveredIndex]);

  const activeHoveredBar =
    hoveredIndex !== null ? displayBars[hoveredIndex] : null;
  const hasAnyMovement = displayBars.some(
    (bar) => bar.gold > 0 || (bar.spent ?? 0) > 0,
  );

  if (!hasAnyMovement) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-700 dark:border-primary/30 bg-card/70 dark:bg-primary-dark/15 p-3.5 text-center flex flex-col items-center gap-1">
        <span className="text-xs font-semibold text-neutral-300">
          {t("emptyTitle")}
        </span>
        <span className="text-tiny text-neutral-400 leading-relaxed">
          {isGamified ? t("emptyHintGamified") : t("emptyHintProductivity")}
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-neutral-700 dark:border-primary/30 bg-card dark:bg-primary-dark/20 shadow-2xs dark:shadow-none flex flex-col p-3 gap-3">
      {/* Cabeçalho do Gráfico com Balanço Dinâmico */}
      <div className="flex items-center justify-between text-label-g text-neutral-400">
        <span>{t("earningsAndSpent")}</span>
        <span className="font-semibold text-xs transition-colors">
          {activeHoveredBar ? (
            <span className="flex items-center gap-1.5">
              <span className="text-gold-ink dark:text-gold">
                +{formatCoins(activeHoveredBar.gold, { locale })}
              </span>
              <span className="text-neutral-400">/</span>
              <span className="text-rose-700 dark:text-rose-400">
                -{formatCoins(activeHoveredBar.spent ?? 0, { locale })}
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <span className="text-gold-ink dark:text-gold">
                +{formatCoins(weeklyEarnings, { locale })}
              </span>
              <span className="text-neutral-400">/</span>
              <span className="text-rose-700 dark:text-rose-400">
                -{formatCoins(weeklySpent, { locale })}
              </span>
            </span>
          )}
        </span>
      </div>

      {/* Barras do gráfico com barras duplas (Ganhos vs Gastos) e tooltip flutuante */}
      <figure
        ref={chartContainerRef}
        className="w-full m-0 flex items-end justify-between gap-2 sm:gap-3 px-2 border-b border-neutral-700 dark:border-white/10 relative h-16"
        aria-label={
          isGamified
            ? t("chartAriaLabelGamified")
            : t("chartAriaLabelProductivity")
        }
      >
        {displayBars.map((bar, index) => {
          const isHovered = hoveredIndex === index;
          const tooltipId = `${tooltipBaseId}-bar-${index}`;
          const fullLabel = bar.periodLabel
            ? `${bar.label} (${bar.periodLabel})`
            : bar.label;
          const netGold = bar.gold - (bar.spent ?? 0);
          const barSummary = t("barSummaryAria", {
            label: fullLabel,
            earned: formatCoins(bar.gold, { locale }),
            spent: formatCoins(bar.spent ?? 0, { locale }),
          });
          const tooltipPositionClass =
            index === 0
              ? "left-0"
              : index === 1
                ? "-left-4"
                : index === displayBars.length - 1
                  ? "right-0"
                  : index === displayBars.length - 2
                    ? "-right-4"
                    : "left-1/2 -translate-x-1/2";

          const earnedHeight =
            bar.gold > 0 ? Math.max(bar.heightPercent, 8) : 0;
          const spentHeight =
            (bar.spent ?? 0) > 0 ? Math.max(bar.spentHeightPercent ?? 0, 8) : 0;

          return (
            <div
              key={bar.label}
              className="flex-1 flex flex-col items-center h-full justify-end relative"
            >
              {/* Balãozinho flutuante detalhado no hover/toque (irmão do <button> para HTML válido) */}
              {isHovered && (
                <div
                  id={tooltipId}
                  role="tooltip"
                  className={cn(
                    "tooltip-dark absolute bottom-full mb-2 px-2.5 py-1.5 rounded-lg border border-white/15 text-neutral-100 shadow-xl pointer-events-none whitespace-nowrap z-30 flex flex-col gap-0.5 text-tiny",
                    tooltipPositionClass,
                  )}
                >
                  <span className="font-bold text-neutral-300 border-b border-white/10 pb-0.5">
                    {fullLabel}
                  </span>
                  <div className="flex items-center justify-between gap-3 text-gold font-semibold">
                    <span>{t("inflows")}</span>
                    <span className="flex items-center gap-1">
                      +{formatCoins(bar.gold, { locale })}
                      <CoinIcon size={11} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-rose-400 font-semibold">
                    <span>{t("outflows")}</span>
                    <span className="flex items-center gap-1">
                      -{formatCoins(bar.spent ?? 0, { locale })}
                      <CoinIcon size={11} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-neutral-200 font-bold pt-0.5 border-t border-white/10">
                    <span>{t("netBalance")}</span>
                    <span
                      className={cn(
                        "flex items-center gap-1",
                        netGold >= 0 ? "text-emerald-400" : "text-rose-400",
                      )}
                    >
                      {netGold >= 0 ? "+" : ""}
                      {formatCoins(netGold, { locale })}
                      <CoinIcon size={11} />
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  setHoveredIndex((prev) => (prev === index ? null : index))
                }
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") setHoveredIndex(index);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") setHoveredIndex(null);
                }}
                onFocus={() => setHoveredIndex(index)}
                onBlur={() => setHoveredIndex(null)}
                className="w-full flex flex-col items-center gap-1.5 h-full justify-end group/bar cursor-pointer bg-transparent border-0 p-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring touch-manipulation"
                title={barSummary}
                aria-label={barSummary}
                aria-describedby={isHovered ? tooltipId : undefined}
              >
                {/* Par de Barras Verticais Lado a Lado: Ganhos (Dourado) e Gastos (Rose) */}
                <div className="w-full flex items-end justify-center gap-1 h-full">
                  {/* Barra de Ganhos */}
                  <div
                    className={cn(
                      "w-2 sm:w-2.5 rounded-t transition-[transform,scale,background-color,box-shadow] duration-300 ease-out origin-bottom",
                      earnedHeight === 0
                        ? "h-[2px] bg-neutral-700/45 dark:bg-white/12"
                        : bar.isHighlight
                          ? "bg-gold-graphic shadow-glow-gold-xs"
                          : "bg-gold-graphic/85",
                      earnedHeight > 0 &&
                        isHovered &&
                        "scale-y-[1.05] bg-gold-ink dark:bg-gold shadow-glow-gold-sm",
                    )}
                    style={
                      earnedHeight > 0
                        ? { height: `${earnedHeight}%` }
                        : undefined
                    }
                  />

                  {/* Barra de Gastos */}
                  <div
                    className={cn(
                      "w-2 sm:w-2.5 rounded-t transition-[transform,scale,background-color,box-shadow] duration-300 ease-out origin-bottom",
                      spentHeight === 0
                        ? "h-[2px] bg-neutral-700/45 dark:bg-white/12"
                        : bar.isHighlight
                          ? "bg-rose-600 dark:bg-rose-400 dark:shadow-[0_0_8px_rgba(251,113,133,0.3)]"
                          : "bg-rose-600/85 dark:bg-rose-400/80",
                      spentHeight > 0 &&
                        isHovered &&
                        "scale-y-[1.05] bg-rose-700 dark:bg-rose-400",
                    )}
                    style={
                      spentHeight > 0
                        ? { height: `${spentHeight}%` }
                        : undefined
                    }
                  />
                </div>

                <span
                  className={cn(
                    "text-tiny leading-none transition-colors",
                    bar.isHighlight || isHovered
                      ? "text-gold-ink dark:text-gold font-bold"
                      : "text-neutral-400 font-medium group-hover/bar:text-neutral-200",
                  )}
                >
                  {bar.label}
                </span>
              </button>
            </div>
          );
        })}
      </figure>

      {/* Legenda Informativa */}
      <div className="flex items-center justify-center gap-4 pt-0.5 text-label-g text-neutral-400">
        <div className="flex items-center gap-1.5">
          <div
            className="w-2 h-2 rounded-xs bg-gold-graphic"
            aria-hidden="true"
          />
          <span>{t("legendEarnings")}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div
            className="w-2 h-2 rounded-xs bg-rose-600 dark:bg-rose-400"
            aria-hidden="true"
          />
          <span>{t("legendSpent")}</span>
        </div>
      </div>
    </div>
  );
}
