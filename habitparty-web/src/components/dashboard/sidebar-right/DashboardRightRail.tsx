"use client";

import { Calendar, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useIsSameStoreUser } from "@/hooks/useResolvedUser";
import type { AppLocale } from "@/i18n/config";
import { useDashboardFilterStore } from "@/store/dashboardFilterStore";
import { useUserStore } from "@/store/userStore";
import type { DashboardRightRailProps } from "@/types/dashboard";
import { cn, formatCoins } from "@/utils";
import { scrollToDashboardTasksPanel } from "@/utils/dashboardScroll";
import { DashboardRightRailSkeleton } from "./WidgetSkeletons";

const XL_MEDIA_QUERY = "(min-width: 1280px)";

interface MobileRailFabButtonProps {
  userId?: string | null;
  balance: number;
  onOpen: () => void;
}

/**
 * Isola a assinatura Zustand de `currentCoins` exclusivamente no FAB mobile (`< xl`),
 * evitando re-renders do rail desktop quando moedas mudam.
 */
function MobileRailFabButton({
  userId,
  balance,
  onOpen,
}: MobileRailFabButtonProps) {
  const t = useTranslations("dashboard.sidebarRight.mobileDrawer");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const isSameStoreUser = useIsSameStoreUser(userId);
  const storeCoins = useUserStore((s) => s.user?.currentCoins);
  const currentBalance = isSameStoreUser ? (storeCoins ?? balance) : balance;

  return (
    <div className="dashboard-mobile-rail-fab xl:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:right-6 z-40 transition-[bottom] duration-200">
      <button
        type="button"
        onClick={onOpen}
        className="liquid-glass-pill flex items-center gap-2 sm:gap-2.5 rounded-full text-neutral-100 hover:text-neutral-50 transition-colors duration-150 cursor-pointer px-3.5 py-2 sm:px-4 sm:py-2.5 min-h-10 text-xs sm:text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        title={t("fabTitle")}
        aria-label={t("fabTitle")}
      >
        <Calendar
          size={16}
          className="text-neutral-300 shrink-0"
          aria-hidden="true"
        />
        <span className="font-semibold text-neutral-50">{t("fabLabel")}</span>
        {currentBalance > 0 && (
          <>
            <span
              aria-hidden="true"
              className="h-3.5 w-px bg-neutral-600/50 dark:bg-white/15 shrink-0"
            />
            <span
              className={cn(
                "inline-flex items-center gap-1 font-mono text-label-g font-semibold tabular-nums",
                isGamified ? "text-gold-ink dark:text-gold" : "text-info",
              )}
            >
              <CoinIcon size={12} />
              <span>{formatCoins(currentBalance, { locale })}</span>
            </span>
          </>
        )}
      </button>
    </div>
  );
}

/**
 * Container único para o Painel Direito do Dashboard:
 * - Usa `serverFallback = false` em `useMediaQuery(XL_MEDIA_QUERY, false)` para que telas
 *   mobile (`< 1280px`) NUNCA hidratem e desmontem os 4 widgets do rail lateral no load inicial.
 * - No desktop `xl+`, reserva imediatamente a largura exata do `<aside>` via CSS (`hidden xl:flex`)
 *   com skeleton estrutural no SSR (zero CLS) e monta `{children}` no commit de hidratação.
 * - Em `< xl`, exibe apenas `MobileRailFabButton` e monta `{children}` no `SlideOverDrawer` sob demanda.
 */
