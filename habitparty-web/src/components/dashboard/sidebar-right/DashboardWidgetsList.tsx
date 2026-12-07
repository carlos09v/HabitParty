import { Suspense } from "react";
import type { DashboardWidgetsListProps } from "@/types/dashboard";
import { ActivitiesWidget } from "./ActivitiesWidget";
import { DashboardEconomyWidgetServer } from "./DashboardEconomyWidgetServer";
import { EconomyWidget } from "./EconomyWidget";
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
  weeklyEarnings,
  weeklySpent,
  bars,
  rewardsBridge,
  transactions,
  tasks,
  activities,
  records,
  friendsOverview,
}: DashboardWidgetsListProps) {
  const shouldStreamEconomy =
    rawTransactions !== undefined && bars === undefined;

  return (
    <>
      <WeeklyCalendar
        transactions={transactions}
        tasks={tasks}
        records={records}
        timeZone={timeZone}
      />
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      <ActivitiesWidget
        activities={activities}
        records={records}
        initialIsPremium={isPremium}
        timeZone={timeZone}
      />
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      {shouldStreamEconomy ? (
        <Suspense fallback={<EconomyWidgetSkeleton />}>
          <DashboardEconomyWidgetServer
            userId={userId}
            balance={balance}
            rawTransactions={rawTransactions}
            locale={locale}
            timeZone={timeZone}
          />
        </Suspense>
      ) : (
        <EconomyWidget
          userId={userId}
          balance={balance}
          weeklyEarnings={weeklyEarnings}
          weeklySpent={weeklySpent}
          bars={bars}
          rewardsBridge={rewardsBridge}
          timeZone={timeZone}
        />
      )}
      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />
      <Suspense fallback={<PartyWidgetSkeleton />}>
        <PartyWidget
          experienceMode={experienceMode}
          initialOverview={friendsOverview}
        />
      </Suspense>
    </>
  );
}
