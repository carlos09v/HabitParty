import type { ReactNode } from "react";
import type { HelpTableEntry } from "@/types/help";
import { cn } from "@/utils";

interface HelpReferenceTableProps {
  entry: HelpTableEntry;
  icon: ReactNode;
  highlightColumnIndex?: number;
  highlightColorClass?: string;
  secondaryBoldColumnIndex?: number;
  monoColumnIndexes?: readonly number[];
  filteredRowsIndicator?: {
    shown: number;
    total: number;
    ariaLabel: string;
  };
}

function resolveCellTextClass(
  colIndex: number,
  highlightColumnIndex: number,
  highlightColorClass: string,
  secondaryBoldColumnIndex?: number,
  monoColumnIndexes?: readonly number[],
) {
  const isFirstCol = colIndex === 0;
  const isSecondaryBold = colIndex === secondaryBoldColumnIndex;
  const isHighlighted = colIndex === highlightColumnIndex;
  const isMono = monoColumnIndexes?.includes(colIndex) ?? false;

  return cn(
    isMono && "font-mono tabular-nums",
    isFirstCol && "font-semibold text-neutral-50",
    isSecondaryBold && "font-semibold text-neutral-100",
    isHighlighted && cn("font-semibold", highlightColorClass),
    !isFirstCol &&
      !isSecondaryBold &&
      !isHighlighted &&
      "text-neutral-300 text-xs",
  );
}

/**
 * Tabela de referência com 1× DOM: uma única `<table>` semântica que permanece tabular
 * em containers amplos (`@2xl`) e empilha em cards com rótulos injetados via CSS puro
 * (`@container (width < 42rem)` + `data-label`).
 */
export function HelpReferenceTable({
  entry,
  icon,
  highlightColumnIndex = 2,
  highlightColorClass = "text-gold-ink dark:text-gold",
  secondaryBoldColumnIndex,
  monoColumnIndexes,
  filteredRowsIndicator,
}: HelpReferenceTableProps) {
  const minTableWidthClass =
    entry.columns.length >= 5 ? "@2xl:min-w-[640px]" : "@2xl:min-w-[540px]";

  return (
    <div className="app-card @container flex flex-col gap-3 p-4 sm:p-5 rounded-2xl">
      <div className="flex items-center justify-between gap-2.5 flex-wrap min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className="size-7 rounded-lg bg-surface dark:bg-white/5 border border-neutral-700/75 dark:border-white/10 shrink-0 flex items-center justify-center"
            aria-hidden="true"
          >
            {icon}
          </span>
          <h3 className="text-body-m font-bold text-neutral-50 leading-snug min-w-0">
            {entry.title}
          </h3>
        </div>
        {filteredRowsIndicator && (
          <span className="font-mono text-label-g font-semibold tabular-nums text-neutral-300 bg-surface/80 dark:bg-white/5 border border-neutral-700/75 dark:border-white/10 px-2 py-0.5 rounded-md shrink-0">
            <span aria-hidden="true">
              {filteredRowsIndicator.shown} / {filteredRowsIndicator.total}
            </span>
            <span className="sr-only">{filteredRowsIndicator.ariaLabel}</span>
          </span>
        )}
      </div>
      <p className="editorial-prose max-w-[72ch] text-body-s text-neutral-300 leading-relaxed">
        {entry.description}
      </p>

      <div className="overflow-x-auto custom-scrollbar mt-1 rounded-xl border border-neutral-700/75 dark:border-white/10 @max-2xl:border-0 @max-2xl:overflow-visible">
        <table
          className={cn(
            "responsive-table-2xl w-full text-left text-body-s border-collapse",
            minTableWidthClass,
          )}
        >
          <caption className="sr-only">{entry.title}</caption>
          <thead>
            <tr className="bg-surface/85 dark:bg-white/4 border-b border-neutral-700/75 dark:border-white/10 text-neutral-300 font-semibold text-xs">
              {entry.columns.map((col) => (
                <th key={col} scope="col" className="p-3">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-700/60 dark:divide-white/7 @max-2xl:divide-y-0 text-neutral-200">
            {entry.rows.map((row, rowIndex) => (
              <tr
                key={`${row[0]}-${rowIndex}`}
                className="hover:bg-surface/60 dark:hover:bg-white/[0.03] transition-colors"
              >
                {row.map((cell, colIndex) => {
                  const cellClass = cn(
                    "p-3 wrap-break-word",
                    resolveCellTextClass(
                      colIndex,
                      highlightColumnIndex,
                      highlightColorClass,
                      secondaryBoldColumnIndex,
                      monoColumnIndexes,
                    ),
                  );

                  if (colIndex === 0) {
                    return (
                      <th
                        key={`${colIndex}-${cell}`}
                        scope="row"
                        data-label={entry.columns[0]}
                        className={cellClass}
                      >
                        {cell}
                      </th>
                    );
                  }

                  return (
                    <td
                      key={`${colIndex}-${cell}`}
                      data-label={entry.columns[colIndex]}
                      data-stack-block={
                        String(cell).length > 56 ? "true" : undefined
                      }
                      className={cellClass}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
