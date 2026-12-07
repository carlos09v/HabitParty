import { hasOpenModalDialog, isInsideAnyDialog } from "@/utils/portal";

const OPEN_OVERLAY_SELECTOR =
  'dialog[open], [role="dialog"]:not([aria-hidden="true"]), [role="menu"]:not([aria-hidden="true"]), [role="listbox"]:not([aria-hidden="true"])';

/**
 * Determina se um atalho de teclado global de letra/caractere único (ex.: `/`, `N`, `V`)
 * deve ser ignorado porque o usuário está compondo IME, segurando tecla repetida, usando
 * modificadores, digitando em um campo editável ou interagindo com um diálogo/popover/menu aberto.
 */
export function shouldIgnoreGlobalShortcut(
  event: KeyboardEvent,
  options?: { allowShift?: boolean },
): boolean {
  if (event.defaultPrevented || event.isComposing || event.repeat) return true;
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  if (!options?.allowShift && event.shiftKey) return true;

  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable ||
      Boolean(target.closest('[contenteditable="true"]')) ||
      Boolean(target.closest('[role="menu"], [role="listbox"]')) ||
      isInsideAnyDialog(target))
  ) {
    return true;
  }

  if (
    typeof document !== "undefined" &&
    Boolean(document.querySelector(OPEN_OVERLAY_SELECTOR))
  ) {
    return true;
  }

  return hasOpenModalDialog();
}
