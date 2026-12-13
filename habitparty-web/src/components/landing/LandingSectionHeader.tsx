import type { ReactNode } from "react";
import { cn } from "@/utils";

interface LandingSectionHeaderProps {
  title: string;
  subtitle?: ReactNode;
  titleId?: string;
  align?: "left" | "center";
  rightSlot?: ReactNode;
  titleClassName?: string;
  className?: string;
}

/**
 * Cabeçalho editorial limpo para seções da Landing Page:
 * o próprio H2 em Bricolage Grotesque carrega o peso da abertura (sem pill eyebrows nem ícones decorativos).
 */
export function LandingSectionHeader({
  title,
  subtitle,
  titleId,
  align = "left",
  rightSlot,
  titleClassName,
  className,
}: LandingSectionHeaderProps) {
  const isCentered = align === "center";

  if (rightSlot && !isCentered) {
    return (
      <div
        className={cn(
          "flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-14",
          className,
        )}
      >
        <div className="max-w-2xl">
          <h2
            id={titleId}
            className={cn(
              "display-heading text-[1.85rem] sm:text-[2.25rem] md:text-[2.6rem] font-bold text-neutral-50 leading-[1.12] tracking-[-0.025em]",
              titleClassName,
            )}
          >
            {title}
          </h2>
          {subtitle && (
            <p className="editorial-prose mt-3.5 text-[15.5px] sm:text-base text-neutral-300 leading-[1.6] max-w-[56ch]">
              {subtitle}
            </p>
          )}
        </div>
        <div className="shrink-0">{rightSlot}</div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mb-12 sm:mb-14",
        isCentered ? "text-center max-w-2xl mx-auto" : "text-left max-w-2xl",
        className,
      )}
    >
      <h2
        id={titleId}
        className={cn(
          "display-heading text-[1.85rem] sm:text-[2.25rem] md:text-[2.6rem] font-bold text-neutral-50 leading-[1.12] tracking-[-0.025em]",
          titleClassName,
        )}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={cn(
            "editorial-prose mt-3.5 text-[15.5px] sm:text-base text-neutral-300 leading-[1.6]",
            isCentered ? "max-w-[54ch] mx-auto" : "max-w-[56ch]",
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
