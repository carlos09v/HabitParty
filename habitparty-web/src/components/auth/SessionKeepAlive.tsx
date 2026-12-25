"use client";

import { useEffect, useRef } from "react";
import { parseRetryAfterMs } from "@/api/jwtUtils";
import { redirectToSessionExpiredSignIn } from "@/utils/authRedirect";
import { broadcastAuthRefreshed, subscribeAuthSync } from "@/utils/authSync";

const MIN_RECHECK_INTERVAL_MS = 60_000; // 1 min entre verificações oportunistas
const PROACTIVE_LEAD_MS = 3 * 60_000; // Renova ~3 min antes do vencimento do JWT
const MIN_TIMER_DELAY_MS = 30_000;
const INITIAL_EXPIRED_RETRY_DELAY_MS = 15_000; // Retry rápido (15s) se o JWT já expirou ao retomar a aba
const TRANSIENT_BACKOFF_MS = 2 * 60_000;
const FALLBACK_IDLE_CHECK_MS = 12 * 60_000; // Fallback caso expiresInMs não seja informado (JWT 15 min)

interface SessionCheckPayload {
  authenticated?: boolean;
  refreshed?: boolean;
  transient?: boolean;
  retryAfterMs?: number;
  expiresInMs?: number | null;
}

interface SessionKeepAliveProps {
  /** Tempo restante (ms) do access token medido no SSR para evitar fetch de boot e clock skew. */
  initialExpiresInMs?: number | null;
}

/**
 * Mantém a sessão autenticada saudável enquanto a aba permanece aberta por longos períodos
 * (ex.: Timer de Foco, Dashboard aberto o dia inteiro ou retorno após horas inativo).
 *
 * - Usa `expiresInMs` relativo (convertido localmente em `Date.now() + expiresInMs`), tornando o
 *   agendamento imune a diferenças de relógio entre navegador e servidor.
 * - Ao retomar a aba (`visibilitychange`, `focus`, `online`), verifica/renova silenciosamente e
 *   sempre preserva o timer proativo mesmo quando o retorno ocorre dentro da janela de throttle (60s).
 * - Sincroniza renovações e logouts/expirações entre abas via `BroadcastChannel` (com fallback `storage`).
 * - Só redireciona para `/signIn` em HTTP 401 (sessão efetivamente expirada/revogada); falhas
 *   transitórias (offline, 409, 429, 503) aplicam backoff sem deslogar.
 */
