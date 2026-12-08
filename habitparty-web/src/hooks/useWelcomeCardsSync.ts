"use client";

import { useEffect, useMemo, useRef } from "react";
import { updateHiddenWelcomeCardsAction } from "@/actions/userActions";
import { useUserStore } from "@/store/userStore";
import { useWelcomeCardsStore } from "@/store/welcomeCardsStore";
import type { UserResponseDTO } from "@/types/user";

const SYNC_DEBOUNCE_MS = 700;

function normalizeHiddenCards(
  cards: readonly string[] | null | undefined,
): string[] {
  if (!Array.isArray(cards) || cards.length === 0) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of cards) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    normalized.push(trimmed);
  }
  return normalized;
}

function serializeCanonical(cards: readonly string[]): string {
  return JSON.stringify([...cards].sort());
}

/**
 * Sincroniza bidirecionalmente `hiddenWelcomeCards` entre o servidor (`User.hiddenWelcomeCards`)
 * e a store local (`useWelcomeCardsStore`), garantindo consistência cross-device sem perder
 * resposta instantânea na interface nem reverter toggles durante requests em voo.
 */
export function useWelcomeCardsSync(user: UserResponseDTO | null): void {
  const hydratedUserIdRef = useRef<string | null>(null);
  const isHydratingRef = useRef(false);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightCountRef = useRef(0);
  const latestSyncSeqRef = useRef(0);

  const userId = user?.id ?? null;
  const serverHiddenCardsProp = user?.hiddenWelcomeCards;
  const hasServerHiddenCards = Array.isArray(serverHiddenCardsProp);

  const normalizedServerCards = useMemo(
    () =>
      hasServerHiddenCards ? normalizeHiddenCards(serverHiddenCardsProp) : null,
    [hasServerHiddenCards, serverHiddenCardsProp],
  );
  const serverHiddenCardsJson = useMemo(
    () =>
      normalizedServerCards !== null
        ? serializeCanonical(normalizedServerCards)
        : null,
    [normalizedServerCards],
  );

  // 1. Hidrata store local a partir do servidor na troca de usuário ou atualização remota sem edição/sync pendente
  useEffect(() => {
    if (!userId) {
      hydratedUserIdRef.current = null;
      lastSyncedJsonRef.current = null;
      return;
    }

    const isNewUser = hydratedUserIdRef.current !== userId;
    if (!isNewUser) {
      if (
        normalizedServerCards === null ||
        serverHiddenCardsJson === null ||
        debounceTimerRef.current !== null ||
        inFlightCountRef.current > 0 ||
        serverHiddenCardsJson === lastSyncedJsonRef.current
      ) {
        return;
      }
    }

    hydratedUserIdRef.current = userId;

    if (normalizedServerCards !== null) {
      isHydratingRef.current = true;
      try {
        useWelcomeCardsStore
          .getState()
          .hydrateFromServer(normalizedServerCards);
      } finally {
        isHydratingRef.current = false;
      }
    }

    lastSyncedJsonRef.current = serializeCanonical(
      normalizeHiddenCards(useWelcomeCardsStore.getState().hiddenCards),
    );
  }, [userId, normalizedServerCards, serverHiddenCardsJson]);

  // 2. Assina alterações locais e persiste no servidor com debounce silencioso
  useEffect(() => {
    if (!userId) return;

    const flushSyncNow = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (isHydratingRef.current) return;
      if (useUserStore.getState().user?.id !== userId) return;

      const payload = normalizeHiddenCards(
        useWelcomeCardsStore.getState().hiddenCards,
      );
      const serialized = serializeCanonical(payload);
      if (serialized === lastSyncedJsonRef.current) {
        return;
      }
      lastSyncedJsonRef.current = serialized;
      const seq = ++latestSyncSeqRef.current;
      inFlightCountRef.current += 1;

      void updateHiddenWelcomeCardsAction(payload)
        .then((res) => {
          if (seq !== latestSyncSeqRef.current) return;
          if (res.success) {
            if (
              res.data?.hiddenWelcomeCards &&
              useUserStore.getState().user?.id === userId
            ) {
              const syncedCanonical = serializeCanonical(
                normalizeHiddenCards(res.data.hiddenWelcomeCards),
              );
              lastSyncedJsonRef.current = syncedCanonical;
              useUserStore.getState().updateUserPartial({
                hiddenWelcomeCards: res.data.hiddenWelcomeCards,
              });
            }
          } else {
            lastSyncedJsonRef.current = null;
          }
        })
        .catch(() => {
          if (seq === latestSyncSeqRef.current) {
            lastSyncedJsonRef.current = null;
          }
        })
        .finally(() => {
          inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        });
    };

    const scheduleSync = () => {
      if (isHydratingRef.current) return;
      if (useUserStore.getState().user?.id !== userId) return;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(flushSyncNow, SYNC_DEBOUNCE_MS);
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        debounceTimerRef.current !== null
      ) {
        flushSyncNow();
      }
    };

    const handlePageHide = () => {
      if (debounceTimerRef.current !== null) {
        flushSyncNow();
      }
    };

    const unsub = useWelcomeCardsStore.subscribe(scheduleSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      unsub();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      if (debounceTimerRef.current !== null) {
        flushSyncNow();
      }
    };
  }, [userId]);
}
