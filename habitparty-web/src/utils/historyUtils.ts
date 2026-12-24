import type { LucideIcon } from "lucide-react";
import { FOCUS_ICON_MAP } from "@/constants/focusIcons";
import {
  DEFAULT_HISTORY_PAGE_SIZE,
  DEFAULT_TRANSACTION_STYLE,
  DIRECTION_OPTIONS,
  EVENT_TYPE_FILTER_OPTIONS,
  HISTORY_PAGE_SIZE_OPTIONS,
  HISTORY_REWARD_CATEGORY_BADGE_CLASS,
  HISTORY_REWARD_TYPE_BADGE_CLASS,
  HISTORY_TABS,
  NEGATIVE_TRANSACTION_TYPES,
  PERIOD_OPTIONS,
  REWARD_CATEGORY_FILTER_OPTIONS,
  REWARD_TYPE_FILTER_OPTIONS,
  SORT_OPTIONS,
  STATUS_FILTER_OPTIONS,
  TRANSACTION_TYPE_CONFIG,
} from "@/constants/history";
import { PACKAGE_LEVEL_COLOR } from "@/constants/reward";
import { COLUMN_ICON_MAP } from "@/constants/routine";
import { DIFFICULTY_BORDER, TASK_DIFFICULTY_META } from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import type {
  HistoryDirectionFilter,
  HistoryEventTypeFilter,
  HistoryPageSummary,
  HistoryPeriodFilter,
  HistoryRewardCategoryFilter,
  HistoryRewardTypeFilter,
  HistorySortOption,
  HistoryStatusFilter,
  HistoryTabId,
  HistoryVisibilityFilter,
  TransactionDayGroup,
  TransactionHistoryResponseDTO,
  TransactionHistorySummaryDTO,
  TransactionMetadata,
} from "@/types/history";
import type { DateFormat, TimeFormat } from "@/types/ui";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { findRewardIcon, toPackageMessageKey } from "@/utils/rewardMapper";
import { formatDateTime, formatTimeDisplay, parseServerDate } from "./date";
import {
  formatRelativeDayLabel,
  groupItemsByDay,
  type RelativeDayLabels,
} from "./dateGrouping";

const VALID_TABS = new Set<string>(HISTORY_TABS.map((t) => t.id));
const VALID_PERIODS = new Set<string>(PERIOD_OPTIONS.map((p) => p.value));
const VALID_DIRECTIONS = new Set<string>(DIRECTION_OPTIONS.map((d) => d.value));
const VALID_SORTS = new Set<string>(SORT_OPTIONS.map((s) => s.value));
const VALID_REWARD_TYPES = new Set<string>(
  REWARD_TYPE_FILTER_OPTIONS.map((rt) => rt.value),
);
const VALID_REWARD_CATEGORIES = new Set<string>(
  REWARD_CATEGORY_FILTER_OPTIONS.map((rc) => rc.value),
);
const VALID_EVENT_TYPES = new Set<string>(
  EVENT_TYPE_FILTER_OPTIONS.map((et) => et.value),
);
const VALID_STATUSES = new Set<string>(
  STATUS_FILTER_OPTIONS.map((st) => st.value),
);
export const REWARD_FILTER_EVENT_TYPES = new Set<string>([
  "REWARD_BOUGHT",
  "DEBT_PAID",
  "MYSTERY_BOX_OPENED",
  "ITEM_CONSUMED",
]);
const VALID_PAGE_SIZES = new Set<number>(HISTORY_PAGE_SIZE_OPTIONS);
const LEGACY_FOCUS_DURATION_RE = /^\d+(?:\s*min|s|m\s+\d+s)$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_HISTORY_PAGE = 100_000;

type RawParamValue = string | string[] | undefined;

function firstParam(value: RawParamValue): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return typeof value === "string" ? value : undefined;
}

