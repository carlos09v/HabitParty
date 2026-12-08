import { type LucideIcon, Plus } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/utils";

export interface PrimaryActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: LucideIcon;
}

/**
 * Botão de Ação Primária padrão para rightActions de FilterBars e cabeçalhos de lista.
 * Usa fundo dourado aquecido (gold-warm) com texto escuro para garantir contraste
 * de acessibilidade excelente e feedback tátil padronizado em todas as telas.
 */
export function PrimaryActionButton({
  label,
  icon: Icon = Plus,
  className,
  ...props
}: PrimaryActionButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex items-center gap-1.5 rounded-lg bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold font-bold transition-[transform,background-color,color,opacity] duration-150 cursor-pointer active:scale-98 shadow-sm shrink-0 select-none px-3.5 py-2.5 text-body-s disabled:opacity-55 disabled:cursor-not-allowed disabled:hover:bg-gold-warm disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        className,
      )}
      {...props}
    >
      <Icon
        size={16}
        className="stroke-3 shrink-0 text-on-gold"
        aria-hidden="true"
      />
      <span className="text-on-gold">{label}</span>
    </button>
  );
}
