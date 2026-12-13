import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

const OVERVIEW_SKELETON_CELL_BORDERS = [
  "",
  "border-t @xl:border-t-0 @xl:border-l",
  "border-t @4xl:border-t-0 @4xl:border-l",
  "border-t @xl:border-l @4xl:border-t-0",
] as const;

/**
 * Skeleton estrutural da rota `/admin` (Server Component síncrono) espelhando
 * o cabeçalho, a faixa unificada `.app-card` de métricas, a barra de filtros,
 * a tabela de usuários e o painel de manutenção para evitar CLS.
 */
export function AdminSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col flex-1 min-h-0 w-full p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4 motion-safe:animate-pulse overflow-hidden"
    >
      <RouteLoadingAnnouncement route="admin" />

      <div className="max-w-7xl mx-auto w-full flex flex-col gap-6 pb-12">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-700/70 dark:border-white/[0.08]">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="h-7 w-72 max-w-full rounded bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-4 w-96 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
          <div className="h-9 w-36 rounded-xl bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
        </div>

        {/* Unified 4-Cell Overview Matrix Skeleton */}
        <div className="@container">
          <div className="app-card rounded-2xl overflow-hidden grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4">
            {[0, 1, 2, 3].map((cellIdx) => (
              <div
                key={cellIdx}
                className={`p-4 sm:p-5 flex flex-col justify-between gap-4 border-neutral-700/70 dark:border-white/[0.08] ${OVERVIEW_SKELETON_CELL_BORDERS[cellIdx]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 w-28 rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
                  <div className="size-8 rounded-lg bg-neutral-700/45 dark:bg-white/[0.07] shrink-0" />
                </div>
                <div className="flex flex-col gap-2.5">
                  <div className="h-7 w-24 rounded bg-neutral-700/60 dark:bg-white/12" />
                  <div className="h-1.5 w-full rounded-full bg-neutral-700/45 dark:bg-white/[0.07]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FilterBar + FilterTabStrip Skeleton */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="h-9 w-full lg:w-[440px] rounded-xl bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="h-10 w-full sm:w-64 rounded-xl bg-neutral-700/50 dark:bg-white/[0.08]" />
        </div>

        {/* Users Table Skeleton */}
        <div className="app-card rounded-2xl overflow-hidden divide-y divide-neutral-700/70 dark:divide-white/[0.08]">
          <div className="px-4 py-3.5 bg-surface/50 dark:bg-white/[0.02] flex items-center justify-between gap-4">
            <div className="h-3.5 w-32 rounded bg-neutral-700/50 dark:bg-white/[0.08]" />
            <div className="hidden sm:block h-3.5 w-24 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
            <div className="hidden md:block h-3.5 w-24 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
            <div className="h-3.5 w-20 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
          </div>
          {[0, 1, 2, 3, 4].map((rowIdx) => (
            <div
              key={rowIdx}
              className="px-4 py-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="size-8 rounded-full bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="h-4 w-36 rounded bg-neutral-700/55 dark:bg-white/10" />
                  <div className="h-3 w-48 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              </div>
              <div className="hidden md:block h-5 w-16 rounded-full bg-neutral-700/45 dark:bg-white/[0.08]" />
              <div className="hidden lg:block h-3 w-28 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
              <div className="flex items-center gap-2 shrink-0">
                <div className="h-8 w-20 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08]" />
                <div className="h-8 w-24 rounded-lg bg-neutral-700/45 dark:bg-white/[0.07]" />
              </div>
            </div>
          ))}
        </div>

        {/* Maintenance Card Skeleton */}
        <div className="flex flex-col gap-3">
          <div className="h-5 w-44 rounded bg-neutral-700/55 dark:bg-white/10" />
          <div className="app-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
              <div className="flex flex-col gap-1.5">
                <div className="h-4 w-56 max-w-full rounded bg-neutral-700/55 dark:bg-white/10" />
                <div className="h-3.5 w-80 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
              </div>
            </div>
            <div className="h-9 w-44 rounded-xl bg-neutral-700/55 dark:bg-white/10 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
}
