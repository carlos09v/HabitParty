import { ArchiveRestore, Loader2, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_GHOST } from "@/components/ui/appActionStyles";

interface HistoryBulkActionBarProps {
  selectedCount: number;
  mode?: "delete" | "restore";
  isProcessing?: boolean;
  onClearSelection: () => void;
  onPrimaryAction: () => void;
}

/**
 * Barra contextual flutuante exibida somente quando há itens selecionados,
 * evitando ruído visual constante acima da tabela.
 */
export function HistoryBulkActionBar({
  selectedCount,
  mode = "delete",
  isProcessing = false,
  onClearSelection,
  onPrimaryAction,
}: HistoryBulkActionBarProps) {
  const t = useTranslations("history.table");
  const isRestore = mode === "restore";

  return (
    <>
      <output aria-live="polite" className="sr-only">
        {selectedCount > 0
          ? t("bulk.selectedCount", { count: selectedCount })
          : ""}
      </output>

      {selectedCount > 0 && (
        <section
          aria-label={t("bulk.selectedCount", { count: selectedCount })}
          className="sticky bottom-3 z-30 mx-auto w-full max-w-xl flex items-center justify-between gap-3 rounded-xl border border-neutral-700/80 dark:border-white/15 bg-popover px-4 py-2.5 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <span className="font-mono text-xs sm:text-sm font-semibold text-neutral-50 tabular-nums">
            {t("bulk.selectedCount", { count: selectedCount })}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearSelection}
              disabled={isProcessing}
              className={APP_ACTION_GHOST}
            >
              <X size={13} aria-hidden="true" />
              <span>{t("bulk.clearSelection")}</span>
            </button>
            <button
              type="button"
              onClick={onPrimaryAction}
              disabled={isProcessing}
              className={
                isRestore
                  ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-on-primary transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-danger-500 hover:bg-danger-hover text-white transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              }
            >
              {isProcessing ? (
                <Loader2
                  size={13}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              ) : isRestore ? (
                <ArchiveRestore size={13} aria-hidden="true" />
              ) : (
                <Trash2 size={13} aria-hidden="true" />
              )}
              <span>
                {isRestore
                  ? t("bulk.restoreSelected", { count: selectedCount })
                  : t("bulk.deleteSelected", { count: selectedCount })}
              </span>
            </button>
          </div>
        </section>
      )}
    </>
  );
}