function parseValidIsoDate(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!ISO_DATE_RE.test(trimmed)) return "";
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return "";
  }
  return trimmed;
}

export interface NormalizedHistoryQuery {
  tab: HistoryTabId;
  period: HistoryPeriodFilter;
  from: string;
  to: string;
  search: string;
  direction: HistoryDirectionFilter;
  sort: HistorySortOption;
  rewardType: HistoryRewardTypeFilter;
  rewardCategory: HistoryRewardCategoryFilter;
  includeOperational: boolean;
  tag: string;
  eventType: HistoryEventTypeFilter;
  status: HistoryStatusFilter;
  visibility: HistoryVisibilityFilter;
  page: number;
  size: number;
}

export interface RawHistorySearchParams {
  tab?: RawParamValue;
  period?: RawParamValue;
  from?: RawParamValue;
  to?: RawParamValue;
  search?: RawParamValue;
  direction?: RawParamValue;
  sort?: RawParamValue;
  rewardType?: RawParamValue;
  rewardCategory?: RawParamValue;
  includeOperational?: RawParamValue;
  tag?: RawParamValue;
  eventType?: RawParamValue;
  status?: RawParamValue;
  visibility?: RawParamValue;
  page?: RawParamValue;
  size?: RawParamValue;
}

export function normalizeHistoryQuery(
  raw: RawHistorySearchParams,
): NormalizedHistoryQuery {
  const upperTab = firstParam(raw.tab)?.trim().toUpperCase() ?? "ALL";
  let tab: HistoryTabId = VALID_TABS.has(upperTab)
    ? (upperTab as HistoryTabId)
    : "ALL";

  let from = parseValidIsoDate(firstParam(raw.from));
  let to = parseValidIsoDate(firstParam(raw.to));
  if (from && to && from > to) {
    const tmp = from;
    from = to;
    to = tmp;
  }

  const upperPeriod = firstParam(raw.period)?.trim().toUpperCase() ?? "ALL";
  let period: HistoryPeriodFilter = VALID_PERIODS.has(upperPeriod)
    ? (upperPeriod as HistoryPeriodFilter)
    : "ALL";
  if ((from || to) && period !== "CUSTOM") {
    period = "CUSTOM";
  }

  const upperEventType =
    firstParam(raw.eventType)?.trim().toUpperCase() ?? "ALL";
  const eventType: HistoryEventTypeFilter = VALID_EVENT_TYPES.has(
    upperEventType,
  )
    ? (upperEventType as HistoryEventTypeFilter)
    : "ALL";

  const upperStatus = firstParam(raw.status)?.trim().toUpperCase() ?? "ALL";
  const status: HistoryStatusFilter = VALID_STATUSES.has(upperStatus)
    ? (upperStatus as HistoryStatusFilter)
    : "ALL";

  const upperVisibility =
    firstParam(raw.visibility)?.trim().toUpperCase() ?? "VISIBLE";
  const visibility: HistoryVisibilityFilter =
    upperVisibility === "HIDDEN" ? "HIDDEN" : "VISIBLE";

  const upperDirection =
    firstParam(raw.direction)?.trim().toUpperCase() ?? "ALL";
  const direction: HistoryDirectionFilter =
    tab !== "BACKPACK" && VALID_DIRECTIONS.has(upperDirection)
      ? (upperDirection as HistoryDirectionFilter)
      : "ALL";

  const upperSort = firstParam(raw.sort)?.trim().toUpperCase() ?? "NEWEST";
  const sort: HistorySortOption = VALID_SORTS.has(upperSort)
    ? (upperSort as HistorySortOption)
    : "NEWEST";

  const allowRewardFilters =
    (eventType === "ALL" && (tab === "ALL" || tab === "SHOPPING")) ||
    REWARD_FILTER_EVENT_TYPES.has(eventType);
  const upperRewardType =
    firstParam(raw.rewardType)?.trim().toUpperCase() ?? "ALL";
  const rewardType: HistoryRewardTypeFilter =
    allowRewardFilters && VALID_REWARD_TYPES.has(upperRewardType)
      ? (upperRewardType as HistoryRewardTypeFilter)
      : "ALL";

  const upperRewardCategory =
    firstParam(raw.rewardCategory)?.trim().toUpperCase() ?? "ALL";
  const rewardCategory: HistoryRewardCategoryFilter =
    allowRewardFilters && VALID_REWARD_CATEGORIES.has(upperRewardCategory)
      ? (upperRewardCategory as HistoryRewardCategoryFilter)
      : "ALL";

  // Mantém a aba sincronizada com o recorte real do backend ao filtrar por evento ou metadados de recompensa
  if (eventType !== "ALL" && tab !== "ALL") {
    tab = "ALL";
  } else if (
    eventType === "ALL" &&
    tab === "ALL" &&
    (rewardType !== "ALL" || rewardCategory !== "ALL")
  ) {
    tab = "SHOPPING";
  }

  const rawPage = firstParam(raw.page);
  const parsedPage = rawPage ? Number.parseInt(rawPage, 10) : 1;
  const page =
    Number.isFinite(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, MAX_HISTORY_PAGE)
      : 1;

  const rawSize = firstParam(raw.size);
  const parsedSize = rawSize
    ? Number.parseInt(rawSize, 10)
    : DEFAULT_HISTORY_PAGE_SIZE;
  const size = VALID_PAGE_SIZES.has(parsedSize)
    ? parsedSize
    : DEFAULT_HISTORY_PAGE_SIZE;

  const search = firstParam(raw.search)?.trim() ?? "";
  const tag = firstParam(raw.tag)?.trim() ?? "";

  const rawIncludeOperational = firstParam(raw.includeOperational)
    ?.trim()
    .toLowerCase();
  const hasConflictingOperationalFilter =
    direction !== "ALL" ||
    rewardType !== "ALL" ||
    rewardCategory !== "ALL" ||
    eventType !== "ALL";
  const includeOperational =
    visibility === "VISIBLE" &&
    tab === "ALL" &&
    !hasConflictingOperationalFilter &&
    (rawIncludeOperational === "true" || rawIncludeOperational === "1");

  return {
    tab,
    period,
    from: period === "CUSTOM" ? from : "",
    to: period === "CUSTOM" ? to : "",
    search,
    direction,
    sort,
    rewardType,
    rewardCategory,
    includeOperational,
    tag,
    eventType,
    status,
    visibility,
    page,
    size,
  };
}

