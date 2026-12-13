import type { ReactNode } from "react";
import { cn } from "@/utils";

interface FocusStatCardProps {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  subtitle: string;
  tooltip?: string;
  valueClassName?: string;
  className?: string;
}

/**
 * Célula compacta reutilizável da faixa 2×2 de indicadores da sidebar de foco.
 */
export function FocusStatCard({
  label,
  icon,
  value,
  subtitle,
  tooltip,
  valueClassName,
  className,
}: FocusStatCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between p-3 gap-1.5 min-w-0",
        className,
      )}
      title={tooltip}
    >
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <span className="metric-label truncate">{label}</span>
        {icon}
      </div>
      <div className="flex flex-col gap-0.5 min-w-0">
        <div
          className={cn(
            "metric-value text-lg sm:text-subtitle-s text-neutral-50 truncate",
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
