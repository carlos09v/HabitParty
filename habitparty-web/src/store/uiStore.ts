import { create } from "zustand";
import { updateUserExperienceModeAction } from "@/actions/userActions";
import {
  DARK_THEME_ID,
  DEFAULT_THEME_ID,
  getThemePolarity,
  isValidThemeId,
  LIGHT_THEME_ID,
  resolveAllowedTheme,
  resolveAllowedThemeForPolarity,
  toDefaultPolarityTheme,
} from "@/constants/themes";
import {
  DEFAULT_UI_STYLE,
  parseUiStyleValue,
  resolveUiStyle,
  toUiStyleAttribute,
  UI_STYLE_COOKIE_NAME,
} from "@/constants/uiStyle";
import { useUserStore } from "@/store/userStore";
import type { PlanType } from "@/types/payment";
import type {
  DateFormat,
  ExperienceMode,
  ThemeMode,
  ThemePolarity,
  TimeFormat,
  UiStyle,
} from "@/types/ui";
import { detectBrowserDateFormat, detectBrowserTimeFormat } from "@/utils/date";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const APPEARANCE_CACHE_STALE_WINDOW_MS = 190_000;
let latestThemeSyncSeq = 0;
let latestUiStyleSyncSeq = 0;

export function setClientCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  // biome-ignore lint/suspicious/noDocumentCookie: Preferências puramente visuais persistidas localmente sem Server Action roundtrip
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

export function getThemePreferenceCookies(): {
  theme: ThemeMode | null;
  sitePolarity: ThemePolarity | null;
  lastDarkTheme: ThemeMode | null;
  lastLightTheme: ThemeMode | null;
  uiStyle: UiStyle | null;
} {
  if (typeof document === "undefined" || !document.cookie) {
    return {
      theme: null,
      sitePolarity: null,
      lastDarkTheme: null,
      lastLightTheme: null,
      uiStyle: null,
    };
  }

  let rawTheme: string | null = null;
  let rawSitePolarity: string | null = null;
  let rawLastDark: string | null = null;
  let rawLastLight: string | null = null;
  let rawUiStyle: string | null = null;

  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = trimmed.slice(0, eqIndex);
    if (
      key !== "theme" &&
      key !== "sitePolarity" &&
      key !== "lastDarkTheme" &&
      key !== "lastLightTheme" &&
      key !== UI_STYLE_COOKIE_NAME
    ) {
      continue;
    }

    const rawValue = trimmed.slice(eqIndex + 1);
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      decoded = rawValue;
    }

    if (key === "theme") rawTheme = decoded;
    else if (key === "sitePolarity") rawSitePolarity = decoded;
    else if (key === "lastDarkTheme") rawLastDark = decoded;
    else if (key === "lastLightTheme") rawLastLight = decoded;
    else rawUiStyle = decoded;
  }

  const theme = isValidThemeId(rawTheme) ? rawTheme : null;
  const sitePolarity: ThemePolarity | null =
    rawSitePolarity === "light" || rawSitePolarity === "dark"
      ? rawSitePolarity
      : null;
  const lastDarkTheme =
    isValidThemeId(rawLastDark) && getThemePolarity(rawLastDark) === "dark"
      ? rawLastDark
      : null;
  const lastLightTheme =
    isValidThemeId(rawLastLight) && getThemePolarity(rawLastLight) === "light"
      ? rawLastLight
      : null;
  const uiStyle = parseUiStyleValue(rawUiStyle);

  return { theme, sitePolarity, lastDarkTheme, lastLightTheme, uiStyle };
}

export function applyUiStyleToDocument(
  uiStyle: UiStyle,
  options?: {
    persistCookie?: boolean;
    allowCustomThemes?: boolean;
  },
) {
  const allowCustomThemes = options?.allowCustomThemes ?? true;
  const effectiveStyle = allowCustomThemes
    ? resolveUiStyle(uiStyle)
    : DEFAULT_UI_STYLE;
  const attr = toUiStyleAttribute(effectiveStyle);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    if (root.getAttribute("data-ui-style") !== attr) {
      root.setAttribute("data-ui-style", attr);
    }
  }

  if (!allowCustomThemes) {
    return;
  }

  if (options?.persistCookie !== false) {
    setClientCookie(UI_STYLE_COOKIE_NAME, attr);
  }
}

