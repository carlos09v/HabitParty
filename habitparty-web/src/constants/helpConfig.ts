import type { HelpCategory, HelpProductivityStep } from "@/types/help";

/**
 * Metadados leves compartilhados entre Server e Client Components da Central de Ajuda (`/help`).
 * Mantidos isolados de `constants/help.ts` para evitar o envio das ~2.100 linhas de FAQs e
 * tabelas bilíngues ao bundle JavaScript do cliente.
 */
export const HELP_PRODUCTIVITY_STEPS: readonly HelpProductivityStep[] = [
  { step: 1 },
  { step: 2 },
  { step: 3 },
  { step: 4 },
] as const;

export const HELP_CATEGORY_IDS: readonly HelpCategory[] = [
  "ALL",
  "OVERVIEW",
  "TASKS",
  "ECONOMY",
  "REWARDS",
  "INVENTORY",
  "FOCUS",
  "LEVELS",
] as const;
