import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { LandingSectionHeader } from "@/components/landing/LandingSectionHeader";
import { LoopStepMiniUi } from "@/components/landing/LoopStepMiniUi";
import {
  LANDING_ANCHORS,
  LANDING_PRODUCTIVITY_STEP_CONFIGS,
} from "@/constants/landing";

/**
 * Território dedicado ao ritmo editorial da Ref 1 (Incredible):
 * numerais gigantes vazados (01 / 02 / 03) rompendo a borda superior dos cards
 * + micro-diagramas reais de UI em HTML/Tailwind (zero ilustrações figurativas SVG).
 */
export function LandingProductivityLoop() {
  const t = useTranslations("landing.productivityLoop");

  const miniUiLabels = {
    dailyTask: t("miniUi.dailyTask"),
    habitTask: t("miniUi.habitTask"),
    streak: t("miniUi.streak"),
    focusCycle: t("miniUi.focusCycle"),
    effortLabel: t("miniUi.effortLabel"),
    leisureLabel: t("miniUi.leisureLabel"),
  };

  return (
    <section
      id={LANDING_ANCHORS.howItWorks}
      className="landing-section-deferred py-20 md:py-28 relative scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <LandingSectionHeader
          align="left"
          title={t("title")}
          subtitle={t("subtitle")}
          className="mb-14 sm:mb-16"
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-7 max-w-2xl lg:max-w-none mx-auto relative">
          {LANDING_PRODUCTIVITY_STEP_CONFIGS.map((step, index) => {
            const hasConnector =
              index < LANDING_PRODUCTIVITY_STEP_CONFIGS.length - 1;

            return (
              <div key={step.id} className="relative flex flex-col">
                {/* Numeral gigante vazado rompendo a borda superior do card */}
                <span
                  aria-hidden="true"
                  className="step-numeral-outline relative z-10 ml-5 -mb-5 text-[3.5rem] sm:text-[4rem] font-bold leading-none tracking-[-0.04em] pointer-events-none"
                >
                  {step.number}
                </span>

                {/* Card limpo de superfície calma */}
                <article className="relative flex-1 rounded-2xl bg-card dark:bg-surface/55 border border-neutral-700/75 dark:border-white/[0.09] p-6 pt-8 flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    {/* Micro-diagrama real de UI em HTML/Tailwind */}
                    <LoopStepMiniUi stepId={step.id} labels={miniUiLabels} />

                    <div className="space-y-2.5">
                      <h3 className="display-heading text-xl font-bold text-neutral-50 tracking-[-0.02em]">
                        {t(`steps.${step.id}.title`)}
                      </h3>
                      <p className="editorial-prose text-sm text-neutral-300 leading-[1.62]">
                        {t(`steps.${step.id}.description`)}
                      </p>
                    </div>
                  </div>

                  <p className="pt-4 border-t border-neutral-700/60 dark:border-white/[0.07] text-xs font-medium text-neutral-400">
                    {t(`steps.${step.id}.footer`)}
                  </p>
                </article>

                {/* Conector geométrico discreto entre etapas no desktop */}
                {hasConnector && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex items-center justify-center absolute top-1/2 -right-5 -translate-y-1/2 z-20 h-7 w-7 rounded-full bg-background border border-neutral-700/70 dark:border-white/12 text-neutral-400"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
