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
  const percent = Math.round(value * 100);

  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-xs text-neutral-400 font-semibold tabular-nums">
        0%
      </span>
      <div className="relative flex-1 flex items-center min-h-8 pointer-coarse:min-h-11">
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 h-2 rounded-lg overflow-hidden pointer-events-none",
            trackClassName,
          )}
        >
          <div
            className="h-full bg-primary dark:bg-primary-light rounded-lg transition-[width] duration-75"
            style={{ width: `${percent}%` }}
          />
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number.parseFloat(e.target.value))}
          aria-label={ariaLabel}
          aria-valuetext={`${percent}%`}
          className={cn(
            "relative z-10 w-full min-h-8 pointer-coarse:min-h-11 py-3 appearance-none cursor-pointer bg-transparent rounded-lg",
            "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            "disabled:cursor-not-allowed",
            "[&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-lg [&::-webkit-slider-runnable-track]:bg-transparent",
            "[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-lg [&::-moz-range-track]:bg-transparent",
            "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-4 pointer-coarse:[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary dark:[&::-webkit-slider-thumb]:bg-primary-light [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:-mt-1 pointer-coarse:[&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:shadow-xs",
            "[&::-moz-range-thumb]:size-4 pointer-coarse:[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary dark:[&::-moz-range-thumb]:bg-primary-light [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:shadow-xs",
          )}
        />
      </div>
      <span className="font-mono text-xs text-neutral-400 font-semibold tabular-nums">
        100%
      </span>
    </div>
  );
}
