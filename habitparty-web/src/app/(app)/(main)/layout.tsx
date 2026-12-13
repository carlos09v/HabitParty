import { cookies } from "next/headers";
import { redirect } from "next/navigation";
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
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getRawInventoryItems } from "@/services/inventoryService";
import { fetchPendingTasksCount } from "@/services/taskService";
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
    theme,
    uiStyle,
    dateFormat,
    timeFormat,
    workspaces,
    user,
    inventoryData,
    layoutSummary,
    speculativeTasksCount,
  ] = await Promise.all([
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
    cookieWorkspaceId
      ? fetchPendingTasksCount(cookieWorkspaceId)
      : Promise.resolve(0),
  ]);

  const lastTaskCompletionAt = layoutSummary?.lastTaskCompletionAt ?? null;
  const todayFocusMinutes = layoutSummary?.todayFocusMinutes ?? 0;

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

  // Se o cookie já era o workspace ativo válido, reaproveita a busca paralela;
  // caso contrário (1º acesso sem cookie ou cookie obsoleto), busca para o primeiro workspace.
  const pendingTasksCount =
    activeWorkspaceId && activeWorkspaceId === cookieWorkspaceId
      ? speculativeTasksCount
      : activeWorkspaceId
        ? await fetchPendingTasksCount(activeWorkspaceId)
        : 0;

  const badgeCounts = {
    inventory: inventoryCount,
    tasks: pendingTasksCount,
  };

  return (
    <ScopedIntlProvider scope="main">
      {/* Container principal: h-[100dvh] overflow-hidden impede rolagem na janela toda */}
      <div
        id="app-shell"
        className="relative h-[100dvh] flex flex-col lg:flex-row overflow-hidden"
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
          className="relative z-10 flex-1 min-h-0 min-w-0 h-full overflow-hidden flex flex-col"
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
