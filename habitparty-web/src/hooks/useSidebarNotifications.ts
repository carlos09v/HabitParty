"use client";

import { useLocale } from "next-intl";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import {
  getSidebarNotificationsAction,
  type SidebarNotification,
} from "@/actions/notificationActions";
import {
  markSocialNotificationsSeenAction,
  respondFriendRequestAction,
} from "@/actions/socialActions";
import { useCurrentDayKey } from "@/hooks/useCurrentDayKey";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import { getTodayDateString } from "@/utils";
import { soundEffects } from "@/utils/soundEffects";

export type FriendRequestStatus = "pending" | "accepted" | "declined";

const DISMISSED_STORAGE_PREFIX = "habitparty:notifications-dismissed:";
const ALERTED_SESSION_PREFIX = "habitparty:notifications-alerted:";
const NOTIFICATION_STALE_MS = 20_000;
const TASKS_CHANGED_DEBOUNCE_MS = 4_500;

const alertedIdsMemoryCache = new Map<string, Set<string>>();
const prunedDaysCache = new Set<string>();

interface NotificationsStoreSnapshot {
  notifications: SidebarNotification[];
  dismissedIds: Set<string>;
  dismissedDateStr: string;
  friendRequestState: Record<string, FriendRequestStatus>;
  isPending: boolean;
  lastFetchedAt: number;
}

const EMPTY_SET = new Set<string>();

const SERVER_SNAPSHOT: NotificationsStoreSnapshot = {
  notifications: [],
  dismissedIds: EMPTY_SET,
  dismissedDateStr: "",
  friendRequestState: {},
  isPending: false,
  lastFetchedAt: 0,
};

let storeSnapshot: NotificationsStoreSnapshot = {
  notifications: [],
  dismissedIds: EMPTY_SET,
  dismissedDateStr: "",
  friendRequestState: {},
  isPending: false,
  lastFetchedAt: 0,
};

const storeListeners = new Set<() => void>();
let activeConsumers = 0;
let inFlightPromise: Promise<void> | null = null;
let inFlightRequestSeq = 0;
let latestRequestSeq = 0;
let hasScheduledInitialIdleLoad = false;
let initialIdleId: number | null = null;
let initialTimerId: ReturnType<typeof globalThis.setTimeout> | null = null;
let tasksDebounceTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
let tasksIdleCallbackId: number | null = null;
let pendingRefreshWhenVisible = false;
let listenersAttached = false;

function emitStoreChange(): void {
  for (const listener of storeListeners) {
    listener();
  }
}

function setStoreSnapshot(
  updater: (prev: NotificationsStoreSnapshot) => NotificationsStoreSnapshot,
): void {
  storeSnapshot = updater(storeSnapshot);
  emitStoreChange();
}

function subscribeStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getStoreSnapshot(): NotificationsStoreSnapshot {
  return storeSnapshot;
}

function getServerStoreSnapshot(): NotificationsStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function getDismissedStorageKey(dateStr: string): string {
  return `${DISMISSED_STORAGE_PREFIX}${dateStr}`;
}

function pruneStaleDayStorageKeys(
  storage: Storage | undefined,
  prefix: string,
  activeKey: string,
): void {
  if (!storage) return;
  try {
    const staleKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(prefix) && key !== activeKey) {
        staleKeys.push(key);
      }
    }
    for (const key of staleKeys) {
      storage.removeItem(key);
    }
  } catch {
    // Ignora caso o Web Storage esteja bloqueado
  }
}

function ensureStoragePrunedForDay(dateStr: string): void {
  if (typeof window === "undefined" || prunedDaysCache.has(dateStr)) return;
  prunedDaysCache.add(dateStr);
  pruneStaleDayStorageKeys(
    window.localStorage,
    DISMISSED_STORAGE_PREFIX,
    getDismissedStorageKey(dateStr),
  );
  pruneStaleDayStorageKeys(
    window.sessionStorage,
    ALERTED_SESSION_PREFIX,
    `${ALERTED_SESSION_PREFIX}${dateStr}`,
  );
}

