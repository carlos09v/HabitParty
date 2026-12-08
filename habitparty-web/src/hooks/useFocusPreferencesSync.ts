"use client";

import { useEffect, useRef } from "react";
import { updateUserFocusPreferencesAction } from "@/actions/userActions";
import { useFocusPreferencesStore } from "@/store/focusPreferencesStore";
import { useSoundPreferencesStore } from "@/store/soundPreferencesStore";
import { useUserStore } from "@/store/userStore";
import type {
  UpdateUserFocusPreferencesDTO,
  UserFocusPreferences,
  UserResponseDTO,
} from "@/types/user";

const SYNC_DEBOUNCE_MS = 900;

function readCombinedPreferencesPayload(): UpdateUserFocusPreferencesDTO {
  const focus = useFocusPreferencesStore.getState();
  const sound = useSoundPreferencesStore.getState();
  return {
    shortBreakMinutes: focus.shortBreakMinutes,
    longBreakMinutes: focus.longBreakMinutes,
    cyclesUntilLongBreak: focus.cyclesUntilLongBreak,
    autoStartBreak: focus.autoStartBreak,
    autoStartNextCycle: focus.autoStartNextCycle,
    pauseAmbientWithTimer: focus.pauseAmbientWithTimer,
    uiSoundsEnabled: sound.uiSoundsEnabled,
    timerSoundsEnabled: sound.timerSoundsEnabled,
    timerVolume: Math.round(sound.timerVolume * 100) / 100,
    timerSoundType: sound.timerSoundType,
    browserNotificationsEnabled: sound.browserNotificationsEnabled,
    ambientSoundType: sound.ambientSoundType,
    ambientVolume: Math.round(sound.ambientVolume * 100) / 100,
  };
}

function hydrateLocalStoresFromServer(prefs: UserFocusPreferences): void {
  useFocusPreferencesStore.getState().hydrateFromServer({
    shortBreakMinutes: prefs.shortBreakMinutes,
    longBreakMinutes: prefs.longBreakMinutes,
    cyclesUntilLongBreak: prefs.cyclesUntilLongBreak,
    autoStartBreak: prefs.autoStartBreak,
    autoStartNextCycle: prefs.autoStartNextCycle,
    pauseAmbientWithTimer: prefs.pauseAmbientWithTimer,
  });
  useSoundPreferencesStore.getState().hydrateFromServer({
    uiSoundsEnabled: prefs.uiSoundsEnabled,
    timerSoundsEnabled: prefs.timerSoundsEnabled,
    timerVolume: prefs.timerVolume,
    timerSoundType: prefs.timerSoundType,
    browserNotificationsEnabled: prefs.browserNotificationsEnabled,
    ambientSoundType: prefs.ambientSoundType,
    ambientVolume: prefs.ambientVolume,
  });
}

/**
 * Sincroniza bidirecionalmente as preferências de Pomodoro e Áudio entre o servidor (`User.focusPreferences`)
 * e as stores locais em `localStorage`, mantendo resposta instantânea offline e consistência cross-device.
 */
export function useFocusPreferencesSync(user: UserResponseDTO | null): void {
  const hydratedUserIdRef = useRef<string | null>(null);
  const isHydratingRef = useRef(false);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSyncSeqRef = useRef(0);

  const userId = user?.id ?? null;
  const serverPrefs = user?.focusPreferences ?? null;

  // 1. Hidrata stores locais uma vez por sessão de usuário quando o servidor traz preferências salvas
  useEffect(() => {
    if (!userId) {
      hydratedUserIdRef.current = null;
      lastSyncedJsonRef.current = null;
      return;
    }

    if (hydratedUserIdRef.current === userId) {
      return;
    }
    hydratedUserIdRef.current = userId;

    if (serverPrefs) {
      isHydratingRef.current = true;
      try {
        hydrateLocalStoresFromServer(serverPrefs);
      } finally {
        isHydratingRef.current = false;
      }
    }

    lastSyncedJsonRef.current = JSON.stringify(
      readCombinedPreferencesPayload(),
    );
  }, [userId, serverPrefs]);

  // 2. Assina alterações locais nas duas stores e persiste no servidor com debounce silencioso
  useEffect(() => {
    if (!userId) return;

    const flushSyncNow = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (isHydratingRef.current) return;
      if (useUserStore.getState().user?.id !== userId) return;

      const payload = readCombinedPreferencesPayload();
      const serialized = JSON.stringify(payload);
      if (serialized === lastSyncedJsonRef.current) {
        return;
      }
      lastSyncedJsonRef.current = serialized;
      const seq = ++latestSyncSeqRef.current;

      void updateUserFocusPreferencesAction(payload)
        .then((res) => {
          if (seq !== latestSyncSeqRef.current) return;
          if (res.success) {
            if (
              res.data?.focusPreferences &&
              useUserStore.getState().user?.id === userId
            ) {
              useUserStore.getState().updateUserPartial({
                focusPreferences: res.data.focusPreferences,
              });
            }
          } else {
            lastSyncedJsonRef.current = null;
          }
        })
        .catch(() => {
          // Falha transitória de rede mantém preferência local intacta; próximo ajuste ressincroniza
          if (seq === latestSyncSeqRef.current) {
            lastSyncedJsonRef.current = null;
          }
        });
    };

    const scheduleSync = () => {
      if (isHydratingRef.current) return;
      if (useUserStore.getState().user?.id !== userId) return;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(flushSyncNow, SYNC_DEBOUNCE_MS);
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        debounceTimerRef.current !== null
      ) {
        flushSyncNow();
      }
    };

    const handlePageHide = () => {
      if (debounceTimerRef.current !== null) {
        flushSyncNow();
      }
    };

    const unsubFocus = useFocusPreferencesStore.subscribe(scheduleSync);
    const unsubSound = useSoundPreferencesStore.subscribe(scheduleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      unsubFocus();
      unsubSound();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      if (debounceTimerRef.current !== null) {
        flushSyncNow();
      }
    };
  }, [userId]);
}
