import { Info, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { cn } from "@/utils";
import {
  DAILY_YIELD_TIER_STYLES,
  type DailyFocusYieldInfo,
} from "@/utils/focusDailyYield";
import { formatFocusMinutes } from "@/utils/focusFormatters";

function computeSegmentFill(
  loggedMinutes: number,
  startMinutes: number,
  endMinutes: number,
): number {
  const span = Math.max(1, endMinutes - startMinutes);
  return Math.min(
    100,
    Math.max(0, Math.round(((loggedMinutes - startMinutes) / span) * 100)),
  );
}

interface FocusDailyYieldMeterProps {
  yieldInfo: DailyFocusYieldInfo;
  isGamified: boolean;
  isFilteredByActivity?: boolean;
}

/**
 * Medidor visual do rendimento diário / cap de foco (4h / 6h / 8h) com barras compostas na GPU (`scaleX`).
 */
export function FocusDailyYieldMeter({
  yieldInfo,
  isGamified,
  isFilteredByActivity = false,
}: FocusDailyYieldMeterProps) {
  const t = useTranslations("focus.metrics");

  const seg1Fill = computeSegmentFill(
    yieldInfo.loggedMinutesToday,
    0,
    yieldInfo.tier1CapMinutes,
  );
  const seg2Fill = computeSegmentFill(
    yieldInfo.loggedMinutesToday,
    yieldInfo.tier1CapMinutes,
    yieldInfo.tier2CapMinutes,
  );
  const seg3Fill = computeSegmentFill(
    yieldInfo.loggedMinutesToday,
    yieldInfo.tier2CapMinutes,
    yieldInfo.hardCapMinutes,
  );

  return (
    <div className="pt-2.5 border-t border-neutral-700/70 dark:border-white/9 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-label-g font-semibold leading-none whitespace-nowrap",
              DAILY_YIELD_TIER_STYLES[yieldInfo.tierPercent],
            )}
          >
            <Zap size={11} className="shrink-0" aria-hidden="true" />
            <span>
              {yieldInfo.tierPercent === 0
                ? isGamified
                  ? t("dailyYieldCappedLabel")
                  : t("dailyYieldCappedLabelProductivity")
                : isGamified
                  ? t("dailyYieldRateLabel", {
                      percent: yieldInfo.tierPercent,
                    })
                  : t("dailyYieldRateLabelProductivity", {
                      percent: yieldInfo.tierPercent,
                    })}
            </span>
          </span>
          {isFilteredByActivity && (
            <span
              title={t("globalScopeTitle")}
              className="px-1.5 py-px rounded text-tiny font-semibold bg-surface/80 dark:bg-white/6 border border-neutral-700/75 dark:border-white/10 text-neutral-300 shrink-0"
            >
              {t("globalScopeBadge")}
            </span>
          )}
          <InfoTooltip
            title={
              isGamified
                ? t("dailyYieldTooltipTitle")
                : t("dailyYieldTooltipTitleProductivity")
            }
            icon={
              <Info
                size={12}
                className="text-neutral-400 hover:text-neutral-100 shrink-0"
              />
            }
            size={12}
            align="left"
            side="bottom"
            ariaLabel={
              isGamified
                ? t("dailyYieldTooltipAria")
                : t("dailyYieldTooltipAriaProductivity")
            }
          >
            <p className="text-label-g text-neutral-300 leading-relaxed">
              {isGamified
                ? t("dailyYieldTooltipIntro")
                : t("dailyYieldTooltipIntroProductivity")}
            </p>
            <ul className="flex flex-col gap-0.5 text-label-g text-neutral-200 py-0.5 tabular-nums">
              <li>
                •{" "}
                {isGamified
                  ? t("dailyYieldTier100")
                  : t("dailyYieldTier100Productivity")}
              </li>
              <li>
                •{" "}
                {isGamified
                  ? t("dailyYieldTier50")
                  : t("dailyYieldTier50Productivity")}
              </li>
              <li>
                •{" "}
                {isGamified
                  ? t("dailyYieldTier25")
                  : t("dailyYieldTier25Productivity")}
              </li>
              <li>
                •{" "}
                {isGamified
                  ? t("dailyYieldTier0")
                  : t("dailyYieldTier0Productivity")}
              </li>
            </ul>
            <p className="text-tiny text-neutral-400">
              {yieldInfo.tierPercent === 0
                ? isGamified
                  ? t("dailyYieldZeroReachedHint")
                  : t("dailyYieldZeroReachedHintProductivity")
                : t(
                    isGamified
                      ? "dailyYieldRemainingHint"
                      : "dailyYieldRemainingHintProductivity",
                    {
                      remaining: formatFocusMinutes(
                        yieldInfo.currentTierMinutesRemaining,
                      ),
                      untilCap: formatFocusMinutes(yieldInfo.minutesUntilZero),
                    },
                  )}
            </p>
          </InfoTooltip>
        </div>

        <span className="font-mono text-xs font-semibold text-neutral-200 tabular-nums shrink-0">
          {formatFocusMinutes(yieldInfo.loggedMinutesToday)} /{" "}
          {formatFocusMinutes(yieldInfo.hardCapMinutes)}
        </span>
      </div>

      {/* Barras segmentadas 4h (100%) / 6h (50%) / 8h (25%) animadas via GPU scaleX */}
      <div className="flex flex-col gap-1">
        <div
          role="progressbar"
          aria-label={
            isGamified
              ? t("dailyYieldTooltipTitle")
              : t("dailyYieldTooltipTitleProductivity")
          }
          aria-valuemin={0}
          aria-valuemax={yieldInfo.hardCapMinutes}
          aria-valuenow={Math.min(
            yieldInfo.hardCapMinutes,
            Math.max(0, Math.round(yieldInfo.loggedMinutesToday)),
          )}
          aria-valuetext={`${formatFocusMinutes(yieldInfo.loggedMinutesToday)} / ${formatFocusMinutes(yieldInfo.hardCapMinutes)} (${yieldInfo.tierPercent}%)`}
          className="flex items-center gap-1 h-1.5 w-full"
        >
          <div className="flex-2 h-full rounded-l-full bg-neutral-700/60 dark:bg-white/10 overflow-hidden">
            <div
              className="w-full h-full bg-emerald-500/85 origin-left motion-safe:transition-transform duration-300"
              style={{ transform: `scaleX(${seg1Fill / 100})` }}
            />
          </div>
          <div className="flex-1 h-full bg-neutral-700/60 dark:bg-white/10 overflow-hidden">
            <div
              className="w-full h-full bg-amber-500/85 origin-left motion-safe:transition-transform duration-300"
              style={{ transform: `scaleX(${seg2Fill / 100})` }}
            />
          </div>
          <div className="flex-1 h-full rounded-r-full bg-neutral-700/60 dark:bg-white/10 overflow-hidden">
            <div
              className="w-full h-full bg-orange-500/85 origin-left motion-safe:transition-transform duration-300"
              style={{ transform: `scaleX(${seg3Fill / 100})` }}
            />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="flex items-center gap-1 font-mono text-tiny font-medium text-neutral-400 tabular-nums"
        >
          <span className="flex-2 flex items-center justify-between pr-0.5">
            <span>0h</span>
            <span className="text-success-300 dark:text-emerald-400/90">
              100%
            </span>
            <span>4h</span>
          </span>
          <span className="flex-1 flex items-center justify-between px-0.5">
            <span className="text-gold-ink dark:text-amber-400/90">50%</span>
            <span>6h</span>
          </span>
          <span className="flex-1 flex items-center justify-between pl-0.5">
            <span className="text-orange-700 dark:text-orange-400/90">25%</span>
            <span>8h</span>
          </span>
        </div>
      </div>
    </div>
  );
}
