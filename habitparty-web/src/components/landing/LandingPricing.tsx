import { Check, Crown, Shield } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LandingSectionHeader } from "@/components/landing/LandingSectionHeader";
import { LANDING_ANCHORS, LANDING_PLAN_CONFIGS } from "@/constants/landing";
import { getFoundersQuota } from "@/services/paymentService";
import type { FoundersQuotaDTO } from "@/types/payment";
import { cn } from "@/utils";

interface LandingPricingProps {
  quota?: FoundersQuotaDTO;
}

/**
 * Seção de Planos desduplicada (sem banner promocional gigante repetindo o card Fundador)
 * e sem sombras neon ou escala saltada.
 */
export async function LandingPricing({
  quota: providedQuota,
}: LandingPricingProps = {}) {
  const [quota, t] = await Promise.all([
    providedQuota ? Promise.resolve(providedQuota) : getFoundersQuota(),
    getTranslations("landing.pricing"),
  ]);
  const founderDiscountBadge = t("founderDiscountBadge");
  const remainingSlots = quota.remainingSlots;
  const isAvailable = quota.isAvailable;

  return (
    <section
      id={LANDING_ANCHORS.pricing}
      className="landing-section-deferred py-20 md:py-28 relative scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <LandingSectionHeader
          align="center"
          title={t("title")}
          subtitle={
            isAvailable
              ? t.rich("subtitle", {
                  remainingSlots,
                  gold: (chunks) => (
                    <span className="text-gold-ink dark:text-gold font-semibold">
                      {chunks}
                    </span>
                  ),
                })
              : t.rich("subtitleSoldOut", {
                  gold: (chunks) => (
                    <span className="text-gold-ink dark:text-gold font-semibold">
                      {chunks}
                    </span>
                  ),
                })
          }
          className="mb-12 sm:mb-14"
        />

        {/* Grid de Planos (3 Colunas equilibradas sem scale artificial) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch max-w-7xl mx-auto">
          {LANDING_PLAN_CONFIGS.map((plan) => {
            const features = t.raw(`plans.${plan.id}.features`) as string[];
            const originalPriceKey =
              `plans.${plan.id}.originalPrice` as Parameters<typeof t.has>[0];
            const originalPrice =
              plan.hasOriginalPrice && t.has(originalPriceKey)
                ? t(originalPriceKey as Parameters<typeof t>[0])
                : undefined;

            const isFounderActive = Boolean(plan.isFounder && isAvailable);
            const isFounderSoldOut = Boolean(plan.isFounder && !isAvailable);
            const isGuardianHighlighted =
              !isAvailable && plan.id === "guardian";

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-colors",
                  isFounderActive
                    ? "bg-card dark:bg-surface/85 border border-amber-500/70 dark:border-gold/55 shadow-card-active dark:shadow-none"
                    : isGuardianHighlighted
                      ? "bg-card dark:bg-surface/80 border border-primary/60 dark:border-primary-light/55 shadow-card-active dark:shadow-none"
                      : "bg-card dark:bg-surface/45 border border-neutral-700/75 dark:border-white/[0.09]",
                )}
              >
                <div>
                  {/* Topo do Card: Nome + selo integrado (zero badge flutuante -top-3.5) */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <h3 className="display-heading text-xl sm:text-[1.35rem] font-bold text-neutral-50 flex items-center gap-2 min-w-0">
                      <span>{t(`plans.${plan.id}.name`)}</span>
                      {plan.isFounder && (
                        <Crown
                          className="w-4 h-4 text-gold-ink dark:text-gold shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </h3>

                    {plan.isFounder ? (
                      <span
                        className={cn(
                          "font-mono text-label-g font-semibold tabular-nums px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0",
                          isAvailable
                            ? "bg-gold text-on-gold"
                            : "bg-surface border border-neutral-700 dark:border-white/15 text-neutral-300",
                        )}
                      >
                        {isAvailable
                          ? t("cardBadges.spotsLeft", { remainingSlots })
                          : t("cardBadges.soldOut")}
                      </span>
                    ) : isGuardianHighlighted ? (
                      <span className="text-label-g font-semibold px-2.5 py-0.5 rounded-full bg-primary text-white whitespace-nowrap shrink-0">
                        {t("cardBadges.mostPopular")}
                      </span>
                    ) : (
                      <span className="text-label-g font-medium px-2.5 py-0.5 rounded-full bg-surface/80 dark:bg-white/[0.06] text-neutral-300 whitespace-nowrap shrink-0">
                        {t(`plans.${plan.id}.badge`)}
                      </span>
                    )}
                  </div>

                  <p className="editorial-prose text-sm text-neutral-300 leading-relaxed mb-6 min-h-[44px]">
                    {t(`plans.${plan.id}.description`)}
                  </p>

                  {/* Bloco de Preço com tabular-nums */}
                  <div className="flex flex-col gap-1 mb-6 pb-6 border-b border-neutral-700/65 dark:border-white/[0.08]">
                    {originalPrice && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm text-neutral-400 line-through font-mono tabular-nums whitespace-nowrap">
                          {originalPrice}
                        </span>
                        <span className="font-mono text-label-g font-semibold text-success-400 whitespace-nowrap">
                          {founderDiscountBadge}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="display-heading text-3xl sm:text-4xl font-bold text-neutral-50 tracking-[-0.03em] tabular-nums whitespace-nowrap shrink-0">
                        {t(`plans.${plan.id}.price`)}
                      </span>
                      <span className="text-xs sm:text-sm text-neutral-400">
                        / {t(`plans.${plan.id}.period`)}
                      </span>
                    </div>
                  </div>

                  {/* Nota de Insígnia Vitalícia (limpa, sem caixa brilhante pesada) */}
                  {plan.isFounder && (
                    <div className="mb-6 p-3.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/30 dark:bg-gold/[0.08] dark:border-gold/25 flex items-start gap-2.5">
                      <Shield
                        className="w-4 h-4 text-gold-ink dark:text-gold shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-left">
                        <span className="text-xs font-bold text-gold-ink dark:text-gold block">
                          {t("lifetimeBadge.title")}
                        </span>
                        <span className="editorial-prose text-xs text-neutral-300 leading-snug block mt-0.5">
                          {t("lifetimeBadge.description")}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Lista de Recursos */}
                  <div className="space-y-3 mb-8">
                    <span className="text-xs font-semibold text-neutral-400 block">
                      {t("includedLabel")}
                    </span>
                    <ul className="space-y-2.5">
                      {features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            aria-hidden="true"
                            className={cn(
                              "w-4 h-4 shrink-0 mt-0.5 stroke-[2.25]",
                              plan.isFounder
                                ? "text-gold-ink dark:text-gold"
                                : plan.id === "guardian"
                                  ? "text-primary dark:text-primary-light"
                                  : "text-success-400",
                            )}
                          />
                          <span className="editorial-prose text-[13.5px] text-neutral-200 leading-snug">
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Botão de Ação */}
                {isFounderSoldOut ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-3.5 px-4 rounded-xl font-semibold text-sm flex items-center justify-center bg-surface/60 text-neutral-400 border border-neutral-700/70 dark:border-white/10 cursor-not-allowed text-center"
                  >
                    <span>{t("plans.founder.ctaSoldOut")}</span>
                  </button>
                ) : (
                  <Link
                    href={plan.ctaLink}
                    className={cn(
                      "w-full py-3.5 px-4 rounded-xl font-bold text-sm sm:text-[15px] flex items-center justify-center gap-2 transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] cursor-pointer text-center outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                      isFounderActive
                        ? "bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold border border-gold-hover/40 dark:border-gold/60"
                        : isGuardianHighlighted
                          ? "bg-primary hover:bg-primary-dark text-white"
                          : "bg-surface hover:bg-surface-hover text-neutral-50 border border-neutral-700/75 dark:bg-white/[0.06] dark:hover:bg-white/[0.11] dark:border-white/12",
                    )}
                  >
                    <span>{t(`plans.${plan.id}.ctaText`)}</span>
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        {/* Faixa de Segurança e Métodos de Pagamento */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-neutral-400 text-center">
          <span className="flex items-center gap-1.5">
            <Shield
              className="w-3.5 h-3.5 text-gold-ink dark:text-gold shrink-0"
              aria-hidden="true"
            />
            <span>{t("securityStrip.stripe")}</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline opacity-40">
            ·
          </span>
          <span>
            {t.rich("securityStrip.methods", {
              card: (chunks) => (
                <strong className="font-semibold text-neutral-200">
                  {chunks}
                </strong>
              ),
              pix: (chunks) => (
                <strong className="font-semibold text-gold-ink dark:text-gold">
                  {chunks}
                </strong>
              ),
            })}
          </span>
          <span aria-hidden="true" className="hidden sm:inline opacity-40">
            ·
          </span>
          <span>{t("securityStrip.cancel")}</span>
        </div>
      </div>
    </section>
  );
}
