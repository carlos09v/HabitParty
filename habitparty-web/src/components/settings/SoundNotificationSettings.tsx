"use client";

import { Bell, MousePointerClick, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { SettingToggleRow } from "@/components/settings/SettingToggleRow";
import { AmbientSoundSection } from "@/components/settings/sound/AmbientSoundSection";
import { PomodoroAlarmSection } from "@/components/settings/sound/PomodoroAlarmSection";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Switch } from "@/components/ui/Switch";
import { useFocusAudioControls } from "@/hooks/useFocusAudioControls";
import { useUIStore } from "@/store/uiStore";
import { soundEffects } from "@/utils/soundEffects";

interface SoundNotificationSettingsProps {
  initialIsPremium?: boolean;
}

export function SoundNotificationSettings({
  initialIsPremium = false,
}: SoundNotificationSettingsProps = {}) {
  const t = useTranslations("settings.soundNotifications");
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  const {
    mounted,
    isPremium,
    uiSoundsEnabled,
    timerSoundsEnabled,
    timerVolume,
    timerSoundType,
    browserNotificationsEnabled,
    notificationPermission,
    ambientSoundType,
    ambientVolume,
    isAmbientPlaying,
    toggleUiSounds,
    toggleTimerSounds,
    setTimerVolume,
    setTimerSoundType,
    toggleBrowserNotifications,
    selectAmbientSound,
    toggleAmbientPlayback,
    changeAmbientVolume,
  } = useFocusAudioControls({
    initialIsPremium,
    onRequirePremiumUpgrade: openUpgradeModal,
  });

  if (!mounted) {
    return (
      <div
        className="motion-safe:animate-pulse flex flex-col gap-6"
        aria-busy="true"
      >
        <div className="app-card h-16 rounded-xl" />
        <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />
        <div className="app-card h-24 rounded-xl" />
        <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />
        <div className="flex flex-col gap-4">
          <div className="app-card h-14 rounded-xl" />
          <div className="app-card h-56 rounded-xl" />
        </div>
        <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />
        <div className="flex flex-col gap-4">
          <div className="app-card h-14 rounded-xl" />
          <div className="app-card h-44 rounded-xl" />
        </div>
      </div>
    );
  }

  const isNotificationActive =
    browserNotificationsEnabled && notificationPermission === "granted";

  return (
    <div className="flex flex-col gap-6">
      {/* BLOCO 1: NOTIFICAÇÕES DO NAVEGADOR */}
      <SettingToggleRow
        icon={<Bell size={18} aria-hidden="true" />}
        iconWrapperClassName="bg-surface text-neutral-300 border-neutral-700/75 dark:bg-white/[0.05] dark:border-white/10"
        title={t("browserTitle")}
        description={t("browserDesc")}
        statusBadge={{
          label:
            notificationPermission === "denied"
              ? t("browserDenied")
              : isNotificationActive
                ? t("statusActive")
                : t("statusInactive"),
          className: isNotificationActive
            ? "bg-emerald-500/15 text-success-300 dark:text-emerald-400 border-emerald-500/30"
            : notificationPermission === "denied"
              ? "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30"
              : "bg-surface text-neutral-400 border-neutral-700 dark:bg-white/5 dark:border-white/10",
        }}
        rightControl={
          <Switch
            checked={isNotificationActive}
            onCheckedChange={toggleBrowserNotifications}
            aria-label={t("browserAria")}
          />
        }
        footer={
          notificationPermission === "denied" ? (
            <p className="text-xs text-danger-500 dark:text-rose-400 pl-0 sm:pl-12">
              {t("browserDeniedHelp")}
            </p>
          ) : undefined
        }
      />

      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />

      {/* BLOCO 2: SONS DE CLIQUE E GAMIFICAÇÃO */}
      <SettingToggleRow
        icon={<MousePointerClick size={18} aria-hidden="true" />}
        iconWrapperClassName="bg-surface text-neutral-300 border-neutral-700/75 dark:bg-white/[0.05] dark:border-white/10"
        title={t("uiSoundsTitle")}
        description={t("uiSoundsDesc")}
        statusBadge={{
          label: uiSoundsEnabled ? t("statusActive") : t("statusMuted"),
          className: uiSoundsEnabled
            ? "bg-amber-500/12 text-gold-ink dark:bg-gold/12 dark:text-gold border-amber-500/35 dark:border-gold/30"
            : "bg-surface text-neutral-400 border-neutral-700 dark:bg-white/5 dark:border-white/10",
        }}
        rightControl={
          <Switch
            checked={uiSoundsEnabled}
            onCheckedChange={toggleUiSounds}
            aria-label={t("uiSoundsAria")}
          />
        }
        footer={
          <div className="pl-0 sm:pl-12 pt-1">
            <button
              type="button"
              disabled={!uiSoundsEnabled}
              onClick={() =>
                soundEffects.playAchievementUnlockSound("LEGENDARY")
              }
              className={APP_ACTION_SECONDARY}
            >
              <Volume2
                size={13}
                className="text-neutral-300 shrink-0"
                aria-hidden="true"
              />
              <span>{t("testAchievementSound")}</span>
            </button>
          </div>
        }
      />

      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />

      {/* BLOCO 3: ALARMES E VOLUME DO POMODORO */}
      <PomodoroAlarmSection
        timerSoundsEnabled={timerSoundsEnabled}
        timerVolume={timerVolume}
        timerSoundType={timerSoundType}
        onToggleTimerSounds={toggleTimerSounds}
        onChangeTimerVolume={setTimerVolume}
        onChangeTimerSoundType={setTimerSoundType}
      />

      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />

      {/* BLOCO 4: SONS DE AMBIENTE PROCEDURAIS (RECURSO VIP) */}
      <AmbientSoundSection
        isPremium={isPremium}
        ambientSoundType={ambientSoundType}
        ambientVolume={ambientVolume}
        isAmbientPlaying={isAmbientPlaying}
        onSelectAmbientSound={selectAmbientSound}
        onToggleAmbientPlayback={toggleAmbientPlayback}
        onChangeAmbientVolume={changeAmbientVolume}
        onOpenUpgradeModal={openUpgradeModal}
      />
    </div>
  );
}
