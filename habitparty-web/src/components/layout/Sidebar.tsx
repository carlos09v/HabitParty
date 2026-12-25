"use client";

import { Loader2, LogOut, Package, Shield, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { signOut } from "@/actions/auth";
import type { components } from "@/api/schema";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  NAV_FOOTER_CONFIGS,
  NAV_SECTION_CONFIGS,
} from "@/constants/navigation";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { cn } from "@/utils";
import { broadcastAuthSignedOut } from "@/utils/authSync";
import { clearClientAccountState } from "@/utils/clientAccountCleanup";
import { SidebarFocusWidget } from "./SidebarFocusWidget";
import { SidebarLink } from "./SidebarLink";
import { SidebarNotificationsPopover } from "./SidebarNotificationsPopover";
import { SidebarUserProfile } from "./SidebarUserProfile";
import { ThemeToggleBtn } from "./ThemeToggleBtn";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

type User = components["schemas"]["UserResponseDTO"];

export interface SidebarBadgeCounts {
  inventory?: number;
  todayTasksCompleted?: number;
  todayTasksTotal?: number;
}

interface SidebarProps {
  user?: User | null;
  badgeCounts?: SidebarBadgeCounts;
  onClose?: () => void;
  isMobile?: boolean;
  className?: string;
}

