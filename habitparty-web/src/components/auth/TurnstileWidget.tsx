"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useThemeMode } from "@/hooks/useThemeMode";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  language?: string;
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement | string,
    options: TurnstileRenderOptions,
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

export const isTurnstileEnabled = TURNSTILE_SITE_KEY.length > 0;

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );

    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          existing.remove();
          turnstileScriptPromise = null;
          reject(new Error("Turnstile script failed to load"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        script.remove();
        turnstileScriptPromise = null;
        reject(new Error("Turnstile script failed to load"));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

interface TurnstileWidgetProps {
  onTokenChange: (token: string | null) => void;
  resetKey?: number;
  error?: string;
}

/**
 * Widget Cloudflare Turnstile explícito e reutilizável para formulários públicos de autenticação.
 * Renderiza apenas quando `NEXT_PUBLIC_TURNSTILE_SITE_KEY` está configurada no ambiente.
 */
export function TurnstileWidget({
  onTokenChange,
  resetKey = 0,
  error,
}: TurnstileWidgetProps) {
  const t = useTranslations("auth.turnstile");
  const locale = useLocale();
  const { isLight, mounted } = useThemeMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const lastResetKeyRef = useRef(resetKey);
  const errorId = useId();
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!isTurnstileEnabled || !mounted) return;

    let cancelled = false;
    setLoadFailed(false);
    onTokenChangeRef.current(null);

    const mountWidget = async () => {
      try {
        await loadTurnstileScript();
        if (cancelled || !containerRef.current || !window.turnstile) return;

        containerRef.current.replaceChildren();
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: isLight ? "light" : "dark",
          language: locale === "pt-BR" ? "pt-br" : "en",
          size: "flexible",
          callback: (token: string) => {
            onTokenChangeRef.current(token);
          },
          "expired-callback": () => {
            onTokenChangeRef.current(null);
          },
          "error-callback": () => {
            onTokenChangeRef.current(null);
          },
        });
      } catch {
        if (!cancelled) {
          setLoadFailed(true);
          onTokenChangeRef.current(null);
        }
      }
    };

    void mountWidget();

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignora falha caso o widget já tenha sido desmontado
        }
        widgetIdRef.current = null;
      }
    };
  }, [locale, isLight, mounted]);

  useEffect(() => {
    if (lastResetKeyRef.current === resetKey) return;
    lastResetKeyRef.current = resetKey;
    onTokenChangeRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignora erro caso o widget ainda não esteja pronto
      }
    }
  }, [resetKey]);

  if (!isTurnstileEnabled) {
    return null;
  }

  const displayError = error || (loadFailed ? t("loadError") : undefined);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div
        ref={containerRef}
        style={{ colorScheme: isLight ? "light" : "dark" }}
        className="w-full h-[62px] overflow-hidden rounded-lg border border-neutral-600/35 dark:border-white/10 bg-card dark:bg-surface/65 [&_iframe]:block [&_iframe]:-mt-[1.5px] [&_iframe]:-mx-[1.5px] [&_iframe]:!w-[calc(100%+3px)] [&_iframe]:!max-w-none [&_iframe]:border-0 [&_iframe]:outline-none"
        aria-describedby={displayError ? errorId : undefined}
      />
      {displayError && (
        <p
          id={errorId}
          role="alert"
          className="text-xs text-danger-400 dark:text-rose-400 font-medium"
        >
          {displayError}
        </p>
      )}
    </div>
  );
}

/**
 * Encapsula estado, validação e reset do widget Turnstile para formulários de autenticação.
 */
export function useTurnstileField() {
  const tTurnstile = useTranslations("auth.turnstile");
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | undefined>(undefined);

  const handleTokenChange = useCallback((nextToken: string | null) => {
    setToken(nextToken);
    if (nextToken) {
      setError(undefined);
    }
  }, []);

  const validate = useCallback((): boolean => {
    if (isTurnstileEnabled && !token) {
      setError(tTurnstile("requiredError"));
      return false;
    }
    setError(undefined);
    return true;
  }, [token, tTurnstile]);

  const reset = useCallback(() => {
    setResetKey((prev) => prev + 1);
  }, []);

  return {
    token,
    validate,
    reset,
    widgetProps: {
      onTokenChange: handleTokenChange,
      resetKey,
      error,
    },
  };
}
