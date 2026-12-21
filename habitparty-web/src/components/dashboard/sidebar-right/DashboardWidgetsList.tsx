import { Suspense } from "react";
import type { DashboardWidgetsListProps } from "@/types/dashboard";
import { ActivitiesWidget } from "./ActivitiesWidget";
import { DashboardEconomyWidgetServer } from "./DashboardEconomyWidgetServer";
import { PartyWidget } from "./PartyWidget";
import { WeeklyCalendar } from "./WeeklyCalendar";
import { EconomyWidgetSkeleton, PartyWidgetSkeleton } from "./WidgetSkeletons";

export function DashboardWidgetsList({
  userId,
  experienceMode = "PRODUCTIVITY",
  isPremium = false,
  timeZone,
  balance = 0,
  locale = "pt-BR",
  rawTransactions,
}: DashboardWidgetsListProps) {
  return (
    <>
      <WeeklyCalendar userId={userId} timeZone={timeZone} />
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      <ActivitiesWidget
        userId={userId}
        initialIsPremium={isPremium}
        timeZone={timeZone}
      />
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      <Suspense fallback={<EconomyWidgetSkeleton />}>
        <DashboardEconomyWidgetServer
          userId={userId}
          balance={balance}
          rawTransactions={rawTransactions}
          locale={locale}
          timeZone={timeZone}
        />
      </Suspense>
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      <Suspense fallback={<PartyWidgetSkeleton />}>
        <PartyWidget experienceMode={experienceMode} />
      </Suspense>
    </>
  );
}
