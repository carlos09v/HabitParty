import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type CSSProperties, memo, useMemo } from "react";
import { type FocusActivityCardVariantProps, FocusCard } from "./FocusCard";

type SortableFocusActivityCardProps = Omit<
  FocusActivityCardVariantProps,
  | "sortableRef"
  | "sortableActivatorRef"
  | "sortableStyle"
  | "sortableAttributes"
  | "sortableListeners"
  | "isDragging"
> & {
  dragDisabled?: boolean;
};

/**
 * Wrapper Sortable isolado para atividades de foco.
 * Mantido em módulo próprio para que `FocusBackpackSection` (que importa apenas `FocusCard`)
 * não carregue `@dnd-kit/sortable` nem `@dnd-kit/utilities`.
 */
export const SortableFocusActivityCard = memo(
  function SortableFocusActivityCard({
    dragDisabled = false,
    ...props
  }: SortableFocusActivityCardProps) {
    const isDragBlocked = Boolean(props.isLocked || dragDisabled);
    const {
      attributes,
      listeners,
      setNodeRef,
      setActivatorNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({
      id: props.activity.id,
      disabled: isDragBlocked,
    });

    const transformStr = CSS.Translate.toString(transform);
    const effectiveTransition = isDragging ? undefined : transition;
    const style = useMemo<CSSProperties>(
      () => ({
        transform: transformStr,
        transition: effectiveTransition,
      }),
      [transformStr, effectiveTransition],
    );

    return (
      <FocusCard
        {...props}
        isDragging={isDragging}
        sortableRef={setNodeRef}
        sortableActivatorRef={isDragBlocked ? undefined : setActivatorNodeRef}
        sortableStyle={isDragBlocked ? undefined : style}
        sortableAttributes={isDragBlocked ? undefined : attributes}
        sortableListeners={isDragBlocked ? undefined : listeners}
      />
    );
  },
);
