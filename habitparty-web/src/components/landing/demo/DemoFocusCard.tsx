import { Pause, Play, Timer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { formatFocusTime } from "@/utils/focusFormatters";

const DEMO_TIMER_INITIAL_SECONDS = 25 * 60;

interface DemoFocusCardProps {
  isRunning: boolean;
  onToggleTimer: () => void;
  onComplete: () => void;
  onElapsedChange?: (hasElapsed: boolean) => void;
}

export function DemoFocusCard({
  isRunning,
  onToggleTimer,
  onComplete,
  onElapsedChange,
}: DemoFocusCardProps) {
  const t = useTranslations("landing.demo.focusCard");
  // Estado isolado na folha para evitar re-render de 1Hz em toda a LandingInteractiveDemo
  const [timerSeconds, setTimerSeconds] = useState(DEMO_TIMER_INITIAL_SECONDS);
  const hasCompletedRef = useRef(false);
  const hasElapsed = timerSeconds < DEMO_TIMER_INITIAL_SECONDS;

  useEffect(() => {
    onElapsedChange?.(hasElapsed);
  }, [hasElapsed, onElapsedChange]);

  useEffect(() => {
    if (!isRunning) return;
    hasCompletedRef.current = false;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (timerSeconds !== 0 || hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    onComplete();
    setTimerSeconds(DEMO_TIMER_INITIAL_SECONDS);
  }, [timerSeconds, onComplete]);

  return (
    <div className="p-4 rounded-xl bg-surface/55 dark:bg-background/45 border border-neutral-700/70 dark:border-white/[0.08] flex flex-col justify-between md:col-span-2 lg:col-span-1">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-semibold text-info flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            {t("badge")}
          </span>
          <span className="font-mono text-xs font-medium tabular-nums text-neutral-400">
            {t("duration")}
          </span>
        </div>
        <h4 className="sr-only">{t("title")}</h4>
        <div className="flex items-center justify-between">
          <div className="font-mono text-2xl font-semibold leading-none text-neutral-50 tracking-tight tabular-nums">
            {formatFocusTime(timerSeconds)}
          </div>
          {isRunning && (
            <div aria-hidden="true" className="flex items-center gap-1">
              <span className="w-1 h-3.5 bg-info rounded-full motion-safe:animate-pulse" />
              <span className="w-1 h-5 bg-info rounded-full motion-safe:animate-pulse [animation-delay:150ms]" />
              <span className="w-1 h-2.5 bg-info rounded-full motion-safe:animate-pulse [animation-delay:300ms]" />
            </div>
          )}
        </div>
        <p className="text-xs text-neutral-400 mt-2">
          {isRunning ? t("descriptionRunning") : t("descriptionIdle")}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-neutral-700/55 dark:border-white/[0.07] flex items-center justify-between flex-wrap gap-2">
        <span className="text-[11px] text-neutral-400">
          {isRunning ? t("statusRunning") : t("statusIdle")}
        </span>
        <button
          type="button"
          onClick={onToggleTimer}
          aria-pressed={isRunning}
          className={cn(
            "px-3 h-8 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-[transform,background-color,border-color,color] active:scale-[0.98] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            isRunning
              ? "bg-amber-500/15 text-gold-ink border border-amber-500/40 dark:bg-warning-500/15 dark:text-warning-400 dark:border-warning-500/35"
              : "bg-primary hover:bg-primary-dark text-white",
          )}
        >
          {isRunning ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("pause")}</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
              <span>{t("start")}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
