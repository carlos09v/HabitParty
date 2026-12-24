import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { RewardsContainer } from "@/components/reward/RewardsContainer";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getRawInventoryItems } from "@/services/inventoryService";
import { getRewardsData } from "@/services/rewardService";
import { getCurrentUser } from "@/services/userService";
import { readViewModeFromCookieStore } from "@/utils/boardPreferences";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

interface RewardsPageProps {
  searchParams?: Promise<{
    create?: string;
  }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rewards.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function RewardsPage({ searchParams }: RewardsPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const shouldOpenCreate = resolvedSearchParams.create === "true";

  const [
    { rewards: initialRewards, error: initialLoadError },
    rawInventory,
    user,
    cookieStore,
  ] = await Promise.all([
    getRewardsData(),
    getRawInventoryItems(),
    getCurrentUser(),
    cookies(),
  ]);

  const initialViewMode = readViewModeFromCookieStore(cookieStore, "rewards");

  const rewardTypeById = new Map(
    initialRewards.map((reward) => [
      reward.id,
      toRewardTypeMessageKey(reward.type),
    ]),
  );

  const initialOwnedCounts: Record<string, number> = {};
  let initialBackpackCount = 0;
  for (const item of rawInventory) {
    if (item.status !== "AVAILABLE" && item.status !== "IN_FOCUS") {
      continue;
    }
    initialBackpackCount += 1;
    if (!item.rewardId) {
      continue;
    }
    const storeRewardType = rewardTypeById.get(item.rewardId);
    if (
      !storeRewardType ||
      toRewardTypeMessageKey(item.rewardType) !== storeRewardType
    ) {
      continue;
    }
    initialOwnedCounts[item.rewardId] =
      (initialOwnedCounts[item.rewardId] ?? 0) + 1;
  }

  return (
    <ScopedIntlProvider scope="rewards">
      <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
        <TransientErrorCacheGuard
          routeKey="/rewards"
          hasError={Boolean(initialLoadError)}
        />
        <RewardsContainer
          initialRewards={initialRewards}
          initialLoadError={Boolean(initialLoadError)}
          initialOwnedCounts={initialOwnedCounts}
          initialBackpackCount={initialBackpackCount}
          initialCoins={user?.currentCoins ?? 0}
          initialIsPremium={Boolean(user?.isPremium)}
          initialExperienceMode={user?.experienceMode ?? "PRODUCTIVITY"}
          initialViewMode={initialViewMode}
          initialOpenCreate={shouldOpenCreate}
        />
      </PageWrapper>
    </ScopedIntlProvider>
  );
}
