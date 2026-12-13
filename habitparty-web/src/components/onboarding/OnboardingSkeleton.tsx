import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/firstStep` (Server Component síncrono) espelhando
 * o cabeçalho editorial, a barra de 3 etapas e o container `.app-card` do wizard.
 */
export function OnboardingSkeleton() {
  return (
    <section
      aria-busy="true"
      className="w-full max-w-5xl mx-auto flex flex-col gap-5 py-2 sm:py-4 motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="onboarding" />

      {/* Cabeçalho editorial + indicador de etapa */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="h-8 sm:h-9 w-80 max-w-full rounded-lg bg-neutral-700/60 dark:bg-white/12" />
            <div className="h-4 w-96 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
          </div>
          <div className="h-4 w-24 rounded bg-neutral-700/45 dark:bg-white/[0.08] shrink-0" />
        </div>

        {/* Barra de 3 etapas */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-1">
          {[0, 1, 2].map((stepIdx) => (
            <div
              key={stepIdx}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/65 dark:bg-white/[0.04] flex items-center gap-2"
            >
              <div className="size-6 rounded-full bg-neutral-700/55 dark:bg-white/12 shrink-0" />
              <div className="h-3.5 w-24 max-w-full rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
            </div>
          ))}
        </div>
      </div>

      {/* Formulário principal (.app-card) */}
      <div className="app-card rounded-2xl p-4 sm:p-6 flex flex-col gap-5">
        {/* Step heading */}
        <div className="flex items-center gap-2.5">
          <div className="size-6 rounded-full bg-neutral-700/55 dark:bg-white/12 shrink-0" />
          <div className="h-5 w-56 max-w-full rounded bg-neutral-700/55 dark:bg-white/10" />
        </div>

        {/* Usage modes grid (4 cards) */}
        <div className="flex flex-col gap-2.5">
          <div className="h-4 w-44 rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((cardIdx) => (
              <div
                key={cardIdx}
                className="p-3.5 sm:p-4 rounded-xl border border-neutral-700/70 dark:border-white/[0.08] bg-surface/50 dark:bg-white/[0.03] flex items-center gap-2.5"
              >
                <div className="size-9 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="h-3.5 w-20 rounded bg-neutral-700/55 dark:bg-white/10" />
                  <div className="h-3 w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Primary goals grid (5 cards) */}
        <div className="flex flex-col gap-2.5">
          <div className="h-4 w-56 max-w-full rounded bg-neutral-700/45 dark:bg-white/[0.08]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {[0, 1, 2, 3, 4].map((goalIdx) => (
              <div
                key={goalIdx}
                className="p-3 rounded-xl border border-neutral-700/70 dark:border-white/[0.08] bg-surface/50 dark:bg-white/[0.03] flex items-center gap-2.5"
              >
                <div className="size-8 rounded-lg bg-neutral-700/50 dark:bg-white/[0.08] shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="h-3.5 w-24 max-w-full rounded bg-neutral-700/55 dark:bg-white/10" />
                  <div className="h-3 w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-neutral-700/70 dark:border-white/10">
          <div className="h-3.5 w-80 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06] order-2 sm:order-1" />
          <div className="h-12 w-36 rounded-xl bg-neutral-700/55 dark:bg-white/12 order-1 sm:order-2 self-end sm:self-auto" />
        </div>
      </div>
    </section>
  );
}