export function isChronologicalHistorySort(sort?: HistorySortOption): boolean {
  return !sort || sort === "NEWEST" || sort === "OLDEST";
}

/**
 * Indica se há filtros restritivos ativos (exclui apenas `sort`, que não filtra registros).
 */
export function hasActiveHistoryFilters(
  query: Pick<
    NormalizedHistoryQuery,
    | "tab"
    | "period"
    | "from"
    | "to"
    | "search"
    | "direction"
    | "rewardType"
    | "rewardCategory"
    | "includeOperational"
    | "tag"
    | "eventType"
    | "status"
    | "visibility"
  >,
): boolean {
  return (
    query.tab !== "ALL" ||
    (query.period !== "ALL" &&
      (query.period !== "CUSTOM" || Boolean(query.from || query.to))) ||
    Boolean(query.from) ||
    Boolean(query.to) ||
    Boolean(query.search.trim()) ||
    Boolean(query.tag.trim()) ||
    query.direction !== "ALL" ||
    query.eventType !== "ALL" ||
    query.status !== "ALL" ||
    query.rewardType !== "ALL" ||
    query.rewardCategory !== "ALL" ||
    query.visibility === "HIDDEN" ||
    Boolean(query.includeOperational)
  );
}

/**
 * Conta quantos filtros avançados (além da aba, busca, período simples e barra contextual da Loja) estão ativos.
 */
