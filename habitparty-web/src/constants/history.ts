import {
  AlertOctagon,
  CalendarCheck,
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  HelpCircle,
  PackageCheck,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Timer,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  HistoryDirectionFilter,
  HistoryEventTypeFilter,
  HistoryPeriodFilter,
  HistoryRewardCategoryFilter,
  HistoryRewardTypeFilter,
  HistorySortOption,
  HistoryStatusFilter,
  HistoryTab,
  TransactionTypeStyle,
} from "@/types/history";

export const HISTORY_TABS: readonly HistoryTab[] = [
  { id: "ALL" },
  { id: "TASKS" },
  { id: "SHOPPING" },
  { id: "BACKPACK" },
  { id: "FOCUS" },
] as const;

export const PERIOD_OPTIONS: readonly {
  value: HistoryPeriodFilter;
}[] = [
  { value: "ALL" },
  { value: "TODAY" },
  { value: "7DAYS" },
  { value: "30DAYS" },
  { value: "THIS_MONTH" },
  { value: "LAST_MONTH" },
  { value: "CUSTOM" },
] as const;

export const DIRECTION_OPTIONS: readonly {
  value: HistoryDirectionFilter;
}[] = [{ value: "ALL" }, { value: "IN" }, { value: "OUT" }] as const;

export const SORT_OPTIONS: readonly {
  value: HistorySortOption;
}[] = [
  { value: "NEWEST" },
  { value: "OLDEST" },
  { value: "HIGHEST_GOLD" },
  { value: "LOWEST_GOLD" },
] as const;

export const REWARD_TYPE_FILTER_OPTIONS: readonly {
  value: HistoryRewardTypeFilter;
}[] = [
  { value: "ALL" },
  { value: "TIME_BASED" },
  { value: "SINGLE_USE" },
  { value: "MISTERY_BOX" },
] as const;

export const REWARD_CATEGORY_FILTER_OPTIONS: readonly {
  value: HistoryRewardCategoryFilter;
}[] = [
  { value: "ALL" },
  { value: "ENTERTAINMENT" },
  { value: "CONSTRUCTIVE" },
  { value: "HOBBIES" },
  { value: "DEVELOPMENT" },
  { value: "WELLNESS" },
  { value: "SHOPPING" },
  { value: "LUCK" },
] as const;

export const EVENT_TYPE_FILTER_OPTIONS: readonly {
  value: HistoryEventTypeFilter;
}[] = [
  { value: "ALL" },
  { value: "PENALTIES" },
  { value: "HABIT_COMPLETED" },
  { value: "DAILY_COMPLETED" },
  { value: "TODO_COMPLETED" },
  { value: "TASK_FAILED" },
  { value: "BAD_HABIT_PENALTY" },
  { value: "REWARD_BOUGHT" },
  { value: "DEBT_PAID" },
  { value: "ITEM_CONSUMED" },
  { value: "ITEM_DISCARDED" },
  { value: "MYSTERY_BOX_OPENED" },
  { value: "FOCUS_COMPLETED" },
  { value: "STREAK_RECOVERED" },
] as const;

export const STATUS_FILTER_OPTIONS: readonly {
  value: HistoryStatusFilter;
}[] = [{ value: "ALL" }, { value: "ACTIVE" }, { value: "REVERSED" }] as const;

export const HISTORY_REWARD_TYPE_BADGE_CLASS: Record<string, string> = {
  TIME_BASED: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
  SINGLE_USE:
    "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/30",
  MISTERY_BOX:
    "bg-amber-500/15 dark:bg-gold/15 text-amber-800 dark:text-gold border-amber-500/35 dark:border-gold/30",
};

export const HISTORY_REWARD_CATEGORY_BADGE_CLASS: Record<string, string> = {
  ENTERTAINMENT:
    "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
  CONSTRUCTIVE:
    "bg-emerald-500/12 text-success-300 dark:text-emerald-300 border-emerald-500/30",
  HOBBIES:
    "bg-emerald-500/12 text-success-300 dark:text-emerald-300 border-emerald-500/30",
  DEVELOPMENT:
    "bg-emerald-500/12 text-success-300 dark:text-emerald-300 border-emerald-500/30",
  WELLNESS:
    "bg-emerald-500/12 text-success-300 dark:text-emerald-300 border-emerald-500/30",
  SHOPPING:
    "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  LUCK: "bg-amber-500/15 dark:bg-gold/15 text-amber-800 dark:text-gold border-amber-500/35 dark:border-gold/30",
};

export const HISTORY_PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
export const DEFAULT_HISTORY_PAGE_SIZE = 20;

/**
 * Grid de colunas responsivo e alinhado entre cabeçalho e linhas da tabela de histórico.
 * Coluna de horário compacta (`84px`) para evitar rolagem horizontal em viewports de 1024px.
 */
export const HISTORY_GRID_COLS =
  "md:grid-cols-[minmax(0,2fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_90px_76px_84px_36px]";

/** Variante do grid com coluna inicial de seleção (checkbox) para exclusão em lote. */
export const HISTORY_GRID_COLS_SELECTABLE =
  "md:grid-cols-[24px_minmax(0,2fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_90px_76px_84px_36px]";

