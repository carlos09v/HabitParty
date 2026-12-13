"use client";

import { Columns3, Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import type { HiddenColumnMatch } from "@/hooks/useBoardFilters";
import { cn } from "@/utils";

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
    <div className="app-card shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs animate-in fade-in duration-150">
      <div className="flex items-center gap-2 text-neutral-100 min-w-0">
        <Eye size={14} aria-hidden="true" className="shrink-0 text-info" />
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
            className={cn(APP_ACTION_SECONDARY, "px-2.5 py-1")}
          >
            <span className="max-w-[140px] truncate">{col.title}</span>
            <span className="font-mono text-label-g font-semibold tabular-nums text-neutral-300">
              {col.count}
            </span>
          </button>
        ))}

        {onManageColumns && (
          <button
            type="button"
            onClick={onManageColumns}
            className={APP_ACTION_GHOST}
          >
            <Columns3 size={12} aria-hidden="true" />
            <span>{t("manageColumnsButton")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
