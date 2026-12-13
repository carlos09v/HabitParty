"use client";

import { Check, Gift, Timer } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  type LandingExperienceMode,
  LandingModeSwitcher,
} from "@/components/landing/LandingModeSwitcher";
import { ConsistencyAreaChart } from "@/components/landing/LandingTelemetrySparkline";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { cn } from "@/utils";

const HERO_CONSISTENCY_VALUES = [34, 52, 46, 70, 64, 88, 82] as const;

/**
 * Painel interativo de pré-visualização no Hero:
 * casca Liquid Glass flutuando sobre a galáxia com leitura de dados limpa (estilo Ghost).
 * Permite alternar ao vivo entre Modo Essencial e Modo Aventura.
 */
export function LandingHeroPreview() {
  const t = useTranslations("landing.hero");
  const [mode, setMode] = useState<LandingExperienceMode>("adventure");
  const isEssential = mode === "essential";
  const dayLabels = t.raw("preview.chartDays") as string[];

  return (
    <div className="lg:col-span-5 relative">
      <div className="relative mx-auto max-w-md lg:max-w-none">
        {/* Toast flutuante discreto em Liquid Glass (inspirado no Ghost + cápsula macOS) */}
        <div
          aria-hidden="true"
          className="hidden sm:flex justify-end mb-2.5 pr-1"
        >
          <div className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-success-400 shrink-0" />
            <span className="font-mono text-[11px] font-medium tabular-nums text-neutral-50">
              {isEssential
                ? t("preview.toastEssential")
                : t("preview.toastAdventure")}
            </span>
          </div>
        </div>

        {/* Painel Principal em Liquid Glass */}
        <div className="liquid-glass rounded-[26px] p-5 sm:p-6 space-y-5">
          {/* Topo: Identidade + Switcher tátil Essencial | Aventura */}
          <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-neutral-600/35 dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Image
                src="/assets/favicon_io/android-chrome-192x192.png"
                alt=""
                aria-hidden="true"
                width={34}
                height={34}
                sizes="34px"
                className="w-8.5 h-8.5 object-contain shrink-0"
              />
              <div className="text-left min-w-0">
                <span className="text-xs font-bold text-neutral-50 tracking-tight block">
                  HabitParty
                </span>
                <span className="text-[11px] text-neutral-300 font-medium block truncate">
                  {isEssential
                    ? t("preview.levelEssential")
                    : t("preview.levelAdventure")}
                </span>
              </div>
            </div>

            <LandingModeSwitcher
              mode={mode}
              onChange={setMode}
              ariaLabel={t("preview.modeSwitcherLabel")}
              essentialLabel={t("preview.modeShortEssential")}
              adventureLabel={t("preview.modeShortAdventure")}
              showIcons
              size="sm"
            />
          </div>

          {/* Strip unificada de KPIs (Ghost-style: 3 métricas na mesma faixa, sem caixas separadas) */}
          <div className="grid grid-cols-3 gap-3 text-left">
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-neutral-300 truncate">
                {t("preview.weeklyFocusLabel")}
              </span>
              <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                <span className="display-heading text-lg sm:text-[1.35rem] font-bold leading-none tracking-[-0.025em] tabular-nums text-neutral-50">
                  {t("preview.weeklyFocusValue")}
                </span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-success-400">
                  {t("preview.weeklyDelta")}
                </span>
              </div>
            </div>

            <div className="min-w-0 border-l border-neutral-600/35 dark:border-white/[0.08] pl-3">
              <span className="block text-[11px] font-medium text-neutral-300 truncate">
                {t("preview.streakLabel")}
              </span>
              <span className="mt-1 block font-mono text-base sm:text-lg font-semibold leading-none tabular-nums text-neutral-50">
                {t("preview.streakBadge")}
              </span>
            </div>

            <div className="min-w-0 border-l border-neutral-600/35 dark:border-white/[0.08] pl-3">
              <span className="block text-[11px] font-medium text-neutral-300 truncate">
                {isEssential
                  ? t("preview.balanceLabelEssential")
                  : t("preview.balanceLabelAdventure")}
              </span>
              <span
                className={cn(
                  "mt-1 inline-flex items-center gap-1 font-mono text-sm sm:text-base font-semibold leading-none tabular-nums whitespace-nowrap",
                  isEssential ? "text-info" : "text-gold-ink dark:text-gold",
                )}
              >
                <CoinIcon size={12} variant={isEssential ? "credit" : "coin"} />
                <span>
                  {isEssential
                    ? t("preview.balanceValueEssential")
                    : t("preview.balanceValueAdventure")}
                </span>
              </span>
            </div>
          </div>

          {/* Curva suave semanal de consistência (Ghost Ref 2, zero card aninhado) */}
          <div className="pt-1">
            <ConsistencyAreaChart
              values={HERO_CONSISTENCY_VALUES}
              dayLabels={dayLabels}
              highlightIndex={5}
              highlightMetric={t("preview.chartPeakValue")}
              ariaLabel={t("preview.chartAriaLabel")}
              height={96}
            />
          </div>

          {/* Faixa ao vivo de Foco + Recompensa (linhas separadas por hairline, sem card-em-card) */}
          <div className="border-t border-neutral-600/35 dark:border-white/[0.08] pt-4 space-y-3 text-left">
            {/* Linha 1: Sessão Pomodoro */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 dark:bg-white/[0.08] text-primary dark:text-primary-light">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-neutral-50 truncate">
                    {t("preview.focusTag")}
                  </span>
                  <span className="block text-[11px] text-neutral-300 truncate">
                    {t("preview.focusStatus")}
                  </span>
                </div>
              </div>
              <span className="font-mono text-base font-semibold tabular-nums text-neutral-50 shrink-0">
                24:59
              </span>
            </div>

            {/* Linha 2: Recompensa pessoal */}
            <div className="flex items-center justify-between gap-3 border-t border-neutral-600/25 dark:border-white/[0.06] pt-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                    isEssential
                      ? "bg-info/15 text-info"
                      : "bg-amber-500/15 text-gold-ink dark:bg-gold/15 dark:text-gold",
                  )}
                >
                  <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-neutral-50 truncate">
                    {t("preview.rewardTitle")}
                  </span>
                  <span className="block text-[11px] text-neutral-300 truncate">
                    {isEssential
                      ? t("preview.rewardTagEssential")
                      : t("preview.rewardTag")}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-success-400 whitespace-nowrap shrink-0">
                <Check className="w-3 h-3" aria-hidden="true" />
                {isEssential
                  ? t("preview.rewardActionEssential")
                  : t("preview.rewardAction")}
              </span>
            </div>
          </div>

          {/* Nota editorial de fechamento */}
          <p className="editorial-prose text-xs text-neutral-300 text-center border-t border-neutral-600/30 dark:border-white/[0.07] pt-3.5">
            {isEssential
              ? t("preview.ratioNoteEssential")
              : t("preview.ratioNoteAdventure")}
          </p>
        </div>
      </div>
    </div>
  );
}
