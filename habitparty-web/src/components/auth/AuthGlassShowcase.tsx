import { Check, Gift, Timer } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { CosmicGalaxyIllustration } from "@/components/ui/CosmicGalaxyIllustration";

/**
 * Palco visual lateral das telas de autenticação (desktop `lg+`).
 * Diferente da Landing Page (visão macro semanal), destaca a sensação de execução
 * diária e progressão (check-in de rotina + nível XP + Pomodoro + Recompensa liberada)
 * sobre a constelação limpa de estrelas e nebulosas para refração real em Liquid Glass.
 */
export async function AuthGlassShowcase() {
  const t = await getTranslations("auth.layout.showcase");

  return (
    <aside
      aria-hidden="true"
      className="hidden lg:flex lg:w-[46%] xl:w-1/2 self-start lg:sticky lg:top-0 lg:h-dvh flex-col items-center justify-center overflow-hidden select-none pointer-events-none border-l border-neutral-700/60 dark:border-white/[0.08] px-8 xl:px-14"
    >
      {/* Atmosfera cósmica + constelação limpa (estrelas e nebulosas sem medalhões para zero colisão) */}
      <div className="cosmic-ambient-auth absolute inset-0 z-0" />
      <div
        className="absolute inset-0 z-0 opacity-85 dark:opacity-90"
        style={{
          background:
            "radial-gradient(500px 380px at 50% 44%, var(--hero-glow-bottom), transparent 72%), radial-gradient(400px 280px at 64% 20%, var(--hero-glow-top), transparent 70%)",
        }}
      />
      <div className="absolute inset-0 z-0 opacity-85 dark:opacity-90">
        <CosmicGalaxyIllustration variant="constellation" />
      </div>

      {/* Composição flutuante Liquid Glass: Execução diária e progresso */}
      <div className="relative z-10 w-full max-w-[420px] flex flex-col gap-4">
        {/* Chip flutuante discreto no canto superior direito */}
        <div className="flex justify-end -mb-1">
          <div className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-50">
            <span className="h-2 w-2 rounded-full bg-success-400 shrink-0" />
            <span className="font-mono text-[11px] font-medium tabular-nums tracking-tight">
              {t("toastText")}
            </span>
          </div>
        </div>

        {/* Painel principal em Liquid Glass: Check-in de rotina + progresso de nível XP */}
        <div className="liquid-glass rounded-[26px] p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="display-heading text-lg font-bold leading-snug tracking-[-0.02em] text-neutral-50">
                {t("routineTitle")}
              </span>
              <span className="text-xs font-medium text-neutral-300">
                {t("routineSubtitle")}
              </span>
            </div>

            <span className="shrink-0 rounded-full border border-neutral-600/50 dark:border-white/12 bg-surface/60 dark:bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-success-400">
              {t("routineBadge")}
            </span>
          </div>

          {/* 2 tarefas concluídas (check-in diário real) */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-600/35 dark:border-white/[0.08] bg-surface/55 dark:bg-white/[0.04] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-500/20 dark:bg-success-400/20 text-success-400">
                  <Check className="h-3 w-3 stroke-[2.75]" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-neutral-100">
                    {t("task1Title")}
                  </span>
                  <span className="block truncate text-[11px] text-neutral-400">
                    {t("task1Meta")}
                  </span>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-success-400">
                {t("task1Reward")}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-600/35 dark:border-white/[0.08] bg-surface/55 dark:bg-white/[0.04] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-500/20 dark:bg-success-400/20 text-success-400">
                  <Check className="h-3 w-3 stroke-[2.75]" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-neutral-100">
                    {t("task2Title")}
                  </span>
                  <span className="block truncate text-[11px] text-neutral-400">
                    {t("task2Meta")}
                  </span>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-gold-ink dark:text-gold">
                <CoinIcon size={12} variant="coin" />
                <span>{t("task2Reward")}</span>
              </span>
            </div>
          </div>

          {/* Barra de progresso de nível (Nv. 12 · 780 / 1000 XP) */}
          <div className="border-t border-neutral-600/40 dark:border-white/[0.08] pt-3.5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-semibold tabular-nums text-neutral-50 shrink-0">
                  {t("levelBadge")}
                </span>
                <span className="h-1 w-1 rounded-full bg-neutral-500 dark:bg-white/30 shrink-0" />
                <span className="truncate text-xs font-medium text-neutral-300">
                  {t("levelTitle")}
                </span>
              </div>

              <span className="font-mono text-[11px] font-semibold tabular-nums text-primary dark:text-primary-light shrink-0">
                {t("xpProgress")}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-700/45 dark:bg-white/12">
              <div className="h-full w-[78%] rounded-full bg-primary dark:bg-primary-light" />
            </div>
          </div>
        </div>

        {/* Duas cápsulas táteis Liquid Glass: Pomodoro Zen + Recompensa liberada */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Cápsula 1: Pomodoro Zen */}
          <div className="liquid-glass-pill rounded-[22px] p-3.5 flex flex-col justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 dark:bg-white/10 text-primary dark:text-primary-light">
                <Timer className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-neutral-50">
                  {t("focusLabel")}
                </span>
                <span className="block truncate text-[11px] text-neutral-300">
                  {t("focusSub")}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2.5">
              <span className="font-mono text-base font-semibold leading-none tabular-nums text-neutral-50">
                18:40
              </span>
              <div className="relative -top-[0.5px] h-1.5 flex-1 max-w-[80px] overflow-hidden rounded-full bg-neutral-700/50 dark:bg-white/12">
                <div className="h-full w-[62%] rounded-full bg-primary dark:bg-primary-light" />
              </div>
            </div>
          </div>

          {/* Cápsula 2: Recompensa liberada */}
          <div className="liquid-glass-pill rounded-[22px] p-3.5 flex flex-col justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold">
                <Gift className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-neutral-50">
                  {t("rewardLabel")}
                </span>
                <span className="block truncate text-[11px] text-neutral-300">
                  {t("rewardSub")}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold leading-none tabular-nums text-gold-ink dark:text-gold shrink-0">
                <CoinIcon size={12} variant="coin" />
                <span>{t("rewardCost")}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold leading-none text-success-400 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-success-400" />
                <span>{t("rewardReady")}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Legenda editorial discreta na base */}
        <div className="pt-2 px-1 space-y-2">
          <p className="editorial-prose text-[13px] leading-relaxed text-neutral-300 max-w-[36ch]">
            {t("caption")}
          </p>
          <div className="flex items-center gap-2.5 text-[11px] font-medium text-neutral-400 dark:text-neutral-300">
            <span>{t("modeEssential")}</span>
            <span className="h-1 w-1 rounded-full bg-neutral-500 dark:bg-white/30" />
            <span>{t("modeAdventure")}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
