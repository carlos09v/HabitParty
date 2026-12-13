import { useTranslations } from "next-intl";
import type { LoadingProps, LoadingSize } from "@/types/ui";
import { cn } from "@/utils";

const SPINNER_SIZE_MAP: Record<LoadingSize, string> = {
  sm: "w-4 h-4 border-2",
  md: "w-6 h-6 border-2",
  lg: "w-10 h-10 border-[3px]",
  xl: "w-14 h-14 border-4",
};

const DOT_SIZE_MAP: Record<LoadingSize, string> = {
  sm: "w-1.5 h-1.5",
  md: "w-2.5 h-2.5",
  lg: "w-3.5 h-3.5",
  xl: "w-4.5 h-4.5",
};

const DOT_DELAY_CLASSES = [
  "[animation-delay:-0.3s]",
  "[animation-delay:-0.15s]",
  "",
] as const;

const LABEL_TEXT_SIZE_MAP: Record<LoadingSize, string> = {
  sm: "text-label-g",
  md: "text-xs",
  lg: "text-sm",
  xl: "text-base font-semibold",
};

const ROUNDED_MAP = {
  none: "rounded-none",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  full: "rounded-full",
};

/**
 * Componente de Loading reutilizável para o HabitParty.
 * Suporta as cores da marca (roxo primário ou amarelo gold) e quatro variantes:
 * spinner circular plano, dots pulsantes, skeleton e overlay de tela cheia.
 */
export function Loading({
  variant = "spinner",
  color = "primary",
  size = "md",
  label,
  width,
  height,
  rounded = "lg",
  className,
  style,
  ...props
}: LoadingProps) {
  const t = useTranslations("ui.loading");
  const defaultLoadingLabel = t("defaultLabel");
  const isPrimary = color === "primary";

  // 1. VARIANTE: SKELETON
  if (variant === "skeleton") {
    const customStyle = {
      ...(width !== undefined && {
        width: typeof width === "number" ? `${width}px` : width,
      }),
      ...(height !== undefined && {
        height: typeof height === "number" ? `${height}px` : height,
      }),
      ...style,
    };

    return (
      <div
        aria-busy="true"
        style={customStyle}
        className={cn(
          "motion-safe:animate-pulse",
          isPrimary
            ? "bg-surface dark:bg-primary-dark/30 border border-neutral-700/75 dark:border-white/[0.09]"
            : "bg-amber-500/12 dark:bg-gold/10 border border-amber-500/30 dark:border-gold/25",
          ROUNDED_MAP[rounded],
          !width && "w-full",
          !height && "h-6",
          className,
        )}
        {...props}
      >
        <span className="sr-only">{label || defaultLoadingLabel}</span>
      </div>
    );
  }

  // 2. CONTEÚDO PRINCIPAL (SPINNER OU DOTS)
  const spinnerElement = (
    <div
      className={cn(
        "rounded-full border-solid border-t-transparent motion-safe:animate-spin",
        SPINNER_SIZE_MAP[size],
        isPrimary
          ? "border-primary/25 border-t-primary dark:border-primary-light/25 dark:border-t-primary-light"
          : "border-amber-500/25 border-t-amber-500 dark:border-gold/25 dark:border-t-gold",
      )}
      aria-hidden="true"
    />
  );

  const dotColorClass = isPrimary
    ? "bg-primary dark:bg-primary-light"
    : "bg-amber-500 dark:bg-gold";

  const dotsElement = (
    <div
      className={cn(
        "flex items-center",
        size === "sm" ? "gap-1" : size === "md" ? "gap-1.5" : "gap-2",
      )}
      aria-hidden="true"
    >
      {DOT_DELAY_CLASSES.map((delayClass, idx) => (
        <span
          key={delayClass || `dot-${idx}`}
          className={cn(
            "rounded-full motion-safe:animate-bounce",
            delayClass,
            DOT_SIZE_MAP[size],
            dotColorClass,
          )}
        />
      ))}
    </div>
  );

  const activeLoader = variant === "dots" ? dotsElement : spinnerElement;

  const content = (
    <div
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center",
        label
          ? size === "sm"
            ? "gap-1.5"
            : size === "md"
              ? "gap-2"
              : "gap-3"
          : "gap-0",
        className,
      )}
      style={style}
      {...props}
    >
      {activeLoader}

      {label ? (
        <span
          className={cn(
            "text-neutral-300 font-medium tracking-wide select-none text-center",
            LABEL_TEXT_SIZE_MAP[size],
          )}
        >
          {label}
        </span>
      ) : (
        <span className="sr-only">{defaultLoadingLabel}</span>
      )}
    </div>
  );

  // 3. VARIANTE: OVERLAY (TELA CHEIA OU CONTAINER BLOQUEADO)
  if (variant === "overlay") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 dark:bg-background/90 animate-in fade-in duration-200"
        aria-modal="true"
        role="dialog"
      >
        {content}
      </div>
    );
  }

  return content;
}
