"use client";

import type { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent,
  useCallback,
  useMemo,
} from "react";
import type { MysteryPopoverBridge } from "@/hooks/useMysteryBoxItemPopover";

type SortableHookResult = ReturnType<typeof useSortable>;

export interface CatalogSortableBindings {
  attributes?: SortableHookResult["attributes"];
  listeners?: SortableHookResult["listeners"];
  setNodeRef: SortableHookResult["setNodeRef"];
  setActivatorNodeRef?: SortableHookResult["setActivatorNodeRef"];
  transform: SortableHookResult["transform"];
  transition: SortableHookResult["transition"];
  isDragging: boolean;
}

export type CatalogDragHandleProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: SortableHookResult["setActivatorNodeRef"];
};

const NOOP_SET_NODE_REF = () => {};

/** Estado inerte de arrasto para cards/linhas fixados (ex.: Dívidas ou itens sem DnD), evitando instanciar `useSortable`. */
export const IDLE_SORTABLE_BINDINGS: CatalogSortableBindings = {
  attributes: undefined,
  listeners: undefined,
  setNodeRef: NOOP_SET_NODE_REF,
  setActivatorNodeRef: undefined,
  transform: null,
  transition: undefined,
  isDragging: false,
};

interface UseCatalogItemInteractionOptions {
  sortable: CatalogSortableBindings;
  mysteryPopover?: MysteryPopoverBridge;
  isDragDisabled: boolean;
  onDoubleClick?: (e: MouseEvent) => void;
  onContextMenu?: (e: MouseEvent) => void;
}

/**
 * Unifica mesclagem de refs, estilos de transformação @dnd-kit, alça de arrasto acessível
 * (evitando `nested-interactive` no root `<article>`/`<li>`), interação de duplo clique/menu
 * e gatilhos de abertura/fechamento de popover entre `GamifiedItemCard` e `ItemRow`.
 */
export function useCatalogItemInteraction<T extends HTMLElement>({
  sortable,
  mysteryPopover,
  isDragDisabled,
  onDoubleClick,
  onContextMenu,
}: UseCatalogItemInteractionOptions) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = sortable;

  const tierContainerRef = mysteryPopover?.tierContainerRef;
  const setRootRef = useCallback(
    (node: T | null) => {
      setNodeRef(node);
      if (tierContainerRef) {
        tierContainerRef.current = node;
      }
    },
    [setNodeRef, tierContainerRef],
  );

  const dragStyle = useMemo<CSSProperties>(
    () => ({
      transform: CSS.Translate.toString(transform),
      transition: isDragging ? undefined : transition,
    }),
    [transform, transition, isDragging],
  );

  const dragHandleProps = useMemo<CatalogDragHandleProps | undefined>(() => {
    if (isDragDisabled || !attributes || !listeners) {
      return undefined;
    }
    return {
      ref: setActivatorNodeRef,
      ...attributes,
      ...listeners,
    };
  }, [isDragDisabled, attributes, listeners, setActivatorNodeRef]);

  const rootInteractionProps = useMemo<HTMLAttributes<T>>(() => {
    return {
      onDoubleClick: (e) => {
        if (isDragging || !onDoubleClick) return;
        e.stopPropagation();
        onDoubleClick(e);
      },
      onContextMenu,
      onPointerEnter: mysteryPopover
        ? (e) => {
            if (e.pointerType === "mouse") {
              mysteryPopover.openFromHover();
            }
          }
        : undefined,
      onPointerLeave: mysteryPopover
        ? (e) => {
            if (e.pointerType === "mouse") {
              mysteryPopover.closeFromHover();
            }
          }
        : undefined,
      onBlur: mysteryPopover
        ? (e) => {
            mysteryPopover.closeFromBlur(e.relatedTarget);
          }
        : undefined,
    };
  }, [isDragging, onDoubleClick, onContextMenu, mysteryPopover]);

  return {
    setRootRef,
    dragStyle,
    isDragging,
    dragHandleProps,
    rootInteractionProps,
  };
}
