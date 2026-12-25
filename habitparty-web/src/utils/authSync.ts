export const AUTH_SYNC_CHANNEL_NAME = "habitparty:auth";
const AUTH_SYNC_STORAGE_KEY = "hp_auth_sync";

export type AuthSyncMessage =
  | {
      type: "refreshed";
      expiresInMs: number;
      sentAt: number;
    }
  | {
      type: "signed_out";
      reason: "logout" | "session_expired";
      sentAt: number;
    };

function parseAuthSyncMessage(raw: unknown): AuthSyncMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  const sentAt =
    typeof candidate.sentAt === "number" && Number.isFinite(candidate.sentAt)
      ? candidate.sentAt
      : null;
  if (sentAt === null) return null;

  if (
    candidate.type === "refreshed" &&
    typeof candidate.expiresInMs === "number" &&
    Number.isFinite(candidate.expiresInMs) &&
    candidate.expiresInMs >= 0
  ) {
    return {
      type: "refreshed",
      expiresInMs: candidate.expiresInMs,
      sentAt,
    };
  }

  if (
    candidate.type === "signed_out" &&
    (candidate.reason === "logout" || candidate.reason === "session_expired")
  ) {
    return {
      type: "signed_out",
      reason: candidate.reason,
      sentAt,
    };
  }

  return null;
}

function broadcastAuthMessage(message: AuthSyncMessage): void {
  if (typeof window === "undefined") return;

  if (typeof BroadcastChannel === "function") {
    try {
      const channel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
      channel.postMessage(message);
      channel.close();
      return;
    } catch {
      // Fallback para evento `storage` quando BroadcastChannel estiver indisponível
    }
  }

  try {
    window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(message));
    window.localStorage.removeItem(AUTH_SYNC_STORAGE_KEY);
  } catch {
    // Ignora ambientes com Web Storage bloqueado
  }
}

export function broadcastAuthRefreshed(expiresInMs: number): void {
  if (!Number.isFinite(expiresInMs) || expiresInMs < 0) return;
  broadcastAuthMessage({
    type: "refreshed",
    expiresInMs,
    sentAt: Date.now(),
  });
}

export function broadcastAuthSignedOut(
  reason: "logout" | "session_expired",
): void {
  broadcastAuthMessage({
    type: "signed_out",
    reason,
    sentAt: Date.now(),
  });
}

/**
 * Inscreve uma aba em eventos de autenticação originados em outras abas do mesmo navegador,
 * usando `BroadcastChannel` com fallback automático para `storage` em `localStorage`.
 */
export function subscribeAuthSync(
  onMessage: (message: AuthSyncMessage) => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel === "function") {
    try {
      channel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
      channel.addEventListener("message", (event: MessageEvent<unknown>) => {
        const parsed = parseAuthSyncMessage(event.data);
        if (parsed) {
          onMessage(parsed);
        }
      });
    } catch {
      channel = null;
    }
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = parseAuthSyncMessage(JSON.parse(event.newValue));
      if (parsed) {
        onMessage(parsed);
      }
    } catch {
      // Ignora payloads malformados
    }
  };

  if (channel === null) {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    if (channel !== null) {
      channel.close();
    } else {
      window.removeEventListener("storage", handleStorage);
    }
  };
}
