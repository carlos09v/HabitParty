import { ChevronRight, Trophy } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { ShowcaseStatsResponseDTO } from "@/types/showcase";
import { cn } from "@/utils/cn";

interface ShowcaseLevelProgressPanelProps {
  stats: ShowcaseStatsResponseDTO;
  currentXp: number;
  levelTitle: string;
  nextLevelTitle: string;
  progress: {
    percent: number;
    remainingXp: number;
    isMaxLevel: boolean;
  };
  isGamified?: boolean;
  hideStats?: boolean;
  hideAchievements?: boolean;
  onOpenProgression?: () => void;
}

export function ShowcaseLevelProgressPanel({
  stats,
  currentXp,
  levelTitle,
  nextLevelTitle,
  progress,
  isGamified = false,
  hideStats = false,
  hideAchievements = false,
  onOpenProgression,
}: ShowcaseLevelProgressPanelProps) {
  const t = useTranslations("showcase.header");
  const format = useFormatter();

  if (hideStats && hideAchievements) {
    return null;
  }

  const formattedCurrentXp = format.number(currentXp);
  const formattedRemainingXp = format.number(progress.remainingXp);
  const formattedAchievementPoints = format.number(stats.achievementPoints);

  const rankCardContent = (
    <>
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="text-xs font-bold text-neutral-100 truncate">
          {levelTitle}
        </span>
        <span
          className={cn(
            "metric-value text-xs shrink-0",
            isGamified ? "text-gold-ink dark:text-gold" : "text-info",
          )}
        >
          {progress.percent}%
        </span>
      </div>

      <ProgressBar
        as="span"
        decorative={Boolean(onOpenProgression)}
        percent={progress.percent}
        className="h-1.5 bg-neutral-700/75 dark:bg-white/[0.08]"
        fillClassName={cn(
          "rounded-full transition-transform duration-500",
          isGamified ? "bg-amber-500 dark:bg-gold" : "bg-info",
        )}
        ariaLabel={levelTitle}
      />

      <span className="text-label-g text-neutral-400 wrap-break-word w-full text-left font-normal">
        {!progress.isMaxLevel
          ? t(isGamified ? "xpProgressLabel" : "xpProgressLabelEssential", {
              xp: formattedCurrentXp,
              remaining: formattedRemainingXp,
              nextTitle: nextLevelTitle,
            })
          : t(isGamified ? "maxLevelReached" : "maxLevelReachedEssential", {
              xp: formattedCurrentXp,
            })}
      </span>

      {onOpenProgression && (
        <span className="inline-flex items-center gap-1 text-label-g font-semibold text-primary dark:text-primary-light mt-0.5">
          <span>{t("openProgressionHint")}</span>
          <ChevronRight size={13} aria-hidden="true" />
        </span>
      )}
    </>
  );

  return (
    <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] overflow-hidden grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-1 divide-y @lg:divide-y-0 @lg:divide-x @4xl:divide-x-0 @4xl:divide-y divide-neutral-700/70 dark:divide-white/[0.09] w-full @4xl:w-72 shrink-0">
      {/* Célula de Pontos de Conquista */}
      {!hideAchievements && (
        <div className="flex items-center gap-3 p-3.5">
          <div className="w-9 h-9 rounded-lg bg-surface dark:bg-white/[0.05] border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
            <Trophy size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="metric-label text-neutral-300 block">
              {t("achievementPointsLabel")}
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className={cn(
                  "metric-value text-lg",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
              >
                {formattedAchievementPoints}
              </span>
              <span className="text-label-g font-medium text-neutral-400 font-mono tabular-nums">
                •{" "}
                {t("unlockedCountLabel", {
                  unlocked: stats.unlockedAchievementsCount,
                  total: stats.totalAchievementsCount,
                })}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Célula de Patente / Nível & Barra de XP */}
      {!hideStats &&
        (onOpenProgression ? (
          <button
            type="button"
            onClick={onOpenProgression}
            className="flex flex-col gap-2 p-3.5 text-left hover:bg-neutral-50/[0.04] transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
          >
            {rankCardContent}
          </button>
        ) : (
          <div className="flex flex-col gap-2 p-3.5">{rankCardContent}</div>
        ))}
    </div>
  );
}
