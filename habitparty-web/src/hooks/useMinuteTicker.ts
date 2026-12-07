"use client";

import { useSyncExternalStore } from "react";

let currentMinuteTick = 0;
const listeners = new Set<() => void>();
let timerId: ReturnType<typeof setTimeout> | null = null;
let hasVisibilityListener = false;

function notifyListeners() {
  currentMinuteTick += 1;
  for (const listener of listeners) {
    listener();
  }
}

function scheduleNextMinuteTick() {
  if (timerId !== null || typeof window === "undefined") return;
  // Dispara logo após a virada de minuto para atualizar estados "Em andamento" / "Atrasado"
  const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 50;
  timerId = setTimeout(() => {
    timerId = null;
    if (listeners.size === 0) return;
    notifyListeners();
    scheduleNextMinuteTick();
  }, msUntilNextMinute);
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible" && listeners.size > 0) {
    notifyListeners();
  }
}

export function subscribeMinuteTicker(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    scheduleNextMinuteTick();
    if (!hasVisibilityListener) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
      hasVisibilityListener = true;
    }
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (hasVisibilityListener && typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
        hasVisibilityListener = false;
      }
    }
  };
}

function getSnapshot() {
  return currentMinuteTick;
}

function getServerSnapshot() {
  return 0;
}

const noopSubscribe = () => () => {};

/**
 * Sincroniza componentes de tarefa com um único ticker global por minuto
 * (e no retorno de foco da aba) sem criar múltiplos intervals por card.
 */
export function useMinuteTicker(enabled = true): number {
  return useSyncExternalStore(
    enabled ? subscribeMinuteTicker : noopSubscribe,
    getSnapshot,
    getServerSnapshot,
  );
}

// --- Ticker global por hora (para saudações e contagem regressiva em horas sem 60 renders/h) ---
let currentHourTick = 0;
const hourListeners = new Set<() => void>();
let hourTimerId: ReturnType<typeof setTimeout> | null = null;
let hasHourVisibilityListener = false;

function notifyHourListeners() {
  currentHourTick += 1;
  for (const listener of hourListeners) {
    listener();
  }
}

function scheduleNextHourTick() {
  if (hourTimerId !== null || typeof window === "undefined") return;
  const msUntilNextHour = 3_600_000 - (Date.now() % 3_600_000) + 100;
  hourTimerId = setTimeout(() => {
    hourTimerId = null;
    if (hourListeners.size === 0) return;
    notifyHourListeners();
    scheduleNextHourTick();
  }, msUntilNextHour);
}

function handleHourVisibilityChange() {
  if (document.visibilityState === "visible" && hourListeners.size > 0) {
    notifyHourListeners();
  }
}

function subscribeHourTicker(listener: () => void): () => void {
  hourListeners.add(listener);
  if (hourListeners.size === 1 && typeof window !== "undefined") {
    scheduleNextHourTick();
    if (!hasHourVisibilityListener) {
      document.addEventListener("visibilitychange", handleHourVisibilityChange);
      hasHourVisibilityListener = true;
    }
  }

  return () => {
    hourListeners.delete(listener);
    if (hourListeners.size === 0) {
      if (hourTimerId !== null) {
        clearTimeout(hourTimerId);
        hourTimerId = null;
      }
      if (hasHourVisibilityListener && typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleHourVisibilityChange,
        );
        hasHourVisibilityListener = false;
      }
    }
  };
}

function getHourSnapshot() {
  return currentHourTick;
}

/**
 * Ticker global alinhado à virada de hora (e retorno da aba), ideal para
 * saudações e contagens regressivas em horas sem re-renderizar a cada minuto.
 */
export function useHourTicker(enabled = true): number {
  return useSyncExternalStore(
    enabled ? subscribeHourTicker : noopSubscribe,
    getHourSnapshot,
    getServerSnapshot,
  );
}
