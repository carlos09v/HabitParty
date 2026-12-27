"use client";

import { Info } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/utils";
import { resolvePortalContainer } from "@/utils/portal";

export interface InfoTooltipProps {
  /** Rótulo acessível para leitores de tela */
  ariaLabel: string;
  /** Título exibido no topo do popover */
  title?: string;
  /** Ícone temático exibido ao lado do título (ex: <Zap />, <Swords />, <RotateCcw />) */
  icon?: ReactNode;
  /** Conteúdo do popover (parágrafos explicativos, listas e dicas) */
  children: ReactNode;
  /** Ícone customizado para o botão gatilho (padrão: <Info />) */
  triggerIcon?: ReactNode;
  /** Tamanho do ícone <Info /> no botão gatilho (padrão: 15) */
  size?: number;
  /** Rótulo opcional visível ao lado do ícone no botão gatilho (ex: "Ainda em dúvida?") */
  triggerLabel?: ReactNode;
  /** Alinhamento horizontal preferido do popover (padrão: 'left') */
  align?: "left" | "right";
  /** Posição vertical preferida do popover (padrão: 'top') */
  side?: "top" | "bottom";
  /** Classes extras para o container relativo do gatilho */
  className?: string;
  /** Classes extras para o botão gatilho */
  triggerClassName?: string;
  /** Classes extras para a caixa flutuante do popover */
  popoverClassName?: string;
}

interface Coords {
  top: number;
  left: number;
  width: number;
  placement: "top" | "bottom";
}

export function InfoTooltip({
  ariaLabel,
  title,
  icon,
  children,
  triggerIcon,
  size = 15,
  triggerLabel,
  align = "left",
  side = "top",
  className,
  triggerClassName,
  popoverClassName,
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const mounted = useIsClient();
  const [coords, setCoords] = useState<Coords | null>(null);
  const triggerId = useId();
  const tooltipId = useId();

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const computeCoords = useCallback(
    (measuredHeight?: number): Coords | null => {
      if (!buttonRef.current || typeof window === "undefined") return null;
      const rect = buttonRef.current.getBoundingClientRect();
      const margin = 12;
      const popoverWidth = Math.min(320, window.innerWidth - margin * 2);
      const popoverHeight =
        measuredHeight || popoverRef.current?.offsetHeight || 160;
      const gap = 8;

      // Detecta se cabe no topo ou deve inverter para a base
      let placement: "top" | "bottom" = side;
      if (side === "top") {
        if (rect.top - popoverHeight - gap < margin) {
          placement = "bottom";
        }
      } else {
        if (rect.bottom + popoverHeight + gap > window.innerHeight - margin) {
          placement = "top";
        }
      }

      const top =
        placement === "top"
          ? Math.max(margin, rect.top - popoverHeight - gap)
          : Math.max(
              margin,
              Math.min(
                window.innerHeight - popoverHeight - margin,
                rect.bottom + gap,
              ),
            );

      // Alinhamento horizontal com clamp nas bordas da tela
      let left = align === "right" ? rect.right - popoverWidth : rect.left;

      if (left + popoverWidth > window.innerWidth - margin) {
        left = window.innerWidth - popoverWidth - margin;
      }
      if (left < margin) {
        left = margin;
      }

      return {
        top: Math.round(top),
        left: Math.round(left),
        width: popoverWidth,
        placement,
      };
    },
    [side, align],
  );

  const updatePosition = useCallback(() => {
    const next = computeCoords();
    if (next) {
      setCoords((prev) => {
        if (
          prev &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.placement === next.placement
        ) {
          return prev;
        }
        return next;
      });
    }
  }, [computeCoords]);

  // Refina coordenadas antes da pintura (useLayoutEffect) assim que o DOM do popover existe
  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [isOpen, updatePosition]);

  // Acompanha scrolls e redimensionamentos enquanto aberto (throttled via rAF)
  useEffect(() => {
    if (!isOpen) return;

    let rafId: number | null = null;
    const handleScrollOrResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePosition();
      });
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  const closeTooltip = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Fecha ao clicar fora tanto do botão gatilho quanto do portal flutuante (e participa da pilha LIFO de Escape)
  useClickOutside(buttonRef, closeTooltip, {
    enabled: isOpen,
    onEscape: closeTooltip,
    extraRefs: [popoverRef],
  });

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (!isOpen) {
      const initial = computeCoords();
      if (initial) {
        setCoords(initial);
      }
      setIsOpen(true);
    }
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const portalContainer = mounted
    ? resolvePortalContainer(buttonRef.current)
    : null;

  return (
    <div className={cn("inline-flex items-center", className)}>
      <button
        id={triggerId}
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
          }
          if (!isOpen) {
            const initial = computeCoords();
            if (initial) {
              setCoords(initial);
            }
            setIsOpen(true);
          } else {
            setIsOpen(false);
          }
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) {
            handleMouseEnter();
          }
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && popoverRef.current?.contains(next)) {
            return;
          }
          handleMouseLeave();
        }}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        className={cn(
          "inline-flex items-center justify-center gap-1 rounded text-neutral-400 hover:text-neutral-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:text-neutral-100 transition-colors cursor-pointer",
          triggerLabel
            ? "min-h-6 pointer-coarse:min-h-10 text-tiny font-medium px-2 py-0.5 rounded-md bg-surface/80 dark:bg-white/[0.05] hover:bg-surface-hover dark:hover:bg-white/[0.09] border border-neutral-700/75 dark:border-white/12"
            : "min-w-6 min-h-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10 p-1",
          triggerClassName,
        )}
      >
        {triggerIcon ?? <Info size={size} className="shrink-0" />}
        {triggerLabel && <span>{triggerLabel}</span>}
      </button>

      {isOpen &&
        mounted &&
        coords &&
        portalContainer &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            data-select-for={triggerId}
            role="tooltip"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              transformOrigin: coords.placement === "top" ? "bottom" : "top",
            }}
            className={cn(
              "fixed z-[130] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overflow-x-hidden wrap-break-word custom-scrollbar p-3.5 rounded-xl bg-popover border border-neutral-700/75 dark:border-white/14 shadow-2xl animate-in fade-in zoom-in-95 duration-150 transition-none text-neutral-200 text-xs flex flex-col gap-2 pointer-events-auto",
              popoverClassName,
            )}
          >
            {(title || icon) && (
              <div className="flex items-center gap-1.5 font-bold text-neutral-50 text-xs border-b border-neutral-700/75 dark:border-white/10 pb-1.5">
                {icon}
                {title && <span>{title}</span>}
              </div>
            )}

            {children}
          </div>,
          portalContainer,
        )}
    </div>
  );
}
