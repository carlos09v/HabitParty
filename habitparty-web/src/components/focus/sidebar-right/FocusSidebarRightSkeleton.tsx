import { cn } from "@/utils/cn";

export function FocusSidebarRightSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <aside
      aria-busy="true"
      className={cn(
        "shrink-0 bg-surface/65 dark:bg-popover/45 border-t xl:border-t-0 xl:border-l border-neutral-700/75 dark:border-white/9 h-full flex flex-col overflow-hidden w-full xl:w-[345px] p-4 gap-3.5",
        className,
      )}
    >
      {/* Header + Segmented Period Toggle Skeleton */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="h-4 w-24 rounded-md bg-neutral-700/50 dark:bg-white/10 motion-safe:animate-pulse" />
        <div className="h-7 w-40 rounded-lg bg-neutral-700/45 dark:bg-white/8 motion-safe:animate-pulse" />
      </div>

      {/* Hero Metric + Daily Goal + Cap Meter Card Skeleton */}
      <div className="app-card h-44 w-full rounded-xl motion-safe:animate-pulse shrink-0" />

      {/* 2x2 Stat Grid Skeleton */}
      <div className="grid grid-cols-2 gap-2.5 shrink-0">
        <div className="app-card h-20 rounded-xl motion-safe:animate-pulse" />
        <div className="app-card h-20 rounded-xl motion-safe:animate-pulse" />
        <div className="app-card h-20 rounded-xl motion-safe:animate-pulse" />
        <div className="app-card h-20 rounded-xl motion-safe:animate-pulse" />
      </div>

      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/10 shrink-0" />

      {/* Recent Records Skeleton (remaining viewport height) */}
      <div className="flex flex-col gap-1.5 flex-1 min-h-0">
        <div className="flex items-center justify-between">
          <div className="h-4 w-32 rounded-md bg-neutral-700/50 dark:bg-white/10 motion-safe:animate-pulse" />
          <div className="h-7 w-18 rounded-lg bg-neutral-700/45 dark:bg-white/8 motion-safe:animate-pulse" />
        </div>
        <div className="app-card h-8 rounded-lg motion-safe:animate-pulse" />
        <div className="app-card h-13 rounded-xl motion-safe:animate-pulse" />
        <div className="app-card h-13 rounded-xl motion-safe:animate-pulse" />
        <div className="app-card h-13 rounded-xl motion-safe:animate-pulse" />
      </div>
    </aside>
  );
}
