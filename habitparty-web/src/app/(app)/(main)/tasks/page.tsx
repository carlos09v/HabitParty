import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { TasksBoardContainer } from "@/components/tasks/TasksBoardContainer";
import {
  MAX_COLUMNS_PREMIUM,
  MAX_VISIBLE_COLUMNS,
  resolveVisibleColumnIds,
} from "@/constants/routine";
import { getRequestLocale } from "@/i18n/request";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getRawFocusActivities } from "@/services/focusService";
import { getTasksBoardData } from "@/services/taskService";
import { getCurrentUser } from "@/services/userService";
import {
  readBoardLayoutFromCookieStore,
  readViewModeFromCookieStore,
} from "@/utils/boardPreferences";
import { readVisibleColumnsFromCookieStore } from "@/utils/columnVisibility";
import { mapFocusActivities } from "@/utils/focusMapper";

interface TasksPageProps {
  searchParams?: Promise<{
    workspaceId?: string;
    createColumn?: string;
    columnId?: string;
  }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("tasks.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const cookieStore = await cookies();
  const paramWorkspaceId = resolvedSearchParams.workspaceId;
  const cookieWorkspaceId = cookieStore.get("activeWorkspaceId")?.value;
  const shouldOpenCreateColumn = resolvedSearchParams.createColumn === "true";
  const targetColumnId = resolvedSearchParams.columnId;

  const [
    {
      workspaces,
      activeWorkspace,
      initialColumns,
      hardcoreBonusQuotaUsedToday,
      hardcoreBonusQuotaLimit,
    },
    user,
    rawFocusActivities,
    locale,
  ] = await Promise.all([
    getTasksBoardData(paramWorkspaceId || cookieWorkspaceId),
    getCurrentUser(),
    getRawFocusActivities(),
    getRequestLocale(),
  ]);

  const initialFocusActivities = mapFocusActivities(rawFocusActivities, locale);

  const isPremium = user?.isPremium ?? false;
  const maxAllowed = isPremium ? MAX_COLUMNS_PREMIUM : MAX_VISIBLE_COLUMNS;
  const workspaceId = activeWorkspace?.id || null;

  const parsedCookieIds = readVisibleColumnsFromCookieStore(
    cookieStore,
    workspaceId,
  );
  const initialViewMode = readViewModeFromCookieStore(cookieStore, "tasks");
  const initialBoardLayout = readBoardLayoutFromCookieStore(
    cookieStore,
    workspaceId,
  );

  const initialVisibleColumnIds = resolveVisibleColumnIds(
    initialColumns.map((c) => c.id),
    parsedCookieIds,
    maxAllowed,
    targetColumnId,
  );

  return (
    <ScopedIntlProvider scope="tasks">
      <PageWrapper noScroll="lg" className="p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4">
        <Suspense fallback={null}>
          <TasksBoardContainer
            key={workspaceId || "empty"}
            initialColumns={initialColumns}
            initialVisibleColumnIds={initialVisibleColumnIds}
            initialViewMode={initialViewMode}
            initialBoardLayout={initialBoardLayout}
            initialOpenCreateColumn={shouldOpenCreateColumn}
            targetColumnId={targetColumnId}
            isPremium={isPremium}
            workspaceId={workspaceId}
            initialWorkspaces={workspaces}
            initialFocusActivities={initialFocusActivities}
            initialHardcoreBonusQuotaUsedToday={hardcoreBonusQuotaUsedToday}
            initialHardcoreBonusQuotaLimit={hardcoreBonusQuotaLimit}
          />
        </Suspense>
      </PageWrapper>
    </ScopedIntlProvider>
  );
}
