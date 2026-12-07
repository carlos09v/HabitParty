"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ViewMode } from "@/types/ui";
import { persistViewModeCookie } from "@/utils/boardPreferences";

export type { ViewMode };

export function useViewMode(
  key: string,
  defaultMode: ViewMode = "card",
  initialMode?: ViewMode,
): [ViewMode, (mode: ViewMode) => void] {
  const [viewMode, setViewModeState] = useState<ViewMode>(
    initialMode ?? defaultMode,
  );
  const initialModeRef = useRef(initialMode);
  const hydratedKeyRef = useRef<string | null>(null);
  const userEditedKeyRef = useRef<string | null>(null);

  initialModeRef.current = initialMode;

  useEffect(() => {
    if (hydratedKeyRef.current === key || userEditedKeyRef.current === key) {
      return;
    }
    hydratedKeyRef.current = key;

    // Se já veio hidratado via cookie SSR, sincroniza localStorage e evita flash de re-hidratação
    const ssrMode = initialModeRef.current;
    if (ssrMode) {
      try {
        localStorage.setItem(`habitparty_view_mode_${key}`, ssrMode);
      } catch {
        // ignore
      }
      return;
    }

    try {
      const stored = localStorage.getItem(`habitparty_view_mode_${key}`);
      if (stored === "list") {
        setViewModeState("list");
        persistViewModeCookie(key, "list");
      } else if (stored === "card" || stored === "grid") {
        setViewModeState("card");
        if (stored === "grid") {
          localStorage.setItem(`habitparty_view_mode_${key}`, "card");
        }
        persistViewModeCookie(key, "card");
      }
    } catch {
      // localStorage may fail in restricted environments (e.g. incognito)
    }
  }, [key]);

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      const normalized: ViewMode = mode === "list" ? "list" : "card";
      userEditedKeyRef.current = key;
      startTransition(() => {
        setViewModeState(normalized);
      });
      try {
        localStorage.setItem(`habitparty_view_mode_${key}`, normalized);
      } catch {
        // ignore
      }
      persistViewModeCookie(key, normalized);
    },
    [key],
  );

  return [viewMode, setViewMode];
}
