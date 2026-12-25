import { Bell, Check, Play, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SettingToggleRow } from "@/components/settings/SettingToggleRow";
import { VolumeRangeSlider } from "@/components/settings/sound/VolumeRangeSlider";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Switch } from "@/components/ui/Switch";
import { ALARM_TONE_IDS, type TimerSoundType } from "@/types/settings";
import { cn } from "@/utils/cn";
import { soundEffects } from "@/utils/soundEffects";

interface PomodoroAlarmSectionProps {
  timerSoundsEnabled: boolean;
  timerVolume: number;
  timerSoundType: TimerSoundType;
  onToggleTimerSounds: (enabled: boolean) => void;
  onChangeTimerVolume: (volume: number) => void;
  onChangeTimerSoundType: (tone: TimerSoundType) => void;
}

export function PomodoroAlarmSection({
  timerSoundsEnabled,
  timerVolume,
  timerSoundType,
  onToggleTimerSounds,
  onChangeTimerVolume,
  onChangeTimerSoundType,
}: PomodoroAlarmSectionProps) {
  const t = useTranslations("settings.soundNotifications");
  const timerVolumePercent = Math.round(timerVolume * 100);

  const playAlarmPreview = (tone: TimerSoundType) => {
    if (timerVolume <= 0) {
      toast.info(t("volumeZeroWarning"));
      return;
    }
    soundEffects.playTimerStartSound(tone, timerVolume);
  };

  return (
    <div className="flex flex-col gap-5">
      <SettingToggleRow
        icon={<Bell size={18} aria-hidden="true" />}
        iconWrapperClassName="bg-surface text-neutral-300 border-neutral-700/75 dark:bg-white/[0.05] dark:border-white/10"
        title={t("pomodoroTitle")}
        description={t("pomodoroDesc")}
        statusBadge={{
          label: timerSoundsEnabled ? t("statusActive") : t("statusSilent"),
          className: timerSoundsEnabled
            ? "bg-primary/12 text-primary dark:bg-primary/20 dark:text-primary-light border-primary/30 dark:border-primary-light/30"
            : "bg-surface text-neutral-400 border-neutral-700 dark:bg-white/5 dark:border-white/10",
        }}
        rightControl={
          <Switch
            checked={timerSoundsEnabled}
            onCheckedChange={onToggleTimerSounds}
            aria-label={t("pomodoroAria")}
          />
        }
      />

      {/* CONTROLE DE VOLUME & TESTE DO POMODORO */}
      <div
        inert={!timerSoundsEnabled || undefined}
        aria-disabled={!timerSoundsEnabled || undefined}
        className={cn(
          "rounded-xl border border-neutral-700/75 dark:border-white/[0.09] p-4 flex flex-col gap-4 transition-colors",
          !timerSoundsEnabled
            ? "bg-surface/30 dark:bg-white/[0.015] pointer-events-none"
            : "bg-surface/55 dark:bg-white/[0.025]",
        )}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {timerVolume === 0 ? (
              <VolumeX
                size={18}
                className="text-neutral-400"
                aria-hidden="true"
              />
            ) : (
              <Volume2
                size={18}
                className="text-primary dark:text-primary-light"
                aria-hidden="true"
              />
            )}
            <span className="text-body-s font-bold text-neutral-200">
              {t("alarmVolume")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-primary dark:text-primary-light px-2 py-0.5 bg-primary/12 dark:bg-primary/20 rounded border border-primary/30 dark:border-primary-light/30 tabular-nums">
              {timerVolumePercent}%
            </span>
            <button
              type="button"
              disabled={!timerSoundsEnabled}
              onClick={() => playAlarmPreview(timerSoundType)}
              className={APP_ACTION_SECONDARY}
            >
              <Play size={13} aria-hidden="true" />
              <span>{t("testBtn")}</span>
            </button>
          </div>
        </div>

        <VolumeRangeSlider
          value={timerVolume}
          onChange={onChangeTimerVolume}
          ariaLabel={t("volumeAria")}
          disabled={!timerSoundsEnabled}
          trackClassName="bg-neutral-700/75 dark:bg-white/15"
        />

        {/* ESTILO DO SOM (TODOS OS 4 TONS: ZEN, ARCADE, DIGITAL, HARP) */}
        <div className="flex flex-col gap-2 pt-2 border-t border-neutral-700/70 dark:border-white/[0.08]">
          <span className="text-xs font-semibold text-neutral-300">
            {t("toneLabel")}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ALARM_TONE_IDS.map((toneId) => {
              const isSelected = timerSoundType === toneId;

              return (
                <button
                  key={toneId}
                  type="button"
                  disabled={!timerSoundsEnabled}
                  aria-pressed={isSelected}
                  onClick={() => {
                    onChangeTimerSoundType(toneId);
                    playAlarmPreview(toneId);
                  }}
                  className={cn(
                    "p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed",
                    isSelected
                      ? "bg-primary/[0.08] dark:bg-primary/18 border-primary dark:border-primary-light/60 text-neutral-50"
                      : "bg-surface/55 border-neutral-700/75 hover:border-neutral-500 dark:bg-white/[0.025] dark:border-white/[0.09] dark:hover:border-white/25 text-neutral-300",
                  )}
                >
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-neutral-100">
                      {t(`tones.${toneId}.label`)}
                    </span>
                    <span className="text-label-g text-neutral-400">
                      {t(`tones.${toneId}.description`)}
                    </span>
                  </div>
                  {isSelected && (
                    <Check
                      size={16}
                      className="text-primary dark:text-primary-light shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
