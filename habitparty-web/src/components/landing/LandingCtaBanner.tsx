import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export function LandingCtaBanner() {
  const t = useTranslations("landing.ctaBanner");

  return (
    <section className="landing-section-deferred py-16 md:py-24 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[28px] px-6 py-12 sm:px-12 sm:py-16 md:py-20 text-center bg-card dark:bg-surface/65 border border-neutral-700/75 dark:border-white/[0.1]">
          <div className="max-w-2xl mx-auto">
            <h2 className="display-heading text-[1.95rem] sm:text-[2.5rem] md:text-[2.85rem] font-bold text-neutral-50 tracking-[-0.03em] leading-[1.08] mb-5">
              {t("title")}
            </h2>

            <p className="editorial-prose text-[15.5px] sm:text-[17px] text-neutral-300 mb-8 leading-[1.6] max-w-[52ch] mx-auto">
              {t("subtitle")}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href="/signUp"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold font-bold text-[15px] border border-gold-hover/40 dark:border-gold/60 transition-[background-color,transform] duration-150 active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <span>{t("primaryCta")}</span>
                <ArrowRight
                  className="w-4 h-4 text-on-gold transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/signIn"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-surface/80 hover:bg-surface-hover text-neutral-100 hover:text-neutral-50 font-semibold text-[15px] border border-neutral-700/75 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/12 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {t("secondaryCta")}
              </Link>
            </div>
            <p className="mt-4 text-xs text-neutral-400">{t("ctaHint")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