export function applyThemeToDocument(
  theme: ThemeMode,
  options?: {
    persistCookie?: boolean;
    updateLastPolarityCookie?: boolean;
    allowCustomThemes?: boolean;
  },
) {
  const allowCustomThemes = options?.allowCustomThemes ?? true;
  const effectiveTheme = allowCustomThemes
    ? theme
    : toDefaultPolarityTheme(theme);
  const polarity = getThemePolarity(effectiveTheme);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    const oppositePolarity = polarity === "light" ? "dark" : "light";
    if (root.classList.contains(oppositePolarity)) {
      root.classList.remove(oppositePolarity);
    }
    if (!root.classList.contains(polarity)) {
      root.classList.add(polarity);
    }
    if (root.getAttribute("data-theme") !== effectiveTheme) {
      root.setAttribute("data-theme", effectiveTheme);
    }
  }

  if (!allowCustomThemes) {
    if (options?.persistCookie !== false) {
      setClientCookie("sitePolarity", polarity);
    }
    return;
  }

  if (options?.persistCookie !== false) {
    setClientCookie("theme", effectiveTheme);
    setClientCookie("sitePolarity", polarity);
  }
  if (options?.updateLastPolarityCookie !== false) {
    setClientCookie(
      polarity === "light" ? "lastLightTheme" : "lastDarkTheme",
      effectiveTheme,
    );
  }
}

async function syncThemeToBackend(theme: ThemeMode, seq: number) {
  try {
    const res = await fetch("/api/users/theme", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme }),
      keepalive: true,
    });

    if (res.status === 401) {
      const { redirectToSessionExpiredSignIn } = await import(
        "@/utils/authRedirect"
      );
      redirectToSessionExpiredSignIn();
      return;
    }

    if (res.ok) {
      useUIStore.getState().markAppearanceCacheStale();
      return;
    }

    if (!res.ok && (res.status === 400 || res.status === 403)) {
      if (seq !== latestThemeSyncSeq) return;
      if (!useUIStore.getState().allowCustomThemes) return;
      const userState = useUserStore.getState();
      // Em 403 o plano Premium expirou no servidor — força downgrade local para evitar estado preso no tema VIP
      const effectivePremium =
        res.status === 403 ? false : userState.is_Premium;
      const safeTheme = resolveAllowedTheme(theme, effectivePremium);
      if (res.status === 403 && userState.is_Premium) {
        userState.updateUserPartial({ isPremium: false });
      }
      if (safeTheme !== theme) {
        const safePolarity = getThemePolarity(safeTheme);
        applyThemeToDocument(safeTheme, {
          persistCookie: true,
          updateLastPolarityCookie: true,
          allowCustomThemes: true,
        });
        useUIStore.setState((prev) => ({
          theme: safeTheme,
          lastDarkTheme:
            safePolarity === "dark" ? safeTheme : prev.lastDarkTheme,
          lastLightTheme:
            safePolarity === "light" ? safeTheme : prev.lastLightTheme,
          hydrated: true,
        }));
        userState.updateUserPartial({
          theme: safeTheme,
          ...(res.status === 403 ? { isPremium: false } : {}),
        });
      }
    }
  } catch {
    // Falha transitória de rede não reverte a preferência visual imediata em cookie
  }
}

function scheduleBackgroundThemeSync(theme: ThemeMode) {
  const userState = useUserStore.getState();
  if (!userState.user) return;
  userState.updateUserPartial({ theme });
  latestThemeSyncSeq += 1;
  void syncThemeToBackend(theme, latestThemeSyncSeq);
}

/**
 * Observação: o idioma NÃO vive neste store. A fonte de verdade é o
 * `useLocale()` do next-intl; a troca é feita por `useLocaleSwitcher`
 * (ver `hooks/useLocaleSwitcher.ts` e `store/localeSwitchStore.ts`).
 */
