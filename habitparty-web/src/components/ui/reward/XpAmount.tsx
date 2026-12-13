"use client";

import { Trophy, Zap } from "lucide-react";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { cn } from "@/utils";

export interface XpAmountProps {
  amount: number;
  size?: "xs" | "sm" | "md" | "lg";
  showSign?: boolean;
  showZeroAsDash?: boolean;
  withIcon?: boolean;
  isGamified?: boolean;
  className?: string;
}

const TEXT_SIZE_MAP = {
  xs: "text-label-g",
  sm: "text-xs",
  md: "text-body-s",
  lg: "text-base",
};

const ICON_SIZE_MAP = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
};

/**
 * Exibe um valor de experiência (XP no Modo Aventura ou pts no Modo Essencial)
 * com telemetria tabular e contraste adaptado ao modo ativo.
 */
export function XpAmount({
  amount,
  size = "sm",
  showSign = true,
  showZeroAsDash = false,
  withIcon = false,
  isGamified: isGamifiedProp,
  className,
}: XpAmountProps) {
  const { isGamified: contextIsGamified } = useExperienceMode();
  const isGamified = isGamifiedProp ?? contextIsGamified;
  const isPositive = amount > 0;
  const isNegative = amount < 0;
  const isZero = amount === 0;

  if (isZero && (showZeroAsDash || !showSign)) {
    return (
      <span
        className={cn(
          "font-mono tabular-nums text-neutral-400",
          TEXT_SIZE_MAP[size],
          className,
        )}
      >
        −
      </span>
    );
  }

  const signPrefix = showSign ? (isPositive ? "+" : isNegative ? "−" : "") : "";
  const ModeIcon = isGamified ? Trophy : Zap;
  const positiveAccentClass = isGamified
    ? "text-magenta dark:text-fuchsia-300"
    : "text-info dark:text-sky-300";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 select-none font-mono font-semibold tabular-nums whitespace-nowrap",
        TEXT_SIZE_MAP[size],
        isPositive && positiveAccentClass,
        isNegative && "text-danger-500 dark:text-rose-400",
        isZero && "text-neutral-400 font-normal",
        className,
      )}
    >
      {withIcon && isPositive && (
        <ModeIcon
          size={ICON_SIZE_MAP[size]}
          aria-hidden="true"
          className={cn("shrink-0", positiveAccentClass)}
        />
      )}
      <span>
        {signPrefix}
        {Math.abs(amount)}
      </span>
      <span className="font-sans text-tiny font-semibold opacity-90">
        {isGamified ? "XP" : "pts"}
      </span>
    </span>
  );
}
