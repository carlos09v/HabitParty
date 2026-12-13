import { useTranslations } from "next-intl";

/**
 * Ponto focal único em Liquid Glass abaixo da dobra:
 * combina lastro tonal sutil (funcional em dark e html.light) com placa editorial limpa,
 * sem pill badges, sem texto gradiente e sem ícones Sparkles.
 */
export function LandingHonestyManifesto() {
  const t = useTranslations("landing.manifesto");

  return (
    <section className="landing-section-deferred py-20 md:py-28 relative overflow-x-clip">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Lastro tonal suave atrás da placa de vidro para profundidade real no Dark e Light Mode */}
        <div
          aria-hidden="true"
          className="liquid-glass-manifesto-backdrop pointer-events-none absolute -inset-x-4 -inset-y-8 rounded-[3rem] opacity-90 dark:opacity-100 -z-10"
        />

        <div className="liquid-glass relative rounded-[28px] px-6 py-10 sm:px-12 sm:py-14 md:px-16 md:py-16 text-center">
          {/* Citação editorial com destaque sólido em ouro (zero gradiente arco-íris) */}
          <h2 className="display-heading text-[1.55rem] sm:text-[2.05rem] md:text-[2.45rem] font-bold text-neutral-50 tracking-[-0.025em] leading-[1.2] max-w-3xl mx-auto mb-6">
            {t("quoteStart")}
            <span className="text-gold-ink dark:text-gold">
              {t("quoteHighlight")}
            </span>
            {t("quoteEnd")}
          </h2>

          {/* Explicação com leitura confortável em peso 400 */}
          <p className="editorial-prose max-w-[58ch] mx-auto text-[15px] sm:text-base text-neutral-300 leading-[1.65] mb-9">
            {t("description")}
          </p>

          {/* 3 pilares em faixa limpa com divisores hairline */}
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 pt-6 border-t border-neutral-600/40 dark:border-white/[0.1] sm:divide-x divide-neutral-600/35 dark:divide-white/[0.1] text-xs sm:text-[13px] font-semibold text-neutral-100">
            {(["p1", "p2", "p3"] as const).map((pillarKey) => (
              <li
                key={pillarKey}
                className="sm:px-4 flex items-center justify-center"
              >
                {t(`pillars.${pillarKey}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
