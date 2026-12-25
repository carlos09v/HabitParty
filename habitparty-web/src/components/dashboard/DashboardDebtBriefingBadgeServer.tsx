import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { getDashboardActiveDebtsSummary } from "@/services/dashboardService";
import { formatCoins } from "@/utils";

/**
 * Indicador leve de dívidas ativas no cabeçalho do Briefing Diário.
 * Executado via `<Suspense>` para nunca bloquear TTFB/LCP do núcleo do Dashboard.
 */
export async function DashboardDebtBriefingBadgeServer() {
  const [summary, t, locale] = await Promise.all([
    getDashboardActiveDebtsSummary(),
    getTranslations("dashboard.dailyBriefing"),
    getLocale() as Promise<AppLocale>,
  ]);

  if (summary.activeDebtsCount <= 0) {
    return null;
  }

  const formattedTotal = formatCoins(summary.activeDebtsTotalAmount, {
    locale,
  });
  const formattedTomorrow =
    summary.debtsTomorrowIncrease > 0
      ? formatCoins(summary.debtsTomorrowIncrease, { locale })
      : null;

  const tooltip = formattedTomorrow
    ? t("activeDebtsTooltipWithInterest", {
        count: summary.activeDebtsCount,
        total: formattedTotal,
        tomorrow: formattedTomorrow,
      })
    : t("activeDebtsTooltip", {
        count: summary.activeDebtsCount,
        total: formattedTotal,
      });

  return (
    <Link
      href="/rewards"
      title={tooltip}
      className="group/debts inline-flex items-center gap-1.5 min-h-6 pointer-coarse:min-h-9 rounded-md text-label-g font-semibold text-danger-500 dark:text-rose-400 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-danger-500 dark:bg-rose-400 shrink-0"
      />
      <span className="font-mono tabular-nums underline-offset-2 group-hover/debts:underline">
        {t("activeDebtsBadge", {
          count: summary.activeDebtsCount,
          total: formattedTotal,
        })}
      </span>
      <ArrowRight
        size={12}
        aria-hidden="true"
        className="transition-transform duration-150 group-hover/debts:translate-x-0.5"
      />
    </Link>
  );
}
