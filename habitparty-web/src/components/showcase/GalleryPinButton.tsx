import { Pin, PinOff } from "lucide-react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils/cn";

interface GalleryPinButtonProps {
  isPinned: boolean;
  pinnedLabel: string;
  pinLabel: string;
  unpinLabel: string;
  itemTitle?: string;
  onPin: () => void;
  onUnpin?: () => void;
}

/**
 * Par de botões Fixar / Desafixar da vitrine compartilhado pelos cards de Conquistas e Artefatos.
 */
export function GalleryPinButton({
  isPinned,
  pinnedLabel,
  pinLabel,
  unpinLabel,
  itemTitle,
  onPin,
  onUnpin,
}: GalleryPinButtonProps) {
  const visiblePinLabel = isPinned ? pinnedLabel : pinLabel;
  const resolvedPinAriaLabel = itemTitle
    ? `${visiblePinLabel}: ${itemTitle}`
    : undefined;
  const resolvedUnpinAriaLabel = itemTitle
    ? `${unpinLabel}: ${itemTitle}`
    : unpinLabel;

  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={onPin}
        aria-label={resolvedPinAriaLabel}
        className={cn(
          APP_ACTION_SECONDARY,
          "px-2.5 py-1 text-label-g",
          isPinned &&
            "bg-primary/15 border-primary/50 text-primary dark:bg-primary/20 dark:border-primary-light/50 dark:text-primary-light hover:border-primary dark:hover:border-primary-light",
        )}
      >
        <Pin size={11} aria-hidden="true" />
        <span>{visiblePinLabel}</span>
      </button>
      {isPinned && onUnpin && (
        <button
          type="button"
          onClick={onUnpin}
          aria-label={resolvedUnpinAriaLabel}
          title={unpinLabel}
          className={cn(
            APP_ACTION_SECONDARY,
            "p-1.5 hover:border-danger-500/45 hover:text-danger-500 dark:hover:text-rose-400",
          )}
        >
          <PinOff size={11} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
