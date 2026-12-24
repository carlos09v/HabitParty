import { Award } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties, Ref } from "react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { MYSTERY_BOX_ARTIFACT_DROP_CHANCE } from "@/constants/mysteryBox";
import { getMysteryBadgeTextClass } from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type { MysteryBoxLootItem, MysteryBoxTier } from "@/types/reward";
import { cn, formatCoins } from "@/utils";
import { formatCreditsLeisureEquivalence } from "@/utils/rewardEconomy";
import { getRewardIcon } from "@/utils/rewardMapper";

interface MysteryBoxTierPopoverProps {
  id?: string;
  tier: MysteryBoxTier;
  isGamified?: boolean;
  customPrice?: number;
  showPriceFooter?: boolean;
  customLootItems?: MysteryBoxLootItem[];
  popoverRef?: Ref<HTMLElement>;
  style?: CSSProperties;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function MysteryBoxTierPopover({
  id,
  tier,
  isGamified = true,
  customPrice,
  showPriceFooter = true,
  customLootItems,
  popoverRef,
  style,
  onMouseEnter,
  onMouseLeave,
}: MysteryBoxTierPopoverProps) {
  const t = useTranslations("rewards.tierPopover");
  const tMystery = useTranslations("rewards.mysteryBox");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;

  const TierIcon = tier.icon;
  const displayPrice =
    customPrice !== undefined ? customPrice : tier.recommendedPrice;
  const isArtifactDropEligible =
    customPrice === undefined || customPrice >= tier.recommendedPrice;
  const tierKey = tier.backendPackageLevel;
  const tierNamespace = isGamified ? "tiers" : "tiersProductivity";
  const tierName = tMystery(`${tierNamespace}.${tierKey}.name`);
  const tierConcept = tMystery(`${tierNamespace}.${tierKey}.concept`);
  const tierBadge = tOptions(`packages.${tierKey}`);
  const hasCustomLoot = Boolean(
    customLootItems && customLootItems.length === 3,
  );

  return (
    <aside
      id={id}
      ref={popoverRef}
      style={style}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      aria-label={t("detailsAria", { name: tierName })}
      className="w-64 sm:w-72 max-w-[calc(100vw-24px)] max-h-[80dvh] overflow-y-auto overscroll-contain custom-scrollbar animate-in fade-in zoom-in-95 duration-150 motion-reduce:animate-none pointer-events-auto"
    >
      <div className="rounded-xl bg-popover border border-neutral-700 dark:border-white/20 p-3.5 shadow-popover-dark flex flex-col gap-2.5 text-neutral-100">
        {/* Header do Popover */}
        <div className="flex items-center justify-between border-b border-neutral-700 dark:border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "size-6 rounded-md flex items-center justify-center border",
                tier.borderClass,
                tier.bgClass,
              )}
            >
              <TierIcon size={14} className={tier.textClass} />
            </div>
            <span className="text-body-s font-bold text-neutral-100">
              {tierName}
            </span>
          </div>
          <span
            className={cn(
              "text-tiny font-bold px-1.5 py-0.5 rounded border leading-none",
              tier.badgeClass,
            )}
          >
            {tierBadge}
          </span>
        </div>

        {/* Proposta da Caixa */}
        <p className="text-label-g text-neutral-300 leading-snug">
          {tierConcept}
        </p>

