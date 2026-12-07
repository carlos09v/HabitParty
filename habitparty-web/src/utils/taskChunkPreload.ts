let hasPreloadedDetailsChunks = false;
let hasPreloadedCreateModalChunk = false;

/**
 * Pré-carrega os chunks pesados de leitura/edição de detalhes (incluindo TipTap)
 * apenas sob intenção explícita do usuário (hover/focus em linha/card de tarefa),
 * evitando custo de download e parse JS no carregamento inicial em sessões de leitura ou mobile.
 */
export function preloadTaskDetailsChunks(): void {
  if (hasPreloadedDetailsChunks || typeof window === "undefined") return;
  hasPreloadedDetailsChunks = true;
  void Promise.all([
    import("@/components/tasks/TaskDetailsPopover"),
    import("@/components/tasks/shared/RichTextDescriptionEditor"),
  ]).catch(() => {
    hasPreloadedDetailsChunks = false;
  });
}

/**
 * Pré-carrega o chunk de `CreateTaskModal` sob intenção do usuário (hover/focus no CTA).
 */
export function preloadCreateTaskModalChunk(): void {
  if (hasPreloadedCreateModalChunk || typeof window === "undefined") return;
  hasPreloadedCreateModalChunk = true;
  void import("@/components/tasks/CreateTaskModal").catch(() => {
    hasPreloadedCreateModalChunk = false;
  });
}