export function countActiveAdvancedFilters(
  query: Pick<
    NormalizedHistoryQuery,
    | "direction"
    | "sort"
    | "period"
    | "from"
    | "to"
    | "size"
    | "eventType"
    | "status"
  >,
): number {
  return (
    (query.direction !== "ALL" ? 1 : 0) +
    (query.eventType !== "ALL" ? 1 : 0) +
    (query.status !== "ALL" ? 1 : 0) +
    (query.sort !== "NEWEST" ? 1 : 0) +
    (query.period === "CUSTOM" && Boolean(query.from || query.to) ? 1 : 0) +
    (query.size !== DEFAULT_HISTORY_PAGE_SIZE ? 1 : 0)
  );
}

export interface SerializeHistorySearchParamsOptions {
  /** Omitir `period=CUSTOM` e paginação, emitindo apenas os filtros aceitos pelo backend. */
  forBackend?: boolean;
  /** Incluir `size` e `page` para URLs de navegação da UI. */
  includePagination?: boolean;
  /** Omitir `visibility=HIDDEN` (ex.: exportação CSV sempre do extrato visível). */
  omitVisibility?: boolean;
}

/**
 * Serializa parâmetros de consulta do extrato em `URLSearchParams` (fonte única para UI, RSC e export CSV).
 */
export function serializeHistorySearchParams(
  query: Partial<NormalizedHistoryQuery>,
  options: SerializeHistorySearchParamsOptions = {},
): URLSearchParams {
  const {
    forBackend = false,
    includePagination = false,
    omitVisibility = false,
  } = options;
  const params = new URLSearchParams();

  if (query.tab && query.tab !== "ALL") {
    params.set("tab", query.tab);
  }
  if (
    query.period &&
    query.period !== "ALL" &&
    (!forBackend || query.period !== "CUSTOM")
  ) {
    params.set("period", query.period);
  }
  if (query.period === "CUSTOM" || (forBackend && !query.period)) {
    const trimmedFrom = query.from?.trim();
    const trimmedTo = query.to?.trim();
    if (trimmedFrom) params.set("from", trimmedFrom);
    if (trimmedTo) params.set("to", trimmedTo);
  }
  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  const trimmedTag = query.tag?.trim();
  if (trimmedTag) {
    params.set("tag", trimmedTag);
  }
  if (query.direction && query.direction !== "ALL") {
    params.set("direction", query.direction);
  }
  if (query.eventType && query.eventType !== "ALL") {
    params.set("eventType", query.eventType);
  }
  if (query.status && query.status !== "ALL") {
    params.set("status", query.status);
  }
  if (query.sort && query.sort !== "NEWEST") {
    params.set("sort", query.sort);
  }
  if (query.rewardType && query.rewardType !== "ALL") {
    params.set("rewardType", query.rewardType);
  }
  if (query.rewardCategory && query.rewardCategory !== "ALL") {
    params.set("rewardCategory", query.rewardCategory);
  }
  if (
    query.includeOperational &&
    query.visibility !== "HIDDEN" &&
    (!query.tab || query.tab === "ALL")
  ) {
    params.set("includeOperational", "true");
  }
  if (!omitVisibility && query.visibility === "HIDDEN") {
    params.set("visibility", "HIDDEN");
  }
  if (includePagination) {
    if (query.size && query.size !== DEFAULT_HISTORY_PAGE_SIZE) {
      params.set("size", String(query.size));
    }
    if (query.page && query.page > 1) {
      params.set("page", String(query.page));
    }
  }

  return params;
}

/**
 * Constrói os parâmetros de filtro normalizados aceitos pelo backend (`/transactions` e `/transactions/export`).
 */
export function buildHistoryBackendParams(
  query: Partial<NormalizedHistoryQuery>,
  options: { omitVisibility?: boolean } = {},
): URLSearchParams {
  return serializeHistorySearchParams(query, {
    forBackend: true,
    omitVisibility: options.omitVisibility,
  });
}

