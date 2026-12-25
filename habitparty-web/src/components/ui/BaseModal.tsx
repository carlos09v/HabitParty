"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useIsClient } from "@/hooks/useIsClient";
import { useNativeModalDialog } from "@/hooks/useNativeModalDialog";
import { cn } from "@/utils/cn";

export const BASE_MODAL_SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-4xl",
} as const;

export type BaseModalSize = keyof typeof BASE_MODAL_SIZE_CLASSES;

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAnimationEnd?: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  headerIcon?: React.ReactNode;
  headerIconClassName?: string;
  headerIconVariant?: "box" | "plain";
  headerBadge?: React.ReactNode;
  children: React.ReactNode;
  size?: BaseModalSize;
  borderColor?: string;
  showCloseButton?: boolean;
  preventClose?: boolean;
  className?: string;
  bodyClassName?: string;
  containerClassName?: string;
  headerExtra?: React.ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
}

export function BaseModal({
  isOpen,
  onClose,
  onOpenAnimationEnd,
  title,
  description,
  headerIcon,
  headerIconClassName,
  headerIconVariant = "box",
  headerBadge,
  children,
  size = "sm",
  borderColor = "border-neutral-700/75 dark:border-white/12",
  showCloseButton = true,
  preventClose = false,
  className,
  bodyClassName,
  containerClassName,
  headerExtra,
  ariaLabel,
  ariaLabelledBy,
}: BaseModalProps) {
  const tModal = useTranslations("ui.modal");
  const mounted = useIsClient();
  const titleId = useId();
  const descriptionId = useId();
  const onOpenAnimationEndRef = useRef(onOpenAnimationEnd);
  useEffect(() => {
    onOpenAnimationEndRef.current = onOpenAnimationEnd;
  }, [onOpenAnimationEnd]);

  // Abre/fecha o <dialog> nativo na top layer (focus trap, Esc, inert e restauração de foco nativos)
  // Montado via portal no document.body para nunca herdar `inert` do `#app-shell` (ex.: quando aberto via SlideOverDrawer)
  const { dialogRef, dialogEventHandlers } = useNativeModalDialog({
    isOpen: isOpen && mounted,
    onClose,
    preventClose,
  });

  // Em modo prefers-reduced-motion (.animate-in desativado via CSS), dispara o callback no 1º frame pós-abertura
  useEffect(() => {
    if (!isOpen || !mounted || !onOpenAnimationEndRef.current) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const frameId = window.requestAnimationFrame(() => {
      onOpenAnimationEndRef.current?.();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen, mounted]);

  if (!isOpen || !mounted) return null;

  const hasHeader = Boolean(headerIcon || title || headerExtra || description);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : ariaLabelledBy}
      aria-describedby={description ? descriptionId : undefined}
      aria-label={
        !title && !ariaLabelledBy ? (ariaLabel ?? tModal("close")) : undefined
      }
      {...dialogEventHandlers}
      className={cn(
        "hp-dialog-modal fixed inset-0 w-screen h-dvh open:flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150",
        containerClassName,
      )}
    >
      <div
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) {
            onOpenAnimationEnd?.();
          }
        }}
        className={cn(
          "bg-popover border rounded-xl w-full shadow-2xl relative flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)]",
          borderColor,
          BASE_MODAL_SIZE_CLASSES[size],
          className,
        )}
      >
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            disabled={preventClose}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 min-w-8 min-h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 flex items-center justify-center p-1.5 sm:p-1 text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-md disabled:opacity-50 cursor-pointer"
            aria-label={tModal("close")}
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}

        {hasHeader && (
          <div className="shrink-0 px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-neutral-700/65 dark:border-white/8">
            {headerIcon ? (
              <div className="flex items-center gap-2.5 sm:gap-3 pr-9">
                {headerIconVariant === "plain" ? (
                  <span
                    className={cn(
                      "flex items-center justify-center text-neutral-300 shrink-0",
                      headerIconClassName,
                    )}
                    aria-hidden="true"
                  >
                    {headerIcon}
                  </span>
                ) : (
                  <div
                    className={cn(
                      "w-9 h-9 rounded-lg bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/12 flex items-center justify-center text-neutral-200 shrink-0 transition-colors",
                      headerIconClassName,
                    )}
                  >
                    {headerIcon}
                  </div>
                )}
                {headerExtra}
                <div className="flex flex-col min-w-0">
                  {title && (
                    <h2
                      id={titleId}
                      className="text-base sm:text-lg font-bold text-neutral-100 flex items-center gap-2 flex-wrap"
                    >
                      <span>{title}</span>
                      {headerBadge}
                    </h2>
                  )}
                  {description && (
                    <div
                      id={descriptionId}
                      className="text-xs text-neutral-400 font-normal leading-relaxed mt-0.5"
                    >
                      {description}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                {(title || headerExtra) && (
                  <div className="flex items-center gap-2 pr-9">
                    {headerExtra}
                    {title && (
                      <h2
                        id={titleId}
                        className="text-sm sm:text-base font-bold text-neutral-50 tracking-[-0.01em] flex items-center gap-2 flex-wrap"
                      >
                        <span>{title}</span>
                        {headerBadge}
                      </h2>
                    )}
                  </div>
                )}

                {description && (
                  <div
                    id={descriptionId}
                    className={cn(
                      "text-body-s text-neutral-300 leading-relaxed",
                      title || headerExtra ? "mt-1.5" : "pr-9",
                    )}
                  >
                    {description}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div
          className={cn(
            "flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar",
            hasHeader ? "px-4 py-4 sm:px-6 sm:py-5" : "p-4 sm:p-6",
            bodyClassName,
          )}
        >
          {children}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
