import { Mountain } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProgressionSummaryCards } from "./ProgressionSummaryCards";
import { XpSourcesGuideTooltip } from "./XpSourcesGuideTooltip";

interface ProgressionHeaderProps {
  isGamified: boolean;
  currentRankTitle: string;
  currentRankOrder: number;
  currentXp: number;
  nextRankTitle: string;
  isMaxLevel: boolean;
  remainingXp: number;
}

export function ProgressionHeader({
  isGamified,
  currentRankTitle,
  currentRankOrder,
  currentXp,
  nextRankTitle,
  isMaxLevel,
  remainingXp,
}: ProgressionHeaderProps) {
  const t = useTranslations("showcase.progression");

  return (
    <section className="app-card rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-surface dark:bg-white/[0.05] border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
              <Mountain size={18} aria-hidden="true" />
            </div>
            <h2 className="text-subtitle-s font-bold tracking-[-0.01em] text-neutral-50">
              {t(isGamified ? "titleGamified" : "titleEssential")}
            </h2>
          </div>
          <p className="editorial-prose max-w-[68ch] text-xs sm:text-body-s text-neutral-300 mt-1.5">
            {t(isGamified ? "subtitleGamified" : "subtitleEssential")}
          </p>
        </div>

        <XpSourcesGuideTooltip isGamified={isGamified} />
      </div>

      <ProgressionSummaryCards
        isGamified={isGamified}
        currentRankTitle={currentRankTitle}
        currentRankOrder={currentRankOrder}
        currentXp={currentXp}
        nextRankTitle={nextRankTitle}
        isMaxLevel={isMaxLevel}
        remainingXp={remainingXp}
      />
    </section>
  );
}