function readStoredIdSet(
  storage: Storage | undefined,
  key: string,
): Set<string> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === "string"));
  } catch {
    return new Set();
  }
}

function writeStoredIdSet(key: string, ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignora falha de escrita no localStorage
  }
}

function getAlertedIdsForDay(dateStr: string): Set<string> {
  let cached = alertedIdsMemoryCache.get(dateStr);
  if (!cached) {
    cached = readStoredIdSet(
      typeof window !== "undefined" ? window.sessionStorage : undefined,
      `${ALERTED_SESSION_PREFIX}${dateStr}`,
    );
    alertedIdsMemoryCache.set(dateStr, cached);
  }
  return cached;
}

function markNotificationsAlerted(dateStr: string, ids: string[]): void {
  if (ids.length === 0) return;
  const alerted = getAlertedIdsForDay(dateStr);
  for (const id of ids) {
    alerted.add(id);
  }
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${ALERTED_SESSION_PREFIX}${dateStr}`,
      JSON.stringify(Array.from(alerted)),
    );
  } catch {
    // Ignora erro caso sessionStorage não esteja disponível
  }
}

export function getNotificationIdentityKeys(n: SidebarNotification): string[] {
  return n.dismissKeys && n.dismissKeys.length > 0 ? n.dismissKeys : [n.id];
}

export function isSidebarNotificationRead(
  n: SidebarNotification,
  dismissedIds: Set<string>,
): boolean {
  if (n.socialNotificationId) {
    return Boolean(n.persistedSeen);
  }
  return getNotificationIdentityKeys(n).every((key) => dismissedIds.has(key));
}

function resolveCurrentLocalDateStr(): string {
  return getTodayDateString(new Date(), useUserStore.getState().user?.timezone);
}

function syncDismissedIdsForDate(dateStr: string): void {
  if (typeof window === "undefined") return;
  ensureStoragePrunedForDay(dateStr);
  const nextDismissed = readStoredIdSet(
    window.localStorage,
    getDismissedStorageKey(dateStr),
  );
  setStoreSnapshot((prev) => ({
    ...prev,
    dismissedIds: nextDismissed,
    dismissedDateStr: dateStr,
  }));
}

function cancelScheduledNotificationWork(): void {
  if (typeof window === "undefined") return;
  if (initialIdleId !== null && "cancelIdleCallback" in window) {
    window.cancelIdleCallback(initialIdleId);
    initialIdleId = null;
  }
  if (initialTimerId !== null) {
    globalThis.clearTimeout(initialTimerId);
    initialTimerId = null;
  }
  if (tasksDebounceTimer !== null) {
    globalThis.clearTimeout(tasksDebounceTimer);
    tasksDebounceTimer = null;
  }
  if (tasksIdleCallbackId !== null && "cancelIdleCallback" in window) {
    window.cancelIdleCallback(tasksIdleCallbackId);
    tasksIdleCallbackId = null;
  }
}

function isFocusWorkCurrentlyRunning(): boolean {
  const s = useFocusTimerStore.getState();
  return s.isActive && !s.isPaused && s.phase === "WORK";
}

function loadNotifications(options?: {
  force?: boolean;
  playAlertOnNew?: boolean;
}): Promise<void> {
  const { force = false, playAlertOnNew = false } = options ?? {};

  if (
    !force &&
    storeSnapshot.lastFetchedAt > 0 &&
    Date.now() - storeSnapshot.lastFetchedAt < NOTIFICATION_STALE_MS
  ) {
    return Promise.resolve();
  }

  if (!force && inFlightPromise) {
    return inFlightPromise;
  }

  const reqSeq = ++latestRequestSeq;
  inFlightRequestSeq = reqSeq;
  setStoreSnapshot((prev) =>
    prev.isPending ? prev : { ...prev, isPending: true },
  );

  const run = (async () => {
    try {
      const now = new Date();
      const userTimeZone = useUserStore.getState().user?.timezone;
      const localDateStr = getTodayDateString(now, userTimeZone);
      const res = await getSidebarNotificationsAction(
        localDateStr,
        now.getTimezoneOffset(),
      );

      if (reqSeq !== latestRequestSeq) return;

      const dismissedForDay =
        storeSnapshot.dismissedDateStr === localDateStr
          ? storeSnapshot.dismissedIds
          : readStoredIdSet(
              typeof window !== "undefined" ? window.localStorage : undefined,
              getDismissedStorageKey(localDateStr),
            );

      setStoreSnapshot((prev) => ({
        ...prev,
        notifications: res.notifications,
        dismissedIds: dismissedForDay,
        dismissedDateStr: localDateStr,
        isPending: false,
        lastFetchedAt: Date.now(),
      }));

      if (
        !playAlertOnNew ||
        res.notifications.length === 0 ||
        isFocusWorkCurrentlyRunning()
      ) {
        return;
      }

      const activeUnseenKeys = res.notifications
        .filter((n) => !isSidebarNotificationRead(n, dismissedForDay))
        .flatMap((n) => getNotificationIdentityKeys(n));

      if (activeUnseenKeys.length === 0) return;

      const alreadyAlerted = getAlertedIdsForDay(localDateStr);
      const unalertedKeys = activeUnseenKeys.filter(
        (key) => !alreadyAlerted.has(key),
      );
      if (unalertedKeys.length === 0) return;

      markNotificationsAlerted(localDateStr, activeUnseenKeys);
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        soundEffects.playNotificationSound();
      }
    } catch {
      if (reqSeq === latestRequestSeq) {
        setStoreSnapshot((prev) =>
          prev.isPending ? { ...prev, isPending: false } : prev,
        );
      }
    } finally {
      if (inFlightRequestSeq === reqSeq) {
        inFlightPromise = null;
      }
    }
  })();

  inFlightPromise = run;
  return run;
}

function scheduleDebouncedTasksRefresh(): void {
  if (typeof window === "undefined") return;
  if (tasksDebounceTimer) {
    globalThis.clearTimeout(tasksDebounceTimer);
  }
  if (tasksIdleCallbackId !== null && "cancelIdleCallback" in window) {
    window.cancelIdleCallback(tasksIdleCallbackId);
    tasksIdleCallbackId = null;
  }

  tasksDebounceTimer = globalThis.setTimeout(() => {
    tasksDebounceTimer = null;
    if (document.visibilityState === "hidden") {
      pendingRefreshWhenVisible = true;
      return;
    }
    if ("requestIdleCallback" in window) {
      tasksIdleCallbackId = window.requestIdleCallback(
        () => {
          tasksIdleCallbackId = null;
          if (document.visibilityState === "hidden") {
            pendingRefreshWhenVisible = true;
            return;
          }
          void loadNotifications({ force: true, playAlertOnNew: false });
        },
        { timeout: 3000 },
      );
    } else {
      void loadNotifications({ force: true, playAlertOnNew: false });
    }
  }, TASKS_CHANGED_DEBOUNCE_MS);
}

function handleTasksUpdated(event: Event): void {
  const detail = (
    event as CustomEvent<{
      completedToday?: boolean;
      skipNotificationsRefresh?: boolean;
    }>
  ).detail;
  if (detail?.skipNotificationsRefresh) {
    return;
  }
  if (detail?.completedToday) {
    setStoreSnapshot((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== "alert-streak"),
    }));
  }
  scheduleDebouncedTasksRefresh();
}

function handleFocusTaskCompleted(): void {
  setStoreSnapshot((prev) => ({
    ...prev,
    notifications: prev.notifications.filter((n) => n.id !== "alert-streak"),
  }));
  scheduleDebouncedTasksRefresh();
}

function handleNotificationsChanged(): void {
  if (
    typeof document !== "undefined" &&
    document.visibilityState === "hidden"
  ) {
    pendingRefreshWhenVisible = true;
    return;
  }
  void loadNotifications({ force: true, playAlertOnNew: false });
}

function handleVisibilityChange(): void {
  if (
    typeof document !== "undefined" &&
    document.visibilityState === "visible" &&
    pendingRefreshWhenVisible
  ) {
    pendingRefreshWhenVisible = false;
    void loadNotifications({ force: true, playAlertOnNew: false });
  }
}

function attachGlobalNotificationCoordinator(): void {
  if (typeof window === "undefined") return;
  if (!listenersAttached) {
    listenersAttached = true;
    window.addEventListener("habitparty:tasks-changed", handleTasksUpdated);
    window.addEventListener(
      "habitparty:task-completed-from-focus",
      handleFocusTaskCompleted,
    );
    window.addEventListener(
      "habitparty:notifications-changed",
      handleNotificationsChanged,
    );
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  if (!hasScheduledInitialIdleLoad) {
    hasScheduledInitialIdleLoad = true;
    if ("requestIdleCallback" in window) {
      initialIdleId = window.requestIdleCallback(
        () => {
          initialIdleId = null;
          void loadNotifications({ force: false, playAlertOnNew: true });
        },
        { timeout: 2000 },
      );
    } else {
      initialTimerId = globalThis.setTimeout(() => {
        initialTimerId = null;
        void loadNotifications({ force: false, playAlertOnNew: true });
      }, 1500);
    }
  }
}

function detachGlobalNotificationCoordinator(): void {
  cancelScheduledNotificationWork();
  hasScheduledInitialIdleLoad = false;
  if (typeof window === "undefined" || !listenersAttached) return;
  listenersAttached = false;
  window.removeEventListener("habitparty:tasks-changed", handleTasksUpdated);
  window.removeEventListener(
    "habitparty:task-completed-from-focus",
    handleFocusTaskCompleted,
  );
  window.removeEventListener(
    "habitparty:notifications-changed",
    handleNotificationsChanged,
  );
  document.removeEventListener("visibilitychange", handleVisibilityChange);
}

/**
 * Limpa estado em memória e caches de alertas da central de notificações
 * ao encerrar sessão, excluir ou trocar de conta.
 */
export function clearNotificationsClientState(): void {
  latestRequestSeq += 1;
  inFlightPromise = null;
  hasScheduledInitialIdleLoad = false;
  pendingRefreshWhenVisible = false;
  cancelScheduledNotificationWork();
  alertedIdsMemoryCache.clear();
  prunedDaysCache.clear();
  setStoreSnapshot(() => ({
    notifications: [],
    dismissedIds: EMPTY_SET,
    dismissedDateStr: "",
    friendRequestState: {},
    isPending: false,
    lastFetchedAt: 0,
  }));
}

function markSocialNotificationSeenOptimistically(
  socialId: string,
  persistOnServer = true,
): void {
  setStoreSnapshot((prev) => ({
    ...prev,
    notifications: prev.notifications.map((item) =>
      item.socialNotificationId === socialId
        ? { ...item, persistedSeen: true }
        : item,
    ),
  }));
  if (persistOnServer) {
    void markSocialNotificationsSeenAction(socialId);
  }
}

export function useSidebarNotifications() {
  const locale = useLocale();
  const userTimezone = useUserStore((s) => s.user?.timezone);
  const currentDayKey = useCurrentDayKey(userTimezone);
  const prevDayKeyRef = useRef<string | null>(null);
  const prevLocaleRef = useRef<string>(locale);

  const snapshot = useSyncExternalStore(
    subscribeStore,
    getStoreSnapshot,
    getServerStoreSnapshot,
  );

  // Registra listeners globais e dispara carregamento inicial único enquanto houver alguma Sidebar montada
  useEffect(() => {
    activeConsumers += 1;
    attachGlobalNotificationCoordinator();

    return () => {
      activeConsumers = Math.max(0, activeConsumers - 1);
      if (activeConsumers === 0) {
        detachGlobalNotificationCoordinator();
      }
    };
  }, []);

  // Sincroniza leitura/limpeza do localStorage no mount e ao virar a meia-noite
  useEffect(() => {
    syncDismissedIdsForDate(currentDayKey);
    if (
      prevDayKeyRef.current !== null &&
      prevDayKeyRef.current !== currentDayKey
    ) {
      void loadNotifications({ force: true, playAlertOnNew: false });
    }
    prevDayKeyRef.current = currentDayKey;
  }, [currentDayKey]);

  // Recarrega títulos/descrições traduzidas caso o idioma mude sem reload
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      void loadNotifications({ force: true, playAlertOnNew: false });
    }
  }, [locale]);

  const refreshIfStale = useCallback(() => {
    void loadNotifications({ force: false, playAlertOnNew: false });
  }, []);

  const markSingleRead = useCallback((n: SidebarNotification) => {
    if (n.socialNotificationId) {
      markSocialNotificationSeenOptimistically(n.socialNotificationId, true);
      return;
    }

    const keys = getNotificationIdentityKeys(n);
    const activeDateStr = resolveCurrentLocalDateStr();
    setStoreSnapshot((prev) => {
      const baseSet =
        prev.dismissedDateStr === activeDateStr
          ? prev.dismissedIds
          : readStoredIdSet(
              typeof window !== "undefined" ? window.localStorage : undefined,
              getDismissedStorageKey(activeDateStr),
            );
      if (keys.every((k) => baseSet.has(k))) return prev;
      const next = new Set(baseSet);
      for (const key of keys) {
        next.add(key);
      }
      writeStoredIdSet(getDismissedStorageKey(activeDateStr), next);
      return {
        ...prev,
        dismissedIds: next,
        dismissedDateStr: activeDateStr,
      };
    });
  }, []);

  const markAllRead = useCallback((unreadItems: SidebarNotification[]) => {
    const hasSocialUnread = unreadItems.some((n) =>
      Boolean(n.socialNotificationId),
    );
    if (hasSocialUnread) {
      void markSocialNotificationsSeenAction();
    }

    const localKeys = unreadItems
      .filter((n) => !n.socialNotificationId)
      .flatMap((n) => getNotificationIdentityKeys(n));

    const activeDateStr = resolveCurrentLocalDateStr();
    setStoreSnapshot((prev) => {
      let nextDismissed =
        prev.dismissedDateStr === activeDateStr
          ? prev.dismissedIds
          : readStoredIdSet(
              typeof window !== "undefined" ? window.localStorage : undefined,
              getDismissedStorageKey(activeDateStr),
            );

      if (localKeys.length > 0) {
        const updated = new Set(nextDismissed);
        for (const key of localKeys) {
          updated.add(key);
        }
        writeStoredIdSet(getDismissedStorageKey(activeDateStr), updated);
        nextDismissed = updated;
      }

      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.socialNotificationId ? { ...n, persistedSeen: true } : n,
        ),
        dismissedIds: nextDismissed,
        dismissedDateStr: activeDateStr,
      };
    });
  }, []);

  const markSeenOnNavigate = useCallback((n: SidebarNotification) => {
    if (n.socialNotificationId && !n.persistedSeen) {
      markSocialNotificationSeenOptimistically(n.socialNotificationId, true);
    }
  }, []);

  const respondFriendRequest = useCallback(
    async (
      n: SidebarNotification,
      accept: boolean,
    ): Promise<{ success: boolean; error?: string }> => {
      if (!n.referenceId) {
        return { success: false };
      }
      const friendshipId = n.referenceId;
      setStoreSnapshot((prev) => ({
        ...prev,
        friendRequestState: { ...prev.friendRequestState, [n.id]: "pending" },
      }));

      const result = await respondFriendRequestAction(friendshipId, accept);

      if (!result.success) {
        setStoreSnapshot((prev) => {
          const nextState = { ...prev.friendRequestState };
          delete nextState[n.id];
          return { ...prev, friendRequestState: nextState };
        });
        return { success: false, error: result.error };
      }

      setStoreSnapshot((prev) => ({
        ...prev,
        friendRequestState: {
          ...prev.friendRequestState,
          [n.id]: accept ? "accepted" : "declined",
        },
        notifications: prev.notifications.map((item) =>
          item.id === n.id ? { ...item, persistedSeen: true } : item,
        ),
      }));
      return { success: true };
    },
    [],
  );

  return {
    notifications: snapshot.notifications,
    dismissedIds: snapshot.dismissedIds,
    friendRequestState: snapshot.friendRequestState,
    isPending: snapshot.isPending,
    refreshIfStale,
    markSingleRead,
    markAllRead,
    markSeenOnNavigate,
    respondFriendRequest,
  };
}
