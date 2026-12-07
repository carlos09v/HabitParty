import type React from "react";
import { replaceUrlSearchParams } from "@/utils/urlParams";

/**
 * Handlers de ponteiro para impedir que botões internos iniciem arraste (@dnd-kit)
 * ou disparem clique duplo em cards/linhas ordenáveis.
 */
export const STOP_DRAG_PROPAGATION_PROPS = {
  onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  onDoubleClick: (e: React.MouseEvent) => e.stopPropagation(),
} as const;

/**
 * Separa os props de `@dnd-kit/sortable` entre o container arrastável por ponteiro
 * (sem `onKeyDown` nem `role="button"`) e a alça de teclado acessível (`<button>`).
 */
export function splitSortableDragHandleProps<
  TAttrs extends { role?: string } | undefined,
  TListeners extends Record<string, unknown> | undefined,
>(attributes: TAttrs, listeners: TListeners, disabled = false) {
  let pointerDragListeners:
    | Omit<NonNullable<TListeners>, "onKeyDown">
    | undefined;
  if (!disabled && listeners) {
    const { onKeyDown: _omitKeyDown, ...pointerOnly } = listeners;
    pointerDragListeners = pointerOnly as Omit<
      NonNullable<TListeners>,
      "onKeyDown"
    >;
  }

  const { role: _dndRole, ...sortableHandleAttrs } = (attributes ?? {}) as {
    role?: string;
    [key: string]: unknown;
  };

  return {
    pointerDragListeners,
    sortableHandleAttrs: sortableHandleAttrs as Omit<
      NonNullable<TAttrs>,
      "role"
    >,
  };
}

/**
 * Cria um DOMRect seguro ancorado nas coordenadas horizontais do clique
 * e no alinhamento vertical do elemento clicado para uso em popovers flutuantes.
 */
export function getClickAnchorRect(e: React.MouseEvent<HTMLElement>): DOMRect {
  const rect = e.currentTarget.getBoundingClientRect();
  if (typeof DOMRect !== "undefined") {
    return new DOMRect(e.clientX, rect.top, 0, rect.height);
  }
  return {
    top: rect.top,
    bottom: rect.bottom,
    left: e.clientX,
    right: e.clientX,
    width: 0,
    height: rect.height,
    x: e.clientX,
    y: rect.top,
    toJSON: () => {},
  } as DOMRect;
}

/**
 * Remove um parâmetro específico da URL atual do navegador usando `history.replaceState`
 * preservando `window.history.state` e hash sem acionar recarregamento de rota no Next.js.
 */
export function removeBrowserQueryParam(paramName: string): void {
  replaceUrlSearchParams((params) => {
    params.delete(paramName);
  });
}

/**
 * Escapa com segurança um valor arbitrário para uso em seletores de atributo CSS (`[data-x="..."]`).
 */
export function escapeCssAttributeValue(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

/**
 * Rola exclusivamente o container horizontal (`.overflow-x-auto`) de uma coluna do Kanban
 * para centralizá-la, garantindo que containers ancestrais (`main`, `window`) não sofram scroll lateral.
 */
export function scrollColumnIntoKanbanView(column: HTMLElement): void {
  const scrollContainer = column.closest<HTMLElement>(".overflow-x-auto");
  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect();
    const columnRect = column.getBoundingClientRect();

    const currentScroll = scrollContainer.scrollLeft;
    const relativeLeft = columnRect.left - containerRect.left + currentScroll;
    const targetScroll =
      relativeLeft - scrollContainer.clientWidth / 2 + column.clientWidth / 2;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    scrollContainer.scrollTo({
      left: Math.max(0, targetScroll),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  if (typeof window !== "undefined" && window.scrollX !== 0) {
    window.scrollTo({ left: 0 });
  }
  const mainEl = column.closest("main");
  if (mainEl && mainEl.scrollLeft !== 0) {
    mainEl.scrollLeft = 0;
  }
  const layoutContainer = mainEl?.parentElement;
  if (layoutContainer && layoutContainer.scrollLeft !== 0) {
    layoutContainer.scrollLeft = 0;
  }
}
