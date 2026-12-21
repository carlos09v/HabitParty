import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { useFocusSessionNotes } from "@/hooks/useFocusTimer";
import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/utils";

interface FocusSessionNotesFieldProps {
  variant?: "stage" | "zen";
  className?: string;
}

/**
 * Campo isolado de anotações da sessão de foco compartilhado entre o Palco principal e o Modo Zen.
 * Protegido com `useIsClient` para evitar mismatch de hidratação SSR com notas persistidas.
 */
export const FocusSessionNotesField = memo(function FocusSessionNotesField({
  variant = "stage",
  className,
}: FocusSessionNotesFieldProps) {
  const t = useTranslations("focus.hero");
  const isClient = useIsClient();
  const { sessionNotes, setSessionNotes } = useFocusSessionNotes();

  return (
    <div
      className={cn(
        "flex items-center gap-2 transition-colors border bg-card dark:bg-surface/55 border-neutral-600/85 dark:border-white/18 focus-within:border-primary dark:focus-within:border-primary-light focus-within:ring-2 focus-within:ring-primary/20 dark:focus-within:ring-primary-light/25",
        variant === "zen"
          ? "w-full max-w-md rounded-xl px-3 py-2"
          : "min-h-[38px] rounded-lg px-2.5 py-1.5",
        className,
      )}
    >
      <FileText
        size={variant === "zen" ? 14 : 13}
        className="text-neutral-400 shrink-0"
        aria-hidden="true"
      />
      <input
        type="text"
        value={isClient ? sessionNotes : ""}
        onChange={(e) => setSessionNotes(e.target.value)}
        placeholder={t("notesPlaceholder")}
        aria-label={t("notesAria")}
        className="w-full bg-transparent text-base sm:text-xs text-neutral-100 placeholder:text-neutral-400 outline-hidden"
      />
    </div>
  );
});
