import { clearAlertedNotificationsCache } from "@/components/layout/SidebarNotificationsPopover";
import { resetMidnightRolloverCache } from "@/hooks/useMidnightRollover";
import { useDashboardFilterStore } from "@/store/dashboardFilterStore";
import { useFocusPreferencesStore } from "@/store/focusPreferencesStore";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useSoundPreferencesStore } from "@/store/soundPreferencesStore";
import { useUserStore } from "@/store/userStore";
import { useWelcomeCardsStore } from "@/store/welcomeCardsStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type { UserResponseDTO } from "@/types/user";
import {
  BOARD_LAYOUT_MAP_COOKIE_NAME,
  VIEW_MODE_MAP_COOKIE_NAME,
} from "@/utils/boardPreferences";
import { VISIBLE_COLUMNS_MAP_COOKIE_NAME } from "@/utils/columnVisibility";
import { discardPendingFocusStorage } from "@/utils/focusTimerBrowser";

const STREAK_TRACKER_STORAGE_PREFIX = "habitparty_streak_tracker_";
const COOKIE_CONSENT_STORAGE_KEY = "habitparty_cookie_consent";
const TZ_MISMATCH_STORAGE_PREFIX = "hp_tz_mismatch_dismissed:";
const NAV_TRAIL_SESSION_KEY = "hp_nav_trail";
const LEGACY_VISIBLE_COLS_COOKIE_PREFIX = "hp_visible_cols_";

export type ClientAccountCleanupMode =
  | {
      kind: "signout";
    }
  | {
      kind: "delete";
    }
  | {
      kind: "reset";
      resetUser: UserResponseDTO;
      resetWorkspacesAndFocus: boolean;
    };

function clearAccountStorageKeys(preserveCookieConsent: boolean): void {
  if (typeof window === "undefined") return;

  try {
    const localKeysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (preserveCookieConsent && key === COOKIE_CONSENT_STORAGE_KEY) {
        continue;
      }
      if (
        key.startsWith("habitparty") ||
        key.startsWith(TZ_MISMATCH_STORAGE_PREFIX)
      ) {
        localKeysToRemove.push(key);
      }
    }
    for (const key of localKeysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignora ambientes sem acesso ao localStorage
  }

  try {
    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const key = window.sessionStorage.key(i);
      if (!key) continue;
      if (key.startsWith("habitparty") || key === NAV_TRAIL_SESSION_KEY) {
        sessionKeysToRemove.push(key);
      }
    }
    for (const key of sessionKeysToRemove) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignora ambientes sem acesso ao sessionStorage
  }

  try {
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookies de layout/preferências visuais ao encerrar sessão/excluir conta
    document.cookie = `${VISIBLE_COLUMNS_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookie de modo de visualização ao encerrar sessão/excluir conta
    document.cookie = `${VIEW_MODE_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookie de layout do quadro ao encerrar sessão/excluir conta
    document.cookie = `${BOARD_LAYOUT_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    for (const part of document.cookie.split(";")) {
      const name = part.trim().split("=")[0];
      if (name?.startsWith(LEGACY_VISIBLE_COLS_COOKIE_PREFIX)) {
        // biome-ignore lint/suspicious/noDocumentCookie: Limpeza de eventuais cookies legados por workspace
        document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
      }
    }
  } catch {
    // Ignora ambientes restritos
  }
}

/**
 * Limpa stores cliente, caches em módulo, cookies de layout e entradas de Web Storage
 * ao encerrar sessão (`signout`), redefinir (`reset`) ou excluir (`delete`) a conta.
 */
export function clearClientAccountState(mode: ClientAccountCleanupMode): void {
  useOptimisticDashboardStore.getState().clear();
  useDashboardFilterStore.getState().resetAll();

  if (mode.kind === "signout" || mode.kind === "delete") {
    discardPendingFocusStorage();
    clearAlertedNotificationsCache();
    resetMidnightRolloverCache();

    useUserStore.getState().clearUserSession();
    useWorkspaceStore.getState().resetSessionState();
    useFocusTimerStore.getState().resetTarget();
    useFocusTimerStore.setState({ sessionNotes: "" });
    useFocusPreferencesStore.getState().resetDefaults();
    useSoundPreferencesStore.setState({
      uiSoundsEnabled: true,
      timerSoundsEnabled: true,
      timerVolume: 0.8,
      timerSoundType: "zen",
      browserNotificationsEnabled: false,
      ambientSoundType: "none",
      ambientVolume: 0.5,
      isAmbientPlaying: false,
    });
    useWelcomeCardsStore.getState().showAllCards();

    try {
      useFocusTimerStore.persist.clearStorage();
      useFocusPreferencesStore.persist.clearStorage();
      useSoundPreferencesStore.persist.clearStorage();
      useWelcomeCardsStore.persist.clearStorage();
    } catch {
      // Ignora caso persistência não esteja disponível
    }

    clearAccountStorageKeys(mode.kind === "signout");
    return;
  }

  const userStore = useUserStore.getState();
  userStore.setUser(mode.resetUser);
  userStore.setLastStreakSecuredDate(null);
  userStore.resetAchievementSession();
  if (!mode.resetWorkspacesAndFocus) {
    userStore.triggerAchievementCheck();
  }

  try {
    if (mode.resetUser.id) {
      localStorage.removeItem(
        `${STREAK_TRACKER_STORAGE_PREFIX}${mode.resetUser.id}`,
      );
    }
  } catch {
    // Ignora ambientes sem acesso ao localStorage
  }

  if (mode.resetWorkspacesAndFocus) {
    discardPendingFocusStorage();
    useWorkspaceStore.getState().resetSessionState();
    useFocusTimerStore.getState().resetTarget();
    useFocusTimerStore.setState({ sessionNotes: "" });
  }
}
