import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";
import { CATALOG_CARD_GRID_CLASS } from "@/utils/catalogLayout";

/**
 * Skeleton estrutural da rota `/rewards` (Server Component síncrono) alinhado ao ritmo
 * Operate real de `RewardsPage` + `RewardsContainer` (`WelcomeCard`, `FilterBar`,
 * barra de abas/atalhos e grid `.app-card` de recompensas) para evitar CLS.
 */
export function RewardsSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col flex-1 min-h-0 w-full p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4 motion-safe:animate-pulse overflow-hidden"
    >
      <RouteLoadingAnnouncement route="rewards" />

      {/* WelcomeCard Skeleton */}
      <div className="app-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-full bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
          <div className="flex flex-col gap-2">
            <div className="h-5 w-44 rounded bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-3.5 w-64 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
        </div>
        <div className="hidden xl:flex items-stretch rounded-xl border border-neutral-700/70 dark:border-white/[0.09] divide-x divide-neutral-700/70 dark:divide-white/[0.09] overflow-hidden">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="px-4 py-2.5 w-36 flex flex-col gap-1.5">
              <div className="h-3 w-16 rounded bg-neutral-700/45 dark:bg-white/[0.07]" />
              <div className="h-4 w-20 rounded bg-neutral-700/60 dark:bg-white/12" />
            </div>
          ))}
        </div>
      </div>

      {/* FilterBar Skeleton */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="h-10 w-full sm:w-56 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08]" />
          <div className="h-9 w-20 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="hidden md:flex items-center gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-9 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]"
              />
            ))}
          </div>
          <div className="hidden md:block h-9 w-36 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-8 w-14 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
          <div className="h-10 w-24 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="h-10 w-36 rounded-lg bg-neutral-700/55 dark:bg-white/12" />
        </div>
      </div>

      {/* Secondary Toolbar Skeleton (FilterTabStrip + quick links) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="h-9 w-72 max-w-full rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
        <div className="flex items-center gap-1.5">
          <div className="h-8 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
          <div className="h-8 w-28 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
          <div className="h-8 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
        </div>
      </div>

      {/* Showcase Grid Skeleton */}
      <div className="@container flex-1 min-h-0">
        <div className={CATALOG_CARD_GRID_CLASS}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <div
              key={idx}
              className="app-card rounded-xl p-3.5 flex flex-col justify-between gap-3 h-44"
            >
              <div className="flex items-start gap-2.5">
                <div className="size-9 rounded-xl bg-neutral-700/50 dark:bg-white/10 shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="h-4 w-3/4 rounded bg-neutral-700/60 dark:bg-white/12" />
                  <div className="flex items-center gap-1.5">
                    <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
                    <div className="h-4 w-12 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                  </div>
                </div>
              </div>
              <div className="h-3.5 w-5/6 rounded bg-neutral-700/35 dark:bg-white/[0.06]" />
              <div className="pt-2 border-t border-neutral-700/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
                <div className="h-7 w-16 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
                <div className="h-7 w-20 rounded-lg bg-neutral-700/55 dark:bg-white/12" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
