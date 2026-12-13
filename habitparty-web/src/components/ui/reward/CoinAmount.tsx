import { useLocale } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import type { AppLocale } from "@/i18n/config";
import { cn, formatCoins } from "@/utils";

export interface CoinAmountProps {
  amount: number;
  size?: "xs" | "sm" | "md" | "lg";
  showSign?: boolean;
  showZeroAsDash?: boolean;
  withGlow?: boolean;
  className?: string;
}

const TEXT_SIZE_MAP = {
  xs: "text-label-g",
  sm: "text-xs",
  md: "text-body-s",
  lg: "text-base",
};

const COIN_SIZE_MAP = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
};

/**
 * Exibe um valor monetário de HabitCoins estilizado, com cores automáticas de ganho/gasto
 * em monospace tabular e ícone padronizado CoinIcon.
 */
export function CoinAmount({
  amount,
  size = "sm",
  showSign = true,
  showZeroAsDash = false,
  withGlow = false,
  className,
}: CoinAmountProps) {
  const locale = useLocale() as AppLocale;
  const isPositive = amount > 0;
  const isNegative = amount < 0;
  const isZero = amount === 0;

  if (isZero && showZeroAsDash) {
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

  const glow = Boolean(withGlow);
  const formattedValue = formatCoins(Math.abs(amount), { locale });
  const signPrefix = showSign ? (isPositive ? "+" : isNegative ? "−" : "") : "";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 select-none font-mono font-semibold tabular-nums whitespace-nowrap",
        TEXT_SIZE_MAP[size],
        isPositive && "text-success-300 dark:text-emerald-400",
        isNegative && "text-danger-500 dark:text-rose-400",
        isZero && "text-neutral-400 font-normal",
        className,
      )}
    >
      <span>
        {signPrefix}
        {formattedValue}
      </span>
      <CoinIcon
        size={COIN_SIZE_MAP[size]}
        withGlow={glow}
        className={isZero ? "opacity-50" : undefined}
      />
    </span>
  );
}
