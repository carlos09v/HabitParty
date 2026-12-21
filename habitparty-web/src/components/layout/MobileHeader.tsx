"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { components } from "@/api/schema";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useIsClient } from "@/hooks/useIsClient";
import { useNativeModalDialog } from "@/hooks/useNativeModalDialog";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { Sidebar, type SidebarBadgeCounts } from "./Sidebar";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

type User = components["schemas"]["UserResponseDTO"];

interface MobileHeaderProps {
  user?: User | null;
  badgeCounts?: SidebarBadgeCounts;
}

export function MobileHeader({ user, badgeCounts }: MobileHeaderProps) {
  const t = useTranslations("nav");
  const mounted = useIsClient();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const pathname = usePathname();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const dashboardHref = activeWorkspaceId
    ? `/dashboard?workspaceId=${encodeURIComponent(activeWorkspaceId)}`
    : "/dashboard";

  const { dialogRef, dialogEventHandlers } = useNativeModalDialog({
    isOpen: isDrawerOpen && mounted,
    onClose: closeDrawer,
  });

  // Fecha o drawer automaticamente ao navegar para outra página
  useEffect(() => {
    if (pathname) {
      setIsDrawerOpen(false);
    }
  }, [pathname]);

  // Mantém o focus trap no painel sem acender :focus-visible no botão X ao abrir via clique
  useEffect(() => {
    if (!isDrawerOpen || !mounted) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [isDrawerOpen, mounted]);

  return (
    <>
      {/* Header Mobile no topo (< lg) */}
      <header className="lg:hidden h-14 w-full bg-card dark:bg-background border-b border-neutral-700 dark:border-primary/25 px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label={t("openMenu")}
            aria-expanded={isDrawerOpen}
            className="size-11 shrink-0 flex items-center justify-center -ml-2 text-neutral-200 dark:text-neutral-300 hover:text-neutral-50 dark:hover:text-white rounded-lg hover:bg-surface dark:hover:bg-white/10 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
          >
            <Menu size={22} aria-hidden="true" />
          </button>

          <Link
            href={dashboardHref}
            className="flex items-center shrink-0 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <BrandLogo
              alt="Logo HabitParty"
              width={118}
              height={32}
              priority
              className="h-7 w-auto"
            />
          </Link>
        </div>

        {/* Seletor de Workspace no Header */}
        <div className="flex items-center min-w-0 max-w-[140px] sm:max-w-[200px]">
          <WorkspaceSwitcher className="w-full text-xs" />
        </div>
      </header>

      {/* Drawer Deslizante da Esquerda em <dialog> nativo (Top Layer, inert, focus trap, Esc e restauração de foco) */}
      {isDrawerOpen &&
        mounted &&
        createPortal(
          <dialog
            ref={dialogRef}
            aria-label={t("mobileDrawerAria")}
            {...dialogEventHandlers}
            className="hp-dialog-modal fixed inset-0 w-screen h-dvh p-0 open:flex items-stretch justify-start lg:hidden animate-in fade-in duration-150 motion-reduce:animate-none"
          >
            <aside
              ref={panelRef}
              tabIndex={-1}
              className="relative flex flex-col w-[280px] sm:w-[320px] max-w-[85vw] h-full bg-card dark:bg-surface border-r border-neutral-700 dark:border-primary/30 shadow-2xl animate-in slide-in-from-left duration-200 motion-reduce:animate-none outline-hidden"
            >
              <Sidebar
                user={user}
                badgeCounts={badgeCounts}
                isMobile={true}
                onClose={closeDrawer}
              />
            </aside>
          </dialog>,
          document.body,
        )}
    </>
  );
}
