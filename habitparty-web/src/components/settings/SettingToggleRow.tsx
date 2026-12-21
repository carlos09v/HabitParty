import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface SettingToggleRowProps {
  icon: ReactNode;
  iconWrapperClassName: string;
  title: ReactNode;
  description: ReactNode;
  statusBadge?: {
    label: string;
    className: string;
  };
  rightControl: ReactNode;
  footer?: ReactNode;
  /** Empilha o controle abaixo do texto em viewports móveis estreitos (bom para botões com texto). */
  stackOnMobile?: boolean;
  /** Tag semântica do título (padrão `h3` para hierarquia abaixo de `h2` do card). */
  headingTag?: "h3" | "h4" | "div";
}

/**
 * Linha padronizada de configuração com Ícone Temático + Título/Descrição + Badge de Status + Controle (Switch/Botão).
 */
export function SettingToggleRow({
  icon,
  iconWrapperClassName,
  title,
  description,
  statusBadge,
  rightControl,
  footer,
  stackOnMobile = false,
  headingTag: HeadingTag = "h3",
}: SettingToggleRowProps) {
  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "flex justify-between gap-3 sm:gap-4",
          stackOnMobile
            ? "flex-col sm:flex-row sm:items-center"
            : "items-center",
        )}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5",
              iconWrapperClassName,
            )}
          >
            {icon}
          </div>
          <div className="flex flex-col min-w-0">
            <HeadingTag className="text-body-m font-bold text-neutral-100 flex items-center gap-2 flex-wrap">
              {title}
            </HeadingTag>
            <p className="text-body-s text-neutral-400">{description}</p>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-2 shrink-0",
            stackOnMobile && "self-start pl-12 sm:self-center sm:pl-0",
          )}
        >
          {statusBadge && (
            <span
              className={cn(
                "text-xs font-semibold px-2 py-0.5 rounded-md hidden sm:inline-block border",
                statusBadge.className,
              )}
            >
              {statusBadge.label}
            </span>
          )}
          {rightControl}
        </div>
      </div>

      {footer}
    </div>
  );
}
