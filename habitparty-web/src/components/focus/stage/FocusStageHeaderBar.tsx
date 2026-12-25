import {
  ChevronDown,
  Lock,
  type LucideIcon,
  Maximize2,
  PictureInPicture2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import {
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusPipAction } from "@/hooks/useFocusPipAction";
import { useRovingTabIndex } from "@/hooks/useRovingTabIndex";
import type {
  FocusActiveTarget,
  FocusPhase,
  FocusRecordType,
} from "@/types/focus";
import { cn } from "@/utils";
import { FocusStageAudioControls } from "./FocusStageAudioControls";
import { FocusTimerSettingsPopover } from "./FocusTimerSettingsPopover";

const TIMER_MODE_OPTIONS: readonly FocusRecordType[] = ["POMO", "STOPWATCH"];

interface FocusStageHeaderBarProps {
  target: FocusActiveTarget | null;
  TargetIcon: LucideIcon;
  phase: FocusPhase;
  mode: FocusRecordType;
  totalDurationSeconds?: number;
  isBreak: boolean;
  isOvertime?: boolean;
  isRunning: boolean;
  isActive: boolean;
  isInventoryItem: boolean;
  isTargetLocked: boolean;
  initialIsPremium?: boolean;
  /** Oculta a instância duplicada de controles de áudio quando o Modo Zen está ativo. */
  hideAudioControls?: boolean;
  onOpenTargetModal: () => void;
  onChangeMode: (mode: FocusRecordType) => void;
  onOpenZenMode: () => void;
  onOpenUpgradeModal?: () => void;
}

export function FocusStageHeaderBar({
  target,
  TargetIcon,
  phase,
  mode,
  totalDurationSeconds,
  isBreak,
  isOvertime = false,
  isRunning,
  isActive,
  isInventoryItem,
  isTargetLocked,
  initialIsPremium = false,
  hideAudioControls = false,
  onOpenTargetModal,
  onChangeMode,
  onOpenZenMode,
  onOpenUpgradeModal,
}: FocusStageHeaderBarProps) {
  const t = useTranslations("focus.hero");
  const { isGamified } = useExperienceMode();
  const { isPipOpen, isPipSupported, togglePip } = useFocusPipAction();
  const handleActivateMode = useCallback(
    (nextMode: FocusRecordType) => {
      onChangeMode(nextMode);
    },
    [onChangeMode],
  );
  const { setItemRef: setModeRef, handleKeyDown: handleModeKeyDown } =
    useRovingTabIndex<FocusRecordType>({
      items: TIMER_MODE_OPTIONS,
      activeKey: mode,
      onActivate: handleActivateMode,
      includeVerticalArrows: true,
    });

  return (
    <div className="relative z-30 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mb-2 sm:mb-3">
      {/* Esquerda: Trigger clicável do Alvo Ativo + badges de fase */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-wrap">
        <div className="group/target relative flex items-center gap-2.5 sm:gap-3 min-w-0 rounded-xl p-1 -m-1 pr-2 hover:bg-neutral-50/5 dark:hover:bg-white/6 transition-colors">
          <div
            className={cn(
              "rounded-xl flex items-center justify-center shrink-0 border transition-colors duration-200 size-9 sm:size-10",
              isBreak
                ? "bg-emerald-500/12 border-emerald-500/45 text-success-300 dark:text-emerald-300"
                : isOvertime
                  ? "bg-cyan-500/12 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-300"
                  : isRunning
                    ? isGamified
                      ? "bg-primary/10 border-primary/35 text-primary dark:bg-gold/12 dark:border-gold/50 dark:text-gold"
                      : "bg-info/10 border-info/35 text-info dark:bg-info/12 dark:border-info/50 dark:text-info"
                    : "bg-surface dark:bg-white/6 border-neutral-700/75 dark:border-white/12 text-neutral-300 group-hover/target:border-neutral-500 dark:group-hover/target:border-white/25",
            )}
          >
            <TargetIcon size={18} aria-hidden="true" />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="font-bold text-neutral-50 text-subtitle-s sm:text-subtitle-m tracking-[-0.01em] truncate max-w-[220px] sm:max-w-xs md:max-w-sm">
                {target?.name || t("noActivitySelected")}
              </h2>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className="text-neutral-400 group-hover/target:text-neutral-100 shrink-0 transition-colors"
              />
            </div>
            {!target && (
              <span className="text-tiny text-primary dark:text-primary-light font-medium leading-tight">
                {t("selectTargetHint")}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenTargetModal}
            aria-label={
              target
                ? t("switchTargetAria", { name: target.name })
                : t("linkTarget")
            }
            title={target ? t("switchTarget") : t("linkTarget")}
            className="absolute inset-0 rounded-xl cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </div>

        {/* Badges de Fase / Bloqueio / Modo */}
        {isBreak ? (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/40 text-success-300 dark:text-emerald-300 text-label-g font-semibold shrink-0 whitespace-nowrap">
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400",
                isRunning && "motion-safe:animate-pulse",
              )}
            />
            {totalDurationSeconds
              ? phase === "LONG_BREAK"
                ? t("longBreakBadgeDynamic", {
                    minutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
                  })
                : t("shortBreakBadgeDynamic", {
                    minutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
                  })
              : phase === "LONG_BREAK"
                ? t("longBreakBadge")
                : t("shortBreakBadge")}
          </span>
        ) : isOvertime ? (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-cyan-500/12 border border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-300 text-label-g font-semibold shrink-0 whitespace-nowrap">
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full bg-cyan-600 dark:bg-cyan-400",
                isRunning && "motion-safe:animate-pulse",
              )}
            />
            {t("overtimeBadge")}
          </span>
        ) : isRunning ? (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-label-g font-semibold shrink-0 whitespace-nowrap",
              isGamified
                ? "bg-primary/10 border-primary/35 text-primary dark:bg-gold/12 dark:border-gold/45 dark:text-gold"
                : "bg-info/10 border-info/35 text-info dark:bg-info/12 dark:border-info/45 dark:text-info",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full motion-safe:animate-pulse",
                isGamified ? "bg-primary dark:bg-gold" : "bg-info",
              )}
            />
            {t("activeFocusBadge")}
          </span>
        ) : null}

        {isTargetLocked ? (
          <span className="text-label-g px-2 py-0.5 rounded-full font-semibold bg-amber-500/12 border border-amber-500/40 dark:border-gold/40 text-gold-ink dark:text-gold shrink-0 whitespace-nowrap inline-flex items-center gap-1">
            <Lock size={10} aria-hidden="true" />
            {t("pausedBadge")}
          </span>
        ) : isInventoryItem || isActive ? (
          <span className="text-label-g px-2 py-0.5 rounded-full font-medium bg-surface/80 dark:bg-white/6 border border-neutral-700/75 dark:border-white/12 text-neutral-300 shrink-0 whitespace-nowrap">
            {isInventoryItem
              ? isGamified
                ? t("modeBackpackCouponGamified")
                : t("modeBackpackCouponProductivity")
              : mode === "POMO"
                ? t("modePomodoro")
                : t("modeFreeStopwatch")}
          </span>
        ) : null}
      </div>

      {/* Direita: Controles enxutos (Modo, Áudio unificado, Configs, PiP, Modo Zen) */}
      <div className="flex items-center gap-2 flex-wrap sm:ml-auto sm:shrink-0">
        {/* Switcher Pomodoro / Cronômetro */}
        {!isInventoryItem && !isActive && (
          <div
            role="radiogroup"
            aria-label={t("modeSwitcherAria")}
            className={cn(APP_SEGMENT_CONTAINER, "shrink-0")}
          >
            {/* biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern */}
            <button
              ref={setModeRef("POMO")}
              type="button"
              role="radio"
              aria-checked={mode === "POMO"}
              tabIndex={mode === "POMO" ? 0 : -1}
              onClick={() => onChangeMode("POMO")}
              onKeyDown={(e) => handleModeKeyDown(e, "POMO")}
              className={cn(
                "min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                mode === "POMO" ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
              )}
            >
              {t("modePomodoro")}
            </button>
            {/* biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern */}
            <button
              ref={setModeRef("STOPWATCH")}
              type="button"
              role="radio"
              aria-checked={mode === "STOPWATCH"}
              tabIndex={mode === "STOPWATCH" ? 0 : -1}
              onClick={() => onChangeMode("STOPWATCH")}
              onKeyDown={(e) => handleModeKeyDown(e, "STOPWATCH")}
              className={cn(
                "min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                mode === "STOPWATCH"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              {t("modeStopwatch")}
            </button>
          </div>
        )}

        {/* Controle Unificado de Áudio & Alertas (mantido montado para evitar reflow/remontagem ao abrir Zen) */}
        <FocusStageAudioControls
          initialIsPremium={initialIsPremium}
          hidden={hideAudioControls}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />

        {/* Preferências do Timer Pomodoro */}
        <FocusTimerSettingsPopover />

        {/* Botão Picture-in-Picture / Timer Flutuante */}
        {isPipSupported && (
          <button
            type="button"
            onClick={() => void togglePip()}
            aria-pressed={isPipOpen}
            aria-label={t("pipButton")}
            title={isPipOpen ? t("pipCloseTitle") : t("pipOpenTitle")}
            className={cn(
              APP_ACTION_SECONDARY,
              "min-h-8 pointer-coarse:min-h-9 px-2.5 sm:px-3 py-1.5",
              isPipOpen &&
                "bg-primary/12 hover:bg-primary/18 dark:bg-primary/20 dark:hover:bg-primary/25 border-primary/45 hover:border-primary/65 dark:border-primary-light/45 dark:hover:border-primary-light/65 text-primary hover:text-primary dark:text-primary-light dark:hover:text-primary-light",
            )}
          >
            <PictureInPicture2
              size={14}
              aria-hidden="true"
              className={cn(
                "shrink-0",
                isPipOpen
                  ? "text-primary dark:text-primary-light"
                  : "text-neutral-300",
              )}
            />
            <span className="hidden md:inline">{t("pipButton")}</span>
          </button>
        )}

        {/* Botão Modo Zen / Tela Cheia */}
        <button
          type="button"
          onClick={onOpenZenMode}
          aria-label={t("zenModeTitle")}
          title={t("zenModeTitle")}
          className={cn(
            APP_ACTION_SECONDARY,
            "min-h-8 pointer-coarse:min-h-9 px-2.5 sm:px-3 py-1.5",
          )}
        >
          <Maximize2
            size={14}
            aria-hidden="true"
            className="text-neutral-300 shrink-0"
          />
          <span className="hidden sm:inline">{t("zenModeButton")}</span>
        </button>
      </div>
    </div>
  );
}
