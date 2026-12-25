import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { XpAmount } from "@/components/ui/reward/XpAmount";
import { cn } from "@/utils/cn";
import type { LevelProgress } from "@/utils/levels";
import type { ProgressionTierView } from "@/utils/progression";
import {
  INSPECTOR_STATUS_BADGE_CLASS,
  INSPECTOR_STATUS_LABEL_KEY,
  type TierStatus,
} from "./tierStatus";

interface TierInspectorCardProps {
  tierView: ProgressionTierView;
  status: TierStatus;
  isGamified: boolean;
  progress: LevelProgress;
  nextRankTitle: string;
  remainingXpToSelected: number;
}

export function TierInspectorCard({
  tierView,
  status,
  isGamified,
  progress,
  nextRankTitle,
  remainingXpToSelected,
}: TierInspectorCardProps) {
  const t = useTranslations("showcase.progression");
  const format = useFormatter();
  const progressLabelId = useId();

  return (
    <section className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-label-g font-semibold text-neutral-400">
            {t("inspector.headerTitle")}
          </span>
          <h3
            className={cn(
              "text-subtitle-s font-bold mt-0.5 truncate",
              tierView.meta.accentTextClass,
            )}
          >
            {tierView.localizedTitle}
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            {t("inspector.modeSubtitle", {
              mode: isGamified
                ? t("inspector.essentialModeName")
                : t("inspector.adventureModeName"),
              title: tierView.secondaryTitle,
            })}
          </p>
        </div>

        <span
          className={cn(
            "px-2.5 py-0.5 rounded-full text-label-g font-semibold border shrink-0",
            INSPECTOR_STATUS_BADGE_CLASS[status],
          )}
        >
          {t(`inspector.${INSPECTOR_STATUS_LABEL_KEY[status]}`)}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface/65 dark:bg-white/[0.03] border border-neutral-700/70 dark:border-white/[0.09] text-xs">
        <span className="font-semibold text-neutral-300">
          {t(`eras.${tierView.meta.era}`)}
        </span>
        <span className="font-mono font-semibold text-neutral-100 tabular-nums">
          {tierView.nextMinXp !== null
            ? t(
                isGamified
                  ? "inspector.thresholdRange"
                  : "inspector.thresholdRangeEssential",
                {
                  minXp: format.number(tierView.minXp),
                  maxXp: format.number(tierView.nextMinXp - 1),
                },
              )
            : t(
                isGamified
                  ? "inspector.topRankRange"
                  : "inspector.topRankRangeEssential",
                {
                  minXp: format.number(tierView.minXp),
                },
              )}
        </span>
      </div>

      {status === "current" ? (
        progress.isMaxLevel ? (
          <p
            className={cn(
              "text-xs font-semibold leading-relaxed",
              isGamified ? "text-gold-ink dark:text-gold" : "text-info",
            )}
          >
            {t("inspector.topReachedDesc")}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span
                id={progressLabelId}
                className="text-neutral-300 font-semibold"
              >
                {t("inspector.tierProgressLabel")}
              </span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
              >
                {progress.percent}%
              </span>
            </div>
            <ProgressBar
              percent={progress.percent}
              className="h-1.5 bg-neutral-700/75 dark:bg-white/[0.08]"
              fillClassName={cn(
                "rounded-full transition-transform duration-500",
                tierView.meta.barFillClass,
              )}
              ariaLabelledBy={progressLabelId}
            />
            <p className="text-xs text-neutral-400">
              {t(
                isGamified
                  ? "inspector.remainingToUnlock"
                  : "inspector.remainingToUnlockEssential",
                {
                  xp: format.number(progress.remainingXp),
                  title: nextRankTitle,
                },
              )}
            </p>
          </div>
        )
      ) : status === "unlocked" ? (
        <p className="text-xs text-success-300 dark:text-emerald-300 font-medium leading-relaxed">
          {t("inspector.alreadyReachedDesc")}
        </p>
      ) : (
        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-xl border bg-surface/55 dark:bg-white/[0.025] px-3 py-2.5",
            isGamified
              ? "border-amber-500/35 dark:border-gold/35"
              : "border-info/35 dark:border-info/35",
          )}
        >
          <span className="text-xs font-semibold text-neutral-200 truncate">
            {t("inspector.targetUnlockLabel", {
              title: tierView.localizedTitle,
            })}
          </span>
          <XpAmount
            amount={remainingXpToSelected}
            size="sm"
            showSign={false}
            withIcon
            isGamified={isGamified}
          />
        </div>
      )}
    </section>
  );
}
