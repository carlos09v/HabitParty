import type { LucideIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: LucideIcon;
  badge?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedControlOption<T>[] | SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Seletor segmentado com navegação tátil e roving tabindex acessível (radiogroup WAI-ARIA).
 * Substitui seletores inline duplicados com estilo gamificado consistente.
 */
export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = "sm",
  disabled = false,
  ariaLabel,
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabledIndexes = options
    .map((opt, index) => (disabled || opt.disabled ? -1 : index))
    .filter((index) => index !== -1);
  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const focusableIndex =
    selectedIndex !== -1 && enabledIndexes.includes(selectedIndex)
      ? selectedIndex
      : (enabledIndexes[0] ?? -1);

  const handleKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    if (enabledIndexes.length <= 1) return;
    const pos = enabledIndexes.indexOf(currentIndex);
    if (pos === -1) return;

    let nextPos = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextPos = (pos + 1) % enabledIndexes.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextPos = (pos - 1 + enabledIndexes.length) % enabledIndexes.length;
    } else if (e.key === "Home") {
      nextPos = 0;
    } else if (e.key === "End") {
      nextPos = enabledIndexes.length - 1;
    }

    if (nextPos === -1) return;
    e.preventDefault();
    const targetIdx = enabledIndexes[nextPos];
    const targetOption = options[targetIdx];
    if (!targetOption) return;
    onChange(targetOption.value);
    buttonRefs.current[targetIdx]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "grid p-1 bg-surface/85 dark:bg-black/25 rounded-xl border border-neutral-700/80 dark:border-white/14 gap-1 select-none",
        options.length === 2 && "grid-cols-1 min-[360px]:grid-cols-2",
        options.length === 3 && "grid-cols-1 min-[500px]:grid-cols-3",
        options.length === 4 && "grid-cols-2 sm:grid-cols-4",
        options.length > 4 && "grid-cols-2 sm:grid-cols-3 md:grid-cols-4",
        className,
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        const isDisabled = disabled || option.disabled;
        const Icon = option.icon;

        return (
          // biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={index === focusableIndex ? 0 : -1}
            disabled={isDisabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "min-w-0 rounded-lg font-medium transition-colors duration-150 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer outline-hidden",
              size === "sm"
                ? "py-2 px-2.5 sm:px-3 text-xs"
                : "py-2 sm:py-2.5 px-2.5 sm:px-3.5 text-xs sm:text-body-s",
              isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
              isDisabled &&
                "opacity-40 cursor-not-allowed hover:bg-transparent",
              "focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            )}
          >
            {Icon && (
              <Icon
                size={size === "sm" ? 14 : 16}
                className={cn(
                  "shrink-0",
                  isSelected ? "text-on-primary" : "text-neutral-400",
                )}
              />
            )}
            <span className="truncate">{option.label}</span>
            {option.badge !== undefined && (
              <span
                className={cn(
                  "font-mono tabular-nums text-tiny px-1.5 py-0.5 rounded border shrink-0 leading-none",
                  isSelected
                    ? "bg-on-primary/15 border-on-primary/25 text-on-primary"
                    : "bg-card dark:bg-white/[0.06] border-neutral-700/80 dark:border-white/12 text-neutral-300",
                )}
              >
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
