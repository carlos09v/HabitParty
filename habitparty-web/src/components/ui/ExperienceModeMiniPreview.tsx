import { ShieldAlert } from "lucide-react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { cn } from "@/utils/cn";

export interface ExperienceModeMiniPreviewProps {
  isGamified: boolean;
  label: string;
  sampleTask: string;
  rewardText: string;
  badgeText: string;
  className?: string;
}

/**
 * Live Mini-Preview adaptativo do modo de experiência (Aventura vs Produtividade),
 * compartilhado entre Settings (`ExperienceModeSettings`) e Onboarding (`ExperienceModeSelector`).
 */
export function ExperienceModeMiniPreview({
  isGamified,
  label,
  sampleTask,
  rewardText,
  badgeText,
  className,
}: ExperienceModeMiniPreviewProps) {
  return (
    <div
      aria-live="polite"
      className={cn(
        "app-card flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 rounded-xl text-xs",
        className,
      )}
    >
      <div className="flex items-center gap-2 text-neutral-300 min-w-0">
        <span className="text-label-g font-semibold text-neutral-400 shrink-0">
          {label}:
        </span>
        <span className="font-semibold text-neutral-100 truncate">
          {sampleTask}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono font-semibold tabular-nums",
            isGamified
              ? "bg-amber-500/12 border-amber-500/35 text-gold-ink dark:bg-gold/12 dark:border-gold/35 dark:text-gold"
              : "bg-sky-500/10 border-sky-500/30 text-info dark:bg-info/12 dark:border-info/35 dark:text-sky-300",
          )}
        >
          <CoinIcon
            size={12}
            variant={isGamified ? "coin" : "credit"}
            withGlow={false}
          />
          {rewardText}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-danger-500/10 border border-danger-500/25 text-danger-500 dark:text-rose-300 font-semibold">
          <ShieldAlert size={12} aria-hidden="true" />
          {badgeText}
        </span>
      </div>
    </div>
  );
}
