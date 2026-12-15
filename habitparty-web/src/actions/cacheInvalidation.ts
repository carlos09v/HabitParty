import { updateTag } from "next/cache";

export interface InvalidateTaskDomainOptions {
  includeColumnSummaries?: boolean;
  includeUserAndTransactions?: boolean;
}

/**
 * Invalida as tags de cache RSC (`"use cache: private"`) de tarefas, colunas e painel (Dashboard + Kanban).
 * Nota (Next.js 16): em Server Actions, chamar `updateTag` limpa o Client Router Cache da sessão ativa
 * e garante leitura imediata pós-escrita ("read-your-own-writes") na navegação seguinte.
 */
export function invalidateTaskDomainTags(
  options: InvalidateTaskDomainOptions = {},
) {
  updateTag("tasks");
  updateTag("dashboard-tasks");
  updateTag("kanban");

  if (options.includeColumnSummaries) {
    updateTag("dashboard-columns");
    updateTag("board_columns");
  }

  if (options.includeUserAndTransactions) {
    updateTag("user");
    updateTag("transactions");
    updateTag("retrospective");
    // Showcase já compartilha a tag "user", então mantemos invalidação consistente.
    updateTag("showcase");
  }
}

export interface InvalidateFocusDomainOptions {
  activities?: boolean;
  records?: boolean;
  rewardsAndInventory?: boolean;
  tasks?: boolean;
}

/**
 * Invalida de forma unificada as tags de cache RSC do domínio de Foco.
 */
export function invalidateFocusDomainTags(
  options: InvalidateFocusDomainOptions = {},
) {
  const tags = new Set<string>();
  if (options.activities) {
    tags.add("focus-activities");
  }
  if (options.records) {
    tags.add("focus-records");
    tags.add("transactions");
    tags.add("retrospective");
    tags.add("showcase");
  }
  if (options.rewardsAndInventory) {
    tags.add("rewards");
    tags.add("inventory");
    tags.add("user");
    tags.add("transactions");
    tags.add("retrospective");
    tags.add("showcase");
  }
  if (options.tasks) {
    tags.add("tasks");
    tags.add("dashboard-tasks");
    tags.add("kanban");
    tags.add("board_columns");
    tags.add("dashboard-columns");
  }
  for (const tag of tags) {
    updateTag(tag);
  }
}

export interface InvalidateRewardDomainOptions {
  includeUserAndTransactions?: boolean;
  includeInventory?: boolean;
  includeShowcase?: boolean;
}

/**
 * Invalida as tags de cache RSC do domínio de Recompensas (Vitrine/Loja).
 * Aceita `boolean` por compatibilidade (`true` inclui inventário, usuário, transações e vitrine)
 * ou um objeto explícito descrevendo os domínios afetados pela mutação.
 */
export function invalidateRewardDomainTags(
  options: boolean | InvalidateRewardDomainOptions = false,
) {
  updateTag("rewards");
  const normalized: InvalidateRewardDomainOptions =
    typeof options === "boolean"
      ? {
          includeUserAndTransactions: options,
          includeInventory: options,
          includeShowcase: options,
        }
      : options;

  if (normalized.includeInventory) {
    updateTag("inventory");
  }
  if (normalized.includeUserAndTransactions) {
    updateTag("user");
    updateTag("transactions");
  }
  if (normalized.includeShowcase) {
    updateTag("showcase");
  }
}

/**
 * Invalida as tags de cache RSC afetadas pela recuperação de ofensiva global.
 * A retrospectiva anual agrega apenas conclusões positivas (tarefas/foco) e não depende de STREAK_RECOVERED.
 */
export function invalidateStreakRecoveryTags() {
  updateTag("user");
  updateTag("transactions");
  updateTag("showcase");
  updateTag("social");
}

export interface InvalidateInventoryDomainOptions {
  includeFocusRecords?: boolean;
  includeTransactions?: boolean;
  includeUserAndShowcase?: boolean;
  includeSocialAndRetrospective?: boolean;
  includeRewards?: boolean;
}

