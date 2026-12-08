import { Check, CheckCircle2, Loader2, X } from "lucide-react";
import { cn } from "@/utils";

interface FocusModalFooterProps {
  cancelLabel: string;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  submitDisabled?: boolean;
  submitVariant?: "gold" | "success";
  onCancel: () => void;
}

/**
 * Rodapé padronizado de ações (Cancelar / Confirmar) para modais de formulário em Foco.
 */
export function FocusModalFooter({
  cancelLabel,
  submitLabel,
  submittingLabel,
  isSubmitting,
  submitDisabled = false,
  submitVariant = "gold",
  onCancel,
}: FocusModalFooterProps) {
  const isSuccess = submitVariant === "success";

  return (
    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3.5 border-t border-neutral-700 dark:border-white/10">
      <button
        type="button"
        onClick={onCancel}
        disabled={isSubmitting}
        className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-xs font-semibold text-neutral-300 hover:text-neutral-50 hover:bg-surface dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 dark:focus-visible:ring-gold/70"
      >
        <X size={14} aria-hidden="true" />
        {cancelLabel}
      </button>
      <button
        type="submit"
        disabled={isSubmitting || submitDisabled}
        aria-busy={isSubmitting}
        className={cn(
          "w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:bg-neutral-700 disabled:text-neutral-400 disabled:border disabled:border-neutral-600 disabled:shadow-none disabled:opacity-100 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-card",
          isSuccess
            ? "bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 dark:shadow-[0_0_12px_rgba(16,185,129,0.28)] focus-visible:ring-focus-ring dark:disabled:bg-emerald-700 dark:disabled:text-white dark:disabled:border-transparent dark:disabled:opacity-50"
            : "bg-gold text-on-gold hover:bg-gold-hover shadow-glow-gold-xs focus-visible:ring-focus-ring dark:disabled:bg-gold dark:disabled:text-on-gold dark:disabled:border-transparent dark:disabled:opacity-50",
        )}
      >
        {isSubmitting ? (
          <>
            <Loader2
              size={15}
              className={cn(
                "animate-spin",
                isSuccess ? "text-white" : "text-on-gold",
              )}
              aria-hidden="true"
            />
            <span>{submittingLabel}</span>
          </>
        ) : (
          <>
            {isSuccess ? (
              <CheckCircle2 size={15} aria-hidden="true" />
            ) : (
              <Check size={15} aria-hidden="true" />
            )}
            <span>{submitLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}
