import { AudioLines, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { LandingSectionHeader } from "@/components/landing/LandingSectionHeader";
import {
  ConsistencyAreaChart,
  EconomyPulseBars,
} from "@/components/landing/LandingTelemetrySparkline";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { LANDING_ANCHORS, LANDING_FEATURE_CONFIGS } from "@/constants/landing";
import { cn } from "@/utils";

const SECONDARY_ROW_TOP_IDS = ["rewardShop", "partyGuild"] as const;
const SECONDARY_ROW_BOTTOM_IDS = [
  "hardcoreMode",
  "workspaces",
  "soundEffects",
] as const;

type SecondaryFeatureId =
  | (typeof SECONDARY_ROW_TOP_IDS)[number]
  | (typeof SECONDARY_ROW_BOTTOM_IDS)[number];

const ANALYTICS_MINI_VALUES = [42, 58, 50, 74, 68, 86, 92] as const;

/** Paletas reais extraídas de `src/app/styles/themes.css` (5 visíveis + contador `+2`). */
const THEME_SWATCHES = [
  { id: "dark", bg: "#210459", accent: "#7C3AED" },
  { id: "light", bg: "#F5F5F8", accent: "#6D28D9" },
  { id: "dark-knight", bg: "#0B0D12", accent: "#2563EB" },
  { id: "cyberpunk-neon", bg: "#090C18", accent: "#22D3EE" },
  { id: "forest-ranger", bg: "#07140F", accent: "#34D399" },
] as const;

const PARTY_AVATARS = [
  {
    id: "cv",
    initials: "CV",
    tone: "text-primary dark:text-primary-light",
    bg: "color-mix(in srgb, var(--color-primary) 22%, var(--color-card))",
  },
  {
    id: "am",
    initials: "AM",
    tone: "text-gold-ink dark:text-gold",
    bg: "color-mix(in srgb, var(--color-gold) 24%, var(--color-card))",
  },
  {
    id: "lk",
    initials: "LK",
    tone: "text-info",
    bg: "color-mix(in srgb, var(--color-info) 22%, var(--color-card))",
  },
] as const;

/**
 * Micro-snippet visual de 1 linha (HTML/Tailwind puro, ~38px) ancorado na base de
 * cada recurso secundário para dar leitura visual imediata sem poluir a seção.
 */
function FeatureMicroSnippet({
  id,
  t,
}: {
  id: SecondaryFeatureId;
  t: ReturnType<typeof useTranslations<"landing.features">>;
}) {
  const baseStrip =
    "mt-auto rounded-lg border border-neutral-700/55 dark:border-white/[0.07] bg-surface/55 dark:bg-background/45 px-3 py-2 min-h-[38px] flex items-center justify-between gap-2.5 select-none";

  switch (id) {
    case "rewardShop":
      return (
        <div aria-hidden="true" className={baseStrip}>
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-xs font-semibold text-neutral-100">
              {t("showcase.shopSampleTitle")}
            </span>
            <span className="shrink-0 rounded-full bg-primary/12 dark:bg-primary/20 px-2 py-0.5 text-[11px] font-semibold text-primary dark:text-primary-light">
              {t("showcase.shopSampleRarity")}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums text-gold-ink dark:text-gold shrink-0">
            <CoinIcon size={12} variant="coin" />
            <span>{t("showcase.shopSamplePrice")}</span>
          </span>
        </div>
      );

    case "partyGuild":
      return (
        <div aria-hidden="true" className={baseStrip}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center -space-x-1 shrink-0">
              {PARTY_AVATARS.map((avatar) => (
                <span
                  key={avatar.id}
                  style={{ backgroundColor: avatar.bg }}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold leading-none ring-2 ring-surface dark:ring-background",
                    avatar.tone,
                  )}
                >
                  {avatar.initials}
                </span>
              ))}
            </div>
            <span className="truncate text-xs font-medium text-neutral-300">
              {t("showcase.partySampleLabel")}
            </span>
          </div>
          <span className="shrink-0 rounded-md border border-neutral-700/60 dark:border-white/[0.09] bg-card/80 dark:bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums tracking-tight text-neutral-100">
            HP-8492A1
          </span>
        </div>
      );

    case "hardcoreMode":
      return (
        <div aria-hidden="true" className={baseStrip}>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-100 min-w-0">
            <span className="h-2 w-2 rounded-full bg-danger-400 dark:bg-rose-400 shrink-0" />
            <span className="truncate">
              {t("showcase.hardcoreSampleLabel")}
            </span>
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-danger-400 dark:text-rose-400 shrink-0">
            {t("showcase.hardcoreSamplePenalty")}
          </span>
        </div>
      );

    case "workspaces":
      return (
        <div aria-hidden="true" className={baseStrip}>
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/12 dark:bg-primary/20 px-2 py-0.5 text-[11px] font-semibold text-primary dark:text-primary-light min-w-0">
              <span className="truncate">{t("showcase.workspaceParent")}</span>
              <ChevronRight className="w-3 h-3 shrink-0 opacity-70" />
              <span className="truncate">{t("showcase.workspaceChild")}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-neutral-700/60 dark:border-white/[0.08] bg-card/75 dark:bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-200 shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-info shrink-0" />
              <span>{t("showcase.workspaceSecondary")}</span>
            </span>
          </div>
        </div>
      );

    case "soundEffects":
      return (
        <div aria-hidden="true" className={baseStrip}>
          <div className="flex items-center gap-1.5 shrink-0">
            {THEME_SWATCHES.map((swatch) => (
              <span
                key={swatch.id}
                className="h-3.5 w-3.5 rounded-full ring-1 ring-neutral-500/40 dark:ring-white/25"
                style={{
                  background: `linear-gradient(135deg, ${swatch.bg} 50%, ${swatch.accent} 50%)`,
                }}
              />
            ))}
            <span className="font-mono text-[11px] font-medium tabular-nums text-neutral-400 pl-0.5">
              +2
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-300 shrink-0">
            <AudioLines className="w-3.5 h-3.5 text-primary dark:text-primary-light shrink-0" />
            <span>{t("showcase.audioSampleLabel")}</span>
          </span>
        </div>
      );
  }
}

