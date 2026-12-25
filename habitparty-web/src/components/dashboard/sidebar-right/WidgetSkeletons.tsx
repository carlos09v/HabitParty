export function EconomyWidgetSkeleton({
  animated = true,
}: {
  animated?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={
        animated
          ? "flex flex-col gap-2.5 w-full motion-safe:animate-pulse"
          : "flex flex-col gap-2.5 w-full"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="h-5 w-24 rounded bg-neutral-700/60 dark:bg-white/10" />
        <div className="h-6 w-20 rounded-lg bg-neutral-700/45 dark:bg-white/8" />
      </div>
      <div className="h-28 w-full rounded-xl bg-neutral-700/35 dark:bg-white/6 border border-neutral-700/40 dark:border-white/8" />
      <div className="grid grid-cols-2 gap-1.5">
        <div className="h-9 rounded-lg bg-neutral-700/35 dark:bg-white/6" />
        <div className="h-9 rounded-lg bg-neutral-700/35 dark:bg-white/6" />
      </div>
    </div>
  );
}

export function PartyWidgetSkeleton({
  animated = true,
}: {
  animated?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={
        animated
          ? "app-card w-full flex flex-col gap-2.5 rounded-xl p-3 motion-safe:animate-pulse"
          : "app-card w-full flex flex-col gap-2.5 rounded-xl p-3"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="h-4 w-28 rounded bg-neutral-700/55 dark:bg-white/10" />
        <div className="h-3.5 w-16 rounded bg-neutral-700/40 dark:bg-white/8" />
      </div>
      <div className="h-12 w-full rounded-lg bg-neutral-700/35 dark:bg-white/6" />
    </div>
  );
}

export function DashboardRightRailSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-5 w-full motion-safe:animate-pulse"
    >
      <div className="flex flex-col gap-2.5">
        <div className="h-5 w-32 rounded bg-neutral-700/60 dark:bg-white/10" />
        <div className="grid grid-cols-7 gap-1">
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-14 rounded-lg bg-neutral-700/40 dark:bg-white/8"
            />
          ))}
        </div>
      </div>

      <div className="h-px w-full bg-neutral-700/50 dark:bg-white/10" />

      <div className="flex flex-col gap-2">
        <div className="h-5 w-36 rounded bg-neutral-700/60 dark:bg-white/10" />
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-11 rounded-lg bg-neutral-700/40 dark:bg-white/8"
          />
        ))}
      </div>

      <div className="h-px w-full bg-neutral-700/50 dark:bg-white/10" />
      <EconomyWidgetSkeleton animated={false} />
      <div className="h-px w-full bg-neutral-700/50 dark:bg-white/10" />
      <PartyWidgetSkeleton animated={false} />
    </div>
  );
}
