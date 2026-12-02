"use client";

import { useEffect, useState } from "react";
import { subscribeMinuteTicker } from "@/hooks/useMinuteTicker";
import { DEFAULT_TIMEZONE, getTodayDateString } from "@/utils/date";

/**
 * Mantém a chave civil de hoje (`YYYY-MM-DD`) sincronizada com a virada da meia-noite
 * no fuso informado sem causar re-renders por minuto e sem mismatch de hidratação SSR.
 */
export function useCurrentDayKey(timeZone?: string | null): string {
  const effectiveTimeZone =
    timeZone ?? (typeof window === "undefined" ? DEFAULT_TIMEZONE : undefined);

  const [dayKey, setDayKey] = useState<string>(() =>
    getTodayDateString(new Date(), effectiveTimeZone),
  );

  useEffect(() => {
    const syncDayKey = () => {
      const nextKey = getTodayDateString(new Date(), effectiveTimeZone);
      setDayKey((prev) => (prev === nextKey ? prev : nextKey));
    };

    syncDayKey();
    return subscribeMinuteTicker(syncDayKey);
  }, [effectiveTimeZone]);

  return dayKey;
}
