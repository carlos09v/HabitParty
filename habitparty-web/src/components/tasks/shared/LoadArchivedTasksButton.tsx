"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";

interface LoadArchivedTasksButtonProps {
  columnId: string;
  archivedCompletedCount: number;
  onLoadArchivedCompleted: (columnId: string) => Promise<void>;
  isLoading?: boolean;
  className?: string;
}

/**
 * Botão compartilhado para carregar sob demanda To-Dos concluídos arquivados
 * de uma coluna, reutilizado em `RoutineColumn` (Cards) e `RoutineTaskList` (Lista).
 */
export function LoadArchivedTasksButton({
  columnId,
  archivedCompletedCount,
  onLoadArchivedCompleted,
  isLoading = false,
  className,
}: LoadArchivedTasksButtonProps) {
  const t = useTranslations("tasks.column");

  if (archivedCompletedCount <= 0) return null;

  const handleClick = () => {
    if (isLoading) return;
    void onLoadArchivedCompleted(columnId);
  };

  return (
    <button
      type="button"
      disabled={isLoading}
      onClick={handleClick}
      className={cn(
        "w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-neutral-700/75 dark:border-white/12 text-neutral-400 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/25 hover:bg-neutral-50/[0.04] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait px-3 py-2 text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        className,
      )}
    >
      {isLoading ? (
        <>
          <Loader2
            size={13}
            className="motion-safe:animate-spin shrink-0"
            aria-hidden="true"
          />
          <span>{t("loadingArchivedCompleted")}</span>
        </>
      ) : (
        <span>
          {t("loadArchivedCompleted", {
            count: archivedCompletedCount,
          })}
        </span>
      )}
    </button>
  );
}
