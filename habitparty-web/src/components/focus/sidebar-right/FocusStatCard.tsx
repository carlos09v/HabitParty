import type { ReactNode } from "react";
import { cn } from "@/utils";

interface FocusStatCardProps {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  subtitle: string;
  tooltip?: string;
  valueClassName?: string;
}

/**
 * Cartão compacto reutilizável do grid 2×2 de indicadores da sidebar de foco.
 */
export function FocusStatCard({
  label,
  icon,
  value,
  subtitle,
  tooltip,
  valueClassName,
}: FocusStatCardProps) {
  return (
    <div
      className="rounded-xl border border-neutral-700 dark:border-primary/25 bg-card dark:bg-surface/50 shadow-2xs dark:shadow-none flex flex-col justify-between transition-colors hover:border-primary/40 dark:hover:border-gold/30 p-3 gap-2"
      title={tooltip}
    >
      <div className="flex items-center justify-between gap-1.5 text-neutral-400">
        <span className="text-xs font-medium truncate">{label}</span>
        {icon}
      </div>
      <div className="flex flex-col gap-0.5 min-w-0">
        <div
          className={cn(
            "text-subtitle-s font-bold text-neutral-50 dark:text-neutral-100 leading-tight tabular-nums truncate",
            valueClassName,
          )}
        >
          {value}
        </div>
        <span className="text-tiny text-neutral-400 truncate">{subtitle}</span>
      </div>
    </div>
  );
}
