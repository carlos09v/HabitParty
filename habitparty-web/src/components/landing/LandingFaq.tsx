import { ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LandingSectionHeader } from "@/components/landing/LandingSectionHeader";
import { LANDING_ANCHORS, LANDING_FAQ_KEYS } from "@/constants/landing";

/**
 * FAQ em layout editorial de 2 colunas no desktop:
 * cabeçalho fixo à esquerda + lista limpa separada por hairlines à direita (sem 8 caixas empilhadas).
 */
export async function LandingFaq() {
  const t = await getTranslations("landing.faq");

  return (
    <section
      id={LANDING_ANCHORS.faq}
      className="landing-section-deferred py-20 md:py-28 relative scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-28">
            <LandingSectionHeader
              align="left"
              title={t("title")}
              subtitle={t("subtitle")}
              className="mb-0 sm:mb-0"
            />
          </div>

          <div className="lg:col-span-8 divide-y divide-neutral-700/70 dark:divide-white/[0.09] border-y border-neutral-700/70 dark:border-white/[0.09]">
            {LANDING_FAQ_KEYS.map((faqKey, idx) => (
              <details
                key={faqKey}
                open={idx === 0}
                className="details-accordion group"
              >
                <summary className="w-full py-5 flex items-center justify-between gap-4 text-left text-neutral-100 hover:text-neutral-50 font-semibold text-[15.5px] sm:text-base transition-colors cursor-pointer list-none [&::-webkit-details-marker]:hidden outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-md">
                  <span>{t(`items.${faqKey}.question`)}</span>
                  <ChevronDown
                    className="w-4 h-4 text-neutral-400 transition-transform duration-200 shrink-0 group-open:rotate-180 group-open:text-primary dark:group-open:text-gold"
                    aria-hidden="true"
                  />
                </summary>
                <div className="editorial-prose pb-5 pr-8 text-sm sm:text-[15px] text-neutral-300 leading-[1.65] max-w-[66ch]">
                  {t(`items.${faqKey}.answer`)}
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
