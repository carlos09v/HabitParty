import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/settings` (Server Component síncrono) alinhado ao ritmo
 * Operate de `SettingsPage`: cabeçalho, faixa de abas segmentadas e cartões `.app-card`.
 */
export function SettingsSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex-1 min-w-0 h-full overflow-hidden p-3.5 sm:p-4 md:px-5 md:py-4 motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="settings" />

      <div className="flex flex-col gap-5 w-full max-w-4xl mx-auto">
        {/* Header Skeleton */}
        <div className="flex flex-col gap-2 border-b border-neutral-700/75 dark:border-white/[0.09] pb-4">
          <div className="h-8 w-52 max-w-full rounded-lg bg-neutral-700/60 dark:bg-white/12" />
          <div className="h-4 w-96 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
        </div>

        {/* SettingsNavTabs Skeleton */}
        <div className="h-11 w-full rounded-lg bg-neutral-700/45 dark:bg-white/[0.08]" />

        {/* Card 1 Skeleton */}
        <div className="app-card rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <div className="size-16 rounded-full bg-neutral-700/50 dark:bg-white/10 shrink-0" />
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <div className="h-5 w-44 rounded bg-neutral-700/60 dark:bg-white/12" />
              <div className="h-3.5 w-32 rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
              <div className="h-7 w-72 max-w-full rounded-lg bg-neutral-700/40 dark:bg-white/[0.06]" />
            </div>
          </div>
        </div>

        {/* Card 2 Skeleton */}
        <div className="app-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-2 border-b border-neutral-700/70 dark:border-white/[0.09] pb-4">
            <div className="h-5 w-48 rounded bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-3.5 w-80 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-11 rounded-lg bg-neutral-700/40 dark:bg-white/[0.07] md:col-span-2" />
            <div className="h-11 rounded-lg bg-neutral-700/40 dark:bg-white/[0.07]" />
            <div className="h-11 rounded-lg bg-neutral-700/40 dark:bg-white/[0.07]" />
          </div>
        </div>
      </div>
    </div>
  );
}