export interface UIState {
  hydrated: boolean;
  allowCustomThemes: boolean;
  theme: ThemeMode;
  lastDarkTheme: ThemeMode;
  lastLightTheme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  hydrateThemeState: (
    theme: ThemeMode,
    lastDarkTheme?: ThemeMode,
    lastLightTheme?: ThemeMode,
    allowCustomThemes?: boolean,
  ) => void;
  uiStyle: UiStyle;
  hydrateUiStyleState: (uiStyle: UiStyle, allowCustomThemes?: boolean) => void;
  setUiStyle: (
    uiStyle: UiStyle,
  ) => Promise<{ success: boolean; error?: string }>;
  experienceMode: ExperienceMode;
  setExperienceMode: (
    mode: ExperienceMode,
  ) => Promise<{ success: boolean; error?: string }>;
  dateFormat: DateFormat;
  setDateFormat: (format: DateFormat) => void;
  timeFormat: TimeFormat;
  setTimeFormat: (format: TimeFormat) => void;
  isUpgradeModalOpen: boolean;
  preferredUpgradePlan: PlanType | null;
  appearanceCacheStaleAt: number | null;
  markAppearanceCacheStale: () => void;
  consumeAppearanceCacheStale: () => boolean;
  openUpgradeModal: () => void;
  openUpgradeModalWithPlan: (preferredPlan: PlanType) => void;
  closeUpgradeModal: () => void;
}

