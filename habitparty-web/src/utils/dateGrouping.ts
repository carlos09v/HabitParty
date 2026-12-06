import type { AppLocale } from "@/i18n/config";
import { getUtilityTranslator } from "@/i18n/utilityTranslator";
import type { DateFormat } from "@/types/ui";
import {
  formatShortDate,
  getCapitalizedWeekDays,
  getDateKeyInTimeZone,
  getDatePartsInTimeZone,
  hasTimeZoneSuffix,
  parseServerDate,
} from "@/utils/date";

export interface RelativeDayLabels {
  unknownDate: string;
  today: string;
  yesterday: string;
}

export interface DayGroup<T> {
  dateKey: string;
  label: string;
  items: T[];
}

interface ReferenceDayContext {
  todayYear: number;
  todayKey: string;
  yesterdayKey: string;
  weekDays: readonly string[];
}

export function buildReferenceDayContext(
  referenceDate: Date,
  locale: AppLocale,
  timeZone?: string | null,
): ReferenceDayContext {
  const todayParts = getDatePartsInTimeZone(referenceDate, timeZone);
  const todayKey = `${todayParts.year}-${String(todayParts.month).padStart(2, "0")}-${String(todayParts.day).padStart(2, "0")}`;
  const yesterdayUtc = new Date(
    Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - 1),
  );
  const yesterdayKey = `${yesterdayUtc.getUTCFullYear()}-${String(yesterdayUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(yesterdayUtc.getUTCDate()).padStart(2, "0")}`;
  return {
    todayYear: todayParts.year,
    todayKey,
    yesterdayKey,
    weekDays: getCapitalizedWeekDays(locale),
  };
}

export function formatRelativeDayLabelWithContext(
  dateKey: string,
  ctx: ReferenceDayContext,
  locale: AppLocale,
  dateFormat?: DateFormat,
  dayLabels?: RelativeDayLabels,
): string {
  if (!dateKey || dateKey === "unknown") {
    return (
      dayLabels?.unknownDate ??
      getUtilityTranslator(locale, "history")("unknownDate")
    );
  }

  if (dateKey === ctx.todayKey) {
    return dayLabels?.today ?? getUtilityTranslator(locale, "history")("today");
  }

  if (dateKey === ctx.yesterdayKey) {
    return (
      dayLabels?.yesterday ??
      getUtilityTranslator(locale, "history")("yesterday")
    );
  }

  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;

  const utcDayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const weekDay = ctx.weekDays[utcDayOfWeek];
  const includeYear = y !== ctx.todayYear;
  const formattedDate = formatShortDate(dateKey, {
    includeYear,
    monthFormat: "short",
    locale,
    dateFormat,
  });

  if (includeYear) {
    return formattedDate;
  }
  return `${weekDay}, ${formattedDate}`;
}

/**
 * Formata um rótulo amigável para divisores de data ("Hoje", "Ontem", "Ter, 12 Out" ou "12 Out 2025"),
 * respeitando o fuso horário do usuário e usando Date.UTC para evitar deslocamentos de fuso/DST.
 */
export function formatRelativeDayLabel(
  dateKey: string,
  referenceDate: Date = new Date(),
  locale: AppLocale = "pt-BR",
  dateFormat?: DateFormat,
  timeZone?: string | null,
  dayLabels?: RelativeDayLabels,
): string {
  const ctx = buildReferenceDayContext(referenceDate, locale, timeZone);
  return formatRelativeDayLabelWithContext(
    dateKey,
    ctx,
    locale,
    dateFormat,
    dayLabels,
  );
}

/**
 * Resolve a chave YYYY-MM-DD de uma string de data do servidor (ou local ISO) respeitando fuso horário.
 */
export function resolveDayKeyFromDateString(
  rawDate: string | null | undefined,
  options?: {
    isLocal?: boolean;
    timeZone?: string | null;
  },
): string {
  if (!rawDate) return "unknown";
  const trimmed = rawDate.trim();
  if (!trimmed) return "unknown";
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  // Apenas strings naive (sem offset/Z explícito) representam wall-clock local;
  // timestamps com sufixo de fuso (Z, +HH:mm, -HH:mm) devem ser convertidos para o fuso do usuário.
  if (options?.isLocal && !hasTimeZoneSuffix(trimmed)) {
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:[T ]|$)/);
    if (isoMatch) {
      return isoMatch[1];
    }
  }
  const parsed = parseServerDate(trimmed);
  return parsed ? getDateKeyInTimeZone(parsed, options?.timeZone) : "unknown";
}

/**
 * Agrupa uma coleção ordenada de itens por dia (preservando a ordem original),
 * gerando rótulos amigáveis reutilizáveis entre Histórico, Modal de Foco da Tarefa e Sidebar de Foco.
 */
export function groupItemsByDay<T>(
  items: readonly T[],
  getDateValue: (item: T) => string | null | undefined,
  options?: {
    referenceDate?: Date;
    locale?: AppLocale;
    dateFormat?: DateFormat;
    timeZone?: string | null;
    dayLabels?: RelativeDayLabels;
    isLocal?: boolean;
  },
): DayGroup<T>[] {
  const referenceDate = options?.referenceDate ?? new Date();
  const locale = options?.locale ?? "pt-BR";
  const timeZone = options?.timeZone;
  const dateFormat = options?.dateFormat;
  const dayLabels = options?.dayLabels;
  const isLocal = options?.isLocal ?? false;

  const groups: DayGroup<T>[] = [];
  const groupMap = new Map<string, DayGroup<T>>();
  const refCtx = buildReferenceDayContext(referenceDate, locale, timeZone);

  for (const item of items) {
    const dateKey = resolveDayKeyFromDateString(getDateValue(item), {
      isLocal,
      timeZone,
    });

    let group = groupMap.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        label: formatRelativeDayLabelWithContext(
          dateKey,
          refCtx,
          locale,
          dateFormat,
          dayLabels,
        ),
        items: [],
      };
      groupMap.set(dateKey, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  return groups;
}
