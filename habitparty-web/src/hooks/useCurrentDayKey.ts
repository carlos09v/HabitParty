"use client";

import { useCallback, useSyncExternalStore } from "react";
import { subscribeMinuteTicker } from "@/hooks/useMinuteTicker";
import { DEFAULT_TIMEZONE, getTodayDateString } from "@/utils/date";

const LOCAL_TIMEZONE_KEY = "__local__";

interface DayClockEntry {
  timeZone: string | undefined;
  dayKey: string;
  listeners: Set<() => void>;
}

const entriesByTimeZone = new Map<string, DayClockEntry>();
let unsubscribeMinuteTicker: (() => void) | null = null;

function toEntryKey(timeZone: string | undefined): string {
  return timeZone ?? LOCAL_TIMEZONE_KEY;
}

function syncAllDayClocks(): void {
  const now = new Date();
  for (const entry of entriesByTimeZone.values()) {
    const nextKey = getTodayDateString(now, entry.timeZone);
    if (nextKey !== entry.dayKey) {
      entry.dayKey = nextKey;
      for (const listener of entry.listeners) {
        listener();
      }
    }
  }
}

function ensureTickerRunning(): void {
  if (unsubscribeMinuteTicker || entriesByTimeZone.size === 0) return;
  unsubscribeMinuteTicker = subscribeMinuteTicker(syncAllDayClocks);
}

function stopTickerIfIdle(): void {
  if (entriesByTimeZone.size > 0 || !unsubscribeMinuteTicker) return;
  unsubscribeMinuteTicker();
  unsubscribeMinuteTicker = null;
}

function getOrCreateEntry(timeZone: string | undefined): DayClockEntry {
  const key = toEntryKey(timeZone);
  let entry = entriesByTimeZone.get(key);
  if (!entry) {
    entry = {
      timeZone,
      dayKey: getTodayDateString(new Date(), timeZone),
      listeners: new Set(),
    };
    entriesByTimeZone.set(key, entry);
  }
  return entry;
}

function subscribeDayKey(
  timeZone: string | undefined,
  listener: () => void,
): () => void {
  const key = toEntryKey(timeZone);
  const entry = getOrCreateEntry(timeZone);
  entry.listeners.add(listener);
  ensureTickerRunning();

  // Garante alinhamento imediato caso o relógio do sistema tenha avançado antes da inscrição
  const freshKey = getTodayDateString(new Date(), entry.timeZone);
  if (freshKey !== entry.dayKey) {
    entry.dayKey = freshKey;
    for (const cb of entry.listeners) {
      cb();
    }
  }

  return () => {
    const current = entriesByTimeZone.get(key);
    if (!current) return;
    current.listeners.delete(listener);
    if (current.listeners.size === 0) {
      entriesByTimeZone.delete(key);
      stopTickerIfIdle();
    }
  };
}

function getDayKeySnapshot(timeZone: string | undefined): string {
  const key = toEntryKey(timeZone);
  const existing = entriesByTimeZone.get(key);
  if (existing) return existing.dayKey;
  return getTodayDateString(new Date(), timeZone);
}

/**
 * Mantém a chave civil de hoje (`YYYY-MM-DD`) sincronizada com a virada da meia-noite
 * usando um único clock compartilhado por fuso horário ativo (1 cálculo/minuto no app inteiro),
 * sem re-renders por minuto e sem mismatch de hidratação SSR.
 */
export function useCurrentDayKey(timeZone?: string | null): string {
  const clientTimeZone = timeZone ?? undefined;
  const serverTimeZone = timeZone ?? DEFAULT_TIMEZONE;

  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      subscribeDayKey(clientTimeZone, onStoreChange),
    [clientTimeZone],
  );

  const getSnapshot = useCallback(
    () => getDayKeySnapshot(clientTimeZone),
    [clientTimeZone],
  );

  const getServerSnapshot = useCallback(
    () => getTodayDateString(new Date(), serverTimeZone),
    [serverTimeZone],
  );

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
