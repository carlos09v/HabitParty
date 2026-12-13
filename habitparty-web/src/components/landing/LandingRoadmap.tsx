import {
  ArrowRight,
  Bug,
  Check,
  ChevronDown,
  Crown,
  Mail,
  PlusCircle,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LandingSectionHeader } from "@/components/landing/LandingSectionHeader";
import {
  LANDING_ANCHORS,
  LANDING_ROADMAP_CONFIGS,
  ROADMAP_STATUS_STYLES,
  SUPPORT_LINKS,
} from "@/constants/landing";
import { getFoundersQuota } from "@/services/paymentService";
import type { FoundersQuotaDTO } from "@/types/payment";
import { cn } from "@/utils";

interface LandingRoadmapProps {
  quota?: FoundersQuotaDTO;
}

export async function LandingRoadmap({
  quota: providedQuota,
}: LandingRoadmapProps = {}) {
  const [quota, t] = await Promise.all([
    providedQuota ? Promise.resolve(providedQuota) : getFoundersQuota(),
    getTranslations("landing.roadmap"),
  ]);

  const completedItems = LANDING_ROADMAP_CONFIGS.filter(
    (item) => item.status === "completed",
  );
  const upcomingItems = LANDING_ROADMAP_CONFIGS.filter(
    (item) => item.status !== "completed",
  );

  return (
    <section
      id={LANDING_ANCHORS.roadmap}
      className="landing-section-deferred py-20 md:py-28 relative scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabeçalho alinhado à esquerda + indicador compacto de Fundadores à direita */}
        <LandingSectionHeader
          align="left"
          title={t("title")}
          subtitle={t("subtitle")}
          rightSlot={
            <a
              href={`#${LANDING_ANCHORS.pricing}`}
              className="group inline-flex items-center gap-2.5 rounded-full border border-amber-500/40 dark:border-gold/35 bg-amber-500/10 dark:bg-gold/10 px-4 py-2 text-xs font-semibold text-gold-ink dark:text-gold transition-colors hover:border-amber-500/70 dark:hover:border-gold/60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {quota.isAvailable
                  ? t("founderBanner.spotsBadge", {
                      remainingSlots: quota.remainingSlots,
                    })
                  : t("founderBanner.soldOutBadge")}
              </span>
              <span className="text-neutral-300 hidden sm:inline">·</span>
              <span className="hidden sm:inline text-neutral-100">
                {quota.isAvailable
                  ? t("founderBanner.cta")
                  : t("founderBanner.soldOutCta")}
              </span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          }
        />

        {/* Bloco Compacto Expansível: Versões Já Entregues (v1.1 – v1.4) */}
        <details className="details-accordion group mb-12 rounded-2xl bg-card dark:bg-surface/45 border border-neutral-700/75 dark:border-white/[0.09] overflow-hidden">
          <summary className="w-full px-5 sm:px-7 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring">
            <div className="space-y-1.5 text-left min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-400">
                  <Check
                    className="w-3.5 h-3.5 stroke-[2.5]"
                    aria-hidden="true"
                  />
                  <span>{t("deliveredGroup.badge")}</span>
                </span>
                <span aria-hidden="true" className="text-neutral-500">
                  ·
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {completedItems.map((item) => (
                    <span
                      key={item.id}
                      className="font-mono text-[11px] font-medium tabular-nums text-neutral-300 px-2 py-0.5 rounded-md bg-surface/80 dark:bg-white/[0.05] border border-neutral-700/60 dark:border-white/[0.08]"
                    >
                      {t(`items.${item.id}.releaseLabel`)}
                    </span>
                  ))}
                </div>
              </div>
              <p className="display-heading text-lg font-bold text-neutral-50">
                {t("deliveredGroup.title")}
              </p>
              <p className="editorial-prose text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-3xl">
                {t("deliveredGroup.subtitle")}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-200 group-hover:text-neutral-50 shrink-0 self-start lg:self-center px-3.5 py-2 rounded-xl bg-surface/80 dark:bg-white/[0.05] border border-neutral-700/70 dark:border-white/10 transition-colors">
              <span>{t("deliveredGroup.toggleLabel")}</span>
              <ChevronDown
                className="w-4 h-4 transition-transform duration-300 group-open:rotate-180 shrink-0"
                aria-hidden="true"
              />
            </div>
          </summary>

          <div className="px-5 sm:px-7 pb-6 pt-4 border-t border-neutral-700/65 dark:border-white/[0.08]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {completedItems.map((item) => {
                const features = t.raw(`items.${item.id}.features`) as string[];
                const extrasKey = `items.${item.id}.extras` as Parameters<
                  typeof t.has
                >[0];
                const extras =
                  item.hasExtras && t.has(extrasKey)
                    ? (t.raw(
                        extrasKey as Parameters<typeof t.raw>[0],
                      ) as string[])
                    : undefined;

                return (
                  <article
                    key={item.id}
                    className="rounded-xl p-5 bg-surface/55 dark:bg-background/45 border border-neutral-700/65 dark:border-white/[0.07] flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-success-400">
                        {t(`items.${item.id}.releaseLabel`)}
                      </span>
                      <span className="text-[11px] font-medium text-neutral-400">
                        {t(`items.${item.id}.statusLabel`)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-neutral-50 leading-snug">
                        {t(`items.${item.id}.title`)}
                      </h3>
                      <p className="editorial-prose text-xs text-neutral-300 mt-1 leading-relaxed">
                        {t(`items.${item.id}.tagline`)}
                      </p>
                    </div>

                    <ul className="space-y-2 pt-3 border-t border-neutral-700/50 dark:border-white/[0.07]">
                      {features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2 text-xs text-neutral-200 leading-snug"
                        >
                          <Check
                            className="w-3.5 h-3.5 text-success-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {extras && extras.length > 0 && (
                      <div className="pt-3 border-t border-neutral-700/40 dark:border-white/[0.06] space-y-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-400">
                          <PlusCircle className="w-3 h-3" aria-hidden="true" />
                          <span>{t("extrasLabel")}</span>
                        </span>
                        {extras.map((extra) => (
                          <p
                            key={extra}
                            className="editorial-prose text-xs text-neutral-300 leading-snug"
                          >
                            {extra}
                          </p>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </details>

        {/* Próximos Capítulos em formato de timeline editorial limpa */}
        <div className="mb-6 flex items-center gap-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400">
            {t("upcomingHeading")}
          </h3>
          <div
            aria-hidden="true"
            className="h-px flex-1 bg-neutral-700/70 dark:bg-white/[0.08]"
          />
        </div>

        <div className="divide-y divide-neutral-700/70 dark:divide-white/[0.08] border-y border-neutral-700/70 dark:border-white/[0.08]">
          {upcomingItems.map((item, idx) => {
            const styles = ROADMAP_STATUS_STYLES[item.status];
            const features = t.raw(`items.${item.id}.features`) as string[];
            const phaseIndex = completedItems.length + idx + 1;

            return (
              <article
                key={item.id}
                className="py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
              >
                {/* Coluna esquerda: Versão, fase e status */}
                <div className="lg:col-span-3 flex flex-row lg:flex-col items-center lg:items-start justify-between lg:justify-start gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-sm font-semibold tabular-nums text-neutral-50">
                      {t(`items.${item.id}.releaseLabel`)}
                    </span>
                    <span className="font-mono text-xs text-neutral-400 tabular-nums">
                      {t("phaseLabel", { index: phaseIndex })}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap",
                      styles.statusBadgeColor,
                    )}
                  >
                    {t(`items.${item.id}.statusLabel`)}
                  </span>
                </div>

                {/* Coluna direita: Título, resumo e entregas */}
                <div className="lg:col-span-9 space-y-5">
                  <div>
                    <h4 className="display-heading text-xl sm:text-2xl font-bold text-neutral-50 tracking-[-0.02em] leading-snug">
                      {t(`items.${item.id}.title`)}
                    </h4>
                    <p className="editorial-prose text-sm text-neutral-300 mt-1.5 leading-[1.6] max-w-[64ch]">
                      {t(`items.${item.id}.tagline`)}
                    </p>
                  </div>

                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check
                          className={cn(
                            "w-4 h-4 shrink-0 mt-0.5",
                            styles.checkColor,
                          )}
                          aria-hidden="true"
                        />
                        <span className="editorial-prose text-[13.5px] text-neutral-200 leading-snug">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>

        {/* Chamada discreta de feedback */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="editorial-prose text-sm text-neutral-300 text-center sm:text-left">
            {t("feedbackPrompt")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <a
              href={SUPPORT_LINKS.githubIssues}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-card hover:bg-surface dark:bg-white/[0.04] dark:hover:bg-white/[0.09] border border-neutral-700/75 dark:border-white/12 text-xs font-semibold text-neutral-200 hover:text-neutral-50 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Bug
                className="w-3.5 h-3.5 text-neutral-400"
                aria-hidden="true"
              />
              <span>{t("reportBugCta")}</span>
            </a>
            <a
              href={SUPPORT_LINKS.contactMailto}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-card hover:bg-surface dark:bg-white/[0.04] dark:hover:bg-white/[0.09] border border-neutral-700/75 dark:border-white/12 text-xs font-semibold text-neutral-200 hover:text-neutral-50 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Mail
                className="w-3.5 h-3.5 text-neutral-400"
                aria-hidden="true"
              />
              <span>
                {t("contactCreatorCta", { email: SUPPORT_LINKS.contactEmail })}
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
