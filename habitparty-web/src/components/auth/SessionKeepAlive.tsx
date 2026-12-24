"use client";

import { useEffect, useRef } from "react";
import { parseRetryAfterMs } from "@/api/jwtUtils";
import { redirectToSessionExpiredSignIn } from "@/utils/authRedirect";

const MIN_RECHECK_INTERVAL_MS = 60_000; // 1 min entre verificações oportunistas
const PROACTIVE_LEAD_MS = 3 * 60_000; // Renova ~3 min antes do vencimento do JWT
const MIN_TIMER_DELAY_MS = 30_000;
const INITIAL_EXPIRED_RETRY_DELAY_MS = 15_000; // Retry rápido (15s) se o JWT já expirou ao retomar a aba
const TRANSIENT_BACKOFF_MS = 2 * 60_000;
const FALLBACK_IDLE_CHECK_MS = 12 * 60_000; // Fallback caso expiresAt não seja informado (JWT 15 min)

interface SessionCheckPayload {
  authenticated?: boolean;
  refreshed?: boolean;
  transient?: boolean;
  retryAfterMs?: number;
  expiresAt?: number | null;
}

interface SessionKeepAliveProps {
  /** Timestamp Unix (ms) de expiração do access token lido no SSR para evitar fetch de boot desnecessário. */
  initialExpiresAt?: number | null;
}

/**
 * Mantém a sessão autenticada saudável enquanto a aba permanece aberta por longos períodos
 * (ex.: Timer de Foco, Dashboard aberto o dia inteiro ou retorno após horas inativo).
 *
 * - Quando `initialExpiresAt` é fornecido pelo SSR e ainda há margem confortável, agenda o
 *   timer proativo diretamente sem disparar uma requisição de boot para `/api/auth/session`.
 * - Ao retomar a aba (`visibilitychange`, `focus`, `online`), verifica/renova silenciosamente.
 * - Se a sessão realmente expirou/foi revogada (HTTP 401), redireciona suavemente para `/signIn`
 *   antes que o usuário tente executar uma ação e receba erro.
 * - Falhas transitórias (offline, 503, 429 ou `transient: true`) aplicam backoff sem deslogar.
 */
