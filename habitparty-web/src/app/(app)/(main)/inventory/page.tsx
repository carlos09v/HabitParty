import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { InventoryContainer } from "@/components/inventory/InventoryContainer";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { TransientErrorCacheGuard } from "@/components/ui/TransientErrorCacheGuard";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getInventoryData } from "@/services/inventoryService";
import { getCurrentUser } from "@/services/userService";
import { readViewModeFromCookieStore } from "@/utils/boardPreferences";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function InventoryPage() {
  const [{ items: initialItems, error: initialLoadError }, user, cookieStore] =
    await Promise.all([getInventoryData(), getCurrentUser(), cookies()]);

  const initialViewMode = readViewModeFromCookieStore(cookieStore, "inventory");

  return (
    <ScopedIntlProvider scope="inventory">
      <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
        <TransientErrorCacheGuard
          routeKey="/inventory"
          hasError={Boolean(initialLoadError)}
        />
        <InventoryContainer
          initialItems={initialItems}
          initialLoadError={Boolean(initialLoadError)}
          initialIsPremium={Boolean(user?.isPremium)}
          initialExperienceMode={user?.experienceMode ?? "PRODUCTIVITY"}
          initialViewMode={initialViewMode}
        />
      </PageWrapper>
    </ScopedIntlProvider>
  );
}
