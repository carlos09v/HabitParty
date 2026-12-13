import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils";

interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isPending?: boolean;
  loadingText?: string;
  variant?: "primary" | "gold";
  children: ReactNode;
}

export function SubmitButton({
  isPending = false,
  loadingText,
  variant = "primary",
  children,
  className,
  disabled,
  ...props
}: SubmitButtonProps) {
  const isGold = variant === "gold";

  return (
    <button
      type="submit"
      disabled={isPending || disabled}
      className={cn(
        "w-full py-3.5 px-4 text-base font-bold text-center transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2 select-none",
        isGold
          ? "rounded-xl bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold border border-gold-hover/40 dark:border-gold/50"
          : "rounded-lg bg-primary hover:bg-primary-dark text-on-primary border border-primary-dark/30 dark:border-primary-light/30",
        "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      {isPending && (
        <Loader2
          size={18}
          aria-hidden="true"
          className={cn(
            "motion-safe:animate-spin",
            isGold ? "text-on-gold" : "text-on-primary",
          )}
        />
      )}
      <span>{isPending && loadingText ? loadingText : children}</span>
    </button>
  );
}