export function SessionKeepAlive({
  initialExpiresInMs = null,
}: SessionKeepAliveProps) {
  const inFlightRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const deadlineRef = useRef<number | null>(null);
  const lastInitialExpiresInMsRef = useRef<number | null>(null);
  const transientFailuresRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bootTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let disposed = false;

    if (
      typeof initialExpiresInMs === "number" &&
      Number.isFinite(initialExpiresInMs) &&
      (deadlineRef.current === null ||
        lastInitialExpiresInMsRef.current !== initialExpiresInMs)
    ) {
      const candidateDeadline = Date.now() + Math.max(0, initialExpiresInMs);
      if (
        deadlineRef.current === null ||
        candidateDeadline > deadlineRef.current + 1_000
      ) {
        deadlineRef.current = candidateDeadline;
      }
      lastInitialExpiresInMsRef.current = initialExpiresInMs;
    }

    const clearBootTimer = () => {
      if (bootTimerRef.current !== null) {
        clearTimeout(bootTimerRef.current);
        bootTimerRef.current = null;
      }
    };

    const clearScheduledTimer = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNextCheck = (deadlineMs: number | null) => {
      clearBootTimer();
      clearScheduledTimer();
      if (disposed || document.visibilityState !== "visible") {
        return;
      }
      const delayMs =
        typeof deadlineMs === "number" && Number.isFinite(deadlineMs)
          ? Math.max(
              MIN_TIMER_DELAY_MS,
              deadlineMs - Date.now() - PROACTIVE_LEAD_MS,
            )
          : FALLBACK_IDLE_CHECK_MS;

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void checkSession(true);
      }, delayMs);
    };

    const scheduleRetryAfter = (delayMs: number) => {
      clearBootTimer();
      clearScheduledTimer();
      if (disposed || document.visibilityState !== "visible") {
        return;
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void checkSession(true);
      }, delayMs);
    };

    const scheduleTransientBackoff = (retryAfterMs?: number | null) => {
      transientFailuresRef.current += 1;
      const isAlreadyExpired =
        deadlineRef.current !== null && Date.now() >= deadlineRef.current;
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
        deadlineRef.current !== null &&
        now >= deadlineRef.current - PROACTIVE_LEAD_MS - 30_000;

      if (
        !force &&
        !isNearExpiry &&
        now - lastCheckAtRef.current < MIN_RECHECK_INTERVAL_MS
      ) {
        // Se o timer foi cancelado ao ocultar a aba e o usuário voltou antes de 60s,
        // reagenda o próximo ciclo proativo para nunca deixar a aba sem refresh silencioso.
        if (
          timerRef.current === null &&
          bootTimerRef.current === null &&
          document.visibilityState === "visible"
        ) {
          scheduleNextCheck(deadlineRef.current);
        }
        return;
      }

      clearBootTimer();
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
          disposed = true;
          clearBootTimer();
          clearScheduledTimer();
          redirectToSessionExpiredSignIn();
          return;
        }

        if (res.ok) {
          const data = (await res
            .json()
            .catch(() => null)) as SessionCheckPayload | null;
          if (disposed) return;
          if (data?.authenticated === false) {
            disposed = true;
            clearBootTimer();
            clearScheduledTimer();
            redirectToSessionExpiredSignIn();
            return;
          }
          if (
            typeof data?.expiresInMs === "number" &&
            Number.isFinite(data.expiresInMs)
          ) {
            const safeExpiresInMs = Math.max(0, data.expiresInMs);
            deadlineRef.current = Date.now() + safeExpiresInMs;
            if (data.refreshed && !data.transient) {
              broadcastAuthRefreshed(safeExpiresInMs);
            }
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
            scheduleNextCheck(deadlineRef.current);
          }
        } else {
          // Falha transitória (409/429/503/5xx): reagenda tentativa respeitando Retry-After ou body sem deslogar
          const data = (await res
            .json()
            .catch(() => null)) as SessionCheckPayload | null;
          if (disposed) return;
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
        clearBootTimer();
        clearScheduledTimer();
      }
    };

    const handleFocusOrOnline = () => {
      if (document.visibilityState === "visible") {
        void checkSession(false);
      }
    };

    const unsubscribeAuthSync = subscribeAuthSync((message) => {
      if (disposed) return;

      if (message.type === "signed_out") {
        disposed = true;
        clearBootTimer();
        clearScheduledTimer();
        if (message.reason === "session_expired") {
          redirectToSessionExpiredSignIn({ broadcast: false });
        } else {
          window.location.replace("/signIn");
        }
        return;
      }

      const elapsedMs = Math.max(0, Date.now() - message.sentAt);
      const remainingMs = Math.max(0, message.expiresInMs - elapsedMs);
      const syncedDeadline = Date.now() + remainingMs;
      if (
        deadlineRef.current === null ||
        syncedDeadline > deadlineRef.current
      ) {
        deadlineRef.current = syncedDeadline;
      }
      transientFailuresRef.current = 0;
      lastCheckAtRef.current = Date.now();
      scheduleNextCheck(deadlineRef.current);
    });

    const knownDeadline = deadlineRef.current;
    const hasFreshInitialToken =
      typeof knownDeadline === "number" &&
      Number.isFinite(knownDeadline) &&
      knownDeadline - Date.now() > PROACTIVE_LEAD_MS;

    if (hasFreshInitialToken) {
      lastCheckAtRef.current = Date.now();
      scheduleNextCheck(knownDeadline);
    } else {
      // Sem `expiresInMs` confiável ou próximo de expirar: consulta após hidratação
      bootTimerRef.current = setTimeout(() => {
        bootTimerRef.current = null;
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
      clearBootTimer();
      clearScheduledTimer();
      unsubscribeAuthSync();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocusOrOnline);
      window.removeEventListener("online", handleFocusOrOnline);
    };
  }, [initialExpiresInMs]);

  return null;
}
