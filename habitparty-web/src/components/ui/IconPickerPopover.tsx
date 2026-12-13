"use client";

import { ChevronDown, Crown, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type { IconOption } from "@/types/ui";
import { cn } from "@/utils";

export interface IconPickerPopoverProps {
  options: readonly IconOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  align?: "left" | "right";
  triggerVariant?: "compact" | "full";
  className?: string;
  title?: string;
}

/**
 * Seletor de ícones flutuante sob demanda (Popover via Portal).
 * Renderiza fora do overflow de modais (usando createPortal no document.body),
 * evitando que o modal expanda verticalmente ou crie barra de rolagem.
 */
export function IconPickerPopover({
  options,
  value,
  onChange,
  disabled = false,
  align = "left",
  triggerVariant = "compact",
  className,
  title,
}: IconPickerPopoverProps) {
  const t = useTranslations("ui.iconPicker");
  const resolvedTitle = title ?? t("popoverTitle");
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const isPremium = useUserStore((s) => s.is_Premium);

  const getOptionLabel = (item?: IconOption) => {
    if (!item) return "";
    const key = `icons.${item.id}` as Parameters<typeof t.has>[0];
    return t.has(key) ? t(key as Parameters<typeof t>[0]) : item.label;
  };

  const {
    containerRef,
    triggerRef,
    popoverRef,
    isOpen,
    close,
    toggle,
    coords,
    shouldRenderPortal,
    portalContainer,
    floatingStyle,
  } = useFloatingPopover<HTMLDivElement, HTMLButtonElement, HTMLDivElement>({
    align,
    estimatedHeight: 296,
    estimatedWidth: 320,
    matchTriggerWidth: false,
    offset: 6,
    margin: 12,
    zIndex: 160,
    disabled,
  });

  const selectedOption =
    options.find((opt) => opt.id.toLowerCase() === value?.toLowerCase()) ||
    options[0];
  const CurrentIcon = selectedOption?.icon;
  const selectedLabel = getOptionLabel(selectedOption) || value;

  const handleSelect = (item: IconOption) => {
    const label = getOptionLabel(item);
    if (item.isPremium && !isPremium) {
      toast.info(t("exclusiveToast", { label }));
      close();
      openUpgradeModal();
      return;
    }
    onChange(item.id);
    close();
  };

  const popoverContent = isOpen && coords && (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-label={resolvedTitle}
      style={floatingStyle}
      className={cn(
        "p-3 rounded-xl border border-neutral-700/75 dark:border-white/14 bg-popover shadow-2xl",
        "w-80 max-w-[calc(100vw-1.5rem)] animate-in fade-in zoom-in-95 duration-150",
        coords.placement === "top" ? "origin-bottom" : "origin-top",
      )}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-700/75 dark:border-white/10">
        <div className="flex items-center gap-1.5">
          <span className="metric-label">{resolvedTitle}</span>
          <span className="font-mono text-tiny tabular-nums text-neutral-400">
            {t("iconsCount", { count: options.length })}
          </span>
        </div>
        <button
          type="button"
          onClick={close}
          className="text-neutral-400 hover:text-neutral-200 p-1 rounded-md hover:bg-neutral-50/6 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          aria-label={t("closeAria")}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-5 gap-1.5 max-h-60 overflow-y-auto pr-0.5 custom-scrollbar">
        {options.map((item) => {
          const Icon = item.icon;
          const isSelected = value.toLowerCase() === item.id.toLowerCase();
          const isLocked = item.isPremium && !isPremium;
          const label = getOptionLabel(item);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item)}
              title={item.isPremium ? t("exclusiveBadge", { label }) : label}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 p-2 rounded-lg border transition-[color,background-color,border-color,opacity] cursor-pointer select-none",
                "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isSelected
                  ? "opacity-100 border-primary/60 bg-primary/15 text-primary dark:border-primary-light/65 dark:bg-primary/25 dark:text-neutral-50 font-bold"
                  : isLocked
                    ? "opacity-45 hover:opacity-85 border-neutral-700/70 bg-surface/40 dark:border-white/10 dark:bg-surface/35 text-neutral-400 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/25"
                    : "opacity-100 border-neutral-700/75 bg-card dark:border-white/12 dark:bg-surface/55 text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/30",
              )}
            >
              {item.isPremium && (
                <Crown
                  size={10}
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
      </div>
    </div>
  );

  return (
    <div className="relative inline-block" ref={containerRef}>
      {triggerVariant === "compact" ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={toggle}
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          title={t("compactButtonTitle", { label: selectedLabel })}
          className={cn(
            "flex items-center justify-center gap-1.5 h-[42px] px-3 rounded-lg border transition-colors cursor-pointer select-none shrink-0",
            "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            isOpen
              ? "border-primary ring-2 ring-primary/25 bg-card text-primary dark:border-primary-light dark:ring-2 dark:ring-primary-light/30 dark:bg-surface/85 dark:text-neutral-50"
              : "border-neutral-600/85 bg-card hover:border-neutral-500 text-neutral-100 dark:border-white/18 dark:bg-surface/55 dark:hover:bg-surface/75 dark:text-neutral-100 dark:hover:border-white/30",
            disabled && "opacity-50 cursor-not-allowed",
            className,
          )}
        >
          {CurrentIcon && <CurrentIcon size={19} className="shrink-0" />}
          {selectedOption?.isPremium && (
            <Crown
              size={11}
              className="text-gold-ink fill-amber-500/30 dark:text-gold dark:fill-gold shrink-0 -ml-0.5"
            />
          )}
          <ChevronDown
            size={13}
            className={cn(
              "text-neutral-400 transition-transform duration-150 shrink-0",
              isOpen && "rotate-180 text-primary dark:text-primary-light",
            )}
          />
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={toggle}
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className={cn(
            "w-full flex items-center justify-between gap-3 h-[42px] px-3.5 rounded-lg border transition-colors cursor-pointer select-none",
            "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            isOpen
              ? "border-primary ring-2 ring-primary/25 bg-card text-primary dark:border-primary-light dark:ring-2 dark:ring-primary-light/30 dark:bg-surface/85 dark:text-neutral-50"
              : "border-neutral-600/85 bg-card hover:border-neutral-500 text-neutral-100 dark:border-white/18 dark:bg-surface/55 dark:hover:bg-surface/75 dark:text-neutral-100 dark:hover:border-white/30",
            disabled && "opacity-50 cursor-not-allowed",
            className,
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {CurrentIcon && (
              <span className="text-neutral-300 shrink-0 flex items-center gap-1">
                <CurrentIcon size={16} />
                {selectedOption?.isPremium && (
                  <Crown
                    size={10}
                    className="text-gold-ink dark:text-gold fill-amber-500/30 dark:fill-gold"
                  />
                )}
              </span>
            )}
            <span className="text-body-s font-medium truncate text-neutral-100">
              {selectedLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-neutral-400 shrink-0">
            <span className="text-label-g text-neutral-400">{t("change")}</span>
            <ChevronDown
              size={14}
              className={cn(
                "transition-transform duration-150",
                isOpen && "rotate-180 text-primary dark:text-primary-light",
              )}
            />
          </div>
        </button>
      )}

      {shouldRenderPortal &&
        popoverContent &&
        portalContainer &&
        createPortal(popoverContent, portalContainer)}
    </div>
  );
}
