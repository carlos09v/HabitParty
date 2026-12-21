import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DEFAULT_CYCLES_UNTIL_LONG_BREAK } from "@/constants/focusRules";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusTimerLiveTick } from "@/hooks/useFocusTimer";
import { useIsClient } from "@/hooks/useIsClient";
import { useFocusPreferencesStore } from "@/store/focusPreferencesStore";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn } from "@/utils";
import { isBreakPhase, isFocusOvertime } from "@/utils/focusFormatters";

export interface FocusStageTimerCircleProps {
  size?: "sm" | "md" | "lg" | "zen";
  onToggle?: () => void;
}

const RADIUS = 120;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Superfície unificada a 1Hz (anel SVG + dígitos do relógio em uma única assinatura enxuta).
 * Recebe `statusSlot` como prop estável do pai para que badge de status e bolinhas de ciclo
 * nunca re-renderizem a cada tick de 1 segundo.
 */
function FocusTimerLiveRingAndClock({
  size,
  statusSlot,
}: {
  size: "sm" | "md" | "lg" | "zen";
  statusSlot: ReactNode;
}) {
  const { isGamified } = useExperienceMode();
  const { formattedTime, progressPercent, isBreak, isOvertime } =
    useFocusTimerLiveTick();

  const clampedProgress = Math.max(0, Math.min(100, progressPercent));
  const strokeDashoffset =
    CIRCUMFERENCE - (clampedProgress / 100) * CIRCUMFERENCE;
  const hasVisibleProgress = clampedProgress > 0;

  const isLongTimeFormat = formattedTime.length >= 8;
  const fontClasses = isLongTimeFormat
    ? {
        sm: "text-2xl sm:text-[1.75rem]",
        md: "text-2xl sm:text-[2rem]",
        lg: "text-3xl min-[380px]:text-4xl sm:text-5xl",
        zen: "text-4xl min-[400px]:text-5xl sm:text-6xl md:text-7xl",
      }[size]
    : {
        sm: "text-3xl sm:text-4xl",
        md: "text-3xl sm:text-[2.6rem]",
        lg: "text-4xl min-[380px]:text-5xl sm:text-6xl",
        zen: "text-5xl min-[400px]:text-6xl sm:text-7xl md:text-8xl",
      }[size];

  return (
    <>
      <svg
        className="w-full h-full -rotate-90"
        viewBox="0 0 280 280"
        aria-hidden="true"
      >
        <circle
          cx="140"
          cy="140"
          r={RADIUS}
          strokeWidth="9"
          fill="transparent"
          className={cn(
            "transition-colors duration-300",
            isBreak
              ? "stroke-emerald-500/20 dark:stroke-emerald-400/18"
              : isOvertime
                ? "stroke-cyan-500/22 dark:stroke-cyan-400/18"
                : "stroke-neutral-700/80 dark:stroke-white/10",
          )}
        />
        {hasVisibleProgress && (
          <circle
            cx="140"
            cy="140"
            r={RADIUS}
            strokeWidth="9"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className={cn(
              "transition-colors duration-300",
              isBreak
                ? "stroke-emerald-600 dark:stroke-emerald-400"
                : isOvertime
                  ? "stroke-cyan-600 dark:stroke-cyan-400"
                  : isGamified
                    ? "stroke-amber-500 dark:stroke-gold"
                    : "stroke-info",
            )}
          />
        )}
      </svg>

      <div
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center",
          size === "sm" ? "gap-1" : "gap-1.5",
        )}
      >
        <span
          role="timer"
          aria-live="off"
          className={cn(
            "font-mono font-semibold tracking-tight tabular-nums timer-display-shadow transition-colors duration-300",
            fontClasses,
            isBreak
              ? "text-success-300 dark:text-emerald-300"
              : isOvertime
                ? "text-cyan-700 dark:text-cyan-200"
                : "text-neutral-50",
          )}
        >
          {formattedTime}
        </span>
        {statusSlot}
      </div>
    </>
  );
}

/**
 * Badge de status, anunciador `aria-live="polite"` para transições de fase
 * e bolinhas de ciclo Pomodoro — assinam apenas fatias de baixa frequência (0 re-renders a 1Hz).
 */
