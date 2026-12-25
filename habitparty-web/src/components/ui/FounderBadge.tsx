import { Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";

interface FounderBadgeProps {
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

export function FounderBadge({
  size = "md",
  showLabel = true,
  className,
}: FounderBadgeProps) {
  const t = useTranslations("ui.founderBadge");

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors select-none",
        "bg-amber-500/12 dark:bg-gold/12 text-gold-ink dark:text-gold border border-amber-500/40 dark:border-gold/40",
        size === "sm"
          ? "px-2 py-0.5 text-label-g"
          : "px-2.5 py-0.5 text-label-g",
        className,
      )}
      title={t("title")}
    >
      <Shield
        aria-hidden="true"
        className={cn(
          "fill-amber-500/25 dark:fill-gold/25 shrink-0",
          size === "sm" ? "size-2.5" : "size-3",
        )}
      />
      {showLabel && <span>{t("label")}</span>}
    </div>
  );
}
