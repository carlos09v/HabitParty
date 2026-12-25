import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";
import { getPageNumbers } from "@/utils/dashboardMetrics";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  itemLabel?: string;
  isCompact?: boolean;
  /** Função geradora de URL para cada página (Server Components com <Link>). */
  buildHref?: (page: number) => string;
  /** Callback de troca de página no cliente (quando usado sem navegação <Link>). */
  onPageChange?: (page: number) => void;
  /** Classes adicionais para customização do container `<nav>`. */
  className?: string;
}

/**
 * Componente unificado de Paginação acessível.
 * Suporta tanto Server Components via `<Link href={buildHref(page)}>` quanto
 * Client Components interativos via `onPageChange(page)`.
 */
export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  itemLabel,
  isCompact = false,
  buildHref,
  onPageChange,
  className,
}: PaginationProps) {
  const t = useTranslations("ui.pagination");
  const resolvedItemLabel = itemLabel ?? t("defaultItemLabel");

  if (totalPages <= 1) return null;

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);
  const pageNumbers = getPageNumbers(currentPage, totalPages);

  const prevDisabled = currentPage <= 1;
  const nextDisabled = currentPage >= totalPages;
  const prevPageLabel = t("prevPage");
  const nextPageLabel = t("nextPage");

  const navBtnClass = cn(
    "rounded-lg border border-neutral-700 dark:border-white/20 bg-card dark:bg-surface text-neutral-300 hover:bg-surface-hover hover:text-neutral-100 transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring flex items-center justify-center cursor-pointer pointer-coarse:min-w-10 pointer-coarse:min-h-10",
    isCompact
      ? "min-w-8 h-8 p-1.5 sm:min-w-7 sm:h-7 sm:p-1"
      : "min-w-9 h-9 p-2 sm:min-w-8 sm:h-8 sm:p-1.5",
  );

  const disabledNavBtnClass = cn(
    "rounded-lg border border-neutral-700 dark:border-white/10 bg-surface/50 text-neutral-400 cursor-not-allowed flex items-center justify-center pointer-coarse:min-w-10 pointer-coarse:min-h-10",
    isCompact
      ? "min-w-8 h-8 p-1.5 sm:min-w-7 sm:h-7 sm:p-1"
      : "min-w-9 h-9 p-2 sm:min-w-8 sm:h-8 sm:p-1.5",
  );

  return (
    <nav
      className={cn(
        "flex flex-wrap items-center justify-center sm:justify-between gap-2 sm:gap-4 border-t border-neutral-700 dark:border-white/10 text-sm",
        isCompact ? "py-1.5 px-2" : "py-3 px-2",
        className,
      )}
      aria-label={t("navAriaLabel", { itemLabel: resolvedItemLabel })}
    >
      {/* Contagem de itens */}
      <span
        className="text-xs text-neutral-400 tabular-nums text-center sm:text-left"
        aria-live="polite"
      >
        {t.rich("showingRange", {
          range: `${startItem}-${endItem}`,
          total: totalItems,
          itemLabel: resolvedItemLabel,
          strong: (chunks) => (
            <strong className="text-neutral-100">{chunks}</strong>
          ),
        })}
      </span>

      {/* Controles da paginação */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {prevDisabled ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            aria-label={prevPageLabel}
            className={disabledNavBtnClass}
          >
            <ChevronLeft size={isCompact ? 14 : 16} aria-hidden="true" />
          </button>
        ) : buildHref ? (
          <Link
            href={buildHref(currentPage - 1)}
            scroll={false}
            aria-label={prevPageLabel}
            className={navBtnClass}
          >
            <ChevronLeft size={isCompact ? 14 : 16} aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange?.(currentPage - 1)}
            aria-label={prevPageLabel}
            className={navBtnClass}
          >
            <ChevronLeft size={isCompact ? 14 : 16} aria-hidden="true" />
          </button>
        )}

        {pageNumbers.map((item, idx) => {
          if (item === "dots") {
            return (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: Indicador estático de reticências
                key={`dots-${idx}`}
                className="px-1 text-neutral-400 font-bold select-none text-xs"
                aria-hidden="true"
              >
                ...
              </span>
            );
          }

          const page = item;
          const isActive = page === currentPage;
          const pageAriaLabel = t("pageNumber", { page });
          const pageItemClass = cn(
            "px-2 rounded-lg font-bold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background flex items-center justify-center cursor-pointer pointer-coarse:min-w-10 pointer-coarse:min-h-10",
            isCompact
              ? "min-w-8 h-8 sm:min-w-7 sm:h-7 text-label-g"
              : "min-w-9 h-9 sm:min-w-8 sm:h-8 text-xs",
            isActive
              ? "bg-primary text-on-primary font-mono tabular-nums"
              : "border border-neutral-700/80 dark:border-white/15 bg-card dark:bg-surface/80 text-neutral-300 hover:bg-surface-hover hover:text-neutral-100 font-mono tabular-nums",
          );

          if (buildHref) {
            return (
              <Link
                key={page}
                href={buildHref(page)}
                scroll={false}
                aria-current={isActive ? "page" : undefined}
                aria-label={pageAriaLabel}
                className={pageItemClass}
              >
                {page}
              </Link>
            );
          }

          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange?.(page)}
              aria-current={isActive ? "page" : undefined}
              aria-label={pageAriaLabel}
              className={pageItemClass}
            >
              {page}
            </button>
          );
        })}

        {nextDisabled ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            aria-label={nextPageLabel}
            className={disabledNavBtnClass}
          >
            <ChevronRight size={isCompact ? 14 : 16} aria-hidden="true" />
          </button>
        ) : buildHref ? (
          <Link
            href={buildHref(currentPage + 1)}
            scroll={false}
            aria-label={nextPageLabel}
            className={navBtnClass}
          >
            <ChevronRight size={isCompact ? 14 : 16} aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange?.(currentPage + 1)}
            aria-label={nextPageLabel}
            className={navBtnClass}
          >
            <ChevronRight size={isCompact ? 14 : 16} aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  );
}
