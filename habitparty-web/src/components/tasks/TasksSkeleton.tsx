import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/tasks` (Server Component síncrono) alinhado ao padding real
 * do `TasksBoardContainer` (WelcomeCard, FilterBar e colunas Kanban com cartões de tarefas).
 */
export function TasksSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col flex-1 min-h-0 w-full gap-4 p-3.5 sm:p-4 md:p-5 animate-pulse motion-reduce:animate-none overflow-hidden"
    >
      <RouteLoadingAnnouncement route="tasks" />

      {/* WelcomeCard Skeleton */}
      <div className="app-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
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
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-10 w-52 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08]" />
          <div className="h-10 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
          <div className="h-9 w-28 rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-28 rounded-lg bg-neutral-700/40 dark:bg-white/[0.08]" />
          <div className="h-10 w-28 rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="h-10 w-32 rounded-lg bg-neutral-700/55 dark:bg-white/12" />
        </div>
      </div>

      {/* Colunas Kanban Skeleton */}
      <div className="flex-1 min-h-0 flex gap-4 overflow-hidden">
        {[0, 1, 2, 3].map((colIdx) => (
          <div
            key={colIdx}
            className="w-[300px] sm:w-[320px] shrink-0 rounded-2xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/65 dark:bg-surface/35 p-3.5 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-2.5 pb-2.5 border-b border-neutral-700/65 dark:border-white/[0.08]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-neutral-700/50 dark:bg-white/10" />
                  <div className="h-4 w-28 rounded bg-neutral-700/60 dark:bg-white/12" />
                  <div className="h-3.5 w-7 rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
                </div>
                <div className="h-5 w-10 rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
              </div>
              <div className="h-1.5 w-full rounded-full bg-neutral-700/50 dark:bg-white/10" />
            </div>

            <div className="flex flex-col gap-2.5 flex-1">
              {[0, 1, 2].map((cardIdx) => (
                <div
                  key={cardIdx}
                  className="app-card h-24 rounded-xl border-l-[3px] border-l-neutral-600/60 dark:border-l-white/15 p-3.5 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-16 rounded bg-neutral-700/50 dark:bg-white/10" />
                    <div className="h-4 w-10 rounded bg-neutral-700/40 dark:bg-white/[0.08]" />
                  </div>
                  <div className="h-4 w-4/5 rounded bg-neutral-700/60 dark:bg-white/10" />
                  <div className="h-3 w-1/2 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
