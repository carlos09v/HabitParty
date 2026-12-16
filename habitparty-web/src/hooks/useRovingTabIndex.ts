"use client";

import { type KeyboardEvent, useCallback, useRef } from "react";

interface UseRovingTabIndexOptions<T extends string> {
  items: readonly T[];
  activeKey: T;
  onActivate?: (key: T, index: number) => void;
  /** Quando `true`, setas apenas movem o foco (ativação via Enter/Space). Padrão: `false` (ativa ao navegar). */
  manualActivation?: boolean;
  /** Quando `true`, aceita também `ArrowUp`/`ArrowDown` (útil para radiogroups). */
  includeVerticalArrows?: boolean;
}

/**
 * Gerencia roving tabindex (`ArrowLeft`/`ArrowRight`/`Home`/`End` e opcionalmente `ArrowUp`/`ArrowDown`)
 * para grupos de abas (`tablist`) e botões segmentados (`radiogroup`).
 */
export function useRovingTabIndex<T extends string>({
  items,
  activeKey,
  onActivate,
  manualActivation = false,
  includeVerticalArrows = false,
}: UseRovingTabIndexOptions<T>) {
  const itemRefs = useRef<Partial<Record<T, HTMLElement | null>>>({});

  const setItemRef = useCallback(
    (key: T) => (el: HTMLElement | null) => {
      itemRefs.current[key] = el;
    },
    [],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>, overrideCurrentKey?: T) => {
      const length = items.length;
      if (length === 0) return;

      const currentKey = overrideCurrentKey ?? activeKey;
      const currentIndex = items.indexOf(currentKey);
      if (currentIndex === -1) return;

      const isNext =
        e.key === "ArrowRight" ||
        (includeVerticalArrows && e.key === "ArrowDown");
      const isPrev =
        e.key === "ArrowLeft" || (includeVerticalArrows && e.key === "ArrowUp");

      let nextIndex = -1;
      if (isNext) {
        nextIndex = (currentIndex + 1) % length;
      } else if (isPrev) {
        nextIndex = (currentIndex - 1 + length) % length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = length - 1;
      }

      if (nextIndex === -1) return;
      e.preventDefault();

      const nextKey = items[nextIndex];
      if (!manualActivation) {
        onActivate?.(nextKey, nextIndex);
      }
      itemRefs.current[nextKey]?.focus();
    },
    [items, activeKey, onActivate, manualActivation, includeVerticalArrows],
  );

  return {
    itemRefs,
    setItemRef,
    handleKeyDown,
  };
}