/** Variante com coluna de data+hora mais larga (`136px`) para ordenações não cronológicas (Maior/Menor valor). */
export const HISTORY_GRID_COLS_WITH_DATE =
  "md:grid-cols-[minmax(0,2fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_90px_76px_136px_36px]";

/** Variante selecionável com coluna de data+hora mais larga (`136px`) para ordenações não cronológicas. */
export const HISTORY_GRID_COLS_WITH_DATE_SELECTABLE =
  "md:grid-cols-[24px_minmax(0,2fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_90px_76px_136px_36px]";

/** Transações negativas: a borda lateral sempre usa o vermelho do tipo (não a cor da dificuldade). */
export const NEGATIVE_TRANSACTION_TYPES: ReadonlySet<string> = new Set([
  "TASK_FAILED",
  "BAD_HABIT_PENALTY",
]);

export const TRANSACTION_TYPE_CONFIG: Record<string, TransactionTypeStyle> = {
  REWARD_BOUGHT: {
    borderClass: "border-l-indigo-500",
    badgeClass:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
    icon: ShoppingBag,
  },
  DEBT_PAID: {
    borderClass: "border-l-rose-500",
    badgeClass:
      "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
    icon: Receipt,
  },
  HABIT_COMPLETED: {
    borderClass: "border-l-amber-500",
    badgeClass:
      "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35",
    icon: Flame,
  },
  DAILY_COMPLETED: {
    borderClass: "border-l-sky-500",
    badgeClass:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
    icon: CalendarCheck,
  },
  TODO_COMPLETED: {
    borderClass: "border-l-emerald-500",
    badgeClass:
      "bg-emerald-500/15 text-success-300 dark:text-emerald-300 border-emerald-500/35",
    icon: CheckCircle2,
  },
  TASK_COMPLETED: {
    borderClass: "border-l-emerald-500",
    badgeClass:
      "bg-emerald-500/15 text-success-300 dark:text-emerald-300 border-emerald-500/35",
    icon: CheckCircle2,
  },
  TASK_FAILED: {
    borderClass: "border-l-red-500",
    badgeClass:
      "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35",
    icon: XCircle,
  },
  BAD_HABIT_PENALTY: {
    borderClass: "border-l-red-500",
    badgeClass:
      "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35",
    icon: AlertOctagon,
  },
  ITEM_CONSUMED: {
    borderClass: "border-l-cyan-500",
    badgeClass:
      "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35",
    icon: PackageCheck,
  },
  MYSTERY_BOX_OPENED: {
    borderClass: "border-l-amber-500",
    badgeClass:
      "bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/30",
    icon: Gift,
  },
  ITEM_DISCARDED: {
    borderClass: "border-l-neutral-500",
    badgeClass:
      "bg-neutral-500/12 text-neutral-200 border-neutral-600/50 dark:border-white/15",
    icon: Trash2,
  },
  MANUAL_ADJUSTMENT: {
    borderClass: "border-l-amber-500 dark:border-l-gold",
    badgeClass:
      "bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/30",
    icon: Coins,
  },
  FOCUS_COMPLETED: {
    borderClass: "border-l-amber-500 dark:border-l-gold",
    badgeClass:
      "bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/30",
    icon: Timer,
  },
  STREAK_RECOVERED: {
    borderClass: "border-l-amber-500",
    badgeClass:
      "bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/30",
    icon: ShieldCheck,
  },
};

export const DEFAULT_TRANSACTION_STYLE: TransactionTypeStyle = {
  borderClass: "border-l-primary",
  badgeClass:
    "bg-surface dark:bg-white/10 text-neutral-200 border-neutral-600/50 dark:border-white/20",
  icon: HelpCircle,
};

export type TransactionContextRouteKey =
  | "tasks"
  | "inventory"
  | "rewards"
  | "focus";

/**
 * Rotas de origem de cada tipo de transação (resolvido), usadas no atalho
 * contextual do painel de detalhes. Tipos cuja origem deixa de existir (ex.: DEBT_PAID, ITEM_DISCARDED)
 * ficam deliberadamente sem atalho.
 */
export const TRANSACTION_CONTEXT_ROUTE_MAP: Partial<
  Record<string, { href: string; routeKey: TransactionContextRouteKey }>
> = {
  REWARD_BOUGHT: { href: "/rewards", routeKey: "rewards" },
  ITEM_CONSUMED: { href: "/inventory", routeKey: "inventory" },
  MYSTERY_BOX_OPENED: { href: "/inventory", routeKey: "inventory" },
  FOCUS_COMPLETED: { href: "/focus", routeKey: "focus" },
  TASK_COMPLETED: { href: "/tasks", routeKey: "tasks" },
  HABIT_COMPLETED: { href: "/tasks", routeKey: "tasks" },
  DAILY_COMPLETED: { href: "/tasks", routeKey: "tasks" },
  TODO_COMPLETED: { href: "/tasks", routeKey: "tasks" },
  TASK_FAILED: { href: "/tasks", routeKey: "tasks" },
  BAD_HABIT_PENALTY: { href: "/tasks", routeKey: "tasks" },
};
