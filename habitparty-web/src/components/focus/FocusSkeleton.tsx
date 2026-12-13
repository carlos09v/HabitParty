import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";
import { FocusSidebarRightSkeleton } from "./sidebar-right/FocusSidebarRightSkeleton";

/**
 * Skeleton estrutural da rota `/focus` (Server Component síncrono) alinhado à geometria real
 * de `FocusContainer`, `FocusMain` (`WelcomeCard`, `FocusHeroStage`, grid de atividades e mochila)
 * e `FocusSidebarRightSkeleton` para evitar CLS durante navegação e streaming RSC.
 */
export function FocusSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col xl:flex-row h-full w-full overflow-hidden motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="focus" />

      {/* Abas Mobile (< xl) */}
      <div className="xl:hidden flex items-center justify-center p-2.5 bg-surface/65 dark:bg-popover/45 border-b border-neutral-700/75 dark:border-white/9 shrink-0">
        <div className="h-10 w-full max-w-sm rounded-lg bg-neutral-700/45 dark:bg-white/8" />
      </div>

      {/* Área Principal */}
      <div className="flex-1 min-w-0 h-full overflow-hidden flex flex-col p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
        {/* WelcomeCard Skeleton */}
        <div className="app-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-full bg-neutral-700/50 dark:bg-white/8 shrink-0" />
            <div className="flex flex-col gap-2">
              <div className="h-5 w-40 rounded bg-neutral-700/60 dark:bg-white/12" />
              <div className="h-3.5 w-64 max-w-full rounded bg-neutral-700/40 dark:bg-white/6" />
            </div>
          </div>
          <div className="hidden xl:flex items-stretch rounded-xl border border-neutral-700/70 dark:border-white/9 divide-x divide-neutral-700/70 dark:divide-white/9 overflow-hidden">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="px-4 py-2.5 w-36 flex flex-col gap-1.5">
                <div className="h-3 w-16 rounded bg-neutral-700/45 dark:bg-white/8" />
                <div className="h-4 w-20 rounded bg-neutral-700/60 dark:bg-white/12" />
              </div>
            ))}
          </div>
        </div>

        {/* FocusHeroStage Skeleton */}
        <div className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-neutral-700/50 dark:bg-white/10 shrink-0" />
              <div className="flex items-center gap-2">
                <div className="h-6 w-44 rounded bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-6 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
              </div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <div className="h-8 w-40 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
              <div className="h-8 w-20 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
              <div className="h-8 w-20 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
              <div className="h-8 w-24 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-8 my-1">
            <div className="size-48 sm:size-52 rounded-full border-8 border-neutral-700/45 dark:border-white/10 flex flex-col items-center justify-center gap-2 shrink-0">
              <div className="h-9 w-28 rounded-lg bg-neutral-700/55 dark:bg-white/12" />
              <div className="h-5 w-24 rounded-full bg-neutral-700/40 dark:bg-white/8" />
            </div>

            <div className="flex flex-col gap-2.5 flex-1 w-full max-w-md lg:max-w-xl">
              <div className="flex items-center gap-2">
                <div className="h-10 flex-1 rounded-xl bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-10 w-24 rounded-xl bg-neutral-700/45 dark:bg-white/8" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <div className="h-9 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
                <div className="h-9 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <div className="h-6 w-14 rounded bg-neutral-700/40 dark:bg-white/6" />
                <div className="h-7 w-12 rounded-lg bg-neutral-700/50 dark:bg-white/10" />
                <div className="h-7 w-12 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
                <div className="h-7 w-12 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
                <div className="h-7 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
              </div>
            </div>
          </div>
        </div>

        {/* FocusActivitiesSection Skeleton */}
        <div className="flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-28 rounded bg-neutral-700/60 dark:bg-white/12" />
              <div className="h-5 w-10 rounded bg-neutral-700/45 dark:bg-white/8" />
            </div>
            <div className="h-8 w-32 rounded-lg bg-neutral-700/50 dark:bg-white/10" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="app-card h-28 rounded-xl p-3.5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-lg bg-neutral-700/50 dark:bg-white/10" />
                    <div className="h-4 w-32 rounded bg-neutral-700/60 dark:bg-white/12" />
                  </div>
                  <div className="size-8 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-20 rounded bg-neutral-700/40 dark:bg-white/8" />
                  <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/6" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FocusBackpackSection Compact Bar Skeleton */}
        <div className="app-card h-12 rounded-xl shrink-0" />
      </div>

      {/* Rail Direito (xl+) */}
      <FocusSidebarRightSkeleton className="hidden xl:flex" />
    </div>
  );
}
