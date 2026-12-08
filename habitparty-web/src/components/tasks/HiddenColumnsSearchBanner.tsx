"use client";

import { Columns3, Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import type { HiddenColumnMatch } from "@/hooks/useBoardFilters";

interface HiddenColumnsSearchBannerProps {
  matches: ReadonlyArray<HiddenColumnMatch>;
  onRevealColumn?: (columnId: string) => void;
  onManageColumns?: () => void;
}

/**
 * Aviso contextual exibido durante buscas/filtros quando existem resultados
 * em colunas atualmente ocultas do quadro, permitindo revelá-las em 1 clique.
 */
export function HiddenColumnsSearchBanner({
  matches,
  onRevealColumn,
  onManageColumns,
}: HiddenColumnsSearchBannerProps) {
  const t = useTranslations("tasks.hiddenColumnsHint");

  if (matches.length === 0) return null;

  const totalMatches = matches.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] dark:border-gold/35 dark:bg-gold/[0.08] text-xs animate-in fade-in duration-150">
      <div className="flex items-center gap-2 text-neutral-100 min-w-0">
        <Eye
          size={14}
          aria-hidden="true"
          className="shrink-0 text-gold-ink dark:text-gold"
        />
        <output aria-live="polite" className="font-medium">
          {t("summary", {
            count: totalMatches,
            columns: matches.length,
          })}
        </output>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {matches.map((col) => (
          <button
            key={col.columnId}
            type="button"
            onClick={() => onRevealColumn?.(col.columnId)}
            title={t("revealColumnTitle", { column: col.title })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-900 dark:bg-gold/15 dark:hover:bg-gold/25 dark:border-gold/40 dark:text-gold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span className="max-w-[140px] truncate">{col.title}</span>
            <span className="px-1.5 py-0.5 rounded-full text-tiny font-bold bg-amber-500/20 dark:bg-gold/25 tabular-nums">
              {col.count}
            </span>
          </button>
        ))}

        {onManageColumns && (
          <button
            type="button"
            onClick={onManageColumns}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-semibold text-neutral-300 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Columns3 size={12} aria-hidden="true" />
            <span>{t("manageColumnsButton")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
