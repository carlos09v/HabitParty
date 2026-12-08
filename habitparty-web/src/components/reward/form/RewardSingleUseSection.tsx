import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { RewardDebtFormSection } from "@/components/reward/form/RewardDebtFormSection";
import { RewardPriceField } from "@/components/reward/form/RewardPriceField";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import {
  type DebtReferenceProfile,
  SINGLE_USE_NONE_OPTION,
  SINGLE_USE_TIER_OPTIONS,
} from "@/constants/reward";
import type {
  DebtInterestResponseDTO,
  PackageLevel,
  PackageMessageKey,
  RewardCategory,
  RewardType,
} from "@/types/reward";
import { cn } from "@/utils";
import {
  adjustSuggestedPriceForCategory,
  type RewardPriceAnalysis,
} from "@/utils/rewardEconomy";
import { toPackageMessageKey } from "@/utils/rewardMapper";

interface RewardSingleUseSectionProps {
  isDebtCategory: boolean;
  isEditingDebt?: boolean;
  isHardcoreLocked?: boolean;
  lockedMinPrincipal?: number | null;
  lockedMinDailyRate?: number | null;
  category: RewardCategory;
  isGamified: boolean;
  isPending: boolean;
  type: RewardType;
  packageLevel: PackageLevel;
  usedPackageKeys?: Set<PackageMessageKey>;
  price: string;
  onPriceChange: (value: string) => void;
  hasPriceWarning: boolean;
  priceAnalysis: RewardPriceAnalysis;
  onApplySuggestedPrice: (price: number) => void;
  onSingleUseTierSelect: (
    tierLevel: PackageLevel,
    suggestedPrice?: number,
  ) => void;
  debtReferenceProfile: DebtReferenceProfile;
  onDebtReferenceProfileChange: (profile: DebtReferenceProfile) => void;
  debtDurationMinutes: string;
  onDebtDurationChange: (value: string) => void;
  onSelectDebtTimePreset: (minutes: number, price: number) => void;
  existingDebtInterest?: DebtInterestResponseDTO;
}

export function RewardSingleUseSection({
  isDebtCategory,
  isEditingDebt = false,
  isHardcoreLocked = false,
  lockedMinPrincipal = null,
  lockedMinDailyRate = null,
  category,
  isGamified,
  isPending,
  type,
  packageLevel,
  usedPackageKeys,
  price,
  onPriceChange,
  hasPriceWarning,
  priceAnalysis,
  onApplySuggestedPrice,
  onSingleUseTierSelect,
  debtReferenceProfile,
  onDebtReferenceProfileChange,
  debtDurationMinutes,
  onDebtDurationChange,
  onSelectDebtTimePreset,
  existingDebtInterest,
}: RewardSingleUseSectionProps) {
  const t = useTranslations("rewards.formModal");
  const tOptions = useTranslations("rewards.options");

  if (isDebtCategory) {
    return (
      <RewardDebtFormSection
        isEditingDebt={isEditingDebt}
        isHardcoreLocked={isHardcoreLocked}
        lockedMinPrincipal={lockedMinPrincipal}
        lockedMinDailyRate={lockedMinDailyRate}
        isGamified={isGamified}
        isPending={isPending}
        price={price}
        onPriceChange={onPriceChange}
        onApplySuggestedPrice={onApplySuggestedPrice}
        debtReferenceProfile={debtReferenceProfile}
        onDebtReferenceProfileChange={onDebtReferenceProfileChange}
        debtDurationMinutes={debtDurationMinutes}
        onDebtDurationChange={onDebtDurationChange}
        onSelectDebtTimePreset={onSelectDebtTimePreset}
        existingDebtInterest={existingDebtInterest}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-background border border-neutral-700 dark:bg-surface/30 dark:border-white/10">
      {/* Atalhos opcionais de horizonte/raridade ACIMA do preço */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-body-s text-neutral-100 font-medium">
              {t("singleUseTiersLabel")}
            </span>
            <InfoTooltip
              title={t("singleUseTiersTooltipTitle")}
              icon={<Info size={13} className="text-gold shrink-0" />}
              size={13}
              align="left"
              side="top"
              ariaLabel={t("singleUseTiersTooltipTitle")}
            >
              <p className="text-label-g text-neutral-300 leading-relaxed">
                {isGamified
                  ? t("singleUseTiersTooltipBody")
                  : t("singleUseTiersTooltipBodyProductivity")}
              </p>
            </InfoTooltip>
          </div>
          <span className="text-label-m text-neutral-400">
            {t("singleUseTiersHint")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            aria-pressed={toPackageMessageKey(packageLevel) === "NONE"}
            disabled={isPending}
            onClick={() => onSingleUseTierSelect("Nenhum")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-label-g font-semibold transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer select-none active:scale-95",
              toPackageMessageKey(packageLevel) === "NONE"
                ? SINGLE_USE_NONE_OPTION.selectedClass
                : SINGLE_USE_NONE_OPTION.unselectedClass,
              isPending && "opacity-50 cursor-not-allowed",
            )}
          >
            <span>{tOptions("singleUseTiers.NONE")}</span>
          </button>

          {SINGLE_USE_TIER_OPTIONS.map((tier) => {
            const isTierUsedInCard = Boolean(usedPackageKeys?.has(tier.id));
            const isSelected =
              !isTierUsedInCard &&
              toPackageMessageKey(packageLevel) === tier.id;
            const isTierDisabled = isPending || isTierUsedInCard;
            const adjustedPrice = adjustSuggestedPriceForCategory(
              tier.suggestedPrice,
              category,
              "SingleUse",
            );

            return (
              <button
                key={tier.id}
                type="button"
                aria-pressed={isSelected}
                disabled={isTierDisabled}
                title={
                  isTierUsedInCard ? t("tierAlreadyUsedInCard") : undefined
                }
                onClick={() => {
                  if (isTierUsedInCard) return;
                  onSingleUseTierSelect(tier.packageLevel, adjustedPrice);
                }}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-label-g font-semibold transition-[color,background-color,border-color,box-shadow,transform] select-none tabular-nums",
                  isTierDisabled
                    ? "opacity-70 cursor-not-allowed border-neutral-600 dark:border-white/15 bg-surface/70 dark:bg-surface/40 text-neutral-400 line-through"
                    : cn(
                        "cursor-pointer active:scale-95",
                        isSelected ? tier.selectedClass : tier.unselectedClass,
                      ),
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    tier.dotColor,
                  )}
                />
                <span>
                  {tOptions(`singleUseTiers.${tier.id}`)} ({adjustedPrice})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custo em Moedas / Créditos */}
      <div className="pt-2 border-t border-neutral-700/40 dark:border-white/5">
        <RewardPriceField
          label={isGamified ? t("priceLabel") : t("priceLabelProductivity")}
          hintPlacement="label"
          value={price}
          onChange={onPriceChange}
          placeholder={t("pricePlaceholder")}
          disabled={isPending}
          hasWarning={hasPriceWarning}
          guidanceType={type}
          category={category}
          packageLevel={packageLevel}
          priceAnalysis={priceAnalysis}
          onApplySuggestedPrice={onApplySuggestedPrice}
        />
      </div>
    </div>
  );
}