export function buildHistoryHref(
  pathname: string,
  query: Partial<NormalizedHistoryQuery>,
): string {
  const qs = serializeHistorySearchParams(query, {
    includePagination: true,
  }).toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * Fallback para transações legadas salvas genericamente como TASK_COMPLETED:
 * tenta inferir o tipo real (hábito/diária) a partir das tags.
 */
function resolveLegacyTaskType(
  transaction: TransactionHistoryResponseDTO,
): string {
  const lowerTags = (transaction.tags ?? []).map((t) => t.toLowerCase());
  if (lowerTags.some((t) => t.includes("habit") || t.includes("hábito"))) {
    return "HABIT_COMPLETED";
  }
  if (
    lowerTags.some(
      (t) =>
        t.includes("daily") || t.includes("diária") || t.includes("diaria"),
    )
  ) {
    return "DAILY_COMPLETED";
  }
  return "TASK_COMPLETED";
}

function resolveTransactionIcon(
  transaction: TransactionHistoryResponseDTO,
  isFocus: boolean,
  fallback: LucideIcon,
): LucideIcon {
  const iconId = transaction.icon?.trim().toLowerCase();
  if (!iconId) return fallback;

  if (isFocus) {
    return FOCUS_ICON_MAP.get(iconId) ?? fallback;
  }
  return findRewardIcon(iconId) ?? COLUMN_ICON_MAP.get(iconId) ?? fallback;
}

function formatTransactionTime(
  dateStr?: string | null,
  locale: AppLocale = "pt-BR",
  timeFormat?: TimeFormat,
  timeZone?: string | null,
): string {
  if (!dateStr) return "-";
  const d = parseServerDate(dateStr);
  if (!d) return formatDateTime(dateStr, { locale, timeFormat, timeZone });
  return formatTimeDisplay(d, { timeFormat, locale, timeZone });
}

const PACKAGE_BORDER_MAP: Record<string, string> = {
  BASIC: "border-l-success-500",
  PREMIUM: "border-l-info",
  EPIC: "border-l-magenta",
  LEGENDARY: "border-l-amber-500 dark:border-l-gold",
};

export interface TransactionMetadataLabels {
  defaultTransactionLabel: string;
  getTransactionTypeLabel: (resolvedType: string) => string;
  getDifficultyLabel: (difficulty: string) => string;
  getPackageLabel: (packageLevel: string) => string;
  getRewardTypeLabel?: (rewardType: string, resolvedType?: string) => string;
  getRewardCategoryLabel?: (rewardCategory: string) => string;
  formatBoxOpenedName?: (itemName: string) => string;
  formatBadHabitPenaltyName?: (taskName: string) => string;
  formatMissedDeadlineName?: (taskName: string) => string;
  formatFailedTaskName?: (taskName: string) => string;
  freeFocusSessionLabel?: string;
  formatStreakProtectionName?: (days: string) => string;
  formatArtifactDropDescription?: (code: string) => string;
  formatProtectedDayDescription?: (date: string, days: string) => string;
}

export function resolveLocalizedTransactionName(
  rawName: string | undefined | null,
  resolvedType: string,
  labels?: TransactionMetadataLabels,
): string {
  const base = rawName?.trim() || labels?.defaultTransactionLabel || "";
  if (!base || !labels) return base;

  if (
    resolvedType === "MYSTERY_BOX_OPENED" &&
    base.startsWith("Caixa Aberta: ") &&
    labels.formatBoxOpenedName
  ) {
    return labels.formatBoxOpenedName(base.slice("Caixa Aberta: ".length));
  }
  if (
    resolvedType === "BAD_HABIT_PENALTY" &&
    base.startsWith("Penalidade de hábito: ") &&
    labels.formatBadHabitPenaltyName
  ) {
    return labels.formatBadHabitPenaltyName(
      base.slice("Penalidade de hábito: ".length),
    );
  }
  if (
    resolvedType === "TASK_FAILED" &&
    base.startsWith("Falhou no prazo: ") &&
    labels.formatMissedDeadlineName
  ) {
    return labels.formatMissedDeadlineName(
      base.slice("Falhou no prazo: ".length),
    );
  }
  if (
    resolvedType === "TASK_FAILED" &&
    base.startsWith("Falhou: ") &&
    labels.formatFailedTaskName
  ) {
    return labels.formatFailedTaskName(base.slice("Falhou: ".length));
  }
  if (
    resolvedType === "FOCUS_COMPLETED" &&
    base === "Sessão de Foco Livre" &&
    labels.freeFocusSessionLabel
  ) {
    return labels.freeFocusSessionLabel;
  }
  if (
    resolvedType === "STREAK_RECOVERED" &&
    base.startsWith("Proteção de Ofensiva (") &&
    base.endsWith(" dias)") &&
    labels.formatStreakProtectionName
  ) {
    const days = base.slice("Proteção de Ofensiva (".length, -" dias)".length);
    return labels.formatStreakProtectionName(days);
  }
  return base;
}

function resolveLocalizedTransactionDescription(
  rawDescription: string | undefined | null,
  labels?: TransactionMetadataLabels,
): string | undefined {
  const trimmed = rawDescription?.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("ARTIFACT_DROP:") &&
    labels?.formatArtifactDropDescription
  ) {
    return labels.formatArtifactDropDescription(
      trimmed.slice("ARTIFACT_DROP:".length).trim(),
    );
  }
  if (
    trimmed.startsWith("Dia protegido: ") &&
    labels?.formatProtectedDayDescription
  ) {
    const match = trimmed.match(
      /^Dia protegido:\s*([^\s•]+)\s*•\s*Ofensiva restaurada para\s*(\d+)\s*dias?$/i,
    );
    if (match) {
      return labels.formatProtectedDayDescription(match[1], match[2]);
    }
  }
  return trimmed;
}

