import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural das rotas `/profile` e `/profile/[username]` (Server Component síncrono)
 * espelhando Hero `.app-card`, abas segmentadas, vitrine de destaques, matriz de estatísticas
 * e grade de conquistas para evitar CLS durante o carregamento inicial.
 */
export function ProfileSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col flex-1 min-h-0 w-full p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4 motion-safe:animate-pulse overflow-hidden"
    >
      <RouteLoadingAnnouncement route="showcase" />

      <div className="max-w-6xl mx-auto w-full flex flex-col gap-5 pb-12">
        {/* Hero Header Skeleton */}
        <section className="@container app-card rounded-2xl p-4 sm:p-6 flex flex-col @4xl:flex-row @4xl:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5 min-w-0 flex-1">
            <div className="size-20 sm:size-24 rounded-full bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
            <div className="flex flex-col gap-2.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="h-7 w-48 max-w-full rounded bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-5 w-20 rounded-full bg-neutral-700/45 dark:bg-white/[0.08]" />
              </div>
              <div className="h-4 w-36 rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
              <div className="h-3.5 w-80 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="h-9 w-36 rounded-lg bg-neutral-700/55 dark:bg-white/10" />
                <div className="h-9 w-28 rounded-lg bg-neutral-700/40 dark:bg-white/[0.07]" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] overflow-hidden w-full @4xl:w-72 shrink-0 divide-y divide-neutral-700/70 dark:divide-white/[0.08]">
            <div className="p-3.5 flex items-center gap-3">
              <div className="size-9 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1">
                <div className="h-5 w-20 rounded bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-3 w-32 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
              </div>
            </div>
            <div className="p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-28 rounded bg-neutral-700/50 dark:bg-white/[0.08]" />
                <div className="h-3.5 w-10 rounded bg-neutral-700/50 dark:bg-white/[0.08]" />
              </div>
              <div className="h-1.5 w-full rounded-full bg-neutral-700/45 dark:bg-white/[0.08]" />
              <div className="h-3 w-44 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
            </div>
          </div>
        </section>

        {/* Tabs Skeleton */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-surface/80 dark:bg-white/[0.04] border border-neutral-700/75 dark:border-white/[0.09] w-fit max-w-full overflow-hidden">
          {[0, 1, 2, 3].map((tabIdx) => (
            <div
              key={tabIdx}
              className="h-8 w-24 rounded-md bg-neutral-700/45 dark:bg-white/[0.07] shrink-0"
            />
          ))}
        </div>

        {/* Highlights Section Skeleton */}
        <div className="@container flex flex-col gap-3">
          <div className="h-5 w-44 rounded bg-neutral-700/55 dark:bg-white/10" />
          <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((slotIdx) => (
              <div
                key={slotIdx}
                className="app-card rounded-2xl p-4 flex items-center gap-3.5"
              >
                <div className="size-12 rounded-xl bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="h-3.5 w-28 rounded bg-neutral-700/55 dark:bg-white/10" />
                  <div className="h-3 w-20 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Unified Metrics Matrix Skeleton */}
        <div className="@container flex flex-col gap-3">
          <div className="h-5 w-40 rounded bg-neutral-700/55 dark:bg-white/10" />
          <div className="app-card rounded-2xl overflow-hidden grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4 divide-y @xl:divide-y-0 @xl:divide-x divide-neutral-700/70 dark:divide-white/[0.08]">
            {[0, 1, 2, 3].map((metricIdx) => (
              <div key={metricIdx} className="p-4 flex flex-col gap-2">
                <div className="h-3 w-24 rounded bg-neutral-700/45 dark:bg-white/[0.07]" />
                <div className="h-6 w-20 rounded bg-neutral-700/60 dark:bg-white/12" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