        {/* Tabela de Chances / Probabilidades */}
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-tiny text-neutral-400 font-semibold">
            <span>
              {isGamified ? t("rngHeader") : t("rngHeaderProductivity")}
            </span>
            <span>
              {isGamified
                ? t("dropPercentHeader")
                : t("dropPercentHeaderProductivity")}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {tier.dropRates.map((drop, index) => {
              const dropIndex = String(index) as "0" | "1" | "2";
              const customSlot = hasCustomLoot
                ? customLootItems?.[index]
                : undefined;
              const CustomSlotIcon = customSlot
                ? getRewardIcon(customSlot.icon, "SingleUse")
                : null;
              const dropLabel = customSlot?.name
                ? customSlot.name
                : tMystery(
                    `${tierNamespace}.${tierKey}.drops.${dropIndex}.label`,
                  );
              const dropDescription = customSlot
                ? customSlot.minutes && customSlot.minutes > 0
                  ? t("customTimePrize", { minutes: customSlot.minutes })
                  : t("customSingleUsePrize")
                : tMystery(
                    `${tierNamespace}.${tierKey}.drops.${dropIndex}.description`,
                  );

              return (
                <div
                  key={`${drop.label}-${index}`}
                  className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-surface/60 dark:bg-white/4 border border-neutral-700/75 dark:border-white/10"
                >
                  <div className="flex items-center justify-between text-tiny font-bold gap-1.5">
                    <span className="text-neutral-200 truncate pr-1 inline-flex items-center gap-1 min-w-0">
                      {CustomSlotIcon && (
                        <CustomSlotIcon
                          size={11}
                          className="text-gold-ink dark:text-gold shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{dropLabel}</span>
                    </span>
                    <span
                      className={cn(
                        "font-mono font-semibold tabular-nums shrink-0",
                        getMysteryBadgeTextClass(drop.badgeVariant),
                      )}
                    >
                      {drop.percentage}%
                    </span>
                  </div>
                  <span className="text-tiny text-neutral-400 leading-tight">
                    {dropDescription}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Chance bônus de Artefato / Marco Colecionável (espelha MysteryBoxArtifactDropTable.java) */}
          <div
            className={cn(
              "flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-tiny",
              isArtifactDropEligible
                ? "bg-amber-500/10 dark:bg-gold/10 border-amber-500/30 dark:border-gold/25"
                : "bg-surface/50 dark:bg-white/[0.03] border-neutral-700/75 dark:border-white/10 opacity-75",
            )}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-semibold min-w-0",
                isArtifactDropEligible
                  ? "text-gold-ink dark:text-gold"
                  : "text-neutral-400",
              )}
            >
              <Award size={11} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isGamified
                  ? t("bonusArtifactLabel")
                  : t("bonusArtifactLabelProductivity")}
              </span>
            </span>
            {isArtifactDropEligible ? (
              <span className="font-mono font-semibold text-gold-ink dark:text-gold tabular-nums shrink-0">
                +{MYSTERY_BOX_ARTIFACT_DROP_CHANCE[tierKey] ?? 5}%
              </span>
            ) : (
              <span className="text-tiny font-medium text-neutral-400 shrink-0">
                {t(
                  isGamified
                    ? "bonusArtifactInactiveLabel"
                    : "bonusArtifactInactiveLabelProductivity",
                  { minPrice: tier.recommendedPrice },
                )}
              </span>
            )}
          </div>
        </div>

        {/* Rodapé do Popover: Custo Econômico Recomendado ou Preço Atual (omitido em itens já adquiridos na Mochila) */}
        {showPriceFooter && (
          <div className="flex items-center justify-between pt-1.5 border-t border-neutral-700 dark:border-white/10 text-tiny gap-2">
            <span className="text-neutral-400">
              {customPrice !== undefined
                ? isGamified
                  ? t("priceInCoins")
                  : t("priceInCredits")
                : t("balancedPrice")}
            </span>
            <span className="font-mono font-semibold text-gold-ink dark:text-gold flex items-center gap-1 tabular-nums">
              <CoinIcon size={12} withGlow={false} />
              <span>
                {formatCoins(displayPrice, { locale })}{" "}
                {isGamified ? t("coinsUnit") : t("creditsUnit")}
              </span>
              {!isGamified && displayPrice > 0 && (
                <span className="text-tiny font-normal text-neutral-400">
                  ({formatCreditsLeisureEquivalence(displayPrice)})
                </span>
              )}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
