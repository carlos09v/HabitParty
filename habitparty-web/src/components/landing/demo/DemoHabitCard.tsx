import { Droplets, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { cn } from "@/utils";

interface DemoHabitCardProps {
  waterCount: number;
  isEssential: boolean;
  onMinus: () => void;
  onPlus: (e: React.MouseEvent) => void;
}

export function DemoHabitCard({
  waterCount,
  isEssential,
  onMinus,
  onPlus,
}: DemoHabitCardProps) {
  const t = useTranslations("landing.demo.habitCard");

  return (
    <div className="p-4 rounded-xl bg-surface/55 dark:bg-background/45 border border-neutral-700/70 dark:border-white/[0.08] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-semibold text-neutral-400">
            {t("badge")}
          </span>
          <span
            className={cn(
              "font-mono text-xs font-semibold flex items-center gap-1 tabular-nums",
              isEssential ? "text-info" : "text-gold-ink dark:text-gold",
            )}
          >
            <CoinIcon size={12} variant={isEssential ? "credit" : "coin"} /> +2
          </span>
        </div>
        <h4 className="text-sm font-bold text-neutral-50 flex items-center gap-2">
          <Droplets className="w-4 h-4 text-info shrink-0" aria-hidden="true" />
          <span>{t("title")}</span>
        </h4>
        <p className="text-xs text-neutral-400 mt-1.5">
          {t("logsLabel")}
          <strong className="font-mono text-neutral-100 tabular-nums">
            {t("glassesCount", { count: waterCount })}
          </strong>
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-neutral-700/55 dark:border-white/[0.07] flex items-center justify-between flex-wrap gap-2">
        <span className="text-[11px] text-neutral-400">
          {t("clickToScore")}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={waterCount === 0}
            onClick={onMinus}
            className="w-8 h-8 rounded-lg bg-card hover:bg-surface-hover text-neutral-200 hover:text-neutral-50 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:text-neutral-300 dark:hover:text-white flex items-center justify-center border border-neutral-700/75 dark:border-white/12 active:scale-95 transition-[transform,background-color,color,opacity] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label={t("decreaseAria")}
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onPlus}
            className="px-3 h-8 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-xs flex items-center gap-1 active:scale-[0.98] transition-[transform,background-color] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {isEssential ? t("pointsAction") : t("xpAction")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
