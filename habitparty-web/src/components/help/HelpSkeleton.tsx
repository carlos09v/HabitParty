import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/help` (Server Component síncrono) alinhado ao ritmo
 * Read de `HelpPage`: cabeçalho, faixa do ciclo em 4 passos, barra de filtros e cards de FAQ.
 */
export function HelpSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex-1 min-w-0 h-full overflow-hidden p-3.5 sm:p-4 md:px-5 md:py-4 motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="help" />

      <div className="flex flex-col gap-7 w-full max-w-6xl mx-auto">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-700/75 dark:border-white/[0.09] pb-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="h-8 w-64 max-w-full rounded-lg bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-4 w-[32rem] max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
          </div>
          <div className="h-8 w-40 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08] shrink-0" />
        </div>

        {/* Productivity Cycle 4-Step Strip Skeleton */}
        <div className="flex flex-col gap-3">
          <div className="h-6 w-56 rounded bg-neutral-700/55 dark:bg-white/10" />
          <div className="app-card rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-neutral-700/70 dark:divide-white/[0.08] overflow-hidden">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="p-4 sm:p-5 flex flex-col gap-2">
                <div className="h-4 w-7 rounded bg-neutral-700/50 dark:bg-white/10" />
                <div className="h-4 w-36 rounded bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-3 w-full rounded bg-neutral-700/35 dark:bg-white/[0.06]" />
                <div className="h-3 w-4/5 rounded bg-neutral-700/35 dark:bg-white/[0.06]" />
              </div>
            ))}
          </div>
        </div>

        {/* FilterBar Skeleton */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
          <div className="h-10 w-full sm:w-72 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08]" />
          <div className="h-9 w-full sm:w-[30rem] rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
        </div>

        {/* FAQ Cards Skeleton */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="h-6 w-60 rounded bg-neutral-700/55 dark:bg-white/10" />
            <div className="h-5 w-32 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="app-card rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="size-4 rounded bg-neutral-700/45 dark:bg-white/[0.08] shrink-0" />
                <div className="h-4 w-3/4 max-w-lg rounded bg-neutral-700/55 dark:bg-white/10" />
              </div>
              <div className="h-5 w-20 rounded-md bg-neutral-700/40 dark:bg-white/[0.06] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
