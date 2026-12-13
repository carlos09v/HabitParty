import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural da rota `/dashboard` (Server Component síncrono) alinhado à geometria real
 * do `DashboardMain` (Briefing com 4 KPIs em @container, Resumo de Listas, 5 abas de filtro +
 * linhas separadas da TaskTable e Rail Direito com 4 widgets) para minimizar CLS durante streaming RSC.
 */
export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex h-full w-full overflow-hidden animate-pulse motion-reduce:animate-none"
    >
      <RouteLoadingAnnouncement route="dashboard" />

      {/* Área Principal (espelha @container e padding exato de DashboardMain) */}
      <div className="@container flex-1 min-w-0 h-full overflow-hidden flex flex-col p-3.5 sm:p-4 md:px-5 md:py-3.5 pb-24 xl:pb-3.5 gap-3 sm:gap-3.5">
        {/* Briefing Card com Faixa Única de 4 KPIs (espelha DashboardDailyBriefing para 0 CLS) */}
        <div className="app-card w-full shrink-0 rounded-2xl overflow-hidden flex flex-col">
          <div className="flex flex-col gap-1.5 px-4 pt-3.5 pb-3 @lg:px-5 @lg:pt-4">
            <div className="h-3.5 w-32 rounded bg-neutral-700/45 dark:bg-white/8" />
            <div className="h-7 w-56 rounded-lg bg-neutral-700/60 dark:bg-white/10" />
            <div className="h-4 w-72 max-w-full rounded-md bg-neutral-700/40 dark:bg-white/6" />
          </div>

          {/* Reserva altura do micro-strip de progressão mobile (< lg) para evitar CLS */}
          <div className="flex lg:hidden items-center justify-between gap-4 px-4 py-2.5 border-t border-neutral-700/70 dark:border-white/[0.09]">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="h-3.5 w-10 rounded bg-neutral-700/50 dark:bg-white/10 shrink-0" />
              <div className="h-1 flex-1 rounded-full bg-neutral-700/40 dark:bg-white/8" />
            </div>
            <div className="h-3.5 w-14 rounded bg-neutral-700/50 dark:bg-white/10 shrink-0" />
          </div>

          <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-4 border-t border-neutral-700/70 dark:border-white/[0.09]">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="px-4 py-3 @lg:px-5 @lg:py-3.5 flex flex-col gap-2 border-neutral-700/70 dark:border-white/[0.09] [&:not(:first-child)]:border-t @md:[&:nth-child(2)]:border-t-0 @md:[&:nth-child(even)]:border-l @3xl:[&:not(:first-child)]:border-t-0 @3xl:[&:not(:first-child)]:border-l"
              >
                <div className="h-3 w-20 rounded bg-neutral-700/45 dark:bg-white/8" />
                <div className="h-6 w-24 rounded bg-neutral-700/60 dark:bg-white/12" />
                <div className="h-3 w-28 rounded bg-neutral-700/35 dark:bg-white/6" />
              </div>
            ))}
          </div>
        </div>

        {/* Resumo das Listas */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-36 rounded bg-neutral-700/60 dark:bg-white/10" />
              <div className="h-5 w-10 rounded-md bg-neutral-700/45 dark:bg-white/8" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-7 w-20 rounded-lg bg-neutral-700/40 dark:bg-white/6" />
              <div className="h-7 w-24 rounded-lg bg-neutral-700/50 dark:bg-white/10" />
            </div>
          </div>

          <div className="grid grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4 @4xl:grid-cols-6 gap-2.5">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="app-card h-[68px] rounded-xl px-3 py-2 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-4 rounded bg-neutral-700/50 dark:bg-white/10 shrink-0" />
                  <div className="h-3.5 w-8 rounded bg-neutral-700/45 dark:bg-white/8" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="h-3.5 w-24 rounded bg-neutral-700/50 dark:bg-white/10" />
                  <div className="h-1 w-full rounded-full bg-neutral-700/40 dark:bg-white/8" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Painel de Tarefas */}
        <div className="flex flex-col gap-2 flex-1 min-h-0">
          <div className="flex items-center gap-2">
            <div className="h-6 w-28 rounded bg-neutral-700/60 dark:bg-white/10" />
            <div className="h-5 w-8 rounded-md bg-neutral-700/45 dark:bg-white/8" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-hidden">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-8 w-20 rounded-lg bg-neutral-700/50 dark:bg-white/8 shrink-0"
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <div className="h-8 w-44 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
              <div className="h-8 w-8 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
              <div className="h-8 w-28 rounded-lg bg-neutral-700/50 dark:bg-white/10" />
            </div>
          </div>

          {/* Linhas separadas (espelha TaskTable ul gap-1.5 com padrão de 5 itens) */}
          <div className="flex flex-col gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="app-card flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-5 w-5 rounded-md bg-neutral-700/50 dark:bg-white/10 shrink-0" />
                  <div className="h-4 w-2/3 max-w-xs rounded bg-neutral-700/50 dark:bg-white/10" />
                </div>
                <div className="h-5 w-16 rounded-md bg-neutral-700/40 dark:bg-white/8 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rail Direito (xl+) — 4 widgets: WeeklyCalendar, Activities, Economy, Party */}
      <div className="hidden xl:flex shrink-0 w-[320px] 2xl:w-[345px] border-l border-neutral-700/75 dark:border-white/[0.09] bg-surface/65 dark:bg-popover/45 px-4 2xl:px-5 py-5 flex-col gap-5 overflow-hidden">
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

        <div className="flex flex-col gap-2">
          <div className="h-5 w-28 rounded bg-neutral-700/60 dark:bg-white/10" />
          <div className="h-28 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
        </div>

        <div className="h-px w-full bg-neutral-700/50 dark:bg-white/10" />

        <div className="flex flex-col gap-2">
          <div className="h-5 w-32 rounded bg-neutral-700/60 dark:bg-white/10" />
          <div className="h-16 rounded-lg bg-neutral-700/40 dark:bg-white/8" />
        </div>
      </div>
    </div>
  );
}
