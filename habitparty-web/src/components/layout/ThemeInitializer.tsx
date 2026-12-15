"use client";

import {
  DARK_THEME_ID,
  DEFAULT_THEME_ID,
  getDefaultThemeForPolarity,
  getThemePolarity,
  isValidThemeId,
  LIGHT_THEME_ID,
  toDefaultPolarityTheme,
} from "@/constants/themes";
import {
  DEFAULT_UI_STYLE,
  parseUiStyleValue,
  resolveUiStyle,
} from "@/constants/uiStyle";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import {
  applyThemeToDocument,
  applyUiStyleToDocument,
  getThemePreferenceCookies,
  useUIStore,
} from "@/store/uiStore";
import type { ThemeMode, ThemePolarity, UiStyle } from "@/types/ui";

interface ThemeInitializerProps {
  theme?: ThemeMode;
  uiStyle?: UiStyle;
  allowCustomThemes?: boolean;
}

function resolveDomOrCookieState(
  fallbackTheme: ThemeMode | undefined,
  fallbackUiStyle: UiStyle | undefined,
  allowCustomThemes: boolean,
) {
  if (typeof document === "undefined") {
    const baseTheme = fallbackTheme ?? DEFAULT_THEME_ID;
    return {
      theme: allowCustomThemes ? baseTheme : toDefaultPolarityTheme(baseTheme),
      uiStyle: allowCustomThemes
        ? resolveUiStyle(fallbackUiStyle)
        : DEFAULT_UI_STYLE,
      lastDarkTheme: undefined,
      lastLightTheme: undefined,
    };
  }

  const {
    theme: cookieTheme,
    sitePolarity,
    lastDarkTheme,
    lastLightTheme,
    uiStyle: cookieUiStyle,
  } = getThemePreferenceCookies();

  if (!allowCustomThemes) {
    const resolvedPolarity: ThemePolarity =
      sitePolarity ??
      (cookieTheme
        ? getThemePolarity(cookieTheme)
        : document.documentElement.classList.contains("dark")
          ? "dark"
          : document.documentElement.classList.contains("light")
            ? "light"
            : getThemePolarity(fallbackTheme ?? DEFAULT_THEME_ID));

    return {
      theme: getDefaultThemeForPolarity(resolvedPolarity),
      uiStyle: DEFAULT_UI_STYLE,
      lastDarkTheme: undefined,
      lastLightTheme: undefined,
    };
  }

  const resolvedUiStyle =
    cookieUiStyle ??
    parseUiStyleValue(document.documentElement.getAttribute("data-ui-style")) ??
    resolveUiStyle(fallbackUiStyle);

  if (cookieTheme) {
    return {
      theme: cookieTheme,
      uiStyle: resolvedUiStyle,
      lastDarkTheme: lastDarkTheme ?? undefined,
      lastLightTheme: lastLightTheme ?? undefined,
    };
  }

  const dataTheme = document.documentElement.getAttribute("data-theme");
  if (isValidThemeId(dataTheme)) {
    return {
      theme: dataTheme,
      uiStyle: resolvedUiStyle,
      lastDarkTheme: lastDarkTheme ?? undefined,
      lastLightTheme: lastLightTheme ?? undefined,
    };
  }

  if (sitePolarity) {
    return {
      theme: getDefaultThemeForPolarity(sitePolarity),
      uiStyle: resolvedUiStyle,
      lastDarkTheme: lastDarkTheme ?? undefined,
      lastLightTheme: lastLightTheme ?? undefined,
    };
  }

  return {
    theme: document.documentElement.classList.contains("dark")
      ? DARK_THEME_ID
      : document.documentElement.classList.contains("light")
        ? LIGHT_THEME_ID
        : (fallbackTheme ?? DEFAULT_THEME_ID),
    uiStyle: resolvedUiStyle,
    lastDarkTheme: lastDarkTheme ?? undefined,
    lastLightTheme: lastLightTheme ?? undefined,
  };
}

export function ThemeInitializer({
  theme,
  uiStyle,
  allowCustomThemes = true,
}: ThemeInitializerProps = {}) {
  useIsomorphicLayoutEffect(() => {
    const resolved = resolveDomOrCookieState(theme, uiStyle, allowCustomThemes);
    applyThemeToDocument(resolved.theme, {
      persistCookie: false,
      updateLastPolarityCookie: false,
      allowCustomThemes,
    });
    applyUiStyleToDocument(resolved.uiStyle, {
      persistCookie: false,
      allowCustomThemes,
    });

    const storeState = useUIStore.getState();
    if (
      storeState.theme !== resolved.theme ||
      storeState.allowCustomThemes !== allowCustomThemes ||
      !storeState.hydrated
    ) {
      storeState.hydrateThemeState(
        resolved.theme,
        resolved.lastDarkTheme,
        resolved.lastLightTheme,
        allowCustomThemes,
      );
    }
    if (
      storeState.uiStyle !== resolved.uiStyle ||
      storeState.allowCustomThemes !== allowCustomThemes ||
      !storeState.hydrated
    ) {
      storeState.hydrateUiStyleState(resolved.uiStyle, allowCustomThemes);
    }
  }, [theme, uiStyle, allowCustomThemes]);

  return null;
}
