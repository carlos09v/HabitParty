import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/utils";

export interface CatalogEmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Estado vazio reutilizável para catálogos (Loja de Recompensas, Mochila, Atividades de Foco, etc.).
 * Suporta tanto catálogo totalmente vazio quanto busca/filtros sem resultados.
 */
export function CatalogEmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: CatalogEmptyStateProps) {
  return (
    <div
      className={cn(
        "w-full flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30 py-12 px-6 gap-3.5",
        className,
      )}
    >
      <div className="size-11 rounded-full bg-surface dark:bg-white/[0.06] border border-neutral-700/75 dark:border-white/12 flex items-center justify-center text-neutral-300">
        <Icon size={22} aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1 items-center">
        <h3 className="text-body-m font-bold text-neutral-100">{title}</h3>
        {description && (
          <p className="text-body-s text-neutral-400 max-w-md">{description}</p>
        )}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
