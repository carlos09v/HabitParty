import type { UiStyle, UiStyleAttr } from "@/types/ui";

export const DEFAULT_UI_STYLE: UiStyle = "CLEAN";
export const COLORFUL_UI_STYLE: UiStyle = "COLORFUL";
export const UI_STYLE_COOKIE_NAME = "uiStyle";

export function isValidUiStyle(value: unknown): value is UiStyle {
  return value === "CLEAN" || value === "COLORFUL";
}

export function parseUiStyleValue(value: unknown): UiStyle | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  if (normalized === "CLEAN") return "CLEAN";
  if (normalized === "COLORFUL") return "COLORFUL";
  return null;
}

export function resolveUiStyle(value: unknown): UiStyle {
  return parseUiStyleValue(value) ?? DEFAULT_UI_STYLE;
}

export function toUiStyleAttribute(style: UiStyle): UiStyleAttr {
  return style === "COLORFUL" ? "colorful" : "clean";
}

/**
 * Reconcilia o estilo visual da interface entre cookie imediato (anti-FOUC)
 * e preferência persistida no perfil do usuário.
 */
export function resolveUiStyleSessionState(params: {
  cookieUiStyle?: unknown;
  userUiStyle?: unknown;
  fallbackUiStyle?: unknown;
}): UiStyle {
  const fromCookie = parseUiStyleValue(params.cookieUiStyle);
  if (fromCookie) return fromCookie;

  const fromUser = parseUiStyleValue(params.userUiStyle);
  if (fromUser) return fromUser;

  return resolveUiStyle(params.fallbackUiStyle);
}