/**
 * Resolve e normaliza todos os metadados visuais e contextuais de uma transação
 * do histórico (tipo resolvido, rótulos traduzidos, ícone correto, fuso horário e classes Tailwind).
 */
export function resolveTransactionMetadata(
  transaction: TransactionHistoryResponseDTO,
  locale: AppLocale = "pt-BR",
  dateFormat?: DateFormat,
  timeFormat?: TimeFormat,
  timeZone?: string | null,
  labels?: TransactionMetadataLabels,
  timeDisplay: "both" | "time" | "datetime" = "both",
): TransactionMetadata {
  const isFocus = transaction.transactionType === "FOCUS_COMPLETED";
  const rawType = transaction.transactionType || "TASK_COMPLETED";
  const resolvedType =
    rawType === "TASK_COMPLETED" ? resolveLegacyTaskType(transaction) : rawType;
  const isRewardOrDebt =
    resolvedType === "REWARD_BOUGHT" || resolvedType === "DEBT_PAID";
  const hasRewardMetadata =
    isRewardOrDebt ||
    resolvedType === "ITEM_CONSUMED" ||
    resolvedType === "ITEM_DISCARDED" ||
    resolvedType === "MYSTERY_BOX_OPENED";

  const typeConfig =
    TRANSACTION_TYPE_CONFIG[resolvedType] || DEFAULT_TRANSACTION_STYLE;

  const normalizedDiff = transaction.difficulty?.trim().toUpperCase();
  const difficultyLabel = normalizedDiff
    ? labels
      ? labels.getDifficultyLabel(normalizedDiff)
      : normalizedDiff
    : null;

  const rawPkg = transaction.packageLevel?.trim().toUpperCase();
  const normalizedPkg =
    resolvedType === "DEBT_PAID" && (!rawPkg || rawPkg === "NONE")
      ? undefined
      : rawPkg;
  const packageLabel = normalizedPkg
    ? labels
      ? labels.getPackageLabel(normalizedPkg)
      : normalizedPkg
    : null;

  const rewardTypeKey =
    hasRewardMetadata && transaction.rewardType ? transaction.rewardType : null;
  const rewardTypeLabel = rewardTypeKey
    ? labels?.getRewardTypeLabel
      ? labels.getRewardTypeLabel(rewardTypeKey, resolvedType)
      : rewardTypeKey
    : null;
  const rewardTypeBadgeClass = rewardTypeKey
    ? (HISTORY_REWARD_TYPE_BADGE_CLASS[rewardTypeKey] ??
      "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200")
    : null;

  const rawRewardCategory = hasRewardMetadata
    ? transaction.rewardCategory?.trim().toUpperCase()
    : undefined;
  const rewardCategoryKey =
    rawRewardCategory &&
    rawRewardCategory !== "NONE" &&
    rawRewardCategory !== "DEBT"
      ? rawRewardCategory
      : null;
  const rewardCategoryLabel = rewardCategoryKey
    ? labels?.getRewardCategoryLabel
      ? labels.getRewardCategoryLabel(rewardCategoryKey)
      : rewardCategoryKey
    : null;
  const rewardCategoryBadgeClass = rewardCategoryKey
    ? (HISTORY_REWARD_CATEGORY_BADGE_CLASS[rewardCategoryKey] ??
      "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200")
    : null;

  const hasPositiveDuration =
    typeof transaction.durationMinutes === "number" &&
    Number.isFinite(transaction.durationMinutes) &&
    transaction.durationMinutes > 0;
  const durationLabel =
    hasRewardMetadata && hasPositiveDuration
      ? formatFocusMinutes(transaction.durationMinutes as number)
      : null;

  const rawTags = transaction.tags ?? [];
  const legacyFocusTag =
    isFocus &&
    !hasPositiveDuration &&
    rawTags.length > 0 &&
    LEGACY_FOCUS_DURATION_RE.test(rawTags[0].trim())
      ? rawTags[0].trim()
      : null;
  const focusDurationLabel = isFocus
    ? hasPositiveDuration
      ? formatFocusMinutes(transaction.durationMinutes as number)
      : legacyFocusTag
    : null;
  const displayTags = legacyFocusTag ? rawTags.slice(1) : rawTags;

  const borderClass =
    NEGATIVE_TRANSACTION_TYPES.has(resolvedType) || resolvedType === "DEBT_PAID"
      ? typeConfig.borderClass
      : (normalizedDiff && DIFFICULTY_BORDER[normalizedDiff]) ||
        (normalizedPkg && PACKAGE_BORDER_MAP[normalizedPkg]) ||
        typeConfig.borderClass;

  const secondaryBadgeClass =
    (normalizedDiff && TASK_DIFFICULTY_META[normalizedDiff]?.badgeColor) ||
    (normalizedPkg &&
      PACKAGE_LEVEL_COLOR[toPackageMessageKey(normalizedPkg)]) ||
    "bg-surface dark:bg-white/10 border-neutral-600/50 dark:border-white/15 text-neutral-200";

  const label = labels
    ? labels.getTransactionTypeLabel(resolvedType) ||
      labels.defaultTransactionLabel
    : resolvedType;

  return {
    label,
    displayName: resolveLocalizedTransactionName(
      transaction.name,
      resolvedType,
      labels,
    ),
    displayDescription: resolveLocalizedTransactionDescription(
      transaction.description,
      labels,
    ),
    badgeClass: typeConfig.badgeClass,
    borderClass,
    secondaryBadgeClass,
    icon: resolveTransactionIcon(transaction, isFocus, typeConfig.icon),
    isFocus,
    isRewardOrDebt,
    hasRewardMetadata,
    resolvedType,
    difficultyLabel,
    packageLabel,
    rewardTypeKey,
    rewardTypeLabel,
    rewardTypeBadgeClass,
    rewardCategoryKey,
    rewardCategoryLabel,
    rewardCategoryBadgeClass,
    durationLabel,
    focusDurationLabel,
    displayTags,
    formattedDate:
      timeDisplay === "time"
        ? ""
        : formatDateTime(transaction.createdAt, {
            locale,
            dateFormat,
            timeFormat,
            timeZone,
          }),
    formattedTime:
      timeDisplay === "datetime"
        ? ""
        : formatTransactionTime(
            transaction.createdAt,
            locale,
            timeFormat,
            timeZone,
          ),
  };
}

