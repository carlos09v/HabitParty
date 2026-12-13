"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_UI_STYLE,
  parseUiStyleValue,
  resolveUiStyle,
} from "@/constants/uiStyle";
import { getThemePreferenceCookies, useUIStore } from "@/store/uiStore";
import type { UiStyle } from "@/types/ui";

export function useUiStyle(fallbackStyle?: UiStyle) {
  const uiStyle = useUIStore((state) => state.uiStyle);
  const hydrated = useUIStore((state) => state.hydrated);
  const setUiStyle = useUIStore((state) => state.setUiStyle);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const state = useUIStore.getState();
    if (!state.hydrated && typeof document !== "undefined") {
      const domAttr = document.documentElement.getAttribute("data-ui-style");
      const { uiStyle: cookieUiStyle } = getThemePreferenceCookies();
      const resolvedStyle =
        parseUiStyleValue(domAttr) ??
        cookieUiStyle ??
        resolveUiStyle(fallbackStyle);

      useUIStore.setState({
        uiStyle: resolvedStyle,
        hydrated: true,
      });
    }
    setMounted(true);
  }, [fallbackStyle]);

  const resolvedStyle: UiStyle =
    mounted || hydrated
      ? uiStyle
      : resolveUiStyle(fallbackStyle ?? DEFAULT_UI_STYLE);

  return {
    uiStyle: resolvedStyle,
    isClean: resolvedStyle === "CLEAN",
    isColorful: resolvedStyle === "COLORFUL",
    setUiStyle,
    mounted,
  };
}
