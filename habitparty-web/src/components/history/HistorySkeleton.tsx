import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/history` (Server Component síncrono) alinhado ao ritmo
 * Operate de `HistoryPage`: `HistoryWelcomeCard`, `HistoryFilters`, divisor de dia e
 * linhas `.app-card` da tabela de transações para evitar CLS na entrada da rota.
 */
export function HistorySkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex-1 min-w-0 h-full overflow-hidden p-3.5 sm:p-4 md:px-5 md:py-4 motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="history" />

      <div className="flex flex-col gap-3.5 sm:gap-4 w-full max-w-6xl mx-auto">
        {/* WelcomeCard Skeleton */}
        <div className="app-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-full bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
            <div className="flex flex-col gap-2">
              <div className="h-5 w-48 rounded bg-neutral-700/60 dark:bg-white/12" />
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
            <div className="h-9 w-80 max-w-full rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
            <div className="h-8 w-36 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
            <div className="h-8 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
          <div className="h-9 w-32 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08] shrink-0" />
        </div>

        {/* Day Divider + Rows Skeleton */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 px-1">
            <div className="h-5 w-24 rounded-md bg-neutral-700/45 dark:bg-white/[0.08]" />
            <div className="h-px flex-1 bg-neutral-700/50 dark:bg-white/[0.08]" />
            <div className="h-4 w-16 rounded bg-neutral-700/35 dark:bg-white/[0.06]" />
          </div>

          <div className="flex flex-col gap-1.5">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <div
                key={idx}
                className="app-card rounded-xl border-l-[3px] border-l-neutral-600/60 dark:border-l-white/20 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="size-4 rounded bg-neutral-700/40 dark:bg-white/[0.07] shrink-0" />
                  <div className="size-6 rounded-md bg-neutral-700/50 dark:bg-white/10 shrink-0" />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="h-3.5 w-48 max-w-full rounded bg-neutral-700/60 dark:bg-white/12" />
                    <div className="h-2.5 w-28 rounded bg-neutral-700/35 dark:bg-white/[0.06]" />
                  </div>
                </div>
                <div className="hidden md:flex items-center gap-3 shrink-0">
                  <div className="h-5 w-20 rounded-md bg-neutral-700/40 dark:bg-white/[0.07]" />
                  <div className="h-5 w-16 rounded-md bg-neutral-700/35 dark:bg-white/[0.06]" />
                  <div className="h-4 w-14 rounded bg-neutral-700/50 dark:bg-white/10" />
                  <div className="h-4 w-14 rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
                  <div className="h-4 w-12 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
