import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";
import { cn } from "@/utils";
import { CATALOG_CARD_GRID_CLASS } from "@/utils/catalogLayout";

interface CatalogPageSkeletonProps {
  variant: "rewards" | "inventory";
}

/**
 * Skeleton estrutural unificado das rotas `/rewards` e `/inventory` (Server Component síncrono)
 * alinhado ao ritmo Operate real (`WelcomeCard`, `FilterBar`, barra secundária e grid `.app-card`)
 * para evitar CLS e eliminar duplicação entre os skeletons das duas telas.
 */
export function CatalogPageSkeleton({ variant }: CatalogPageSkeletonProps) {
  const isRewards = variant === "rewards";

  return (
    <div
      aria-busy="true"
      className="flex flex-col flex-1 min-h-0 w-full p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4 motion-safe:animate-pulse overflow-hidden"
    >
      <RouteLoadingAnnouncement route={variant} />

      {/* WelcomeCard Skeleton */}
      <div className="app-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-full bg-neutral-700/50 dark:bg-white/8 shrink-0" />
          <div className="flex flex-col gap-2">
            <div className="h-5 w-44 rounded bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-3.5 w-64 max-w-full rounded bg-neutral-700/40 dark:bg-white/6" />
          </div>
        </div>
        <div className="hidden xl:flex items-stretch rounded-xl border border-neutral-700/70 dark:border-white/9 divide-x divide-neutral-700/70 dark:divide-white/9 overflow-hidden">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="px-4 py-2.5 w-36 flex flex-col gap-1.5">
              <div className="h-3 w-16 rounded bg-neutral-700/45 dark:bg-white/7" />
              <div className="h-4 w-20 rounded bg-neutral-700/60 dark:bg-white/12" />
            </div>
          ))}
        </div>
      </div>

      {/* FilterBar Skeleton */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="h-10 w-full sm:w-56 rounded-lg bg-neutral-700/50 dark:bg-white/8" />
          <div className="h-9 w-20 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
          <div className="hidden md:flex items-center gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-9 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/6"
              />
            ))}
          </div>
          {isRewards && (
            <div className="hidden md:block h-9 w-36 rounded-lg bg-neutral-700/40 dark:bg-white/6" />
          )}
        </div>
        <div
          className={cn(
            "flex items-center gap-2 shrink-0",
            !isRewards && "flex-wrap",
          )}
        >
          <div
            className={cn(
              "h-8 bg-neutral-700/45 dark:bg-white/8",
              isRewards ? "w-14 rounded-lg" : "w-20 rounded-full",
            )}
          />
          <div
            className={cn(
              "w-24 rounded-lg",
              isRewards
                ? "h-10 bg-neutral-700/45 dark:bg-white/8"
                : "h-9 bg-neutral-700/40 dark:bg-white/6",
            )}
          />
          <div
            className={cn(
              "rounded-lg",
              isRewards
                ? "h-10 w-36 bg-neutral-700/55 dark:bg-white/12"
                : "h-9 w-28 bg-neutral-700/50 dark:bg-white/10",
            )}
          />
        </div>
      </div>

      {/* Secondary Toolbar Skeleton (FilterTabStrip + links/toggle) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="h-9 w-72 max-w-full rounded-lg bg-neutral-700/45 dark:bg-white/8" />
        {isRewards ? (
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/6" />
            <div className="h-8 w-28 rounded-lg bg-neutral-700/40 dark:bg-white/6" />
            <div className="h-8 w-24 rounded-lg bg-neutral-700/40 dark:bg-white/6" />
          </div>
        ) : (
          <div className="h-9 w-44 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
        )}
      </div>

      {/* Grid Skeleton */}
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
                    <div className="h-4 w-16 rounded bg-neutral-700/40 dark:bg-white/7" />
                    <div className="h-4 w-12 rounded bg-neutral-700/40 dark:bg-white/6" />
                  </div>
                </div>
              </div>
              <div className="h-3.5 w-5/6 rounded bg-neutral-700/35 dark:bg-white/6" />
              <div className="pt-2 border-t border-neutral-700/70 dark:border-white/8 flex items-center justify-between gap-2">
                <div className="h-7 w-16 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
                <div
                  className={cn(
                    "h-7 rounded-lg bg-neutral-700/55 dark:bg-white/12",
                    isRewards ? "w-20" : "w-24",
                  )}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
