import {
  Bell,
  BellOff,
  Crown,
  Lock,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { Switch } from "@/components/ui/Switch";
import { AMBIENT_ICONS, AMBIENT_SOUND_OPTIONS } from "@/constants/settings";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import { useFocusAudioControls } from "@/hooks/useFocusAudioControls";
import { ALARM_TONE_IDS, type TimerSoundType } from "@/types/settings";
import { cn } from "@/utils";
import { soundEffects } from "@/utils/soundEffects";

export interface FocusStageAudioControlsProps {
  initialIsPremium?: boolean;
  onOpenUpgradeModal?: () => void;
}

/**
 * Botão unificado de Áudio & Alertas do palco de foco e Modo Zen.
 * Consolida som do timer, estilo de alarme (Zen/Arcade), notificações do navegador
 * e sons ambiente (VIP) em um único popover acessível com gestão completa de foco.
 */
export function FocusStageAudioControls({
  initialIsPremium = false,
  onOpenUpgradeModal,
}: FocusStageAudioControlsProps) {
  const t = useTranslations("focus.audio");
  const tWidget = useTranslations("focusWidget");
  const baseId = useId();

  const popoverId = `${baseId}-popover`;
  const headingId = `${baseId}-heading`;
  const soundSwitchId = `${baseId}-sound-switch`;
  const notifSwitchId = `${baseId}-notif-switch`;
  const timerVolumeSliderId = `${baseId}-timer-volume`;
  const volumeSliderId = `${baseId}-ambient-volume`;
  const alarmToneRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const audioPopover = useFloatingPopover<
    HTMLDivElement,
    HTMLButtonElement,
    HTMLDivElement
  >({
    align: "right",
    estimatedWidth: 320,
    estimatedHeight: 490,
    maxAllowedHeight: 560,
    margin: 12,
    offset: 8,
    zIndex: 80,
    restoreFocusOnEscape: true,
  });

  const closeAndRestoreFocus = useCallback(() => {
    audioPopover.close();
    window.requestAnimationFrame(() => {
      audioPopover.triggerRef.current?.focus();
    });
  }, [audioPopover.close, audioPopover.triggerRef]);

  const triggerUpgradeModal = useCallback(() => {
    audioPopover.close();
    onOpenUpgradeModal?.();
  }, [audioPopover.close, onOpenUpgradeModal]);

  const {
    mounted,
    isPremium,
    timerSoundsEnabled,
    timerSoundType: storeTimerSoundType,
    timerVolume,
    browserNotificationsEnabled,
    hasNotificationPermission,
    ambientSoundType: rawAmbientSoundType,
    ambientVolume,
    isAmbientPlaying: rawIsAmbientPlaying,
    toggleTimerSounds,
    setTimerVolume,
    setTimerSoundType,
    toggleBrowserNotifications,
    selectAmbientSound,
    changeAmbientVolume,
  } = useFocusAudioControls({
    initialIsPremium,
    onRequirePremiumUpgrade: triggerUpgradeModal,
    restoreAmbientOnMount: true,
  });

  useEffect(() => {
    if (!audioPopover.isOpen) return;
    const frameId = window.requestAnimationFrame(() => {
      audioPopover.popoverRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [audioPopover.isOpen, audioPopover.popoverRef]);

  const isSoundEnabled = mounted ? timerSoundsEnabled : true;
  const timerSoundType = mounted ? storeTimerSoundType : "zen";
  const isNotificationsActive =
    mounted && browserNotificationsEnabled && hasNotificationPermission;
  const ambientSoundType = mounted ? rawAmbientSoundType : "none";
  const isAmbientPlaying = mounted && rawIsAmbientPlaying;

  const isAmbientActive = isAmbientPlaying && ambientSoundType !== "none";
  const isAllMuted =
    !isSoundEnabled && !isNotificationsActive && !isAmbientActive;

  const handleSelectSoundType = (type: TimerSoundType) => {
    setTimerSoundType(type);
    soundEffects.playTimerStartSound(type, timerVolume ?? 0.8);
  };

  const handleAlarmToneKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (index + 1) % ALARM_TONE_IDS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (index - 1 + ALARM_TONE_IDS.length) % ALARM_TONE_IDS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = ALARM_TONE_IDS.length - 1;
    }
    if (nextIdx === -1) return;
    e.preventDefault();
    const nextTone = ALARM_TONE_IDS[nextIdx];
    handleSelectSoundType(nextTone);
    alarmToneRefs.current[nextIdx]?.focus();
  };

  const resolvedTimerVolume = mounted ? (timerVolume ?? 0.8) : 0.8;
  const timerVolumePercent = Math.round(resolvedTimerVolume * 100);

  const AmbientCurrentIcon = AMBIENT_ICONS[ambientSoundType] || Volume2;
  const TriggerIcon = isAmbientActive
    ? AmbientCurrentIcon
    : isSoundEnabled
      ? Volume2
      : VolumeX;

  const triggerVisibleLabel = isAmbientActive
    ? tWidget(`ambientSounds.${ambientSoundType}`)
    : isAllMuted
      ? t("menuButtonMuted")
      : t("menuButtonLabel");

  const volumePercent = Math.round(ambientVolume * 100);

  return (
    <div className="relative" ref={audioPopover.containerRef}>
      <button
        ref={audioPopover.triggerRef}
        type="button"
        onClick={audioPopover.toggle}
        aria-expanded={audioPopover.isOpen}
        aria-haspopup="dialog"
        aria-controls={popoverId}
        aria-label={`${triggerVisibleLabel} — ${t("menuButtonAria")}`}
        title={t("menuButtonTitle")}
        className={cn(
          APP_ACTION_SECONDARY,
          "min-h-8 pointer-coarse:min-h-9 px-2.5 py-1.5",
          audioPopover.isOpen || isAmbientActive
            ? "bg-primary/12 hover:bg-primary/18 dark:bg-primary/20 dark:hover:bg-primary/25 border-primary/45 hover:border-primary/65 dark:border-primary-light/45 dark:hover:border-primary-light/65 text-primary hover:text-primary dark:text-primary-light dark:hover:text-primary-light"
            : isAllMuted && "text-neutral-400 hover:text-neutral-100",
        )}
      >
        <TriggerIcon
          size={14}
          aria-hidden="true"
          className={cn(
            "shrink-0",
            isAmbientActive
              ? "motion-safe:animate-pulse text-primary dark:text-primary-light"
              : audioPopover.isOpen
                ? "text-primary dark:text-primary-light"
                : isAllMuted
                  ? "text-neutral-400"
                  : "text-neutral-300",
          )}
        />
        <span className="hidden sm:inline max-w-[96px] truncate">
          {triggerVisibleLabel}
        </span>
        {(isAmbientActive || isNotificationsActive) && (
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-primary dark:bg-primary-light shrink-0"
          />
        )}
      </button>

      {audioPopover.shouldRenderPortal &&
        audioPopover.portalContainer &&
        audioPopover.isOpen &&
        audioPopover.coords &&
        createPortal(
          <div
            id={popoverId}
            ref={audioPopover.popoverRef}
            style={audioPopover.floatingStyle}
            role="dialog"
            aria-modal="false"
            aria-labelledby={headingId}
            tabIndex={-1}
            className={cn(
              "p-3.5 rounded-2xl border border-neutral-700/80 dark:border-white/14 bg-card dark:bg-popover shadow-2xl outline-hidden",
              "w-80 max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain custom-scrollbar animate-in fade-in zoom-in-95 duration-150",
            )}
          >
            {/* Cabeçalho */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-neutral-700/75 dark:border-white/10 min-w-0">
              <h2
                id={headingId}
                className="text-xs font-bold text-neutral-50 flex items-center gap-1.5 min-w-0"
              >
                <Volume2
                  size={13}
                  aria-hidden="true"
                  className="text-neutral-300 shrink-0"
                />
                <span className="truncate">{t("menuHeaderTitle")}</span>
              </h2>
              <button
                type="button"
                onClick={closeAndRestoreFocus}
                className="min-w-8 min-h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 shrink-0 text-neutral-400 hover:text-neutral-100 p-1 rounded-md hover:bg-neutral-50/6 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                aria-label={t("closeAria")}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-3 min-w-0">
              {/* Seção 1: Alertas do Timer (Som, Estilo e Notificações) */}
              <fieldset className="flex flex-col gap-2 border-0 p-0 m-0 min-w-0 w-full">
                <legend className="text-label-g font-semibold text-neutral-300 mb-1.5 max-w-full">
                  {t("alertsSectionTitle")}
                </legend>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/60 dark:bg-white/4 px-2.5 py-2 min-w-0">
                  <label
                    htmlFor={soundSwitchId}
                    className="flex items-center gap-2 text-xs font-semibold text-neutral-100 cursor-pointer min-w-0 flex-1"
                  >
                    {isSoundEnabled ? (
                      <Volume2
                        size={14}
                        aria-hidden="true"
                        className="text-primary dark:text-primary-light shrink-0"
                      />
                    ) : (
                      <VolumeX
                        size={14}
                        aria-hidden="true"
                        className="text-neutral-400 shrink-0"
                      />
                    )}
                    <span className="truncate">
                      {isSoundEnabled ? t("soundOn") : t("soundOff")}
                    </span>
                  </label>
                  <Switch
                    id={soundSwitchId}
                    size="sm"
                    checked={isSoundEnabled}
                    onCheckedChange={() => toggleTimerSounds()}
                    aria-label={
                      isSoundEnabled
                        ? t("soundEnabledTitle")
                        : t("soundMutedTitle")
                    }
                  />
                </div>

                {isSoundEnabled && (
                  <div className="flex flex-col gap-2 rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/60 dark:bg-white/4 px-2.5 py-2 min-w-0">
                    <span className="text-xs font-medium text-neutral-200 truncate">
                      {t("alarmStyleLabel")}
                    </span>
                    <div
                      role="radiogroup"
                      aria-label={t("alarmStyleAria")}
                      className={cn(
                        APP_SEGMENT_CONTAINER,
                        "grid grid-cols-4 w-full",
                      )}
                    >
                      {ALARM_TONE_IDS.map((tone, index) => {
                        const isSelected = timerSoundType === tone;
                        return (
                          // biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern
                          <button
                            key={tone}
                            ref={(el) => {
                              alarmToneRefs.current[index] = el;
                            }}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            tabIndex={isSelected ? 0 : -1}
                            onClick={() => handleSelectSoundType(tone)}
                            onKeyDown={(e) => handleAlarmToneKeyDown(e, index)}
                            title={t(`${tone}SoundTitle`)}
                            className={cn(
                              "min-h-7 pointer-coarse:min-h-9 px-1.5 py-0.5 text-label-g rounded-md transition-colors cursor-pointer truncate focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                              isSelected
                                ? APP_SEGMENT_ACTIVE
                                : APP_SEGMENT_INACTIVE,
                            )}
                          >
                            {t(`${tone}SoundLabel`)}
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-1.5 border-t border-neutral-700/60 dark:border-white/10 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs text-neutral-200">
                        <label
                          htmlFor={timerVolumeSliderId}
                          className="flex items-center gap-1.5 font-medium cursor-pointer"
                        >
                          <Sliders
                            size={11}
                            aria-hidden="true"
                            className="text-neutral-300"
                          />
                          <span>{t("timerVolumeLabel")}</span>
                        </label>
                        <span className="font-mono text-xs font-semibold tabular-nums text-primary dark:text-primary-light">
                          {timerVolumePercent}%
                        </span>
                      </div>
                      <input
                        id={timerVolumeSliderId}
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={resolvedTimerVolume}
                        aria-valuetext={`${timerVolumePercent}%`}
                        onChange={(e) =>
                          setTimerVolume(Number.parseFloat(e.target.value))
                        }
                        onPointerUp={() =>
                          soundEffects.playTimerStartSound(
                            timerSoundType,
                            resolvedTimerVolume,
                          )
                        }
                        className="w-full h-1.5 bg-neutral-700/60 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/60 dark:bg-white/4 px-2.5 py-2 min-w-0">
                  <label
                    htmlFor={notifSwitchId}
                    className="flex items-center gap-2 text-xs font-semibold text-neutral-100 cursor-pointer min-w-0 flex-1"
                  >
                    {isNotificationsActive ? (
                      <Bell
                        size={14}
                        aria-hidden="true"
                        className="text-primary dark:text-primary-light shrink-0"
                      />
                    ) : (
                      <BellOff
                        size={14}
                        aria-hidden="true"
                        className="text-neutral-400 shrink-0"
                      />
                    )}
                    <span className="truncate">
                      {isNotificationsActive
                        ? t("notificationsOn")
                        : t("notificationsOff")}
                    </span>
                  </label>
                  <Switch
                    id={notifSwitchId}
                    size="sm"
                    checked={isNotificationsActive}
                    onCheckedChange={() => void toggleBrowserNotifications()}
                    aria-label={t("notificationsAria")}
                  />
                </div>
              </fieldset>

              {/* Seção 2: Sons de Ambiente (VIP) */}
              <fieldset className="flex flex-col gap-2 border-0 p-0 m-0 pt-2.5 border-t border-neutral-700/70 dark:border-white/10 min-w-0 w-full">
                <legend className="flex items-center gap-1.5 text-label-g font-semibold text-neutral-300 mb-1 max-w-full">
                  <span>{t("ambientHeaderTitle")}</span>
                  <span className="px-1.5 py-0.5 rounded-full text-tiny font-bold bg-amber-500/15 text-gold-ink border border-amber-500/35 dark:bg-gold/15 dark:text-gold dark:border-gold/40">
                    {t("vipBadge")}
                  </span>
                </legend>

                <p className="text-label-g text-neutral-300 leading-snug mb-1">
                  {t("ambientSubtitle")}
                </p>

                <div className="flex flex-col gap-1.5 min-w-0">
                  {AMBIENT_SOUND_OPTIONS.map((sound) => {
                    const isSelected = ambientSoundType === sound.id;
                    const Icon = AMBIENT_ICONS[sound.id];
                    const isLocked = sound.id !== "none" && !isPremium;

                    return (
                      <button
                        key={sound.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => selectAmbientSound(sound.id)}
                        className={cn(
                          "w-full min-w-0 flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                          isSelected
                            ? "border-primary/55 bg-primary/10 dark:bg-primary/18 text-neutral-50 font-semibold"
                            : isLocked
                              ? "border-neutral-700/75 dark:border-white/10 bg-surface/60 dark:bg-white/4 text-neutral-300 hover:border-amber-500/45 dark:hover:border-gold/40 hover:bg-surface dark:hover:bg-white/6"
                              : "border-neutral-700/75 dark:border-white/10 bg-surface/60 dark:bg-white/4 text-neutral-200 hover:border-primary/40 hover:bg-surface dark:hover:bg-white/6",
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className={cn(
                              "p-1.5 rounded-lg shrink-0",
                              isSelected
                                ? "bg-primary text-on-primary"
                                : "bg-card dark:bg-white/6 text-neutral-300",
                            )}
                          >
                            <Icon size={14} aria-hidden="true" />
                          </span>
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-xs truncate font-medium">
                              {tWidget(`ambientSounds.${sound.id}`)}
                            </span>
                            <span
                              className={cn(
                                "text-label-g truncate",
                                isSelected
                                  ? "text-neutral-200"
                                  : "text-neutral-400",
                              )}
                            >
                              {t(`ambientDescriptions.${sound.id}`)}
                            </span>
                          </div>
                        </div>

                        {isLocked ? (
                          <Lock
                            size={13}
                            aria-hidden="true"
                            className="text-gold-ink dark:text-gold shrink-0"
                          />
                        ) : isSelected ? (
                          <div
                            aria-hidden="true"
                            className="size-2 rounded-full bg-primary dark:bg-primary-light shrink-0"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Controle de volume com <label htmlFor> e aria-valuetext */}
                {isPremium && ambientSoundType !== "none" && (
                  <div className="pt-2 border-t border-neutral-700/70 dark:border-white/10 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-neutral-200">
                      <label
                        htmlFor={volumeSliderId}
                        className="flex items-center gap-1.5 font-medium cursor-pointer"
                      >
                        <Sliders
                          size={12}
                          aria-hidden="true"
                          className="text-neutral-300"
                        />
                        <span>{t("ambientVolumeLabel")}</span>
                      </label>
                      <span className="font-mono text-xs font-semibold tabular-nums text-primary dark:text-primary-light">
                        {volumePercent}%
                      </span>
                    </div>
                    <input
                      id={volumeSliderId}
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={ambientVolume}
                      aria-valuetext={`${volumePercent}%`}
                      onChange={(e) =>
                        changeAmbientVolume(Number.parseFloat(e.target.value))
                      }
                      className="w-full h-1.5 bg-neutral-700/60 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    />
                  </div>
                )}

                {!isPremium && (
                  <div className="pt-2 border-t border-neutral-700/70 dark:border-white/10">
                    <button
                      type="button"
                      onClick={triggerUpgradeModal}
                      className={cn(
                        APP_ACTION_VIP,
                        "w-full justify-center py-2 rounded-xl",
                      )}
                    >
                      <Crown size={14} aria-hidden="true" />
                      <span>{t("unlockAmbientButton")}</span>
                    </button>
                  </div>
                )}
              </fieldset>
            </div>
          </div>,
          audioPopover.portalContainer,
        )}
    </div>
  );
}
