"use client";

import { useTranslations } from "next-intl";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useIsClient } from "@/hooks/useIsClient";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn } from "@/utils";
import { isBreakPhase } from "@/utils/focusFormatters";

/**
 * Leaf isolado para o selo de sessão ativa dentro do Card 3 ("Foco Hoje").
 * Não assina `secondsRemaining`/`elapsedSeconds`, portanto só re-renderiza
 * quando o estado de ativação, pausa, fase ou alvo realmente muda.
 */
export function BriefingLiveFocusCardStatus() {
  const t = useTranslations("dashboard.dailyBriefing");
  const { isGamified } = useExperienceMode();
  const isHydrated = useIsClient();
  const isActive = useFocusTimerStore((s) => s.isActive);
  const isPaused = useFocusTimerStore((s) => s.isPaused);
  const phase = useFocusTimerStore((s) => s.phase);
  const targetName = useFocusTimerStore(
    (s) => s.target?.taskName || s.target?.name || null,
  );

  if (!isHydrated || !isActive) return null;

  const isBreak = isBreakPhase(phase);
  const badgeText = isPaused
    ? t("liveFocusCardPaused")
    : isBreak
      ? t("liveFocusCardBreak")
      : t("liveFocusCardActive");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-label-g font-semibold truncate max-w-full",
        isPaused
          ? isGamified
            ? "text-gold-ink dark:text-amber-300"
            : "text-info"
          : isBreak
            ? "text-success-300 dark:text-emerald-300"
            : isGamified
              ? "text-gold-ink dark:text-gold"
              : "text-sky-700 dark:text-sky-300",
      )}
      title={targetName ? `${badgeText}: ${targetName}` : badgeText}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-1.5 rounded-full shrink-0",
          isPaused
            ? isGamified
              ? "bg-amber-500 dark:bg-gold"
              : "bg-info"
            : isBreak
              ? "bg-emerald-500"
              : isGamified
                ? "bg-amber-500 dark:bg-gold motion-safe:animate-pulse"
                : "bg-sky-500 motion-safe:animate-pulse",
        )}
      />
      <span className="truncate">
        {targetName ? `${badgeText} · ${targetName}` : badgeText}
      </span>
    </span>
  );
}
