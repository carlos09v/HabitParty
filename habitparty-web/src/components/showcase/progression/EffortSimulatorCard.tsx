"use client";

import {
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  type LucideIcon,
  ShieldCheck,
  Sword,
  Target,
  Timer,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { DIFFICULTY_REWARDS, HABIT_IMPORTANCE_REWARDS } from "@/constants/task";
import { cn } from "@/utils/cn";
import {
  calculateRankEffortBreakdown,
  type RankEffortBreakdown,
} from "@/utils/progression";

type DailyPaceOption = "30" | "60" | "100" | "150";

const PACE_VALUES: readonly DailyPaceOption[] = ["30", "60", "100", "150"];

const PACE_XP_MAP: Record<DailyPaceOption, number> = {
  "30": 30,
  "60": 60,
  "100": 100,
  "150": 150,
};

interface EffortTileConfig {
  key: keyof Pick<
    RankEffortBreakdown,
    | "mediumTasks"
    | "hardTasks"
    | "normalHabits"
    | "standardPomodoros"
    | "deepWorkPomodoros"
  >;
  labelKey:
    | "mediumTasks"
    | "hardTasks"
    | "normalHabits"
    | "standardPomos"
    | "deepWorkPomos";
  icon: LucideIcon;
  essentialIcon?: LucideIcon;
  iconClassName: string;
  xpPerAction: number;
  fullWidth?: boolean;
}

const EFFORT_TILES: readonly EffortTileConfig[] = [
  {
    key: "mediumTasks",
    labelKey: "mediumTasks",
    icon: Sword,
    essentialIcon: Target,
    iconClassName: "text-warning-500 shrink-0",
    xpPerAction: DIFFICULTY_REWARDS.MEDIUM.xp,
  },
  {
    key: "hardTasks",
    labelKey: "hardTasks",
    icon: Sword,
    essentialIcon: Layers,
    iconClassName: "text-purple-700 dark:text-purple-300 shrink-0",
    xpPerAction: DIFFICULTY_REWARDS.HARD.xp,
  },
  {
    key: "normalHabits",
    labelKey: "normalHabits",
    icon: Flame,
    iconClassName: "text-success-300 dark:text-emerald-400 shrink-0",
    xpPerAction: HABIT_IMPORTANCE_REWARDS.NORMAL.xp,
  },
  {
    key: "standardPomodoros",
    labelKey: "standardPomos",
    icon: Timer,
    iconClassName: "text-sky-700 dark:text-sky-300 shrink-0",
    xpPerAction: FOCUS_REWARD_RULES.STANDARD_XP_PER_CYCLE,
  },
  {
    key: "deepWorkPomodoros",
    labelKey: "deepWorkPomos",
    icon: Clock,
    iconClassName: "text-gold-ink dark:text-gold shrink-0",
    xpPerAction: FOCUS_REWARD_RULES.DEEP_WORK_XP_PER_CYCLE,
    fullWidth: true,
  },
] as const;

interface EffortSimulatorCardProps {
  remainingXp: number;
  targetRankTitle?: string;
  isGamified?: boolean;
}

export function EffortSimulatorCard({
  remainingXp,
  targetRankTitle,
  isGamified = false,
}: EffortSimulatorCardProps) {
  const t = useTranslations("showcase.progression.simulator");
  const format = useFormatter();
  const [dailyPace, setDailyPace] = useState<DailyPaceOption>("60");

  const paceOptions = PACE_VALUES.map((value) => ({
    value,
    label: `${value} ${isGamified ? "XP" : "pts"}/d`,
  }));

  const effortBreakdown = calculateRankEffortBreakdown(
    remainingXp,
    PACE_XP_MAP[dailyPace],
  );

  return (
    <section className="@container app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <ShieldCheck
            size={16}
            className="text-sky-700 dark:text-sky-300 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h3 className="text-body-s font-bold text-neutral-50 truncate">
              {t("title")}
            </h3>
            {targetRankTitle && effortBreakdown.remainingXp > 0 && (
              <p
                className={cn(
                  "text-label-g font-semibold truncate mt-0.5",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
              >
                {t("targetLabel", { title: targetRankTitle })}
              </p>
            )}
          </div>
        </div>
        <InfoTooltip
          title={t("infoTitle")}
          ariaLabel={t("infoTitle")}
          size={14}
        >
          <p className="text-xs text-neutral-300 leading-relaxed">
            {t(isGamified ? "infoDesc" : "infoDescEssential")}
          </p>
        </InfoTooltip>
      </div>

      {effortBreakdown.remainingXp === 0 ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-success-300 dark:text-emerald-300">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{t("readyNow")}</span>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-400 font-semibold">
                {t("paceLabel")}
              </span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
              >
                {t("daysEstimate", {
                  days: effortBreakdown.estimatedDaysAtPace,
                })}
              </span>
            </div>
            <SegmentedControl
              ariaLabel={t("paceLabel")}
              options={paceOptions}
              value={dailyPace}
              onChange={setDailyPace}
              size="sm"
              className="grid-cols-2 sm:grid-cols-2 @sm:grid-cols-4"
            />
          </div>

          <div className="rounded-xl border border-neutral-700/70 dark:border-white/[0.09] bg-surface/45 dark:bg-white/[0.025] overflow-hidden grid grid-cols-2">
            {EFFORT_TILES.map((tile, index) => {
              const Icon = isGamified
                ? tile.icon
                : (tile.essentialIcon ?? tile.icon);
              const formattedCount = format.number(effortBreakdown[tile.key]);
              const xpHint = t(isGamified ? "xpPerAction" : "ptsPerAction", {
                xp: tile.xpPerAction,
              });

              if (tile.fullWidth) {
                return (
                  <div
                    key={tile.key}
                    className="col-span-2 border-t border-neutral-700/70 dark:border-white/[0.09] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        size={14}
                        className={tile.iconClassName}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-neutral-200 truncate">
                          {t(tile.labelKey)}
                        </p>
                        <span className="text-label-g font-mono text-neutral-400 tabular-nums">
                          {xpHint}
                        </span>
                      </div>
                    </div>
                    <span className="metric-value text-body-s text-neutral-50 shrink-0">
                      {formattedCount}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={tile.key}
                  className={cn(
                    "p-2.5 border-neutral-700/70 dark:border-white/[0.09]",
                    index % 2 === 1 && "border-l",
                    index >= 2 && "border-t",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-label-g font-semibold text-neutral-300">
                    <Icon
                      size={12}
                      className={tile.iconClassName}
                      aria-hidden="true"
                    />
                    <span className="truncate">{t(tile.labelKey)}</span>
                  </div>
                  <p className="metric-value text-body-s text-neutral-50 mt-1">
                    {formattedCount}
                  </p>
                  <span className="text-label-g font-mono text-neutral-400 tabular-nums block mt-0.5">
                    {xpHint}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
