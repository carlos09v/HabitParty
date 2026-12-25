import { UserX } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { PrivateProfileNotice } from "@/components/showcase/PrivateProfileNotice";
import { PublicFriendActionsBar } from "@/components/showcase/PublicFriendActionsBar";
import { PublicShowcaseView } from "@/components/showcase/PublicShowcaseView";
import { ShowcaseErrorCard } from "@/components/showcase/ShowcaseErrorCard";
import { ShowcaseStatsGrid } from "@/components/showcase/ShowcaseStatsGrid";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { ContextualBackButton } from "@/components/ui/ContextualBackButton";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { resolveUserAvatarFrame } from "@/constants/avatarFrames";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getPublicUserShowcaseWithStatus } from "@/services/showcaseService";
import { getCurrentUser } from "@/services/userService";
import { resolveExperienceMode } from "@/utils/experienceMode";
import {
  resolveShowcaseTab,
  safeDecodeURIComponent,
} from "@/utils/showcaseUtils";

type PublicProfilePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const [{ username }, t] = await Promise.all([
    params,
    getTranslations("showcase.metadata"),
  ]);
  const cleanHandle = safeDecodeURIComponent(username);
  return {
    title: cleanHandle ? `@${cleanHandle} | HabitParty` : t("title"),
    description: t("description"),
  };
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: PublicProfilePageProps) {
  const [{ username }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const decodedUsername = safeDecodeURIComponent(username);
  if (decodedUsername && decodedUsername.length > 64) {
    notFound();
  }
  const requestedTab = resolveShowcaseTab(resolvedSearchParams.tab);
  const initialPublicTab =
    requestedTab === "progression" || requestedTab === "retrospective"
      ? requestedTab
      : "overview";

  const [currentUser, showcaseResult, t, tError] = await Promise.all([
    getCurrentUser(),
    decodedUsername
      ? getPublicUserShowcaseWithStatus(decodedUsername)
      : Promise.resolve({ status: "not_found" as const }),
    getTranslations("showcase.publicProfile"),
    getTranslations("showcase.errorState"),
  ]);

  if (!currentUser || showcaseResult.status === "unauthorized") {
    redirect("/signIn");
  }

  const resolvedMode = resolveExperienceMode(currentUser.experienceMode);

  if (showcaseResult.status === "error") {
    return (
      <ExperienceModeFallbackProvider mode={resolvedMode}>
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <TransientErrorCacheGuard
            routeKey={`/profile/${decodedUsername}`}
            hasError
          />
          <ShowcaseErrorCard
            title={t("loadErrorTitle")}
            description={t("loadErrorDesc")}
            retryLabel={tError("retry")}
            extraAction={
              <ContextualBackButton
                fallbackHref="/profile?tab=friends"
                preferHistoryBack
                label={t("backToFriends")}
                historyLabel={t("backToPrevious")}
                className={APP_ACTION_SECONDARY}
              />
            }
          />
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    );
  }

  if (showcaseResult.status === "not_found") {
    return (
      <ExperienceModeFallbackProvider mode={resolvedMode}>
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <div className="app-card flex flex-col items-center justify-center max-w-lg mx-auto my-12 rounded-2xl p-6 sm:p-8 text-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-surface dark:bg-white/[0.04] border border-neutral-700/75 dark:border-white/[0.1] flex items-center justify-center text-neutral-300">
              <UserX size={24} aria-hidden="true" />
            </div>
            <div>
              <h1 className="display-heading text-subtitle-s font-bold text-neutral-50">
                {t("notFoundTitle")}
              </h1>
              <p className="editorial-prose max-w-[68ch] text-xs text-neutral-300 mt-1 leading-relaxed">
                {t("notFoundDesc")}
              </p>
            </div>
            <ContextualBackButton
              fallbackHref="/profile?tab=friends"
              preferHistoryBack
              label={t("backToFriends")}
              historyLabel={t("backToPrevious")}
              className={APP_ACTION_PRIMARY}
            />
          </div>
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    );
  }

  const publicShowcase = showcaseResult.data;

  return (
    <ScopedIntlProvider scope="showcase">
      <ExperienceModeFallbackProvider mode={resolvedMode}>
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <TransientErrorCacheGuard
            routeKey={`/profile/${decodedUsername}`}
            hasError={false}
          />
          {!publicShowcase.canViewProfile ? (
            <div className="flex flex-col w-full max-w-6xl mx-auto pb-12 gap-4">
              <div className="flex items-center justify-between gap-3">
                <ContextualBackButton
                  fallbackHref="/profile?tab=friends"
                  preferHistoryBack
                  label={t("backToFriends")}
                  historyLabel={t("backToPrevious")}
                />
              </div>

              <section className="app-card rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <UserAvatar
                      src={publicShowcase.user.profilePhotoUrl}
                      name={
                        publicShowcase.user.fullName ||
                        publicShowcase.user.username
                      }
                      size="lg"
                      hasRing={publicShowcase.user.isPremium}
                      frameId={resolveUserAvatarFrame(
                        publicShowcase.user.avatarFrame,
                        publicShowcase.user.isPremium,
                      )}
                      presetId={publicShowcase.user.avatarPreset}
                    />
                    <div className="min-w-0">
                      <h1 className="display-heading text-xl sm:text-subtitle-m font-bold text-neutral-50 truncate">
                        {publicShowcase.user.fullName ||
                          publicShowcase.user.username}
                      </h1>
                      <p className="text-body-s text-neutral-400 truncate">
                        @{publicShowcase.user.username}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <PublicFriendActionsBar data={publicShowcase} />
                  </div>
                </div>

                <PrivateProfileNotice
                  variant="embedded"
                  title={t("privateProfileTitle")}
                  description={
                    publicShowcase.user.profileVisibility === "FRIENDS_ONLY"
                      ? t("privateProfileFriendsDesc")
                      : t("privateProfilePrivateDesc")
                  }
                />
              </section>
            </div>
          ) : (
            <PublicShowcaseView
              key={publicShowcase.user.id}
              data={publicShowcase}
              initialTab={
                publicShowcase.canViewStats ? initialPublicTab : "overview"
              }
              statsSlot={
                publicShowcase.canViewStats && publicShowcase.stats ? (
                  <ShowcaseStatsGrid
                    stats={publicShowcase.stats}
                    canViewAchievements={publicShowcase.canViewAchievements}
                  />
                ) : undefined
              }
            />
          )}
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    </ScopedIntlProvider>
  );
}
