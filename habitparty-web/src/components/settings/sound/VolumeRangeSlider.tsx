import { cn } from "@/utils/cn";

interface VolumeRangeSliderProps {
  /** Normalized volume value in [0, 1]. */
  value: number;
  onChange: (volume: number) => void;
  ariaLabel: string;
  trackClassName?: string;
  disabled?: boolean;
}

export function VolumeRangeSlider({
  value,
  onChange,
  ariaLabel,
  trackClassName = "bg-neutral-700 dark:bg-primary/40",
  disabled = false,
}: VolumeRangeSliderProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-xs text-neutral-400 font-semibold tabular-nums">
        0%
      </span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number.parseFloat(e.target.value))}
        aria-label={ariaLabel}
        className={cn(
          "w-full h-2 rounded-lg appearance-none cursor-pointer accent-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed",
          trackClassName,
        )}
      />
      <span className="font-mono text-xs text-neutral-400 font-semibold tabular-nums">
        100%
      </span>
    </div>
  );
}
