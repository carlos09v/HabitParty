"use client";

import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type { IconOption, IconPickerProps } from "@/types/ui";
import { cn } from "@/utils";

export function IconPicker({
  options,
  value,
  onChange,
  disabled = false,
  columns = 5,
  className,
}: IconPickerProps) {
  const t = useTranslations("ui.iconPicker");
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const isPremium = useUserStore((s) => s.is_Premium);

  const gridColsClass =
    columns === 4
      ? "grid-cols-4"
      : columns === 6
        ? "grid-cols-6"
        : "grid-cols-5";

  const getOptionLabel = (item: IconOption) => {
    const key = `icons.${item.id}` as Parameters<typeof t.has>[0];
    return t.has(key) ? t(key as Parameters<typeof t>[0]) : item.label;
  };

  const handleSelect = (item: IconOption) => {
    const label = getOptionLabel(item);
    if (item.isPremium && !isPremium) {
      toast.info(t("exclusiveToast", { label }));
      openUpgradeModal();
      return;
    }
    onChange(item.id);
  };

  return (
    <fieldset
      className={cn("grid gap-2 border-0 p-0 m-0", gridColsClass, className)}
    >
      <legend className="sr-only">{t("groupAria")}</legend>
      {options.map((item) => {
        const Icon = item.icon;
        const isSelected = value.toLowerCase() === item.id.toLowerCase();
        const isLocked = item.isPremium && !isPremium;
        const label = getOptionLabel(item);

        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            title={item.isPremium ? t("exclusiveBadge", { label }) : label}
            onClick={() => handleSelect(item)}
            disabled={disabled}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 rounded-lg border transition-[color,background-color,border-color,opacity] cursor-pointer select-none outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring p-2 min-h-[56px]",
              isSelected
                ? "opacity-100 border-primary/70 bg-primary/14 text-primary dark:border-primary-light/70 dark:bg-primary/25 dark:text-neutral-50 font-semibold"
                : isLocked
                  ? "opacity-45 hover:opacity-85 border-neutral-700/70 bg-surface/40 dark:border-white/10 dark:bg-surface/35 text-neutral-400 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/25"
                  : "opacity-100 border-neutral-700/75 bg-card dark:border-white/12 dark:bg-surface/55 text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30",
              disabled && "opacity-40 cursor-not-allowed pointer-events-none",
            )}
          >
            {item.isPremium && (
              <Crown
                size={10}
                aria-hidden="true"
                className={cn(
                  "absolute top-1 right-1",
                  isLocked
                    ? "text-gold-ink/80 fill-gold-ink/30 dark:text-gold/75 dark:fill-gold/45"
                    : "text-gold-ink fill-gold/40 dark:text-gold dark:fill-gold",
                )}
              />
            )}
            <Icon size={18} aria-hidden="true" />
            <span className="text-tiny font-medium leading-none truncate max-w-full">
              {label}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
