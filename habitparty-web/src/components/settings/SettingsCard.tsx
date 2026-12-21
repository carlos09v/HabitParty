import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface SettingsCardProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  headerAction?: ReactNode;
  variant?: "default" | "danger";
  headingId?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * Componente Servidor (RSC) reutilizável para padronizar os cartões e seções da tela de configurações.
 * Segue a superfície plana `.app-card` com divisor hairline e tipografia editorial calma.
 */
export function SettingsCard({
  title,
  description,
  icon,
  headerAction,
  variant = "default",
  headingId,
  className,
  children,
}: SettingsCardProps) {
  const isDanger = variant === "danger";

  return (
    <section
      className={cn(
        "app-card rounded-2xl flex flex-col p-4 sm:p-6 gap-4 sm:gap-5",
        isDanger &&
          "border-danger-500/35 dark:border-danger-400/30 bg-danger-500/[0.04] dark:bg-danger-500/[0.05]",
        className,
      )}
    >
      {/* Cabeçalho do Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/16 pb-4">
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <h2
            id={headingId}
            className={cn(
              "text-subtitle-s font-bold flex items-center gap-2 flex-wrap leading-snug",
              isDanger
                ? "text-danger-500 dark:text-rose-400"
                : "text-neutral-50",
            )}
          >
            {icon && (
              <span
                className={cn(
                  "shrink-0 flex items-center",
                  isDanger
                    ? "colorful:size-8 colorful:rounded-lg colorful:justify-center colorful:bg-danger-500/12 colorful:border colorful:border-danger-500/30"
                    : "colorful:size-8 colorful:rounded-lg colorful:justify-center colorful:bg-primary/12 colorful:dark:bg-primary/22 colorful:border colorful:border-primary/25 colorful:dark:border-primary-light/25",
                )}
              >
                {icon}
              </span>
            )}
            <span>{title}</span>
          </h2>
          {description && (
            <p className="editorial-prose text-body-s text-neutral-300 leading-relaxed max-w-[70ch]">
              {description}
            </p>
          )}
        </div>

        {headerAction && (
          <div className="w-full sm:w-auto shrink-0">{headerAction}</div>
        )}
      </div>

      {/* Conteúdo Interativo */}
      {children}
    </section>
  );
}
