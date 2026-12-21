import type { ReactNode } from "react";
import { cn } from "@/utils";

interface AppSectionHeaderProps {
  title: ReactNode;
  titleId?: string;
  /** Metadados exibidos ao lado do título (contador, escopo, badge de workspace). */
  children?: ReactNode;
  /** Ações alinhadas à direita (no máximo um CTA primário). */
  actions?: ReactNode;
  className?: string;
}

/**
 * Cabeçalho de seção das telas Operate: versão contida do `LandingSectionHeader`.
 * O H2 carrega a hierarquia sozinho (sem eyebrow, sem ícone decorativo);
 * metadados ficam em mono neutro e ações à direita.
 */
export function AppSectionHeader({
  title,
  titleId,
  children,
  actions,
  className,
}: AppSectionHeaderProps) {
  return (
    <header
      className={cn(
        "flex items-center justify-between gap-x-3 gap-y-2 flex-wrap",
        className,
      )}
    >
      <div className="flex items-center gap-x-2.5 gap-y-1 min-w-0 flex-wrap">
        <h2
          id={titleId}
          className="text-subtitle-s font-bold leading-tight tracking-[-0.01em] text-neutral-50"
        >
          {title}
        </h2>
        {children}
      </div>
      {actions && (
        <div className="flex items-center gap-2 max-w-full min-w-0 flex-wrap">
          {actions}
        </div>
      )}
    </header>
  );
}