export function SessionKeepAlive({
  initialExpiresAt = null,
}: SessionKeepAliveProps) {
  const inFlightRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const expiresAtRef = useRef<number | null>(initialExpiresAt);
  const transientFailuresRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let disposed = false;

    if (
      typeof initialExpiresAt === "number" &&
      Number.isFinite(initialExpiresAt) &&
      (expiresAtRef.current === null || initialExpiresAt > expiresAtRef.current)
    ) {
      expiresAtRef.current = initialExpiresAt;
    }

    const clearScheduledTimer = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNextCheck = (expiresAtMs: number | null) => {
      clearScheduledTimer();
      if (disposed || document.visibilityState !== "visible") {
        return;
      }
      const delayMs =
        typeof expiresAtMs === "number" && Number.isFinite(expiresAtMs)
          ? Math.max(
              MIN_TIMER_DELAY_MS,
              expiresAtMs - Date.now() - PROACTIVE_LEAD_MS,
            )
          : FALLBACK_IDLE_CHECK_MS;

      timerRef.current = setTimeout(() => {
        void checkSession(true);
      }, delayMs);
    };

    const scheduleRetryAfter = (delayMs: number) => {
      clearScheduledTimer();
      if (disposed || document.visibilityState !== "visible") {
        return;
      }
      timerRef.current = setTimeout(() => {
        void checkSession(true);
      }, delayMs);
    };

    const scheduleTransientBackoff = (retryAfterMs?: number | null) => {
      transientFailuresRef.current += 1;
      const isAlreadyExpired =
        expiresAtRef.current !== null && Date.now() >= expiresAtRef.current;
      const isInitialExpiredRetry =
        isAlreadyExpired && transientFailuresRef.current === 1;
      const baseDelayMs = isInitialExpiredRetry
        ? INITIAL_EXPIRED_RETRY_DELAY_MS
        : TRANSIENT_BACKOFF_MS;
      const delayMs =
        typeof retryAfterMs === "number" && Number.isFinite(retryAfterMs)
          ? isInitialExpiredRetry
            ? retryAfterMs
            : Math.max(retryAfterMs, TRANSIENT_BACKOFF_MS)
          : baseDelayMs;
      scheduleRetryAfter(delayMs);
    };

    const checkSession = async (force = false) => {
      if (disposed || inFlightRef.current) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        // Caso o SO/navegador ainda esteja reconectando após suspensão sem disparar `online`,
        // agenda nova tentativa em vez de abandonar o timer silenciosamente.
        scheduleTransientBackoff();
        return;
      }

      const now = Date.now();
      const isNearExpiry =
        expiresAtRef.current !== null &&
        now >= expiresAtRef.current - PROACTIVE_LEAD_MS - 30_000;

      if (
        !force &&
        !isNearExpiry &&
        now - lastCheckAtRef.current < MIN_RECHECK_INTERVAL_MS
      ) {
        return;
      }

      inFlightRef.current = true;
      lastCheckAtRef.current = now;

      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (disposed) return;

        if (res.status === 401) {
          clearScheduledTimer();
          redirectToSessionExpiredSignIn();
          return;
        }

        if (res.ok) {
          const data = (await res
            .json()
            .catch(() => null)) as SessionCheckPayload | null;
          if (data?.authenticated === false) {
            clearScheduledTimer();
            redirectToSessionExpiredSignIn();
            return;
          }
          if (typeof data?.expiresAt === "number") {
            expiresAtRef.current = data.expiresAt;
          }
          if (data?.transient) {
            // Falha transitória retornada com HTTP 200 (JWT antigo ainda válido): aplica backoff
            // respeitando Retry-After quando presente.
            const headerRetryAfterMs = parseRetryAfterMs(
              res.headers.get("retry-after"),
            );
            scheduleTransientBackoff(headerRetryAfterMs ?? data?.retryAfterMs);
          } else {
            transientFailuresRef.current = 0;
            scheduleNextCheck(expiresAtRef.current);
          }
        } else {
          // Falha transitória (503/429/5xx): reagenda tentativa respeitando Retry-After ou body sem deslogar
          const data = (await res
            .json()
            .catch(() => null)) as SessionCheckPayload | null;
          const headerRetryAfterMs = parseRetryAfterMs(
            res.headers.get("retry-after"),
          );
          scheduleTransientBackoff(headerRetryAfterMs ?? data?.retryAfterMs);
        }
      } catch {
        // Offline ou erro de rede transitório: nunca desloga
        if (!disposed) {
          scheduleTransientBackoff();
        }
      } finally {
        inFlightRef.current = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkSession(false);
      } else {
        clearScheduledTimer();
      }
    };

    const handleFocusOrOnline = () => {
      if (document.visibilityState === "visible") {
        void checkSession(false);
      }
    };

    let bootTimer: ReturnType<typeof setTimeout> | null = null;
    const knownExpiresAt = expiresAtRef.current;
    const hasFreshInitialToken =
      typeof knownExpiresAt === "number" &&
      Number.isFinite(knownExpiresAt) &&
      knownExpiresAt - Date.now() > PROACTIVE_LEAD_MS;

    if (hasFreshInitialToken) {
      lastCheckAtRef.current = Date.now();
      scheduleNextCheck(knownExpiresAt);
    } else {
      // Sem `expiresAt` confiável ou próximo de expirar: consulta após hidratação
      bootTimer = setTimeout(() => {
        if (!disposed && document.visibilityState === "visible") {
          void checkSession(true);
        }
      }, 1_500);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocusOrOnline);
    window.addEventListener("online", handleFocusOrOnline);

    return () => {
      disposed = true;
      if (bootTimer !== null) {
        clearTimeout(bootTimer);
      }
      clearScheduledTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocusOrOnline);
      window.removeEventListener("online", handleFocusOrOnline);
    };
  }, [initialExpiresAt]);

  return null;
}
