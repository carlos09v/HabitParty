/**
 * Valida e normaliza uma URL externa permitindo exclusivamente os protocolos http:// e https://,
 * bloqueando esquemas inseguros (javascript:, data:, file:, etc.).
 */
function normalizeCandidateUrl(trimmed: string): string {
  if (trimmed.includes("://")) {
    return trimmed;
  }
  const authorityEndCandidates = [
    trimmed.indexOf("/"),
    trimmed.indexOf("?"),
    trimmed.indexOf("#"),
  ].filter((idx) => idx >= 0);
  const authorityEnd =
    authorityEndCandidates.length > 0
      ? Math.min(...authorityEndCandidates)
      : trimmed.length;
  const authority = trimmed.slice(0, authorityEnd);
  const colonIdx = authority.indexOf(":");
  if (colonIdx >= 0) {
    const beforeColon = authority.slice(0, colonIdx);
    const afterColon = authority.slice(colonIdx + 1);
    const looksLikeDomainWithPort =
      beforeColon.includes(".") && /^\d{1,5}$/.test(afterColon);
    if (!looksLikeDomainWithPort) {
      return trimmed;
    }
  }
  return `https://${trimmed}`;
}

export function normalizeSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = normalizeCandidateUrl(trimmed);
  const autoPrefixed = candidate !== trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (autoPrefixed) {
      const host = parsed.hostname;
      if (
        !host ||
        !host.includes(".") ||
        host.startsWith(".") ||
        host.endsWith(".") ||
        host.includes("..") ||
        /\s/.test(trimmed)
      ) {
        return null;
      }
    }
    return candidate;
  } catch {
    return null;
  }
}

export function toSafeExternalUrl(raw?: string | null): string | null {
  return normalizeSafeExternalUrl(raw);
}

export interface TextLinkSegment {
  id: string;
  type: "text" | "link";
  value: string;
  href?: string;
}

const URL_IN_TEXT_REGEX =
  /https?:\/\/[^\s<>()]+(?:\([^\s<>()]*\)[^\s<>()]*)*/gi;

/**
 * Divide um texto plano em segmentos de texto e links http/https seguros para exibição em UI.
 */
export function splitTextWithSafeLinks(text: string): TextLinkSegment[] {
  if (!text) return [];
  const segments: TextLinkSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_IN_TEXT_REGEX)) {
    const idx = match.index ?? 0;
    let rawUrl = match[0];
    // Remove pontuação final comum fora da URL (ex.: ")", ".", ",", ";")
    while (/[.,;:!?)]$/.test(rawUrl)) {
      rawUrl = rawUrl.slice(0, -1);
    }
    if (idx > lastIndex) {
      segments.push({
        id: `t-${lastIndex}`,
        type: "text",
        value: text.slice(lastIndex, idx),
      });
    }
    const safeUrl = toSafeExternalUrl(rawUrl);
    if (safeUrl) {
      segments.push({
        id: `l-${idx}`,
        type: "link",
        value: rawUrl,
        href: safeUrl,
      });
    } else {
      segments.push({
        id: `t-${idx}`,
        type: "text",
        value: rawUrl,
      });
    }
    lastIndex = idx + rawUrl.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      id: `t-${lastIndex}`,
      type: "text",
      value: text.slice(lastIndex),
    });
  }

  return segments;
}
