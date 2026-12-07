import type { AppLocale } from "@/i18n/config";
import { getDashboardEconomyData } from "@/services/dashboardService";
import type { TransactionHistoryDTO } from "@/types/dashboard";
import { EconomyWidget } from "./EconomyWidget";

interface DashboardEconomyWidgetServerProps {
  userId?: string | null;
  balance?: number;
  rawTransactions: TransactionHistoryDTO[];
  locale: AppLocale;
  timeZone?: string | null;
}

/**
 * Async Server Component streamável dentro de `<Suspense>` para o widget de Economia.
 * Desacopla `getRewardsData()` e `getRawInventoryItems()` do TTFB/LCP do `DashboardMain`.
 */
export async function DashboardEconomyWidgetServer({
  userId,
  balance = 0,
  rawTransactions,
  locale,
  timeZone,
}: DashboardEconomyWidgetServerProps) {
  const { weeklyEarnings, weeklySpent, bars, rewardsBridge } =
    await getDashboardEconomyData({
      userBalance: balance,
      rawTransactions,
      locale,
      timeZone,
    });

  return (
    <EconomyWidget
      userId={userId}
      balance={balance}
      weeklyEarnings={weeklyEarnings}
      weeklySpent={weeklySpent}
      bars={bars}
      rewardsBridge={rewardsBridge}
      timeZone={timeZone}
    />
  );
}
