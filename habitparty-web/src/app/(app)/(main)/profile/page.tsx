import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { ShowcaseContainer } from "@/components/showcase/ShowcaseContainer";
import { ShowcaseErrorCard } from "@/components/showcase/ShowcaseErrorCard";
import { ShowcaseStatsGrid } from "@/components/showcase/ShowcaseStatsGrid";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import {
  getMyRetrospective,
  getMyShowcaseWithStatus,
} from "@/services/showcaseService";
import { getFriendsOverview } from "@/services/socialService";
import { getCurrentUser } from "@/services/userService";
import { resolveExperienceMode } from "@/utils/experienceMode";
import { resolveShowcaseTab } from "@/utils/showcaseUtils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("showcase.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

type ProfileShowcasePageProps = {
  searchParams: Promise<{ tab?: string | string[] }>;
};

export default async function ProfileShowcasePage({
  searchParams,
}: ProfileShowcasePageProps) {
  const resolvedParams = await searchParams;
  const initialTab = resolveShowcaseTab(resolvedParams.tab);

  // Evita over-fetching pesado no carregamento inicial: Amigos e Retrospectiva só são
  // buscados em SSR quando o usuário abre diretamente abas que os consomem via URL.
  const [showcaseResult, friendsOverview, retrospective] = await Promise.all([
    getMyShowcaseWithStatus(),
    initialTab === "friends" || initialTab === "progression"
      ? getFriendsOverview()
      : Promise.resolve(null),
    initialTab === "retrospective"
      ? getMyRetrospective()
      : Promise.resolve(null),
  ]);

  if (showcaseResult.unauthorized) {
    redirect("/signIn");
  }

  const resolvedUser = showcaseResult.data?.user ?? (await getCurrentUser());
  if (!resolvedUser) {
    redirect("/signIn");
  }

  const resolvedMode = resolveExperienceMode(resolvedUser.experienceMode);

  if (showcaseResult.error || !showcaseResult.data) {
    const tError = await getTranslations("showcase.errorState");
    return (
      <ExperienceModeFallbackProvider mode={resolvedMode}>
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <TransientErrorCacheGuard routeKey="/profile" hasError />
          <ShowcaseErrorCard
            title={tError("title")}
            description={tError("description")}
            retryLabel={tError("retry")}
          />
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    );
  }

  const resolvedShowcase = showcaseResult.data;

  return (
    <ScopedIntlProvider scope="showcase">
      <ExperienceModeFallbackProvider mode={resolvedMode}>
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <TransientErrorCacheGuard routeKey="/profile" hasError={false} />
          <ShowcaseContainer
            initialShowcase={resolvedShowcase}
            initialFriendsOverview={friendsOverview}
            initialRetrospective={retrospective}
            initialTab={initialTab}
            statsSlot={<ShowcaseStatsGrid stats={resolvedShowcase.stats} />}
          />
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    </ScopedIntlProvider>
  );
}