export function DashboardRightRail({
  userId,
  balance = 0,
  asideAriaLabel,
  children,
}: DashboardRightRailProps) {
  const t = useTranslations("dashboard.sidebarRight.mobileDrawer");
  const isDesktopXl = useMediaQuery(XL_MEDIA_QUERY, false);
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useLatestRef(isOpen);
  const mobileDrawerCloseSeq = useDashboardFilterStore(
    (s) => s.mobileDrawerCloseSeq,
  );
  const lastHandledCloseSeqRef = useRef(mobileDrawerCloseSeq);
  const scrollRafRef = useRef<number | null>(null);

  const handleOpenDrawer = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Permite abrir a gaveta lateral via evento global (ex: clique no card de Ofensiva em < xl)
  useEffect(() => {
    if (isDesktopXl) return;
    const handleOpenRail = () => setIsOpen(true);
    window.addEventListener("habitparty:open-dashboard-rail", handleOpenRail);
    return () => {
      window.removeEventListener(
        "habitparty:open-dashboard-rail",
        handleOpenRail,
      );
    };
  }, [isDesktopXl]);

  // Fecha o drawer ao selecionar um dia no WeeklyCalendar mobile e rola suavemente até a lista de tarefas
  useEffect(() => {
    if (mobileDrawerCloseSeq === lastHandledCloseSeqRef.current) return;
    lastHandledCloseSeqRef.current = mobileDrawerCloseSeq;

    if (!isOpenRef.current) return;

    setIsOpen(false);
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      scrollToDashboardTasksPanel();
    });

    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [mobileDrawerCloseSeq, isOpenRef]);

  // Fecha o drawer caso o usuário redimensione para xl+
  useEffect(() => {
    if (isDesktopXl && isOpen) {
      setIsOpen(false);
    }
  }, [isDesktopXl, isOpen]);

  if (isDesktopXl) {
    return (
      <aside
        data-panel="sidebar-right"
        className="hidden xl:flex shrink-0 bg-surface/65 dark:bg-popover/45 border-l border-neutral-700/75 dark:border-white/9 colorful:bg-surface/80 colorful:dark:bg-popover/65 colorful:border-primary/20 colorful:dark:border-primary-light/16 h-full flex-col overflow-y-auto custom-scrollbar z-20 w-80 2xl:w-[345px] px-4 2xl:px-5 py-5 gap-5"
        aria-label={asideAriaLabel}
      >
        {asideAriaLabel && <h2 className="sr-only">{asideAriaLabel}</h2>}
        {children}
      </aside>
    );
  }

  return (
    <>
      {/* Reserva geometria idêntica em xl+ durante SSR pré-hidratação (0 CLS desktop, 0 hidratação mobile) */}
      <aside
        data-panel="sidebar-right"
        className="hidden xl:flex shrink-0 bg-surface/65 dark:bg-popover/45 border-l border-neutral-700/75 dark:border-white/9 colorful:bg-surface/80 colorful:dark:bg-popover/65 colorful:border-primary/20 colorful:dark:border-primary-light/16 h-full flex-col overflow-hidden z-20 w-80 2xl:w-[345px] px-4 2xl:px-5 py-5 gap-5"
        aria-label={asideAriaLabel}
      >
        {asideAriaLabel && <h2 className="sr-only">{asideAriaLabel}</h2>}
        <DashboardRightRailSkeleton />
      </aside>

      <MobileRailFabButton
        userId={userId}
        balance={balance}
        onOpen={handleOpenDrawer}
      />

      <SlideOverDrawer
        isOpen={isOpen}
        onClose={handleCloseDrawer}
        ariaLabel={t("drawerAriaLabel")}
        containerClassName="xl:hidden"
        panelClassName="w-full sm:w-[380px] liquid-glass-drawer border-y-0 border-r-0"
      >
        <header className="px-5 py-4 border-b border-neutral-700/70 dark:border-white/9 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h2 className="text-body-m font-bold text-neutral-50 leading-tight">
              {t("headerTitle")}
            </h2>
            <p className="text-label-g text-neutral-400 mt-0.5">
              {t("headerSubtitle")}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            className="text-neutral-400 hover:text-neutral-100 p-1.5 pointer-coarse:min-w-11 pointer-coarse:min-h-11 inline-flex items-center justify-center rounded-lg hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label={t("closeAriaLabel")}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5 sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {isOpen ? children : null}
        </div>
      </SlideOverDrawer>
    </>
  );
}
