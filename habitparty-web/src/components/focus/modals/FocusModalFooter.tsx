import { Check, CheckCircle2, Loader2, X } from "lucide-react";
import type { ReactNode } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

interface FocusModalFooterProps {
  leftSlot?: ReactNode;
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
  leftSlot,
  cancelLabel,
  submitLabel,
  submittingLabel,
  isSubmitting,
  submitDisabled = false,
  submitVariant = "gold",
  onCancel,
}: FocusModalFooterProps) {
  const isSuccess = submitVariant === "success";
  const actionsContent = (
    <>
      <button
        type="button"
        onClick={onCancel}
        disabled={isSubmitting}
        className={cn(
          APP_ACTION_SECONDARY,
          "w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-xs",
        )}
      >
        <X size={14} aria-hidden="true" />
        {cancelLabel}
      </button>
      <button
        type="submit"
        disabled={isSubmitting || submitDisabled}
        aria-busy={isSubmitting}
        className={cn(
          isSuccess
            ? "inline-flex items-center justify-center gap-1.5 font-bold transition-colors cursor-pointer bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed"
            : APP_ACTION_PRIMARY,
          "w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs",
        )}
      >
        {isSubmitting ? (
          <>
            <Loader2
              size={15}
              className={cn(
                "motion-safe:animate-spin",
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
    </>
  );

  if (leftSlot) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3.5 border-t border-neutral-700/75 dark:border-white/10">
        <div className="flex items-center">{leftSlot}</div>
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 shrink-0">
          {actionsContent}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3.5 border-t border-neutral-700/75 dark:border-white/10">
      {actionsContent}
    </div>
  );
}