export const useUIStore = create<UIState>()((set, get) => ({
  hydrated: false,
  allowCustomThemes: true,
  theme: DEFAULT_THEME_ID,
  lastDarkTheme: DARK_THEME_ID,
  lastLightTheme: LIGHT_THEME_ID,
  hydrateThemeState: (
    theme,
    lastDarkTheme,
    lastLightTheme,
    allowCustomThemes,
  ) => {
    const current = get();
    const resolvedAllowCustom = allowCustomThemes ?? current.allowCustomThemes;
    const effectiveTheme = resolvedAllowCustom
      ? theme
      : toDefaultPolarityTheme(theme);

    if (!resolvedAllowCustom) {
      set({
        theme: effectiveTheme,
        allowCustomThemes: false,
        hydrated: true,
      });
      return;
    }

    const polarity = getThemePolarity(effectiveTheme);
    const nextLastDark: ThemeMode =
      lastDarkTheme && getThemePolarity(lastDarkTheme) === "dark"
        ? lastDarkTheme
        : polarity === "dark"
          ? effectiveTheme
          : current.lastDarkTheme;
    const nextLastLight: ThemeMode =
      lastLightTheme && getThemePolarity(lastLightTheme) === "light"
        ? lastLightTheme
        : polarity === "light"
          ? effectiveTheme
          : current.lastLightTheme;
    set({
      theme: effectiveTheme,
      lastDarkTheme: nextLastDark,
      lastLightTheme: nextLastLight,
      allowCustomThemes: true,
      hydrated: true,
    });
  },
  setTheme: (theme) => {
    const { allowCustomThemes } = get();
    if (!allowCustomThemes) {
      const fallbackTheme = toDefaultPolarityTheme(theme);
      applyThemeToDocument(fallbackTheme, {
        persistCookie: true,
        updateLastPolarityCookie: false,
        allowCustomThemes: false,
      });
      set({ theme: fallbackTheme, hydrated: true });
      return;
    }

    const userState = useUserStore.getState();
    const resolvedTheme = userState.user
      ? resolveAllowedTheme(theme, userState.is_Premium)
      : theme;
    const polarity = getThemePolarity(resolvedTheme);

    applyThemeToDocument(resolvedTheme, {
      persistCookie: true,
      updateLastPolarityCookie: true,
      allowCustomThemes: true,
    });

    set((state) => ({
      theme: resolvedTheme,
      lastDarkTheme: polarity === "dark" ? resolvedTheme : state.lastDarkTheme,
      lastLightTheme:
        polarity === "light" ? resolvedTheme : state.lastLightTheme,
      hydrated: true,
    }));

    scheduleBackgroundThemeSync(resolvedTheme);
  },
  toggleTheme: () => {
    const state = get();
    const isCurrentlyLight = getThemePolarity(state.theme) === "light";

    if (!state.allowCustomThemes) {
      const nextTheme = isCurrentlyLight ? DARK_THEME_ID : LIGHT_THEME_ID;
      applyThemeToDocument(nextTheme, {
        persistCookie: true,
        updateLastPolarityCookie: false,
        allowCustomThemes: false,
      });
      set({ theme: nextTheme, hydrated: true });
      return;
    }

    const userState = useUserStore.getState();

    let nextTheme: ThemeMode;
    let nextLastDark = state.lastDarkTheme;
    let nextLastLight = state.lastLightTheme;

    if (isCurrentlyLight) {
      nextLastLight = state.theme;
      setClientCookie("lastLightTheme", nextLastLight);

      const candidateDark =
        getThemePolarity(state.lastDarkTheme) === "dark"
          ? state.lastDarkTheme
          : (getThemePreferenceCookies().lastDarkTheme ?? DARK_THEME_ID);
      nextTheme = userState.user
        ? resolveAllowedThemeForPolarity(
            candidateDark,
            "dark",
            userState.is_Premium,
          )
        : isValidThemeId(candidateDark) &&
            getThemePolarity(candidateDark) === "dark"
          ? candidateDark
          : DARK_THEME_ID;
      nextLastDark = nextTheme;
    } else {
      nextLastDark = state.theme;
      setClientCookie("lastDarkTheme", nextLastDark);

      const candidateLight =
        getThemePolarity(state.lastLightTheme) === "light"
          ? state.lastLightTheme
          : (getThemePreferenceCookies().lastLightTheme ?? LIGHT_THEME_ID);
      nextTheme = userState.user
        ? resolveAllowedThemeForPolarity(
            candidateLight,
            "light",
            userState.is_Premium,
          )
        : isValidThemeId(candidateLight) &&
            getThemePolarity(candidateLight) === "light"
          ? candidateLight
          : LIGHT_THEME_ID;
      nextLastLight = nextTheme;
    }

    applyThemeToDocument(nextTheme, {
      persistCookie: true,
      updateLastPolarityCookie: true,
      allowCustomThemes: true,
    });

    set({
      theme: nextTheme,
      lastDarkTheme: nextLastDark,
      lastLightTheme: nextLastLight,
      hydrated: true,
    });

    scheduleBackgroundThemeSync(nextTheme);
  },
  uiStyle: DEFAULT_UI_STYLE,
  hydrateUiStyleState: (uiStyle, allowCustomThemes) => {
    const resolvedAllowCustom = allowCustomThemes ?? get().allowCustomThemes;
    const effectiveStyle = resolvedAllowCustom
      ? resolveUiStyle(uiStyle)
      : DEFAULT_UI_STYLE;
    set({
      uiStyle: effectiveStyle,
      allowCustomThemes: resolvedAllowCustom,
      hydrated: true,
    });
  },
  setUiStyle: async (nextUiStyle) => {
    const resolvedStyle = resolveUiStyle(nextUiStyle);
    const { allowCustomThemes, uiStyle: previousStyle } = get();

    if (!allowCustomThemes) {
      applyUiStyleToDocument(DEFAULT_UI_STYLE, {
        persistCookie: false,
        allowCustomThemes: false,
      });
      set({ uiStyle: DEFAULT_UI_STYLE, hydrated: true });
      return { success: true };
    }

    const userState = useUserStore.getState();
    const hasAuthenticatedUser = Boolean(userState.user);

    applyUiStyleToDocument(resolvedStyle, {
      persistCookie: true,
      allowCustomThemes: true,
    });
    set({ uiStyle: resolvedStyle, hydrated: true });
    if (hasAuthenticatedUser) {
      userState.updateUserPartial({ uiStyle: resolvedStyle });
    }

    if (!hasAuthenticatedUser) {
      return { success: true };
    }

    const seq = ++latestUiStyleSyncSeq;
    try {
      const res = await fetch("/api/users/ui-style", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uiStyle: resolvedStyle }),
        keepalive: true,
      });

      if (res.status === 401) {
        const { redirectToSessionExpiredSignIn } = await import(
          "@/utils/authRedirect"
        );
        redirectToSessionExpiredSignIn();
        return { success: false };
      }

      if (!res.ok) {
        let message: string | undefined;
        try {
          const body = (await res.json()) as { error?: unknown };
          if (typeof body?.error === "string") {
            message = body.error;
          }
        } catch {
          // Ignora payload não-JSON
        }
        if (seq === latestUiStyleSyncSeq) {
          applyUiStyleToDocument(previousStyle, {
            persistCookie: true,
            allowCustomThemes: true,
          });
          set({ uiStyle: previousStyle, hydrated: true });
          useUserStore.getState().updateUserPartial({ uiStyle: previousStyle });
        }
        return { success: false, error: message };
      }

      const body = (await res.json().catch(() => null)) as {
        uiStyle?: unknown;
      } | null;
      const persistedStyle = parseUiStyleValue(body?.uiStyle) ?? resolvedStyle;
      if (seq === latestUiStyleSyncSeq && persistedStyle !== resolvedStyle) {
        applyUiStyleToDocument(persistedStyle, {
          persistCookie: true,
          allowCustomThemes: true,
        });
        set({ uiStyle: persistedStyle, hydrated: true });
        useUserStore.getState().updateUserPartial({ uiStyle: persistedStyle });
      }
      get().markAppearanceCacheStale();
      return { success: true };
    } catch {
      if (seq === latestUiStyleSyncSeq) {
        applyUiStyleToDocument(previousStyle, {
          persistCookie: true,
          allowCustomThemes: true,
        });
        set({ uiStyle: previousStyle, hydrated: true });
        useUserStore.getState().updateUserPartial({ uiStyle: previousStyle });
      }
      return { success: false };
    }
  },
  experienceMode: "PRODUCTIVITY",
  setExperienceMode: async (experienceMode) => {
    const previousMode = get().experienceMode;
    set({ experienceMode, hydrated: true });
    useUserStore.getState().updateUserPartial({ experienceMode });

    try {
      const res = await updateUserExperienceModeAction(experienceMode);
      if (!res.success) {
        set({ experienceMode: previousMode, hydrated: true });
        useUserStore
          .getState()
          .updateUserPartial({ experienceMode: previousMode });
        return { success: false, error: res.error };
      }
      return { success: true };
    } catch {
      set({ experienceMode: previousMode, hydrated: true });
      useUserStore
        .getState()
        .updateUserPartial({ experienceMode: previousMode });
      return { success: false };
    }
  },
  dateFormat: detectBrowserDateFormat(),
  setDateFormat: (dateFormat) => {
    set({ dateFormat, hydrated: true });
    setClientCookie("dateFormat", dateFormat);
  },
  timeFormat: detectBrowserTimeFormat(),
  setTimeFormat: (timeFormat) => {
    set({ timeFormat, hydrated: true });
    setClientCookie("timeFormat", timeFormat);
  },
  isUpgradeModalOpen: false,
  preferredUpgradePlan: null,
  appearanceCacheStaleAt: null,
  markAppearanceCacheStale: () => set({ appearanceCacheStaleAt: Date.now() }),
  consumeAppearanceCacheStale: () => {
    const markedAt = get().appearanceCacheStaleAt;
    if (!markedAt) return false;
    const isWithinWindow =
      Date.now() - markedAt < APPEARANCE_CACHE_STALE_WINDOW_MS;
    set({ appearanceCacheStaleAt: null });
    return isWithinWindow;
  },
  openUpgradeModal: () =>
    set({
      isUpgradeModalOpen: true,
      preferredUpgradePlan: null,
    }),
  openUpgradeModalWithPlan: (preferredPlan) =>
    set({
      isUpgradeModalOpen: true,
      preferredUpgradePlan: preferredPlan,
    }),
  closeUpgradeModal: () =>
    set({ isUpgradeModalOpen: false, preferredUpgradePlan: null }),
}));