function FocusTimerStatusAndCycles({
  size,
}: {
  size: "sm" | "md" | "lg" | "zen";
}) {
  const t = useTranslations("focus.timer");
  const { isGamified } = useExperienceMode();
  const isClient = useIsClient();

  const rawMode = useFocusTimerStore((s) => s.mode);
  const rawPhase = useFocusTimerStore((s) => s.phase);
  const rawIsActive = useFocusTimerStore((s) => s.isActive);
  const rawIsPaused = useFocusTimerStore((s) => s.isPaused);
  const rawIsInventory = useFocusTimerStore(
    (s) => s.target?.type === "inventory",
  );
  const rawIsOvertime = useFocusTimerStore((s) => isFocusOvertime(s));
  const rawCompletedCycles = useFocusTimerStore((s) => s.completedCycles);
  const rawCyclesUntilLongBreak = useFocusPreferencesStore(
    (s) => s.cyclesUntilLongBreak,
  );

  const mode = isClient ? rawMode : "POMO";
  const phase = isClient ? rawPhase : "WORK";
  const isActive = isClient ? rawIsActive : false;
  const isPaused = isClient ? rawIsPaused : false;
  const isRunning = isActive && !isPaused;
  const isInventoryItem = isClient ? rawIsInventory : false;
  const isOvertime = isClient ? rawIsOvertime : false;
  const completedCycles = isClient ? rawCompletedCycles : 0;
  const cyclesPerBlock = isClient
    ? Math.max(2, rawCyclesUntilLongBreak)
    : DEFAULT_CYCLES_UNTIL_LONG_BREAK;

  const isBreak = isBreakPhase(phase);

  const statusLabel = isBreak
    ? isRunning
      ? phase === "LONG_BREAK"
        ? t("status.longBreak")
        : t("status.shortBreak")
      : isPaused
        ? t("status.breakPaused")
        : t("status.readyToRest")
    : isOvertime
      ? isRunning
        ? t("status.overtime")
        : t("status.overtimePaused")
      : isRunning
        ? t("status.focusing")
        : isPaused
          ? t("status.paused")
          : t("status.readyToStart");

  const prevStatusRef = useRef<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  useEffect(() => {
    if (!isClient) return;
    if (prevStatusRef.current === null) {
      prevStatusRef.current = statusLabel;
      return;
    }
    if (prevStatusRef.current !== statusLabel) {
      prevStatusRef.current = statusLabel;
      setLiveAnnouncement(statusLabel);
    }
  }, [isClient, statusLabel]);

  const dotsFilledInBlock =
    isBreak && completedCycles > 0 && completedCycles % cyclesPerBlock === 0
      ? cyclesPerBlock
      : completedCycles % cyclesPerBlock;

  return (
    <>
      <output aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </output>

      <span
        className={cn(
          "font-semibold rounded-full border transition-colors duration-200",
          size === "sm" ? "text-label-g px-2.5 py-0.5" : "text-xs px-3 py-0.5",
          isBreak
            ? "bg-emerald-500/12 border-emerald-500/40 text-success-300 dark:text-emerald-300"
            : isOvertime
              ? "bg-cyan-500/12 border-cyan-600/40 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
              : "bg-surface/85 dark:bg-white/8 border-neutral-700/75 dark:border-white/14 text-neutral-200",
        )}
      >
        {statusLabel}
      </span>

      {mode === "POMO" && !isInventoryItem && (
        <div
          className={cn(
            "flex items-center",
            cyclesPerBlock > 6 && size === "sm" ? "gap-1" : "gap-1.5",
            size === "sm" ? "mt-1" : "mt-1.5",
          )}
        >
          <span className="sr-only">
            {`${dotsFilledInBlock}/${cyclesPerBlock}`}
            {completedCycles >= cyclesPerBlock
              ? ` — ${t("completedCyclesTotal", { count: completedCycles })}`
              : ""}
          </span>
          {Array.from({ length: cyclesPerBlock }, (_, index) => {
            const cycle = index + 1;
            return (
              <div
                key={cycle}
                aria-hidden="true"
                className={cn(
                  "rounded-full border transition-colors",
                  cyclesPerBlock > 6 && size === "sm" ? "size-2" : "size-2.5",
                  cycle <= dotsFilledInBlock
                    ? isBreak
                      ? "bg-emerald-600 border-emerald-600 dark:bg-emerald-400 dark:border-emerald-400"
                      : isGamified
                        ? "bg-amber-500 border-amber-500 dark:bg-gold dark:border-gold"
                        : "bg-info border-info"
                    : isBreak
                      ? "bg-transparent border-emerald-600/45 dark:border-emerald-400/30"
                      : "bg-transparent border-neutral-500/70 dark:border-white/25",
                )}
                title={
                  cycle <= dotsFilledInBlock
                    ? t("cycleCompleted", { cycle })
                    : t("cycleNumber", { cycle })
                }
              />
            );
          })}
          {completedCycles >= cyclesPerBlock && (
            <span
              aria-hidden="true"
              className={cn(
                "font-mono text-label-g font-semibold tabular-nums ml-0.5",
                isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-sky-700 dark:text-info",
              )}
              title={t("completedCyclesTotal", { count: completedCycles })}
            >
              ×{completedCycles}
            </span>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Círculo visual protagonista do Timer de Foco.
 * Isola o SVG + dígitos (1Hz) da badge de status, anunciador `aria-live` e bolinhas de ciclo.
 */
export function FocusStageTimerCircle({
  size = "lg",
  onToggle,
}: FocusStageTimerCircleProps = {}) {
  const t = useTranslations("focus.timer");
  const isClient = useIsClient();
  const rawIsRunning = useFocusTimerStore((s) => s.isActive && !s.isPaused);
  const isRunning = isClient ? rawIsRunning : false;

  const sizeClasses = {
    sm: "w-44 h-44 sm:w-48 sm:h-48",
    md: "w-48 h-48 sm:w-52 sm:h-52",
    lg: "w-64 min-[380px]:w-72 sm:w-80 max-w-full aspect-square",
    zen: "w-[min(19rem,calc(100dvw-2rem),46dvh)] sm:w-[min(24rem,52dvh)] md:w-[min(420px,55dvh)] aspect-square",
  }[size];

  const content = (
    <FocusTimerLiveRingAndClock
      size={size}
      statusSlot={<FocusTimerStatusAndCycles size={size} />}
    />
  );

  if (onToggle) {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={isRunning ? t("clickToPause") : t("clickToStart")}
        aria-label={isRunning ? t("clickToPause") : t("clickToStart")}
        className={cn(
          "group relative flex items-center justify-center select-none cursor-pointer transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:rounded-full bg-transparent border-0 p-0",
          sizeClasses,
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex items-center justify-center select-none",
        sizeClasses,
      )}
    >
      {content}
    </div>
  );
}
