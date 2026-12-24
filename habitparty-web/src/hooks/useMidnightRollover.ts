"use client";

import { useEffect, useRef } from "react";
import { triggerMidnightRolloverAction } from "@/actions/taskActions";
import { useCurrentDayKey } from "@/hooks/useCurrentDayKey";
import { useLatestRef } from "@/hooks/useLatestRef";
import { subscribeMinuteTicker } from "@/hooks/useMinuteTicker";
import { clearBoardStaleIfNoPendingMoves } from "@/store/workspaceStore";

const MAX_ROLLOVER_RETRY_ATTEMPTS = 5;
const RETRY_BACKOFF_MS = [60_000, 120_000, 240_000, 480_000, 900_000] as const;

let lastCompletedRolloverKey: string | null = null;
let pendingRetryRolloverKey: string | null = null;
let inFlightRolloverKey: string | null = null;
let retryAttemptsForKey = 0;
let nextRetryAllowedAtMs = 0;

export function resetMidnightRolloverCache(): void {
  lastCompletedRolloverKey = null;
  pendingRetryRolloverKey = null;
  inFlightRolloverKey = null;
  retryAttemptsForKey = 0;
  nextRetryAllowedAtMs = 0;
}

function triggerSharedMidnightRollover(
  rolloverKey: string,
  options?: { forceBypassBackoff?: boolean },
): void {
  if (
    lastCompletedRolloverKey === rolloverKey ||
    inFlightRolloverKey === rolloverKey
  ) {
    return;
  }

  const nowMs = Date.now();
  if (!options?.forceBypassBackoff) {
    if (retryAttemptsForKey >= MAX_ROLLOVER_RETRY_ATTEMPTS) return;
    if (nowMs < nextRetryAllowedAtMs) return;
  }

  inFlightRolloverKey = rolloverKey;

  void triggerMidnightRolloverAction()
    .then((res) => {
      if (res?.success !== false) {
        clearBoardStaleIfNoPendingMoves();
        lastCompletedRolloverKey = rolloverKey;
        if (pendingRetryRolloverKey === rolloverKey) {
          pendingRetryRolloverKey = null;
        }
        retryAttemptsForKey = 0;
        nextRetryAllowedAtMs = 0;
      } else {
        scheduleRetry(rolloverKey);
      }
    })
    .catch(() => {
      // Mantém elegível para nova tentativa com backoff exponencial caso offline
      scheduleRetry(rolloverKey);
    })
    .finally(() => {
      if (inFlightRolloverKey === rolloverKey) {
        inFlightRolloverKey = null;
      }
    });
}

function scheduleRetry(rolloverKey: string): void {
  if (pendingRetryRolloverKey !== rolloverKey) {
    pendingRetryRolloverKey = rolloverKey;
    retryAttemptsForKey = 1;
  } else {
    retryAttemptsForKey += 1;
  }
  const delayIdx = Math.min(
    Math.max(0, retryAttemptsForKey - 1),
    RETRY_BACKOFF_MS.length - 1,
  );
  nextRetryAllowedAtMs = Date.now() + RETRY_BACKOFF_MS[delayIdx];
}

/**
 * Monitora a virada da meia-noite no fuso horário do usuário apoiado pelo clock global
 * `useCurrentDayKey` (1 cálculo/minuto por fuso ativo) e dispara:
 * - `onRollover` em cada consumidor local quando o dia vira sob o mesmo fuso;
 * - `triggerMidnightRolloverAction()` uma única vez globalmente, com backoff limitado
 *   e retomada automática ao voltar online/visível.
 */
export function useMidnightRollover(
  timeZone?: string | null,
  onRollover?: (newDateIso: string) => void,
): string {
  const todayIso = useCurrentDayKey(timeZone);
  const prevDateRef = useRef<string>(todayIso);
  const prevTimeZoneRef = useRef<string | null | undefined>(timeZone);
  const onRolloverRef = useLatestRef(onRollover);

  useEffect(() => {
    if (prevTimeZoneRef.current !== timeZone) {
      prevTimeZoneRef.current = timeZone;
      prevDateRef.current = todayIso;
      return;
    }

    if (todayIso !== prevDateRef.current) {
      prevDateRef.current = todayIso;
      onRolloverRef.current?.(todayIso);
      const rolloverKey = `${timeZone ?? "local"}|${todayIso}`;
      pendingRetryRolloverKey = rolloverKey;
      retryAttemptsForKey = 0;
      nextRetryAllowedAtMs = 0;
      triggerSharedMidnightRollover(rolloverKey, { forceBypassBackoff: true });
    }
  }, [todayIso, timeZone, onRolloverRef]);

  useEffect(() => {
    const rolloverKey = `${timeZone ?? "local"}|${todayIso}`;

    const tryPendingRetry = (forceBypassBackoff = false) => {
      if (
        pendingRetryRolloverKey === rolloverKey &&
        lastCompletedRolloverKey !== rolloverKey
      ) {
        if (forceBypassBackoff) {
          retryAttemptsForKey = 0;
          nextRetryAllowedAtMs = 0;
        }
        triggerSharedMidnightRollover(rolloverKey, { forceBypassBackoff });
      }
    };

    const handleOnline = () => tryPendingRetry(true);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tryPendingRetry(true);
      }
    };

    const unsubscribe = subscribeMinuteTicker(() => tryPendingRetry(false));
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      unsubscribe();
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [timeZone, todayIso]);

  return todayIso;
}
