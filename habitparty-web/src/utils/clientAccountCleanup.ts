import { resetResendVerificationCooldown } from "@/components/auth/ResendVerificationButton";
import { clearPendingErrorRetryRoutes } from "@/components/ui/TransientErrorCacheGuard";
import { DEFAULT_UI_STYLE, UI_STYLE_COOKIE_NAME } from "@/constants/uiStyle";
import { resetMidnightRolloverCache } from "@/hooks/useMidnightRollover";
import { clearNotificationsClientState } from "@/hooks/useSidebarNotifications";
import { useDashboardFilterStore } from "@/store/dashboardFilterStore";
import { useFocusPreferencesStore } from "@/store/focusPreferencesStore";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useSoundPreferencesStore } from "@/store/soundPreferencesStore";
import { applyUiStyleToDocument, useUIStore } from "@/store/uiStore";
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
import {
  clearPendingPlanIntent,
  PENDING_PLAN_INTENT_KEY,
} from "@/utils/pendingPlanIntent";

const STREAK_TRACKER_STORAGE_PREFIX = "habitparty_streak_tracker_";
const COOKIE_CONSENT_STORAGE_KEY = "habitparty_cookie_consent";
export const LAST_USER_ID_STORAGE_KEY = "habitparty_last_user_id";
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
      kind: "account-switch";
      /** Preserva `useUserStore` e `useWorkspaceStore` quando chamado dentro do `StoreInitializer` durante a própria hidratação. */
      preserveActiveSessionStores?: boolean;
    }
  | {
      kind: "reset";
      resetUser: UserResponseDTO;
      resetWorkspacesAndFocus: boolean;
    };

function clearAccountStorageKeys(options: {
  preserveCookieConsent: boolean;
  preservePendingPlanIntent?: boolean;
  preserveLastUserId?: boolean;
}): void {
  const {
    preserveCookieConsent,
    preservePendingPlanIntent = false,
    preserveLastUserId = false,
  } = options;
  if (typeof window === "undefined") return;

  try {
    const localKeysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (preserveCookieConsent && key === COOKIE_CONSENT_STORAGE_KEY) {
        continue;
      }
      if (preserveLastUserId && key === LAST_USER_ID_STORAGE_KEY) {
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
      if (preservePendingPlanIntent && key === PENDING_PLAN_INTENT_KEY) {
        continue;
      }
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

  if (!preservePendingPlanIntent) {
    clearPendingPlanIntent();
  }

  try {
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookies de layout/preferências visuais ao encerrar sessão/excluir conta
    document.cookie = `${VISIBLE_COLUMNS_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookie de modo de visualização ao encerrar sessão/excluir conta
    document.cookie = `${VIEW_MODE_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookie de layout do quadro ao encerrar sessão/excluir conta
    document.cookie = `${BOARD_LAYOUT_MAP_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    // biome-ignore lint/suspicious/noDocumentCookie: Expira cookie de estilo visual ao encerrar sessão/excluir/trocar conta
    document.cookie = `${UI_STYLE_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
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

  if (
    mode.kind === "signout" ||
    mode.kind === "delete" ||
    mode.kind === "account-switch"
  ) {
    discardPendingFocusStorage();
    clearNotificationsClientState();
    resetMidnightRolloverCache();
    resetResendVerificationCooldown();
    clearPendingErrorRetryRoutes();

    if (mode.kind !== "account-switch" || !mode.preserveActiveSessionStores) {
      useUserStore.getState().clearUserSession();
      useWorkspaceStore.getState().resetSessionState();
    }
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
    useUIStore.setState({
      uiStyle: DEFAULT_UI_STYLE,
      appearanceCacheStaleAt: null,
    });
    applyUiStyleToDocument(DEFAULT_UI_STYLE, {
      persistCookie: false,
      allowCustomThemes: useUIStore.getState().allowCustomThemes,
    });

    try {
      useFocusTimerStore.persist.clearStorage();
      useFocusPreferencesStore.persist.clearStorage();
      useSoundPreferencesStore.persist.clearStorage();
      useWelcomeCardsStore.persist.clearStorage();
    } catch {
      // Ignora caso persistência não esteja disponível
    }

    clearAccountStorageKeys({
      preserveCookieConsent: mode.kind !== "delete",
      preservePendingPlanIntent: mode.kind === "account-switch",
      preserveLastUserId: mode.kind === "account-switch",
    });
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

/**
 * Reconcilia o identificador da última conta autenticada no navegador e limpa resíduos
 * cliente caso detecte troca de conta sem logout explícito (ou quando `forceReset` é true).
 */
export function reconcileClientAccountUser(
  userId: string | null | undefined,
  options?: {
    preserveActiveSessionStores?: boolean;
    forceReset?: boolean;
  },
): void {
  if (typeof window === "undefined") return;
  try {
    const previousUserId = window.localStorage.getItem(
      LAST_USER_ID_STORAGE_KEY,
    );
    const switchedUser =
      Boolean(previousUserId) && Boolean(userId) && previousUserId !== userId;
    if (options?.forceReset || switchedUser) {
      clearClientAccountState({
        kind: "account-switch",
        preserveActiveSessionStores: options?.preserveActiveSessionStores,
      });
    }
    if (userId) {
      window.localStorage.setItem(LAST_USER_ID_STORAGE_KEY, userId);
    }
  } catch {
    if (options?.forceReset) {
      clearClientAccountState({
        kind: "account-switch",
        preserveActiveSessionStores: options?.preserveActiveSessionStores,
      });
    }
  }
}
