import type { ReactNode, Ref, TextareaHTMLAttributes } from "react";
import { cn } from "@/utils";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
  label?: string;
  id?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  compact?: boolean;
}

/**
 * Campo de texto multiline acessível padronizado com os tokens visuais do HabitParty.
 */
export function Textarea({
  ref,
  label,
  id,
  className,
  icon,
  compact = false,
  error,
  hint,
  rows = 3,
  ...props
}: TextareaProps) {
  const errorId = id && error ? `${id}-error` : undefined;
  const hintId = id && hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={id}
          className="font-medium text-neutral-100 select-none text-body-s flex items-center gap-1.5"
        >
          {icon && <span className="text-neutral-400">{icon}</span>}
          <span>{label}</span>
        </label>
      )}

      <div className="relative flex transition-colors">
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "peer w-full rounded-lg transition-colors resize-none",
            compact
              ? "py-2 px-3 text-base sm:text-body-s"
              : "py-2.5 px-3.5 text-base sm:text-body-s",
            "bg-card border border-neutral-500 hover:border-neutral-400 text-neutral-50 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:bg-card shadow-xs",
            "dark:bg-primary-dark/20 dark:border-primary-light/55 dark:hover:border-primary-light/75 dark:text-neutral-50 dark:focus:border-primary-light dark:focus:ring-0 dark:focus:bg-primary-dark/30 dark:shadow-none",
            "outline-hidden",
            "focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background dark:focus-visible:ring-offset-2 dark:focus-visible:border-transparent",
            "placeholder:text-neutral-400",
            error &&
              "border-danger-500/80 focus-visible:ring-danger-500 focus:border-danger-500",
            className,
          )}
          {...props}
        />
      </div>

      {error && (
        <span
          id={errorId}
          role="alert"
          className="text-xs text-danger-400 dark:text-rose-400 font-semibold mt-0.5 leading-snug"
        >
          {error}
        </span>
      )}

      {hint && !error && (
        <span id={hintId} className="text-xs text-neutral-400 mt-0.5">
          {hint}
        </span>
      )}
    </div>
  );
}