export type TransactionDayLabels = RelativeDayLabels;

/**
 * Formata um rótulo amigável para o divisor de data do extrato ("Hoje", "Ontem", "Ter, 12 Out" ou "12 Out 2025"),
 * respeitando o fuso horário do usuário e usando Date.UTC para evitar deslocamentos de fuso/DST no servidor.
 */
export function formatTransactionDayLabel(
  dateKey: string,
  referenceDate: Date = new Date(),
  locale: AppLocale = "pt-BR",
  dateFormat?: DateFormat,
  timeZone?: string | null,
  dayLabels?: TransactionDayLabels,
): string {
  return formatRelativeDayLabel(
    dateKey,
    referenceDate,
    locale,
    dateFormat,
    timeZone,
    dayLabels,
  );
}

/**
 * Agrupa uma lista de transações por dia no fuso horário do usuário preservando a ordem original.
 */
export function groupTransactionsByDay(
  transactions: TransactionHistoryResponseDTO[],
  referenceDate: Date = new Date(),
  locale: AppLocale = "pt-BR",
  dateFormat?: DateFormat,
  timeZone?: string | null,
  dayLabels?: TransactionDayLabels,
): TransactionDayGroup[] {
  return groupItemsByDay(transactions, (tx) => tx.createdAt, {
    referenceDate,
    locale,
    dateFormat,
    timeZone,
    dayLabels,
  });
}

