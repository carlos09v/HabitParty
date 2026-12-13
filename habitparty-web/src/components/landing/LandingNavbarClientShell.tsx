"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LanguageToggleBtn } from "@/components/layout/LanguageToggleBtn";
import { ThemeToggleBtn } from "@/components/layout/ThemeToggleBtn";
import { cn } from "@/utils";

export interface ResolvedLandingNavLink {
  id: string;
  href: string;
  label: string;
}

interface LandingNavbarClientShellProps {
  logoSlot: ReactNode;
  desktopNavSlot: ReactNode;
  desktopAuthActionsSlot: ReactNode;
  links: ResolvedLandingNavLink[];
  labels: {
    openMenu: string;
    closeMenu: string;
    mobileNavAria: string;
    signInAccount: string;
    startFreeAdventure: string;
  };
}

export function LandingNavbarClientShell({
  logoSlot,
  desktopNavSlot,
  desktopAuthActionsSlot,
  links,
  labels,
}: LandingNavbarClientShellProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsScrolled(!entry.isIntersecting);
      },
      { threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      {/* Sentinela invisível de 24px para alternar estado flutuante sem scroll listener contínuo */}
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-6 w-px"
      />

      <header
        ref={headerRef}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-[padding] duration-300",
          isScrolled
            ? "px-3 sm:px-6 pt-2.5 sm:pt-3"
            : "px-3 sm:px-6 pt-3 sm:pt-4",
        )}
      >
        <div
          className={cn(
            "mx-auto flex items-center justify-between gap-3 transition-[max-width,padding,border-radius,background-color,border-color,box-shadow] duration-300",
            isScrolled
              ? "max-w-5xl xl:max-w-6xl rounded-full liquid-glass-nav px-3.5 sm:px-5 py-2"
              : "max-w-7xl rounded-2xl border border-transparent bg-transparent px-1 sm:px-2 lg:px-3 py-2",
          )}
        >
          {logoSlot}

          {desktopNavSlot}

          {/* Controles unificados (Idioma & Tema instanciados apenas uma vez) + Ações */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full p-0.5 transition-[background-color,border-color,box-shadow] duration-200",
                !isScrolled && "liquid-glass-subtle",
              )}
            >
              <LanguageToggleBtn
                variant="icon"
                className="h-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
              <span
                aria-hidden="true"
                className="h-3.5 w-px bg-neutral-600/50 dark:bg-white/12"
              />
              <ThemeToggleBtn
                variant="icon"
                className="h-8 w-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
            </div>

            {desktopAuthActionsSlot && (
              <span
                aria-hidden="true"
                className="hidden lg:inline-block h-4 w-px bg-neutral-600/45 dark:bg-white/12 mx-0.5"
              />
            )}

            {desktopAuthActionsSlot}

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-full text-neutral-200 hover:text-neutral-50 hover:bg-surface-hover/80 dark:hover:bg-white/10 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
              aria-label={isMobileMenuOpen ? labels.closeMenu : labels.openMenu}
              aria-expanded={isMobileMenuOpen}
              aria-controls="landing-mobile-menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Floating Glass Drawer */}
        {isMobileMenuOpen && (
          <div
            id="landing-mobile-menu"
            className="lg:hidden mx-auto mt-2.5 max-w-5xl rounded-2xl liquid-glass-drawer px-5 py-5 space-y-4 max-h-[calc(100dvh-5.5rem)] overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <nav
              aria-label={labels.mobileNavAria}
              className="flex flex-col space-y-1 text-[15px] font-medium text-neutral-100"
            >
              {links.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl hover:bg-surface/70 dark:hover:bg-white/[0.07] hover:text-neutral-50 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-4 border-t border-neutral-600/40 dark:border-white/10 flex flex-col gap-2.5">
              <Link
                href="/signIn"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full py-2.5 text-center text-sm font-semibold text-neutral-100 bg-surface/80 hover:bg-surface-hover dark:bg-white/[0.06] dark:hover:bg-white/[0.11] rounded-xl transition-colors border border-neutral-600/50 dark:border-white/12 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {labels.signInAccount}
              </Link>
              <Link
                href="/signUp"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full py-3 text-center text-sm font-bold text-on-gold bg-gold hover:bg-gold-hover active:bg-gold-pressed rounded-xl transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {labels.startFreeAdventure}
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
