"use client";

import { CheckCircle2, Plus } from "lucide-react";
import { cn } from "@/utils";

export interface ColumnEmptyPlaceholderProps {
  mode: "empty" | "all_done";
  variant: "column" | "list";
  isReadOnly: boolean;
  emptyLabel: string;
  emptyCtaLabel?: string;
  allDoneTitle: string;
  allDoneCtaLabel: string;
  onAdd: () => void;
}

/**
 * Placeholder compartilhado entre `RoutineColumn` (Kanban) e `RoutineTaskListSection` (Lista)
 * para colunas totalmente vazias ou com todas as tarefas ativas concluídas.
 */
export function ColumnEmptyPlaceholder({
  mode,
  variant,
  isReadOnly,
  emptyLabel,
  emptyCtaLabel,
  allDoneTitle,
  allDoneCtaLabel,
  onAdd,
}: ColumnEmptyPlaceholderProps) {
  const isColumn = variant === "column";

  if (mode === "empty") {
    if (isReadOnly) {
      return (
        <div
          className={cn(
            "rounded-xl border border-dashed border-neutral-700/70 dark:border-white/10 text-center",
            isColumn
              ? "w-full shrink-0 flex flex-col items-center justify-center py-7 px-4 gap-1"
              : "py-6 px-4 text-neutral-400 text-xs",
          )}
        >
          <span
            className={
              isColumn
                ? "font-semibold text-neutral-400 text-body-s"
                : undefined
            }
          >
            {emptyLabel}
          </span>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={onAdd}
        className={cn(
          "group/empty w-full rounded-xl border border-dashed border-neutral-700/75 dark:border-white/12 hover:bg-card/50 dark:hover:bg-white/3 hover:border-neutral-500 dark:hover:border-white/25 transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          isColumn
            ? "shrink-0 flex flex-col items-center justify-center text-center py-7 px-4 gap-2"
            : "py-5 px-4 text-center text-neutral-400 hover:text-neutral-50 text-xs font-medium flex items-center justify-center gap-1.5",
        )}
      >
        <Plus
          size={isColumn ? 18 : 14}
          aria-hidden="true"
          className={
            isColumn
              ? "text-neutral-400 group-hover/empty:text-neutral-100 transition-colors"
              : undefined
          }
        />
        {isColumn ? (
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-semibold text-neutral-300 group-hover/empty:text-neutral-50 transition-colors text-body-s">
              {emptyLabel}
            </span>
            {emptyCtaLabel && (
              <span className="text-label-g text-neutral-400 group-hover/empty:text-neutral-200 transition-colors">
                {emptyCtaLabel}
              </span>
            )}
          </div>
        ) : (
          <span>{emptyLabel}</span>
        )}
      </button>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-success-500/35 bg-success-500/4",
        isColumn
          ? "w-full shrink-0 flex flex-col items-center justify-center text-center py-5 px-4 gap-1.5"
          : "flex items-center justify-center gap-2 py-3.5 px-4 text-xs",
      )}
    >
      <CheckCircle2
        size={isColumn ? 18 : 16}
        className="text-success-300 dark:text-success-400 shrink-0"
        aria-hidden="true"
      />
      <span
        className={cn("font-semibold text-neutral-200", isColumn && "text-xs")}
      >
        {allDoneTitle}
      </span>
      {!isReadOnly && (
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            "font-semibold text-neutral-300 hover:text-neutral-50 underline underline-offset-4 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-md",
            isColumn ? "text-label-g" : "ml-1",
          )}
        >
          {allDoneCtaLabel}
        </button>
      )}
    </div>
  );
}