/**
 * Constrói o resumo agregado do período filtrado (priorizando os totais reais do servidor
 * sobre o fallback calculado pela página atual).
 */
export function summarizeHistoryPage(
  transactions: TransactionHistoryResponseDTO[],
  totalElements?: number,
  serverSummary?: TransactionHistorySummaryDTO | null,
): HistoryPageSummary {
  if (serverSummary) {
    return {
      goldEarned: serverSummary.goldEarned ?? 0,
      goldSpent: serverSummary.goldSpent ?? 0,
      xpEarned: serverSummary.xpEarned ?? 0,
      xpLost: serverSummary.xpLost ?? 0,
      totalCount:
        serverSummary.totalCount ?? totalElements ?? transactions.length,
      totalDurationMinutes: serverSummary.totalDurationMinutes ?? 0,
    };
  }

  let goldEarned = 0;
  let goldSpent = 0;
  let xpEarned = 0;
  let xpLost = 0;
  let totalDurationMinutes = 0;

  for (const tx of transactions) {
    if (tx.reversedAt) continue;

    const gold = tx.goldAmount ?? 0;
    if (gold > 0) goldEarned += gold;
    else if (gold < 0) goldSpent += Math.abs(gold);

    const xp = tx.xpAmount ?? 0;
    if (xp > 0) xpEarned += xp;
    else if (xp < 0) xpLost += Math.abs(xp);

    if (
      tx.transactionType === "FOCUS_COMPLETED" &&
      typeof tx.durationMinutes === "number" &&
      tx.durationMinutes > 0
    ) {
      totalDurationMinutes += tx.durationMinutes;
    }
  }

  return {
    goldEarned,
    goldSpent,
    xpEarned,
    xpLost,
    totalCount: totalElements ?? transactions.length,
    totalDurationMinutes,
  };
}
