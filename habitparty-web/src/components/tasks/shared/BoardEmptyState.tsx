import { Columns3, Eye, FilterX, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { PrimaryActionButton } from "@/components/ui/PrimaryActionButton";
import { cn } from "@/utils";

export type BoardEmptyStateVariant =
  | "no_columns"
  | "all_hidden"
  | "no_filter_matches";

interface BoardEmptyStateProps {
  variant: BoardEmptyStateVariant;
  isReadOnly?: boolean;
  onAddColumn?: () => void;
  onManageColumns?: () => void;
  onClearFilters?: () => void;
}

/**
 * Estado vazio unificado para o Quadro de Tarefas (Visualização em Cards e em Lista):
 * - `no_columns`: ambiente sem listas criadas (com CTA de criação quando editável).
 * - `all_hidden`: todas as listas ocultas (com CTA para gerenciar/exibir colunas).
 * - `no_filter_matches`: filtros/busca sem resultados (com ícone de busca e CTA "Limpar filtros").
 */
export function BoardEmptyState({
  variant,
  isReadOnly = false,
  onAddColumn,
  onManageColumns,
  onClearFilters,
}: BoardEmptyStateProps) {
  const tBoard = useTranslations("tasks.board");
  const tFilters = useTranslations("tasks.filters");
  const tColumnsDrawer = useTranslations("tasks.columnsDrawer");

  if (variant === "no_columns") {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center text-center p-6 sm:p-12">
        <div className="app-card max-w-md w-full flex flex-col items-center gap-4 p-6 sm:p-8 rounded-2xl">
          <div className="w-12 h-12 rounded-full bg-surface dark:bg-white/[0.06] flex items-center justify-center text-neutral-200">
            <Columns3 size={22} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1.5 items-center">
            <h3 className="display-heading text-lg font-bold text-neutral-50 tracking-[-0.02em]">
              {tBoard("noColumnsTitle")}
            </h3>
            <p className="editorial-prose text-body-s text-neutral-300 leading-relaxed max-w-sm">
              {tBoard("noColumnsDescription")}
            </p>
          </div>
          {onAddColumn && !isReadOnly && (
            <PrimaryActionButton
              label={tBoard("createFirstColumnButton")}
              onClick={onAddColumn}
              className="mt-1"
            />
          )}
        </div>
      </div>
    );
  }

  if (variant === "all_hidden") {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center text-center p-6">
        <div className="app-card max-w-md w-full flex flex-col items-center gap-3.5 p-6 rounded-2xl">
          <div className="w-11 h-11 rounded-full bg-surface dark:bg-white/[0.06] flex items-center justify-center text-neutral-300">
            <Columns3 size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 items-center">
            <h3 className="display-heading text-base font-bold text-neutral-50 tracking-[-0.015em]">
              {tBoard("allHiddenTitle")}
            </h3>
            <p className="editorial-prose text-body-s text-neutral-300 leading-relaxed max-w-sm">
              {tBoard("allHiddenDescription")}
            </p>
          </div>
          {onManageColumns && (
            <button
              type="button"
              onClick={onManageColumns}
              className={cn(APP_ACTION_SECONDARY, "mt-1 px-4 py-2")}
            >
              <Eye size={14} aria-hidden="true" />
              <span>{tColumnsDrawer("title")}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex-1 flex flex-col items-center justify-center text-center py-14 px-4">
      <div className="app-card max-w-md w-full flex flex-col items-center gap-3.5 p-6 rounded-2xl">
        <div className="w-11 h-11 rounded-full bg-surface dark:bg-white/[0.06] flex items-center justify-center text-neutral-300">
          <SearchX size={20} aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1 items-center">
          <h3 className="display-heading text-base font-bold text-neutral-50 tracking-[-0.015em]">
            {tBoard("noFilterMatchesTitle")}
          </h3>
          <p className="editorial-prose text-body-s text-neutral-300 leading-relaxed max-w-sm">
            {tBoard("noFilterMatchesDescription")}
          </p>
        </div>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className={cn(APP_ACTION_SECONDARY, "mt-1 px-4 py-2")}
          >
            <FilterX size={14} aria-hidden="true" />
            <span>{tFilters("clearAllFilters")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
