import { Loader2, Save } from "lucide-react";
import { APP_ACTION_PRIMARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils/cn";

interface SettingsSaveButtonProps {
  label: string;
  savingLabel: string;
  isPending?: boolean;
  disabled?: boolean;
  title?: string;
  type?: "submit" | "button";
  onClick?: () => void;
  showSaveIcon?: boolean;
}

/**
 * Botão primário padronizado para ações de salvamento em Settings,
 * alinhado ao vocabulário único `APP_ACTION_PRIMARY` (`bg-gold-warm`).
 */
export function SettingsSaveButton({
  label,
  savingLabel,
  isPending = false,
  disabled = false,
  title,
  type = "submit",
  onClick,
  showSaveIcon = true,
}: SettingsSaveButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isPending || disabled}
      title={title}
      className={cn(
        APP_ACTION_PRIMARY,
        "w-full sm:w-auto shrink-0 justify-center px-4 py-2 text-xs sm:text-sm",
      )}
    >
      {isPending ? (
        <>
          <Loader2
            size={15}
            className="motion-safe:animate-spin shrink-0"
            aria-hidden="true"
          />
          <span>{savingLabel}</span>
        </>
      ) : (
        <>
          {showSaveIcon && (
            <Save size={15} className="shrink-0" aria-hidden="true" />
          )}
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
