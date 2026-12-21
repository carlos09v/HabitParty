import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { HighlightSlotInputDTO } from "@/types/showcase";
import { cn } from "@/utils/cn";

interface HighlightSlotSelectorBarProps {
  draftSlots: (HighlightSlotInputDTO | null)[];
  activeSlot: number;
  onSelectSlot: (slotIdx: number) => void;
  onClearSlot: (slotIdx: number) => void;
  getSlotTitle: (slotItem: HighlightSlotInputDTO | null) => string;
}

export function HighlightSlotSelectorBar({
  draftSlots,
  activeSlot,
  onSelectSlot,
  onClearSlot,
  getSlotTitle,
}: HighlightSlotSelectorBarProps) {
  const t = useTranslations("showcase.pickerModal");
  const tHighlights = useTranslations("showcase.highlights");

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      {([0, 1, 2, 3] as const).map((slotIdx) => {
        const slotItem = draftSlots[slotIdx] ?? null;
        const isSelectedSlot = activeSlot === slotIdx;
        return (
          <div
            key={`picker-slot-${slotIdx}`}
            className={cn(
              "relative rounded-xl border transition-colors",
              isSelectedSlot
                ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                : "border-neutral-700/75 bg-surface/45 hover:border-primary/45 dark:border-white/[0.1] dark:bg-white/[0.03]",
            )}
          >
            <button
              type="button"
              aria-pressed={isSelectedSlot}
              onClick={() => onSelectSlot(slotIdx)}
              className={cn(
                "w-full p-2.5 flex flex-col justify-between gap-1 text-left rounded-xl cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                slotItem && "pr-10 pointer-coarse:pr-12",
              )}
            >
              <span
                className={cn(
                  "text-label-g font-semibold font-mono tabular-nums block",
                  isSelectedSlot
                    ? "text-primary dark:text-primary-light"
                    : "text-neutral-400",
                )}
              >
                {tHighlights("slotLabel", { index: slotIdx + 1 })}
              </span>
              <span
                className={cn(
                  "text-xs font-semibold truncate block w-full",
                  slotItem ? "text-neutral-100" : "text-neutral-400 italic",
                )}
              >
                {getSlotTitle(slotItem)}
              </span>
            </button>
            {slotItem && (
              <button
                type="button"
                onClick={() => onClearSlot(slotIdx)}
                className="absolute top-1.5 right-1.5 min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 p-1 rounded-md cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                aria-label={`${t("clearSlot")} #${slotIdx + 1}`}
                title={t("clearSlot")}
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
