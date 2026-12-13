import { ShieldAlert, TrendingDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { cn } from "@/utils";
import {
  DAILY_YIELD_TIER_STYLES,
  getDailyFocusYieldInfo,
} from "@/utils/focusDailyYield";

interface FocusDailyYieldBadgeProps {
  todayRewardableMinutes?: number;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Selo reutilizável de aviso do rendimento diário de foco quando a faixa sai de 100%.
 */
export function FocusDailyYieldBadge({
  todayRewardableMinutes,
  size = "sm",
  className,
}: FocusDailyYieldBadgeProps) {
  const t = useTranslations("focus.hero");
  const { isGamified } = useExperienceMode();

  const dailyYield = useMemo(
    () =>
      typeof todayRewardableMinutes === "number"
        ? getDailyFocusYieldInfo(todayRewardableMinutes)
        : null,
    [todayRewardableMinutes],
  );

  if (!dailyYield || dailyYield.tierPercent >= 100) {
    return null;
  }

  const title = isGamified
    ? t("dailyYieldHeroBadgeTitle", { percent: dailyYield.tierPercent })
    : t("dailyYieldHeroBadgeTitleProductivity", {
        percent: dailyYield.tierPercent,
      });

  const label =
    dailyYield.tierPercent === 0
      ? isGamified
        ? t("dailyYieldZeroBadge")
        : t("dailyYieldZeroBadgeProductivity")
      : isGamified
        ? t("dailyYieldReducedBadge", { percent: dailyYield.tierPercent })
        : t("dailyYieldReducedBadgeProductivity", {
            percent: dailyYield.tierPercent,
          });

  const YieldIcon = dailyYield.tierPercent === 0 ? ShieldAlert : TrendingDown;

  return (
    <div
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-semibold text-center leading-tight",
        size === "md"
          ? "px-3 py-1 text-xs"
          : "px-2.5 py-0.5 text-label-g max-w-[240px]",
        DAILY_YIELD_TIER_STYLES[dailyYield.tierPercent],
        className,
      )}
    >
      <YieldIcon
        size={size === "md" ? 13 : 11}
        aria-hidden="true"
        className="shrink-0"
      />
      <span className="font-mono tabular-nums">{label}</span>
    </div>
  );
}