/**
 * Invalida as tags de cache RSC do domínio de Inventário/Mochila com granularidade cirúrgica.
 * Aceita assinatura booleana legada ou objeto explícito para evitar invalidar `user`/`showcase`
 * desnecessariamente em `consume`/`discard` e incluir `social`/`retrospective` em abertura de caixas.
 */
export function invalidateInventoryDomainTags(
  optionsOrFocusRecords: boolean | InvalidateInventoryDomainOptions = false,
  includeUserAndTransactions = false,
) {
  updateTag("inventory");
  const normalized: InvalidateInventoryDomainOptions =
    typeof optionsOrFocusRecords === "boolean"
      ? {
          includeFocusRecords: optionsOrFocusRecords,
          includeTransactions: includeUserAndTransactions,
          includeUserAndShowcase: includeUserAndTransactions,
        }
      : optionsOrFocusRecords;

  if (normalized.includeFocusRecords) {
    updateTag("focus-records");
  }
  if (normalized.includeTransactions) {
    updateTag("transactions");
  }
  if (normalized.includeUserAndShowcase) {
    updateTag("user");
    updateTag("showcase");
  }
  if (normalized.includeSocialAndRetrospective) {
    updateTag("social");
    updateTag("retrospective");
  }
  if (normalized.includeRewards) {
    updateTag("rewards");
  }
}

/**
 * Invalida as tags de cache RSC da Vitrine de Perfil e Conquistas (/profile).
 */
export function invalidateShowcaseDomainTags(
  includeUser = false,
  includeSocial = false,
) {
  updateTag("showcase");
  updateTag("retrospective");
  if (includeUser) {
    updateTag("user");
  }
  if (includeSocial) {
    updateTag("social");
  }
}

/**
 * Invalida as tags de cache RSC da Rede de Amigos, Notificações Sociais e Privacidade.
 */
export function invalidateSocialDomainTags(includeUser = false) {
  updateTag("social");
  updateTag("showcase");
  updateTag("retrospective");
  if (includeUser) {
    updateTag("user");
  }
}

/**
 * Invalida as tags de cache RSC do Histórico de Transações (/history).
 * Soft-hide/restore de extrato não altera agregações da retrospectiva.
 */
export function invalidateHistoryDomainTags() {
  updateTag("transactions");
}

/**
 * Invalida as tags afetadas ao editar a anotação/descrição de uma transação do extrato
 * (inclui `focus-records` para manter sessões de foco sincronizadas).
 */
export function invalidateTransactionNoteTags() {
  updateTag("transactions");
  updateTag("focus-records");
}

/**
 * Invalida as tags afetadas por um estorno real de transação (moedas, vitrine/dívidas, mochila e foco).
 */
export function invalidateTransactionReversalTags() {
  updateTag("transactions");
  updateTag("rewards");
  updateTag("inventory");
  updateTag("focus-records");
  updateTag("user");
  updateTag("showcase");
}

/**
 * Invalida as tags de cache RSC do Painel Administrativo (/admin).
 */
export function invalidateAdminDomainTags() {
  updateTag("admin-overview");
  updateTag("admin-users");
}

const SESSION_CACHE_TAGS = [
  "user",
  "workspaces",
  "board_columns",
  "dashboard-columns",
  "kanban",
  "tasks",
  "dashboard-tasks",
  "transactions",
  "focus-activities",
  "focus-records",
  "rewards",
  "inventory",
  "showcase",
  "retrospective",
  "social",
  "admin-overview",
  "admin-users",
] as const;

/**
 * Invalida via `updateTag` todas as tags de cache privado associadas à sessão do usuário
 * (uso exclusivo em Server Actions; em Route Handlers de redirect OAuth o redirecionamento
 * de documento completo já reinicia o Client Router Cache).
 */
export function invalidateSessionCacheTags() {
  for (const tag of SESSION_CACHE_TAGS) {
    updateTag(tag);
  }
}
