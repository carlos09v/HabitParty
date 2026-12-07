import type { BoardAlignment, ColumnWidthPreset } from "@/types/task-ui";
import type { ViewMode } from "@/types/ui";

/**
 * Persistência compacta em cookies SSR para preferências visuais do quadro `/tasks`:
 * - Modo de visualização (`card` | `list`)
 * - Layout do quadro por workspace (`alignment` + `columnWidths`, política LRU com teto de 20 ambientes)
 *
 * Espelha o padrão consolidado de `columnVisibility.ts` para eliminar flash visual na hidratação SSR.
 */

export const VIEW_MODE_MAP_COOKIE_NAME = "hp_view_mode_v1";
export const BOARD_LAYOUT_MAP_COOKIE_NAME = "hp_board_layout_v1";
const MAX_STORED_LAYOUT_WORKSPACES = 20;
const MAX_COOKIE_ENCODED_BYTES = 3600;

export interface PersistedBoardLayout {
  alignment: BoardAlignment;
  columnWidths: Record<string, ColumnWidthPreset>;
}

const VALID_WIDTH_PRESETS = new Set<ColumnWidthPreset>([
  "compact",
  "normal",
  "wide",
]);

export function isValidAlignment(value: unknown): value is BoardAlignment {
  return value === "left" || value === "center" || value === "right";
}

export function isValidColumnWidthPreset(
  value: unknown,
): value is ColumnWidthPreset {
  return (
    typeof value === "string" &&
    VALID_WIDTH_PRESETS.has(value as ColumnWidthPreset)
  );
}

function isValidViewMode(value: unknown): value is ViewMode {
  return value === "card" || value === "list";
}

export function sanitizeColumnWidthsMap(
  raw: unknown,
): Record<string, ColumnWidthPreset> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const sanitized: Record<string, ColumnWidthPreset> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidColumnWidthPreset(value)) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function readBrowserCookieValue(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const prefix = `${name}=`;
  const cookies = document.cookie.split(";");
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return undefined;
}

/**
 * Serializa um mapa LRU em URI-encoded JSON garantindo simultaneamente teto de entradas
 * e teto seguro em bytes para nunca exceder o limite de 4 KB por cookie nos navegadores.
 */
export function serializeBoundedCookieMap<T>(
  entries: ReadonlyArray<readonly [string, T]>,
  maxEntries: number,
  maxEncodedBytes = MAX_COOKIE_ENCODED_BYTES,
): string {
  let trimmed =
    entries.length > maxEntries ? entries.slice(-maxEntries) : [...entries];
  let encoded = encodeURIComponent(JSON.stringify(Object.fromEntries(trimmed)));
  while (encoded.length > maxEncodedBytes && trimmed.length > 1) {
    trimmed = trimmed.slice(1);
    encoded = encodeURIComponent(JSON.stringify(Object.fromEntries(trimmed)));
  }
  return encoded;
}

function parseViewModeMap(
  rawValue: string | undefined,
): Record<string, ViewMode> {
  if (!rawValue) return {};
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(rawValue));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, ViewMode> = {};
    for (const [key, val] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (typeof key === "string" && isValidViewMode(val)) {
        result[key] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function parseBoardLayoutMap(
  rawValue: string | undefined,
): Record<string, PersistedBoardLayout> {
  if (!rawValue) return {};
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(rawValue));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, PersistedBoardLayout> = {};
    for (const [wsId, val] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (!val || typeof val !== "object" || Array.isArray(val)) continue;
      const record = val as Record<string, unknown>;
      result[wsId] = {
        alignment: isValidAlignment(record.alignment)
          ? record.alignment
          : "left",
        columnWidths: sanitizeColumnWidthsMap(record.columnWidths),
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function readViewModeFromCookieStore(
  cookieStore: { get: (name: string) => { value: string } | undefined },
  key: string,
): ViewMode | undefined {
  const raw = cookieStore.get(VIEW_MODE_MAP_COOKIE_NAME)?.value;
  if (!raw) return undefined;
  const map = parseViewModeMap(raw);
  return map[key];
}

export function persistViewModeCookie(key: string, mode: ViewMode): void {
  if (typeof document === "undefined") return;
  try {
    const current = parseViewModeMap(
      readBrowserCookieValue(VIEW_MODE_MAP_COOKIE_NAME),
    );
    current[key] = mode;
    // biome-ignore lint/suspicious/noDocumentCookie: Persiste modo de visualização para renderização SSR sem flash
    document.cookie = `${VIEW_MODE_MAP_COOKIE_NAME}=${encodeURIComponent(
      JSON.stringify(current),
    )}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // falha silenciosa em ambientes restritos
  }
}

export function readBoardLayoutFromCookieStore(
  cookieStore: { get: (name: string) => { value: string } | undefined },
  workspaceId: string | null | undefined,
): PersistedBoardLayout | undefined {
  if (!workspaceId) return undefined;
  const raw = cookieStore.get(BOARD_LAYOUT_MAP_COOKIE_NAME)?.value;
  if (!raw) return undefined;
  const map = parseBoardLayoutMap(raw);
  return map[workspaceId];
}

export function persistBoardLayoutCookie(
  workspaceId: string | null | undefined,
  layout: PersistedBoardLayout,
): void {
  if (!workspaceId || typeof document === "undefined") return;
  try {
    const current = parseBoardLayoutMap(
      readBrowserCookieValue(BOARD_LAYOUT_MAP_COOKIE_NAME),
    );
    // Remove entradas de largura padrão ("normal") para manter o cookie super compacto
    const compactWidths: Record<string, ColumnWidthPreset> = {};
    for (const [colId, preset] of Object.entries(layout.columnWidths)) {
      if (preset !== "normal") {
        compactWidths[colId] = preset;
      }
    }
    delete current[workspaceId];
    current[workspaceId] = {
      alignment: layout.alignment,
      columnWidths: compactWidths,
    };

    const encoded = serializeBoundedCookieMap(
      Object.entries(current),
      MAX_STORED_LAYOUT_WORKSPACES,
    );

    // biome-ignore lint/suspicious/noDocumentCookie: Consolida layout do quadro Kanban por workspace para SSR sem flash
    document.cookie = `${BOARD_LAYOUT_MAP_COOKIE_NAME}=${encoded}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // falha silenciosa em ambientes restritos
  }
}
