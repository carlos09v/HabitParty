import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LandingHeroUnderline } from "@/components/landing/LandingHeroUnderline";
import { CosmicGalaxyIllustration } from "@/components/ui/CosmicGalaxyIllustration";
import {
  LANDING_ANCHORS,
  LANDING_HERO_HIGHLIGHT_CONFIGS,
} from "@/constants/landing";
import { LandingHeroPreview } from "./LandingHeroPreview";

export function LandingHero() {
  const t = useTranslations("landing.hero");

  return (
    <section className="relative pt-24 pb-14 sm:pt-28 md:pt-32 md:pb-20 overflow-x-clip">
      {/* Halo atmosférico limpo + galáxia suavemente mascarada atrás do palco Liquid Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 -z-10 h-[620px] w-full max-w-[820px] overflow-hidden"
      >
        <div className="cosmic-ambient-auth absolute inset-0 opacity-90" />
        <div className="absolute inset-0 opacity-45 dark:opacity-35 mask-radial-from-45% mask-radial-to-transparent mask-radial-at-top-right">
          <CosmicGalaxyIllustration />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-12 items-center">
          {/* Coluna Esquerda: Headline sólida em 3–4 linhas + 1 sublinhado orgânico + CTAs limpos */}
          <div className="lg:col-span-7 text-center lg:text-left">
            <h1 className="display-heading text-[2rem] sm:text-[2.55rem] lg:text-[2.85rem] xl:text-[3.3rem] font-bold tracking-[-0.03em] leading-[1.08] text-neutral-50 mb-7">
              {t("titleLine1")}
              <br className="hidden sm:block" /> {t("titleLine2Prefix")}
              <span className="relative inline-block">
                <span>{t("titleUnderlined")}</span>
                <LandingHeroUnderline className="absolute left-0 -bottom-2.5 sm:-bottom-3 w-full" />
              </span>
            </h1>

            <p className="editorial-prose max-w-[52ch] mx-auto lg:mx-0 text-base sm:text-[17px] text-neutral-300 leading-[1.62] mb-8">
              {t("subtitle")}
            </p>

            {/* Ações com hierarquia nítida: 1 CTA primário Gold sólido + 1 ação secundária calma */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-3.5 mb-3.5">
              <Link
                href="/signUp"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold font-bold text-[15px] border border-gold-hover/40 dark:border-gold/60 shadow-xs dark:shadow-none transition-[background-color,transform] duration-150 active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>{t("primaryCta")}</span>
                <ArrowRight
                  className="w-4 h-4 text-on-gold transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <a
                href={`#${LANDING_ANCHORS.gamification}`}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl liquid-glass-subtle text-neutral-100 hover:text-neutral-50 font-semibold text-[15px] transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>{t("secondaryCta")}</span>
                <ArrowDown
                  className="w-4 h-4 text-neutral-300 transition-transform duration-150 group-hover:translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>

            <p className="text-xs text-neutral-400 text-center lg:text-left mb-9">
              {t("ctaHint")}
            </p>

            {/* Grid 2x2 simétrico de provas de valor (elimina item órfão 3+1 em qualquer largura) */}
            <ul className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-8 gap-y-3 pt-6 border-t border-neutral-700/70 dark:border-white/[0.08] max-w-lg mx-auto lg:mx-0">
              {LANDING_HERO_HIGHLIGHT_CONFIGS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.id}
                    className="inline-flex items-center justify-center min-[420px]:justify-start gap-2.5 text-[13.5px] font-medium text-neutral-200"
                  >
                    <Icon
                      className="w-4 h-4 shrink-0 text-neutral-400"
                      aria-hidden="true"
                    />
                    <span>{t(`highlights.${item.id}`)}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Coluna Direita: Preview Interativo Liquid Glass + Telemetria Ghost */}
          <LandingHeroPreview />
        </div>
      </div>
    </section>
  );
}