/**
 * Bento Assimétrico Editorial:
 * - Linha 1: 2 módulos protagonistas com mini-UI real (Essencial vs. Aventura + Telemetria 3:1 estilo Ghost)
 * - Linha 2: Retângulo fechado em 2 colunas em cima + 3 colunas embaixo (sem espaço órfão),
 *   com divisórias reais (`divide-y`/`md:divide-x`) calibradas para Light e Dark e micro-snippets na base.
 */
export function LandingFeaturesGrid() {
  const t = useTranslations("landing.features");

  const configById = new Map(
    LANDING_FEATURE_CONFIGS.map((item) => [item.id, item]),
  );
  const topRowFeatures = SECONDARY_ROW_TOP_IDS.flatMap((id) => {
    const item = configById.get(id);
    return item ? [{ ...item, id }] : [];
  });
  const bottomRowFeatures = SECONDARY_ROW_BOTTOM_IDS.flatMap((id) => {
    const item = configById.get(id);
    return item ? [{ ...item, id }] : [];
  });

  return (
    <section
      id={LANDING_ANCHORS.features}
      className="landing-section-deferred py-20 md:py-28 relative scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <LandingSectionHeader
          align="left"
          title={t("title")}
          subtitle={t("subtitle")}
        />

        {/* Linha 1: 2 cards âncora com artefatos reais do produto */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Âncora 1: Modo Essencial vs. Modo Aventura */}
          <article className="rounded-2xl bg-card dark:bg-surface/55 border border-neutral-700/75 dark:border-white/[0.09] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div
              aria-hidden="true"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 select-none"
            >
              <div className="rounded-xl border border-neutral-700/70 dark:border-white/[0.08] bg-surface/65 dark:bg-background/55 p-3.5 space-y-2">
                <span className="text-[11px] font-semibold text-info block">
                  {t("showcase.essentialTag")}
                </span>
                <p className="text-xs font-semibold text-neutral-100 truncate">
                  {t("showcase.essentialSample")}
                </p>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums text-info">
                  <CoinIcon size={12} variant="credit" />
                  <span>{t("showcase.essentialReward")}</span>
                </span>
              </div>

              <div className="rounded-xl border border-amber-500/35 dark:border-gold/25 bg-surface/65 dark:bg-background/55 p-3.5 space-y-2">
                <span className="text-[11px] font-semibold text-gold-ink dark:text-gold block">
                  {t("showcase.adventureTag")}
                </span>
                <p className="text-xs font-semibold text-neutral-100 truncate">
                  {t("showcase.adventureSample")}
                </p>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums text-gold-ink dark:text-gold">
                  <CoinIcon size={12} variant="coin" />
                  <span>{t("showcase.adventureReward")}</span>
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="display-heading text-xl font-bold text-neutral-50 tracking-[-0.02em]">
                {t("items.experienceMode.title")}
              </h3>
              <p className="editorial-prose text-sm text-neutral-300 leading-[1.62]">
                {t("items.experienceMode.description")}
              </p>
            </div>
          </article>

          {/* Âncora 2: Histórico, Gráficos & Retrospectiva (estilo Ghost) */}
          <article className="rounded-2xl bg-card dark:bg-surface/55 border border-neutral-700/75 dark:border-white/[0.09] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="rounded-xl border border-neutral-700/70 dark:border-white/[0.08] bg-surface/65 dark:bg-background/55 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <ConsistencyAreaChart
                values={ANALYTICS_MINI_VALUES}
                highlightIndex={6}
                height={70}
                showGrid={false}
              />
              <EconomyPulseBars
                earnedLabel={t("showcase.earnedLabel")}
                spentLabel={t("showcase.spentLabel")}
                ratioLabel="3:1"
                ariaLabel={t("showcase.pulseAriaLabel")}
              />
            </div>

            <div className="space-y-2">
              <h3 className="display-heading text-xl font-bold text-neutral-50 tracking-[-0.02em]">
                {t("items.analytics.title")}
              </h3>
              <p className="editorial-prose text-sm text-neutral-300 leading-[1.62]">
                {t("items.analytics.description")}
              </p>
            </div>
          </article>
        </div>

        {/* Linha 2: Grade hairline simétrica (2 colunas em cima + 3 embaixo = retângulo fechado sem órfão) */}
        <div className="rounded-2xl overflow-hidden border border-neutral-700/75 dark:border-white/[0.10] bg-card dark:bg-surface/55 divide-y divide-neutral-700/70 dark:divide-white/[0.09]">
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-neutral-700/70 dark:divide-white/[0.09]">
            {topRowFeatures.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className="p-6 sm:p-7 flex flex-col gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <Icon
                        className="w-4 h-4 text-neutral-400 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-bold text-neutral-50 leading-snug tracking-[-0.01em]">
                        {t(`items.${item.id}.title`)}
                      </h3>
                    </div>
                    <p className="editorial-prose text-sm text-neutral-300 leading-[1.62] max-w-[56ch]">
                      {t(`items.${item.id}.description`)}
                    </p>
                  </div>
                  <FeatureMicroSnippet id={item.id} t={t} />
                </article>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-neutral-700/70 dark:divide-white/[0.09]">
            {bottomRowFeatures.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className="p-6 sm:p-7 flex flex-col gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <Icon
                        className="w-4 h-4 text-neutral-400 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-bold text-neutral-50 leading-snug tracking-[-0.01em]">
                        {t(`items.${item.id}.title`)}
                      </h3>
                    </div>
                    <p className="editorial-prose text-sm text-neutral-300 leading-[1.62]">
                      {t(`items.${item.id}.description`)}
                    </p>
                  </div>
                  <FeatureMicroSnippet id={item.id} t={t} />
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
