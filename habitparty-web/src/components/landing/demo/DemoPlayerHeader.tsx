import { Compass, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";

interface DemoPlayerHeaderProps {
  level: number;
  xp: number;
  maxXp: number;
  isEssential: boolean;
}

export function DemoPlayerHeader({
  level,
  xp,
  maxXp,
  isEssential,
}: DemoPlayerHeaderProps) {
  const t = useTranslations("landing.demo.playerHeader");
  const xpPercent = Math.min(100, Math.round((xp / maxXp) * 100));
  const progressLabel = isEssential
    ? t("pointsProgressLabel")
    : t("xpProgressLabel");

  return (
    <div className="px-4 sm:px-6 py-4 bg-surface/40 dark:bg-background/35 border-b border-neutral-700/70 dark:border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 w-full sm:w-auto">
        <div className="relative shrink-0">
          <div className="w-11 h-11 rounded-full bg-surface dark:bg-white/[0.07] border border-neutral-600/60 dark:border-white/15 flex items-center justify-center text-primary dark:text-gold">
            {isEssential ? (
              <Compass className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Swords className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-gold text-on-gold font-mono text-tiny font-bold leading-none tabular-nums">
            {t("levelBadge", { level })}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-bold text-neutral-50 flex items-center flex-wrap gap-2">
            <span>{isEssential ? t("nameEssential") : t("name")}</span>
            <span className="text-label-g font-medium text-neutral-300 px-2 py-0.5 rounded-md bg-surface dark:bg-white/[0.06] border border-neutral-700/70 dark:border-white/10 whitespace-nowrap">
              {isEssential ? t("titleBadgeEssential") : t("titleBadge")}
            </span>
          </h3>
          <p className="text-xs text-neutral-400 font-mono tabular-nums mt-0.5">
            {isEssential
              ? t("xpNextLevelEssential", { xp, maxXp })
              : t("xpNextLevel", { xp, maxXp })}
          </p>
        </div>
      </div>

      {/* Barra de Progresso Dinâmica */}
      <div className="w-full sm:w-72">
        <div className="flex justify-between text-xs font-medium mb-1.5">
          <span className="text-neutral-300">{progressLabel}</span>
          <span className="font-mono text-gold-ink dark:text-gold font-semibold tabular-nums">
            {xpPercent}%
          </span>
        </div>
        <ProgressBar
          percent={xpPercent}
          className="h-2 bg-neutral-700/60 dark:bg-white/[0.08] border-0"
          fillClassName={
            isEssential
              ? "rounded-full bg-info transition-transform duration-500"
              : "rounded-full bg-amber-500 dark:bg-gold transition-transform duration-500"
          }
          ariaLabel={progressLabel}
        />
      </div>
    </div>
  );
}
