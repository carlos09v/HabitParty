import { Crown, type LucideIcon, Target, Trophy, Zap } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { XpAmount } from "@/components/ui/reward/XpAmount";
import { cn } from "@/utils/cn";
import { USER_LEVELS } from "@/utils/levels";

interface SummaryStatCellProps {
  icon: LucideIcon;
  iconBoxClassName: string;
  label: string;
  className?: string;
  children: ReactNode;
}

function SummaryStatCell({
  icon: Icon,
  iconBoxClassName,
  label,
  className,
  children,
}: SummaryStatCellProps) {
  return (
    <div
      className={cn(
        "p-3.5 sm:p-4 flex items-center gap-3 border-neutral-700/70 dark:border-white/[0.09]",
        className,
      )}
    >
      <div
        className={cn(
          "w-9 h-9 rounded-lg border flex items-center justify-center shrink-0",
          iconBoxClassName,
        )}
      >
        <Icon size={17} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <span className="metric-label text-neutral-300 block">{label}</span>
        {children}
      </div>
    </div>
  );
}

interface ProgressionSummaryCardsProps {
  isGamified?: boolean;
  currentRankTitle: string;
  currentRankOrder: number;
  currentXp: number;
  nextRankTitle: string;
  isMaxLevel: boolean;
  remainingXp: number;
}

export function ProgressionSummaryCards({
  isGamified = false,
  currentRankTitle,
  currentRankOrder,
  currentXp,
  nextRankTitle,
  isMaxLevel,
  remainingXp,
}: ProgressionSummaryCardsProps) {
  const t = useTranslations("showcase.progression.summaryCards");
  const format = useFormatter();

  return (
    <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-700/70 dark:divide-white/[0.09] mt-4">
      <SummaryStatCell
        icon={Crown}
        iconBoxClassName="bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300"
        label={t("currentRankLabel")}
      >
        <p className="text-sm font-bold text-neutral-50 truncate mt-0.5">
          {currentRankTitle}
        </p>
        <span
          className={cn(
            "text-label-g font-mono font-semibold tabular-nums",
            isGamified ? "text-gold-ink dark:text-gold" : "text-info",
          )}
        >
          {t("unlockedTiersLabel", {
            unlocked: currentRankOrder,
            total: USER_LEVELS.length,
          })}
        </span>
      </SummaryStatCell>

      <SummaryStatCell
        icon={isGamified ? Trophy : Zap}
        iconBoxClassName="bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300"
        label={t(isGamified ? "totalXpLabel" : "totalXpLabelEssential")}
      >
        <div className="mt-0.5">
          <XpAmount
            amount={currentXp}
            size="md"
            showSign={false}
            withIcon
            isGamified={isGamified}
            className="text-neutral-50"
          />
        </div>
      </SummaryStatCell>

      <SummaryStatCell
        icon={Target}
        iconBoxClassName="bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300"
        label={t("nextMilestoneLabel")}
      >
        <p className="text-sm font-bold text-neutral-50 truncate mt-0.5">
          {isMaxLevel ? t("nextMilestoneMax") : nextRankTitle}
        </p>
        {!isMaxLevel && (
          <span className="text-label-g font-mono font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
            {t(isGamified ? "remainingXpHint" : "remainingXpHintEssential", {
              xp: format.number(remainingXp),
            })}
          </span>
        )}
      </SummaryStatCell>
    </div>
  );
}
