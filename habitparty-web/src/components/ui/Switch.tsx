import { cn } from "@/utils";

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  variant?: "default" | "danger";
  className?: string;
  thumbContent?: React.ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

export function Switch({
  id,
  checked,
  onCheckedChange,
  disabled = false,
  size = "md",
  variant = "default",
  className,
  thumbContent,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: SwitchProps) {
  const isSm = size === "sm";
  const isDanger = variant === "danger";

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onCheckedChange(!checked);
      }}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50 select-none before:absolute before:-inset-1 pointer-coarse:before:-inset-2.5 before:content-['']",
        isSm ? "h-5 w-9" : "h-6 w-11",
        checked
          ? isDanger
            ? "bg-danger-500 border border-danger-hover dark:border-danger-300 colorful:shadow-xs"
            : "bg-primary border border-primary-dark dark:border-primary-light/60 colorful:shadow-xs"
          : "bg-neutral-500 border border-neutral-400 dark:bg-neutral-700 dark:border-neutral-400/75",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center transform rounded-full transition-transform duration-200",
          isSm ? "h-3.5 w-3.5" : "h-4.5 w-4.5",
          checked
            ? cn(
                isSm ? "translate-x-4.5" : "translate-x-5.5",
                isDanger
                  ? "bg-white text-danger-500 ring-1 ring-black/10"
                  : "bg-on-primary text-primary ring-1 ring-black/10 dark:ring-0",
              )
            : "translate-x-1 bg-white text-neutral-400 ring-1 ring-black/10 dark:text-neutral-700 dark:ring-0",
        )}
      >
        {thumbContent}
      </span>
    </button>
  );
}
