import { CoinIcon } from "@/components/ui/CoinIcon";
import { cn } from "@/utils";

export type LandingExperienceMode = "essential" | "adventure";

interface LandingModeSwitcherProps {
  mode: LandingExperienceMode;
  onChange: (mode: LandingExperienceMode) => void;
  ariaLabel: string;
  essentialLabel: string;
  adventureLabel: string;
  showIcons?: boolean;
  size?: "sm" | "md";
}

/**
 * Alternador segmentado tátil entre Modo Essencial e Modo Aventura,
 * compartilhado entre `LandingHeroPreview` e `LandingInteractiveDemo`.
 */
export function LandingModeSwitcher({
  mode,
  onChange,
  ariaLabel,
  essentialLabel,
  adventureLabel,
  showIcons = false,
  size = "md",
}: LandingModeSwitcherProps) {
  const isEssential = mode === "essential";
  const isSmall = size === "sm";

  return (
    <fieldset
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 m-0 rounded-full border shrink-0",
        "bg-surface/85 border-neutral-600/50 dark:bg-background/65 dark:border-white/12",
        isSmall ? "p-0.5 text-[11px]" : "p-1 text-xs",
      )}
    >
      <button
        type="button"
        aria-pressed={isEssential}
        onClick={() => onChange("essential")}
        className={cn(
          "rounded-full flex items-center gap-1.5 whitespace-nowrap font-semibold transition-[background-color,color,border-color,box-shadow] duration-150 cursor-pointer border outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          isSmall ? "px-2.5 py-0.5" : "px-3 py-1",
          isEssential
            ? "bg-card text-neutral-50 border-neutral-600/45 shadow-2xs dark:bg-white/[0.14] dark:text-neutral-50 dark:border-white/20 dark:shadow-none"
            : "text-neutral-400 hover:text-neutral-100 border-transparent",
        )}
      >
        {showIcons && <CoinIcon size={11} variant="credit" />}
        <span>{essentialLabel}</span>
      </button>

      <button
        type="button"
        aria-pressed={!isEssential}
        onClick={() => onChange("adventure")}
        className={cn(
          "rounded-full flex items-center gap-1.5 whitespace-nowrap font-semibold transition-[background-color,color,border-color,box-shadow] duration-150 cursor-pointer border outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          isSmall ? "px-2.5 py-0.5" : "px-3 py-1",
          !isEssential
            ? "bg-card text-neutral-50 border-neutral-600/45 shadow-2xs dark:bg-white/[0.14] dark:text-neutral-50 dark:border-white/20 dark:shadow-none"
            : "text-neutral-400 hover:text-neutral-100 border-transparent",
        )}
      >
        {showIcons && <CoinIcon size={11} variant="coin" />}
        <span>{adventureLabel}</span>
      </button>
    </fieldset>
  );
}
