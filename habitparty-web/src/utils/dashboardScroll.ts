export interface ScrollToDashboardTasksOptions {
  /** Quando verdadeiro, foca o input de criação rápida após rolar até o painel de tarefas. */
  focusQuickAdd?: boolean;
}

/**
 * Rola suavemente até o painel de tarefas do Dashboard respeitando `prefers-reduced-motion`,
 * com opção de focar o campo de criação rápida para dar feedback imediato.
 */
export function scrollToDashboardTasksPanel(
  options?: ScrollToDashboardTasksOptions,
): void {
  if (typeof window === "undefined") return;
  const panel = document.getElementById("dashboard-tasks-panel");
  if (!panel) return;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  panel.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
  if (options?.focusQuickAdd) {
    const quickAddInput = document.getElementById("dashboard-quick-add-input");
    if (quickAddInput instanceof HTMLInputElement) {
      quickAddInput.focus({ preventScroll: true });
    }
  }
}
