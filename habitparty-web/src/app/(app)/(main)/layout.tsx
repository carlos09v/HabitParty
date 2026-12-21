import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";
import {
  ACCESS_COOKIE_NAME,
  ONBOARDING_PENDING_COOKIE_NAME,
  readJwtExpirationMs,
} from "@/api/jwtUtils";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { SessionKeepAlive } from "@/components/auth/SessionKeepAlive";
import { FocusPipHost } from "@/components/focus/FocusPipHost";
import { MobileHeader } from "@/components/layout/MobileHeader";
import { Sidebar } from "@/components/layout/Sidebar";
import { StoreInitializer } from "@/components/layout/StoreInitializer";
import { StreakLostNotifier } from "@/components/layout/StreakLostNotifier";
import { TimezoneMismatchBanner } from "@/components/layout/TimezoneMismatchBanner";
import { AchievementUnlockListener } from "@/components/showcase/AchievementUnlockListener";
import { GlobalUpgradeModalHost } from "@/components/subscription/GlobalUpgradeModalHost";
import { PaymentFeedbackListener } from "@/components/subscription/PaymentFeedbackListener";
import { SkipLink } from "@/components/ui/SkipLink";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getRawInventoryItems } from "@/services/inventoryService";
import { getCurrentUser, getUserLayoutSummary } from "@/services/userService";
import {
  getWorkspaces,
  resolveActiveWorkspace,
} from "@/services/workspaceService";
import {
  getDateFormat,
  getOptionalThemeCookie,
  getOptionalUiStyleCookie,
  getTimeFormat,
} from "@/utils/cookies";
import { resolveExperienceMode } from "@/utils/experienceMode";

export const instant = false;

export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const cookieWorkspaceId = cookieStore.get("activeWorkspaceId")?.value;
  const hasOnboardingPendingCookie =
    cookieStore.get(ONBOARDING_PENDING_COOKIE_NAME)?.value === "1";
  const sessionExpiresAt = readJwtExpirationMs(
    cookieStore.get(ACCESS_COOKIE_NAME)?.value,
  );

  // Evita disparar buscas de inventário/usuário/resumo quando o cookie já indica onboarding pendente
  const prefetchedWorkspaces =
    hasOnboardingPendingCookie && !cookieWorkspaceId
      ? await getWorkspaces()
      : null;

  if (prefetchedWorkspaces && prefetchedWorkspaces.length === 0) {
    redirect("/firstStep");
  }

  const [
    tUi,
    theme,
    uiStyle,
    dateFormat,
    timeFormat,
    workspaces,
    user,
    inventoryData,
    layoutSummary,
  ] = await Promise.all([
    getTranslations("ui"),
    getOptionalThemeCookie(),
    getOptionalUiStyleCookie(),
    getDateFormat(),
    getTimeFormat(),
    prefetchedWorkspaces
      ? Promise.resolve(prefetchedWorkspaces)
      : getWorkspaces(),
    getCurrentUser(),
    getRawInventoryItems(),
    getUserLayoutSummary(),
  ]);

  const lastTaskCompletionAt = layoutSummary?.lastTaskCompletionAt ?? null;
  const todayFocusMinutes = layoutSummary?.todayFocusMinutes ?? 0;
  const todayTasksCompleted = layoutSummary?.todayTasksCompleted ?? 0;
  const todayTasksTotal = layoutSummary?.todayTasksTotal ?? 0;

  if (workspaces.length === 0 && hasOnboardingPendingCookie) {
    redirect("/firstStep");
  }

  const { activeWorkspaceId } = resolveActiveWorkspace(
    workspaces,
    cookieWorkspaceId,
  );

  // Contagem de itens utilizáveis na mochila (AVAILABLE ou IN_FOCUS)
  const inventoryCount = inventoryData.filter(
    (item) => item.status === "AVAILABLE" || item.status === "IN_FOCUS",
  ).length;

  const badgeCounts = {
    inventory: inventoryCount,
    todayTasksCompleted,
    todayTasksTotal,
  };

  return (
    <ScopedIntlProvider scope="main">
      <SkipLink label={tUi("skipToContent")} targetId="app-main-content" />
      {/* Container principal: h-[100dvh] overflow-hidden impede rolagem na janela toda */}
      <div
        id="app-shell"
        className="relative h-dvh flex flex-col lg:flex-row overflow-hidden"
      >
        <Suspense fallback={null}>
          <SessionKeepAlive initialExpiresAt={sessionExpiresAt} />
          <PaymentFeedbackListener />
          <AchievementUnlockListener />
          <FocusPipHost />
          <GlobalUpgradeModalHost />
          <StreakLostNotifier
            userId={user?.id}
            currentStreak={user?.currentStreak}
            timezone={user?.timezone}
            streakRecovery={user?.streakRecovery}
          />
        </Suspense>

        <StoreInitializer
          theme={theme}
          uiStyle={uiStyle}
          dateFormat={dateFormat}
          timeFormat={timeFormat}
          experienceMode={resolveExperienceMode(user?.experienceMode)}
          workspaces={workspaces || []}
          activeWorkspaceId={activeWorkspaceId}
          user={user || null}
          lastTaskCompletionAt={lastTaskCompletionAt}
          todayFocusMinutes={todayFocusMinutes}
          todayTasksCompleted={todayTasksCompleted}
          todayTasksTotal={todayTasksTotal}
        />
        {/* 
        =========================================
        LUZ AMBIENTE CÓSMICA PRÉ-COMPOSTA (Zero Blur Filter GPU)
        Luzes periféricas suaves via radial-gradient nativo sem alocar
        superfícies gigantes de Gaussian blur na VRAM.
        ========================================= 
      */}
        <div
          aria-hidden="true"
          className="cosmic-ambient-main absolute inset-0 pointer-events-none z-0"
        />

        {/* Barra Lateral Padrão (Desktop: hidden lg:flex) */}
        <Sidebar user={user || null} badgeCounts={badgeCounts} />

        {/* Header Mobile com Drawer Deslizante (< lg) */}
        <MobileHeader user={user || null} badgeCounts={badgeCounts} />

        {/* 
        =========================================
        ÁREA PRINCIPAL
        ========================================= 
      */}
        <main
          id="app-main-content"
          tabIndex={-1}
          className="relative z-10 flex-1 min-h-0 min-w-0 h-full overflow-hidden flex flex-col outline-hidden"
        >
          <EmailVerificationBanner initialUser={user || null} />
          <TimezoneMismatchBanner initialUser={user || null} />
          {/* Todo o conteúdo das telas /dashboard, /inventory, etc., aparecerá aqui */}
          {children}
        </main>
      </div>
    </ScopedIntlProvider>
  );
}
