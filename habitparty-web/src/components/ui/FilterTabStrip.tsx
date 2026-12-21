import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export interface FilterTabOption<T extends string = string> {
  id: T;
  label: string;
}

interface FilterTabStripProps<T extends string = string> {
  options: readonly FilterTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Faixa horizontal rolável de botões de filtro segmentados alinhada ao vocabulário Operate.
 * Garante foco visível acessível (`ring-focus-ring`) e contraste WCAG AA em todos os 7 temas.
 */
export function FilterTabStrip<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: FilterTabStripProps<T>) {
  return (
    <fieldset
      aria-label={ariaLabel}
      className={cn(
        APP_SEGMENT_CONTAINER,
        "m-0 min-w-0 overflow-x-auto max-w-full horizontal-scroll-fade py-1 px-1 custom-scrollbar",
        className,
      )}
    >
      {options.map((tab) => {
        const isActive = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "px-3 py-1.5 pointer-coarse:min-h-10 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer select-none outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </fieldset>
  );
}
