import { Crown, Lock, Pause, Play, Sliders } from "lucide-react";
import { useTranslations } from "next-intl";
import { SettingToggleRow } from "@/components/settings/SettingToggleRow";
import { VolumeRangeSlider } from "@/components/settings/sound/VolumeRangeSlider";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { AMBIENT_SOUND_OPTIONS } from "@/constants/settings";
import type { AmbientSoundType } from "@/types/settings";
import { cn } from "@/utils/cn";

interface AmbientSoundSectionProps {
  isPremium: boolean;
  ambientSoundType: AmbientSoundType;
  ambientVolume: number;
  isAmbientPlaying: boolean;
  onSelectAmbientSound: (sound: AmbientSoundType) => void;
  onToggleAmbientPlayback: () => void;
  onChangeAmbientVolume: (volume: number) => void;
  onOpenUpgradeModal: () => void;
}

export function AmbientSoundSection({
  isPremium,
  ambientSoundType,
  ambientVolume,
  isAmbientPlaying,
  onSelectAmbientSound,
  onToggleAmbientPlayback,
  onChangeAmbientVolume,
  onOpenUpgradeModal,
}: AmbientSoundSectionProps) {
  const t = useTranslations("settings.soundNotifications");
  const ambientVolumePercent = Math.round(ambientVolume * 100);

  return (
    <div className="flex flex-col gap-5">
      <SettingToggleRow
        stackOnMobile
        icon={<Crown size={18} aria-hidden="true" />}
        iconWrapperClassName="bg-amber-500/12 text-gold-ink dark:bg-gold/12 dark:text-gold border-amber-500/35 dark:border-gold/30"
        title={
          <>
            <span>{t("ambientTitle")}</span>
            <span className="text-label-g font-semibold px-2 py-0.5 rounded bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/35">
              {t("vipBadge")}
            </span>
          </>
        }
        description={t("ambientDesc")}
        rightControl={
          !isPremium ? (
            <button
              type="button"
              onClick={onOpenUpgradeModal}
              className={cn(APP_ACTION_VIP, "shrink-0")}
            >
              {t("unlockVip")}
            </button>
          ) : ambientSoundType !== "none" ? (
            <button
              type="button"
              onClick={onToggleAmbientPlayback}
              aria-pressed={isAmbientPlaying}
              className={cn(
                APP_ACTION_SECONDARY,
                "shrink-0",
                isAmbientPlaying &&
                  "border-primary/45 bg-primary/12 text-primary dark:border-primary-light/45 dark:bg-primary/20 dark:text-primary-light",
              )}
            >
              {isAmbientPlaying ? (
                <>
                  <Pause size={13} aria-hidden="true" />
                  <span>{t("ambientStopPreview")}</span>
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>{t("ambientPlayPreview")}</span>
                </>
              )}
            </button>
          ) : null
        }
      />

      {/* SELEÇÃO E CONTROLE DE VOLUME DO AMBIENTE */}
      <div className="@container rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] p-4 flex flex-col gap-4">
        <div className="grid grid-cols-1 @lg:grid-cols-2 @3xl:grid-cols-3 gap-2.5">
          {AMBIENT_SOUND_OPTIONS.map((sound) => {
            const isSelected = ambientSoundType === sound.id;
            const isPlaying = isAmbientPlaying && isSelected;
            const Icon = sound.icon;
            const isLocked = sound.id !== "none" && !isPremium;

            return (
              <button
                key={sound.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectAmbientSound(sound.id)}
                className={cn(
                  "p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected
                    ? "bg-primary/[0.08] dark:bg-primary/18 border-primary dark:border-primary-light/60 text-neutral-50 font-semibold"
                    : isLocked
                      ? "bg-surface/40 border-neutral-700/75 hover:border-neutral-500 dark:bg-white/[0.02] dark:border-white/[0.08] dark:hover:border-white/25 text-neutral-300"
                      : "bg-surface/55 border-neutral-700/75 hover:border-neutral-500 dark:bg-white/[0.025] dark:border-white/[0.09] dark:hover:border-white/25 text-neutral-200",
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "p-1.5 rounded-lg shrink-0 border",
                      isSelected
                        ? "bg-primary border-primary text-on-primary"
                        : "bg-surface border-neutral-700/70 dark:border-white/10 text-neutral-300",
                    )}
                  >
                    <Icon size={14} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs truncate">
                      {t(`ambientSounds.${sound.id}.label`)}
                    </span>
                    <span
                      className={cn(
                        "text-label-g truncate font-normal",
                        isLocked ? "text-neutral-300" : "text-neutral-400",
                      )}
                    >
                      {t(`ambientSounds.${sound.id}.description`)}
                    </span>
                  </div>
                </div>

                {isLocked ? (
                  <>
                    <Lock
                      size={13}
                      className="text-gold-ink dark:text-gold shrink-0"
                      aria-hidden="true"
                    />
                    <span className="sr-only">{t("vipLockedAria")}</span>
                  </>
                ) : isPlaying ? (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-primary dark:bg-primary-light motion-safe:animate-pulse shrink-0"
                  />
                ) : isSelected ? (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-primary dark:bg-primary-light shrink-0"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {isPremium && (
          <div className="pt-3 border-t border-neutral-700/70 dark:border-white/[0.08] flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
              <span className="flex items-center gap-1.5 font-semibold">
                <Sliders
                  size={13}
                  className="text-neutral-300"
                  aria-hidden="true"
                />
                {t("ambientVolumeTitle")}
              </span>
              <span className="font-mono font-semibold text-primary dark:text-primary-light tabular-nums">
                {ambientVolumePercent}%
              </span>
            </div>
            <VolumeRangeSlider
              value={ambientVolume}
              onChange={onChangeAmbientVolume}
              ariaLabel={t("ambientVolumeAria")}
              trackClassName="bg-neutral-700/75 dark:bg-white/15"
            />
          </div>
        )}
      </div>
    </div>
  );
}