export function Sidebar({
  user,
  badgeCounts,
  onClose,
  isMobile = false,
  className,
}: SidebarProps) {
  const t = useTranslations("nav");
  const { isGamified } = useExperienceMode();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const hasTodayMetricsDate = useUserStore((s) => Boolean(s.todayMetricsDate));
  const storeTasksCompleted = useUserStore((s) => s.todayTasksCompleted);
  const storeTasksTotal = useUserStore((s) => s.todayTasksTotal);
  const todayTasksCompleted = hasTodayMetricsDate
    ? storeTasksCompleted
    : (badgeCounts?.todayTasksCompleted ?? 0);
  const todayTasksTotal = hasTodayMetricsDate
    ? storeTasksTotal
    : (badgeCounts?.todayTasksTotal ?? 0);
  const dashboardBadge =
    todayTasksTotal > 0
      ? `${Math.min(todayTasksCompleted, todayTasksTotal)}/${todayTasksTotal}`
      : undefined;
  const dashboardBadgeVariant =
    todayTasksTotal > 0 && todayTasksCompleted >= todayTasksTotal
      ? "success"
      : "default";
  const [isSigningOut, startSignOutTransition] = useTransition();

  const handleSignOut = () => {
    if (isSigningOut) return;
    startSignOutTransition(async () => {
      clearClientAccountState({ kind: "signout" });
      broadcastAuthSignedOut("logout");
      await signOut();
      onClose?.();
    });
  };

  return (
    <aside
      className={cn(
        isMobile
          ? "w-full h-full flex-col relative z-20 flex"
          : "hidden lg:flex w-64 shrink-0 h-full border-r border-neutral-700/80 dark:border-white/10 bg-card dark:bg-background colorful:border-primary/25 colorful:dark:border-primary-light/16 colorful:bg-linear-to-b colorful:from-card colorful:to-surface/75 colorful:dark:from-background colorful:dark:to-surface/65 flex-col relative z-20",
        className,
      )}
      aria-label={isMobile ? t("sidebarMobileAria") : t("sidebarAria")}
    >
      {/* Fundo de Confetes */}
      <div
        className="sidebar-confetti absolute inset-0 pointer-events-none z-0 bg-amber-500 dark:bg-gold"
        style={{
          WebkitMaskImage: "url('/assets/Confetti.svg')",
          maskImage: "url('/assets/Confetti.svg')",
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
        aria-hidden="true"
      />

      {/* HEADER */}
      <header className="px-4 pt-4 pb-3 flex flex-col gap-3 relative z-30 shrink-0">
        <div className="flex items-center justify-between w-full">
          <div
            className={cn(
              "flex w-full items-center",
              isMobile ? "justify-between" : "justify-center",
            )}
          >
            <BrandLogo alt="Logo HabitParty" width={136} height={38} priority />
            {isMobile && (
              <button
                type="button"
                onClick={onClose}
                className="size-11 shrink-0 -mr-2 inline-flex items-center justify-center text-neutral-300 dark:text-neutral-400 hover:text-neutral-50 dark:hover:text-white rounded-lg hover:bg-neutral-50/6 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                aria-label={t("closeMenu")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <WorkspaceSwitcher />
      </header>

      {/* ÁREA DE NAVEGAÇÃO PRINCIPAL */}
      <nav
        className="flex-1 min-h-0 overflow-y-auto px-3 pt-2 flex flex-col gap-3 custom-scrollbar z-10"
        aria-label={t("mainNavAria")}
      >
        {NAV_SECTION_CONFIGS.map((section, idx) => (
          <div
            key={section.titleKey || `nav-sec-${idx}`}
            className={cn(
              "flex flex-col gap-1",
              idx === 0 &&
                "pb-3 border-b border-neutral-700/70 dark:border-white/8",
            )}
          >
            {section.titleKey && (
              <h2 className="px-3 text-label-g text-neutral-400 font-semibold mb-0.5">
                {t(section.titleKey)}
              </h2>
            )}
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const isInventory = item.href === "/inventory";
                const isDashboard = item.href === "/dashboard";
                const Icon = isInventory && !isGamified ? Package : item.icon;
                const label = isInventory
                  ? isGamified
                    ? t("inventoryGamified")
                    : t("inventoryProductivity")
                  : t(item.labelKey);

                const badge =
                  item.href === "/inventory"
                    ? badgeCounts?.inventory
                    : isDashboard
                      ? dashboardBadge
                      : undefined;
                const badgeVariant = isDashboard
                  ? dashboardBadgeVariant
                  : "default";

                const resolvedHref =
                  (isDashboard || item.href === "/tasks") && activeWorkspaceId
                    ? `${item.href}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`
                    : item.href;

                return (
                  <SidebarLink
                    key={item.href}
                    href={resolvedHref}
                    label={label}
                    badge={badge}
                    badgeVariant={badgeVariant}
                    prominent={isDashboard}
                    isMobile={isMobile}
                    onClick={onClose}
                  >
                    <Icon size={isDashboard ? 19 : 18} />
                  </SidebarLink>
                );
              })}
            </ul>
          </div>
        ))}

        {/* ÁREA INFERIOR: UTILIDADES, SISTEMA E SUPORTE */}
        <div className="mt-auto flex flex-col gap-1.5 pb-2.5 shrink-0 pt-2.5 border-t border-neutral-700/80 dark:border-white/10">
          {/* Widget de Foco Ativo */}
          <SidebarFocusWidget onNavigate={onClose} isMobile={isMobile} />

          {/* Notificações e Troca de Tema com peso visual equivalente */}
          <div className="flex items-center gap-1.5">
            <SidebarNotificationsPopover
              className="flex-1 min-w-0 w-auto"
              isMobile={isMobile}
              onNavigate={onClose}
            />
            <ThemeToggleBtn
              variant="icon"
              className={cn(
                "shrink-0 rounded-lg border-neutral-700/75 dark:border-white/10 bg-surface/40 dark:bg-white/3 shadow-none hover:bg-neutral-50/6 hover:border-neutral-600 dark:hover:bg-white/6 dark:hover:border-white/20",
                isMobile ? "h-11 w-11" : "h-8 w-8",
              )}
            />
          </div>

          {/* Links de Sistema, Histórico e Suporte */}
          <ul className="flex flex-col gap-0.5">
            {user?.role === "ADMIN" && (
              <SidebarLink
                href="/admin"
                label={t("adminPanel")}
                compact
                isMobile={isMobile}
                onClick={onClose}
              >
                <Shield size={isMobile ? 18 : 16} />
              </SidebarLink>
            )}

            {NAV_FOOTER_CONFIGS.map((item) => {
              const Icon = item.icon;
              const isHistory = item.href === "/history";
              const label = isHistory
                ? isGamified
                  ? t("historyGamified")
                  : t("historyProductivity")
                : t(item.labelKey);

              return (
                <SidebarLink
                  key={item.href}
                  href={item.href}
                  label={label}
                  compact
                  isMobile={isMobile}
                  onClick={onClose}
                >
                  <Icon size={isMobile ? 18 : 16} />
                </SidebarLink>
              );
            })}
          </ul>

          {/* Ação de saída separada para evitar clique acidental */}
          <div className="pt-1.5 border-t border-neutral-700/60 dark:border-white/8">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              aria-busy={isSigningOut}
              className={cn(
                "flex w-full items-center px-3 rounded-lg transition-colors font-medium outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 disabled:opacity-60 disabled:pointer-events-none border border-transparent text-left cursor-pointer group",
                isMobile
                  ? "min-h-11 py-2.5 text-body-s gap-3"
                  : "py-1.5 text-xs gap-2.5",
              )}
            >
              {isSigningOut ? (
                <Loader2
                  size={isMobile ? 18 : 16}
                  className="motion-safe:animate-spin text-danger-500 dark:text-rose-400 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <LogOut
                  size={isMobile ? 18 : 16}
                  className="group-hover:translate-x-0.5 transition-transform shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{isSigningOut ? t("signingOut") : t("signOut")}</span>
            </button>
          </div>
        </div>
      </nav>

      {/* FOOTER DO USUÁRIO */}
      <SidebarUserProfile initialUser={user} onClose={onClose} />
    </aside>
  );
}
