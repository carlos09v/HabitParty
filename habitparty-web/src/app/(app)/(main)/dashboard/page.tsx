import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DashboardDebtBriefingBadgeServer } from "@/components/dashboard/DashboardDebtBriefingBadgeServer";
import { DashboardEmptyWorkspace } from "@/components/dashboard/DashboardEmptyWorkspace";
import { DashboardMain } from "@/components/dashboard/DashboardMain";
import { DashboardSharedDataProvider } from "@/components/dashboard/DashboardSharedDataProvider";
import { DashboardSidebarRight } from "@/components/dashboard/DashboardSidebarRight";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import {
  MAX_COLUMNS_PREMIUM,
  MAX_VISIBLE_COLUMNS,
  resolveDashboardVisibleColumnIds,
} from "@/constants/routine";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getDashboardCoreData } from "@/services/dashboardService";
import { readVisibleColumnsFromCookieStore } from "@/utils/columnVisibility";

type PageProps = {
  searchParams: Promise<{ workspaceId?: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Página Principal do Dashboard (Server Component).
 * Carrega apenas o núcleo essencial (Core) para liberar TTFB/LCP imediatamente,
 * envia arrays compartilhados uma única vez via `DashboardSharedDataProvider`
 * e faz streaming independente de EconomyWidget e PartyWidget via `<Suspense>`.
 */
export default async function DashboardPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  const cookieStore = await cookies();

  const paramWorkspaceId = resolvedSearchParams.workspaceId;
  const cookieWorkspaceId = cookieStore.get("activeWorkspaceId")?.value;

  const dashboardData = await getDashboardCoreData(
    paramWorkspaceId || cookieWorkspaceId,
  );

  if (!dashboardData) {
    return (
      <ScopedIntlProvider scope="dashboard">
        <DashboardEmptyWorkspace />
      </ScopedIntlProvider>
    );
  }

  const {
    workspaces,
    activeWorkspaceId,
    initialTasks,
    initialColumns,
    initialAllColumns,
    transactions,
    rawTransactions,
    userBalance,
    focusActivities,
    focusRecords,
    user,
    timeZone,
    locale,
    hasPartialLoadError,
  } = dashboardData;

  const isPremium = user?.isPremium ?? false;
  const maxAllowed = isPremium ? MAX_COLUMNS_PREMIUM : MAX_VISIBLE_COLUMNS;

  const savedActiveIds = readVisibleColumnsFromCookieStore(
    cookieStore,
    activeWorkspaceId,
  );
  const initialVisibleColumnIds = resolveDashboardVisibleColumnIds(
    initialColumns,
    savedActiveIds,
    maxAllowed,
  );

  return (
    <ScopedIntlProvider scope="dashboard">
      <DashboardSharedDataProvider
        initialTasks={initialTasks}
        workspaces={workspaces}
        allColumns={initialAllColumns}
        transactions={transactions}
        focusActivities={focusActivities}
        focusRecords={focusRecords}
      >
        <div className="flex h-full w-full overflow-hidden">
          <TransientErrorCacheGuard
            routeKey={
              paramWorkspaceId
                ? `/dashboard?workspaceId=${paramWorkspaceId}`
                : "/dashboard"
            }
            hasError={Boolean(hasPartialLoadError)}
          />
          <DashboardMain
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspaceId}
            initialAllColumns={initialAllColumns}
            initialVisibleColumnIds={initialVisibleColumnIds}
            user={user}
            timeZone={timeZone}
            debtAlertSlot={
              <Suspense fallback={null}>
                <DashboardDebtBriefingBadgeServer />
              </Suspense>
            }
          />

          <DashboardSidebarRight
            userId={user?.id}
            experienceMode={user?.experienceMode}
            isPremium={isPremium}
            timeZone={timeZone}
            balance={userBalance}
            locale={locale}
            rawTransactions={rawTransactions}
          />
        </div>
      </DashboardSharedDataProvider>
    </ScopedIntlProvider>
  );
}
