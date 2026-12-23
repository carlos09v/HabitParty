"use client";

import { ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useEscapeStack } from "@/hooks/useClickOutside";
import { useIsClient } from "@/hooks/useIsClient";
import type { ContextMenuItem, ContextMenuProps } from "@/types/ui";
import { cn } from "@/utils";
import { resolveTopmostPortalContainer } from "@/utils/portal";

export type { ContextMenuItem, ContextMenuProps };

export function ContextMenu({
  isOpen,
  position,
  onClose,
  items,
  className,
}: ContextMenuProps) {
  const mounted = useIsClient();
  const menuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const [adjustedPos, setAdjustedPos] = useState(position);
  const [openSubmenuKey, setOpenSubmenuKey] = useState<string | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleEscapeClose = useCallback(() => {
    onCloseRef.current();
    const prevEl = previouslyFocusedRef.current;
    if (prevEl?.isConnected) {
      prevEl.focus({ preventScroll: true });
    }
  }, []);

  useEscapeStack(menuRef, handleEscapeClose, isOpen);

  // Reset submenu state whenever menu closes
  useEffect(() => {
    if (!isOpen) {
      setOpenSubmenuKey(null);
    }
  }, [isOpen]);

  // Adjust coordinates to avoid viewport overflow (including after submenu expand/collapse)
  useLayoutEffect(() => {
    if (!isOpen || !menuRef.current) return;
    void openSubmenuKey;
    void items.length;

    const rect = menuRef.current.getBoundingClientRect();
    const margin = 8;
    let newX = position.x;
    let newY = position.y;

    if (newX + rect.width > window.innerWidth - margin) {
      newX = Math.max(margin, window.innerWidth - rect.width - margin);
    }
    if (newY + rect.height > window.innerHeight - margin) {
      newY = Math.max(margin, window.innerHeight - rect.height - margin);
    }

    setAdjustedPos({ x: newX, y: newY });
  }, [isOpen, position, openSubmenuKey, items]);

  // Handle click outside, external scroll, and arrow/home/end keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const getEnabledItems = () =>
      menuRef.current
        ? Array.from(
            menuRef.current.querySelectorAll<HTMLButtonElement>(
              '[role="menuitem"]:not([disabled])',
            ),
          )
        : [];

    const focusFrame = window.requestAnimationFrame(() => {
      const enabled = getEnabledItems();
      if (enabled.length > 0) {
        enabled[0].focus({ preventScroll: true });
      } else {
        menuRef.current?.focus({ preventScroll: true });
      }
    });

    const handlePointerDown = (e: Event) => {
      if (
        menuRef.current &&
        e.target instanceof Node &&
        !menuRef.current.contains(e.target)
      ) {
        onCloseRef.current();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Home" ||
        e.key === "End"
      ) {
        const enabled = getEnabledItems();
        if (enabled.length === 0) return;
        e.preventDefault();

        const currentIndex = enabled.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        if (e.key === "Home") {
          enabled[0].focus();
        } else if (e.key === "End") {
          enabled[enabled.length - 1].focus();
        } else if (e.key === "ArrowDown") {
          const nextIndex =
            currentIndex < 0 ? 0 : (currentIndex + 1) % enabled.length;
          enabled[nextIndex].focus();
        } else if (e.key === "ArrowUp") {
          const prevIndex =
            currentIndex <= 0 ? enabled.length - 1 : currentIndex - 1;
          enabled[prevIndex].focus();
        }
      }
    };

    const handleScroll = (e: Event) => {
      // Ignora rolagem interna do próprio menu ou de seus submenus
      if (
        menuRef.current &&
        e.target instanceof Node &&
        menuRef.current.contains(e.target)
      ) {
        return;
      }
      onCloseRef.current();
    };

    // Use capturing phase so outside click/tap is caught immediately
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("contextmenu", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("contextmenu", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const portalContainer = resolveTopmostPortalContainer();
  if (!portalContainer) return null;

  return createPortal(
    <div
      ref={menuRef}
      tabIndex={-1}
      style={{
        top: `${adjustedPos.y}px`,
        left: `${adjustedPos.x}px`,
      }}
      className={cn(
        "fixed z-999 min-w-[150px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain custom-scrollbar bg-popover border border-primary/40 rounded-lg p-1.5 shadow-2xl animate-in fade-in zoom-in-95 duration-100 focus:outline-hidden",
        className,
      )}
      role="menu"
    >
      <div className="flex flex-col gap-0.5">
        {items.map((item, index) => {
          const isDestructive = item.variant === "destructive";
          const isWarning = item.variant === "warning";
          const hasChildren = Boolean(
            item.children && item.children.length > 0,
          );
          const isSubmenuOpen = openSubmenuKey === item.label;

          if (hasChildren) {
            return (
              <div key={`${item.label}-${index}`} className="flex flex-col">
                <button
                  type="button"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenSubmenuKey((prev) =>
                      prev === item.label ? null : item.label,
                    );
                  }}
                  aria-expanded={isSubmenuOpen}
                  role="menuitem"
                  className={cn(
                    "w-full flex items-center justify-between gap-2.5 px-3 py-2 pointer-coarse:py-2.5 text-xs font-semibold rounded-md transition-colors text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring focus-visible:bg-white/10",
                    isSubmenuOpen
                      ? "bg-white/10 text-gold"
                      : "text-neutral-200 hover:text-gold hover:bg-white/10",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.icon && (
                      <span className="shrink-0 flex items-center justify-center">
                        {item.icon}
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </div>
                  <ChevronDown
                    size={14}
                    className={cn(
                      "text-neutral-400 transition-transform duration-200 shrink-0",
                      isSubmenuOpen && "rotate-180 text-gold",
                    )}
                  />
                </button>

                {/* Dropdown com opções filhas */}
                {isSubmenuOpen && (
                  <div className="flex flex-col gap-0.5 pl-3 my-0.5 border-l-2 border-neutral-600/60 dark:border-white/15 max-h-48 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-1 duration-150">
                    {item.children?.map((child, childIndex) => {
                      const isChildDestructive =
                        child.variant === "destructive";
                      const isChildWarning = child.variant === "warning";
                      const isChildActive = child.active;

                      return (
                        <button
                          key={`${child.label}-${childIndex}`}
                          type="button"
                          title={child.title}
                          disabled={child.disabled}
                          onClick={() => {
                            onClose();
                            child.onClick?.();
                          }}
                          role="menuitem"
                          className={cn(
                            "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 pointer-coarse:py-2 text-xs font-medium rounded-md transition-colors text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring focus-visible:bg-white/10",
                            isChildActive &&
                              "bg-primary-light/15 text-gold font-semibold",
                            isChildDestructive
                              ? "text-danger-400 hover:text-danger-hover dark:hover:text-danger-300 hover:bg-danger-500/15"
                              : isChildWarning
                                ? "text-gold-ink dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-amber-500/15"
                                : isChildActive
                                  ? "text-gold"
                                  : "text-neutral-300 hover:text-gold hover:bg-white/10",
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0 truncate">
                            {child.icon && (
                              <span className="shrink-0 flex items-center justify-center">
                                {child.icon}
                              </span>
                            )}
                            <span className="truncate">{child.label}</span>
                          </div>
                          {child.badge && (
                            <span className="shrink-0">{child.badge}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <button
              key={`${item.label}-${index}`}
              type="button"
              title={item.title}
              disabled={item.disabled}
              onClick={() => {
                onClose();
                item.onClick?.();
              }}
              role="menuitem"
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 pointer-coarse:py-2.5 text-xs font-semibold rounded-md transition-colors text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring focus-visible:bg-white/10",
                isDestructive
                  ? "text-danger-400 hover:text-danger-hover dark:hover:text-danger-300 hover:bg-danger-500/15"
                  : isWarning
                    ? "text-gold-ink dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-amber-500/15"
                    : "text-neutral-200 hover:text-gold hover:bg-white/10",
              )}
            >
              {item.icon && (
                <span className="shrink-0 flex items-center justify-center">
                  {item.icon}
                </span>
              )}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>,
    portalContainer,
  );
}
