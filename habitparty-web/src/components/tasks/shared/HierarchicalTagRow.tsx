import { cn } from "@/utils";
import { getTagDepth, getTagLeafLabel } from "@/utils/tags";

interface HierarchicalTagRowProps {
  tag: string;
  isSelected: boolean;
  count?: number;
  onSelect: (tag: string) => void;
}

/**
 * Linha de seleção hierárquica de tag compartilhada entre os popovers de filtro
 * do Dashboard (`TaskAdvancedFilterPopover`) e de `/tasks` (`RoutineFilterPopover`).
 */
export function HierarchicalTagRow({
  tag,
  isSelected,
  count,
  onSelect,
}: HierarchicalTagRowProps) {
  const depth = getTagDepth(tag);
  const leafLabel = getTagLeafLabel(tag);

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onSelect(tag)}
      title={tag}
      style={{ paddingLeft: `${8 + depth * 14}px` }}
      className={cn(
        "w-full text-left min-h-6 pointer-coarse:min-h-9 pr-2 py-1 rounded-md text-label-g font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 min-w-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        isSelected
          ? "bg-primary text-on-primary font-semibold"
          : "bg-surface border border-neutral-700/70 text-neutral-200 hover:bg-surface-hover dark:border-transparent dark:bg-white/[0.05] dark:text-neutral-300 dark:hover:bg-white/[0.09]",
      )}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0",
            isSelected ? "text-on-primary/80" : "text-neutral-400",
          )}
        >
          {depth > 0 ? "↳" : "#"}
        </span>
        <span className="truncate">{leafLabel}</span>
      </span>
      {count !== undefined && (
        <span
          className={cn(
            "shrink-0 font-mono tabular-nums text-tiny px-1.5 py-0.5 rounded-full",
            isSelected
              ? "bg-on-primary/18 text-on-primary font-semibold"
              : "bg-neutral-700/60 dark:bg-white/[0.08] text-neutral-300 dark:text-neutral-400",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}
