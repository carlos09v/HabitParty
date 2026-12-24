import { AlertTriangle } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";
import { AdminOverviewCards } from "@/components/admin/AdminOverviewCards";
import { AdminRefreshButton } from "@/components/admin/AdminRefreshButton";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { APP_ACTION_PRIMARY } from "@/components/ui/appActionStyles";
import { RetryRefreshButton } from "@/components/ui/RetryRefreshButton";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import {
  ADMIN_DEFAULT_PAGE_SIZE,
  resolveAdminUserFilter,
} from "@/constants/admin";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getAdminOverview, getAdminUsers } from "@/services/adminService";
import { getCurrentUser } from "@/services/userService";
import { buildAdminUsersUrl } from "@/utils/adminUtils";
import { getDateFormat } from "@/utils/cookies";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

interface AdminPageProps {
  searchParams: Promise<{
    search?: string;
    filter?: string;
    page?: string;
  }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const [user, resolvedParams, dateFormat, tDashboard] = await Promise.all([
    getCurrentUser(),
    searchParams,
    getDateFormat(),
    getTranslations("admin.dashboard"),
  ]);

  // Trava de segurança: Se não for ADMIN, redireciona imediatamente
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const search = (resolvedParams.search ?? "").trim().slice(0, 100);
  const filter = resolveAdminUserFilter(resolvedParams.filter);
  const parsedPage1Based = Number.parseInt(resolvedParams.page ?? "1", 10);
  const page0Based =
    Number.isFinite(parsedPage1Based) && parsedPage1Based > 1
      ? parsedPage1Based - 1
      : 0;

  const [overview, usersPage] = await Promise.all([
    getAdminOverview(),
    getAdminUsers({
      search,
      filter,
      page: page0Based,
      size: ADMIN_DEFAULT_PAGE_SIZE,
    }),
  ]);

  const users = usersPage?.content ?? [];
  const totalPages = usersPage?.totalPages ?? 0;
  const totalElements = usersPage?.totalElements ?? 0;

  if (totalPages > 0 && page0Based >= totalPages) {
    redirect(
      buildAdminUsersUrl({
        search,
        filter,
        page: totalPages,
      }),
    );
  }

  const hasLoadError = !overview || !usersPage;

  return (
    <ScopedIntlProvider scope="admin">
      <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
        <TransientErrorCacheGuard
          routeKey={buildAdminUsersUrl({
            search,
            filter,
            page: page0Based + 1,
          })}
          hasError={hasLoadError}
        />
        <div className="max-w-7xl mx-auto w-full flex flex-col gap-6 pb-12">
          {/* HEADER ESTÁTICO NO SERVIDOR + BOTÃO CLIENT DE REFRESH */}
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-700/70 dark:border-white/[0.08]">
            <div className="min-w-0">
              <h1 className="display-heading text-xl sm:text-2xl font-bold text-neutral-50 tracking-tight">
                {tDashboard("title")}
              </h1>
              <p className="editorial-prose text-xs sm:text-sm text-neutral-300 mt-1 max-w-2xl">
                {tDashboard("subtitle")}
              </p>
            </div>

            <AdminRefreshButton />
          </header>

          {hasLoadError && (
            <div
              role="alert"
              className="app-card rounded-2xl border-danger-500/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-danger-500/12 border border-danger-500/30 flex items-center justify-center text-danger-500 dark:text-rose-400 shrink-0">
                  <AlertTriangle size={18} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-body-s font-bold text-neutral-50">
                    {tDashboard("loadErrorTitle")}
                  </h2>
                  <p className="editorial-prose text-xs text-neutral-300 mt-0.5">
                    {tDashboard("loadErrorDescription")}
                  </p>
                </div>
              </div>
              <RetryRefreshButton
                label={tDashboard("retryButton")}
                className={`${APP_ACTION_PRIMARY} shrink-0 self-start sm:self-auto`}
              />
            </div>
          )}

          <AdminDashboardView
            currentAdminId={user.id ?? ""}
            overviewCards={
              overview ? (
                <AdminOverviewCards
                  overview={overview}
                  dateFormat={dateFormat}
                  userTimeZone={user.timezone}
                />
              ) : null
            }
            overview={overview}
            hideUsersTable={!usersPage}
            users={users}
            totalPages={totalPages}
            totalElements={totalElements}
            currentPage={page0Based}
            search={search}
            filter={filter}
          />
        </div>
      </PageWrapper>
    </ScopedIntlProvider>
  );
}
