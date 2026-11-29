import { Clock, Info, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { DebtHardcoreModeToggle } from "@/components/reward/form/DebtHardcoreModeToggle";
import { RewardPriceField } from "@/components/reward/form/RewardPriceField";
import { DurationHoursBadge } from "@/components/ui/DurationHoursBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { NumberStepperInput } from "@/components/ui/NumberStepperInput";
import { Switch } from "@/components/ui/Switch";
import {
  DEBT_MAX_DURATION_MINUTES,
  DEBT_REFERENCE_PROFILES,
  DEBT_SINGLE_USE_PRICE_PRESETS,
  DEBT_TIME_PRICE_PRESETS,
  type DebtReferenceProfile,
  getDebtDailyInterestRate,
  previewDebtInterestRule,
  roundMoneyHalfUp,
  SINGLE_USE_NONE_OPTION,
  SINGLE_USE_TIER_OPTIONS,
} from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type {
  DebtInterestResponseDTO,
  PackageLevel,
  PackageMessageKey,
  RewardCategory,
  RewardType,
} from "@/types/reward";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  adjustSuggestedPriceForCategory,
  parseLocalizedPrice,
  type RewardPriceAnalysis,
} from "@/utils/rewardEconomy";
import { toPackageMessageKey } from "@/utils/rewardMapper";

interface RewardSingleUseSectionProps {
  isDebtCategory: boolean;
  isDebtToggleDisabled?: boolean;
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
  onDebtToggleChange: (checked: boolean) => void;
  debtReferenceProfile: DebtReferenceProfile;
  onDebtReferenceProfileChange: (profile: DebtReferenceProfile) => void;
  debtDurationMinutes: string;
  onDebtDurationChange: (value: string) => void;
  onSelectDebtTimePreset: (minutes: number, price: number) => void;
  isDebtHardcore: boolean;
  onDebtHardcoreChange: (checked: boolean) => void;
  existingDebtInterest?: DebtInterestResponseDTO;
}

export function RewardSingleUseSection({
  isDebtCategory,
  isDebtToggleDisabled = false,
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
  onDebtToggleChange,
  debtReferenceProfile,
  onDebtReferenceProfileChange,
  debtDurationMinutes,
  onDebtDurationChange,
  onSelectDebtTimePreset,
  isDebtHardcore,
  onDebtHardcoreChange,
  existingDebtInterest,
}: RewardSingleUseSectionProps) {
  const t = useTranslations("rewards.formModal");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;
  const debtReferenceGroupName = useId();
  const debtDurationInputId = useId();
  const debtDurationHintId = useId();
  const debtDurationHoursHintId = useId();
  const parsedPrice = parseLocalizedPrice(price) || 0;
  const isBelowHardcoreMinPrincipal =
    isHardcoreLocked &&
    lockedMinPrincipal !== null &&
    parsedPrice > 0 &&
    roundMoneyHalfUp(parsedPrice) < lockedMinPrincipal;
  const debtInterestPreview = isDebtCategory
    ? previewDebtInterestRule(
        parsedPrice,
        debtReferenceProfile,
        existingDebtInterest,
      )
    : null;
  const existingAccruedInterest = debtInterestPreview?.accruedInterest ?? 0;
  const parsedDebtDuration = Number.parseInt(debtDurationMinutes, 10);
  const hasValidDebtDuration =
    Number.isFinite(parsedDebtDuration) && parsedDebtDuration > 0;
  const clampedDebtDuration = hasValidDebtDuration
    ? Math.min(DEBT_MAX_DURATION_MINUTES, parsedDebtDuration)
    : 0;

  const debtReferenceHint =
    debtReferenceProfile === "ENTERTAINMENT"
      ? t(
          isGamified
            ? "debtReferenceHints.ENTERTAINMENT"
            : "debtReferenceHints.ENTERTAINMENT_PRODUCTIVITY",
        )
      : debtReferenceProfile === "CONSTRUCTIVE"
        ? t(
            isGamified
              ? "debtReferenceHints.CONSTRUCTIVE"
              : "debtReferenceHints.CONSTRUCTIVE_PRODUCTIVITY",
          )
        : t("debtReferenceHints.SINGLE_USE");

  return (
    <>
      <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-background border border-neutral-700 dark:bg-surface/30 dark:border-white/10">
        {isDebtCategory ? (
          /* Calculadora rápida de referência para Dívida por contexto */
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="text-body-s text-neutral-100 font-medium">
                  {t("debtUnitPricingLabel")}
                </span>
                <InfoTooltip
                  title={t("debtUnitPricingTooltipTitle")}
                  icon={
                    <Info
                      size={13}
                      className="text-rose-700 dark:text-rose-300 shrink-0"
                    />
                  }
                  size={13}
                  align="left"
                  side="top"
                  ariaLabel={t("debtUnitPricingTooltipTitle")}
                >
                  <p className="text-label-g text-neutral-300 leading-relaxed">
                    {isGamified
                      ? t("debtUnitPricingTooltipBody")
                      : t("debtUnitPricingTooltipBodyProductivity")}
                  </p>
                </InfoTooltip>
              </div>
              <span className="text-label-m text-rose-700 dark:text-rose-300">
                {debtReferenceHint}
              </span>
            </div>

            <fieldset
              disabled={isPending}
              className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface/60 border border-neutral-700/80 dark:bg-white/[0.04] dark:border-white/10"
            >
              <legend className="sr-only">
                {t("debtReferenceProfileLegend")}
              </legend>
              {DEBT_REFERENCE_PROFILES.map((profile) => {
                const isSelected = debtReferenceProfile === profile;
                const isProfileRateLocked =
                  isHardcoreLocked &&
                  lockedMinDailyRate !== null &&
                  getDebtDailyInterestRate(profile) < lockedMinDailyRate;
                const isProfileDisabled = isPending || isProfileRateLocked;
                return (
                  <label
                    key={profile}
                    title={
                      isProfileRateLocked
                        ? t("debtInterestPreview.hardcoreRateLockedTitle")
                        : undefined
                    }
                    className={cn(
                      "relative flex items-center justify-center min-h-[34px] pointer-coarse:min-h-[44px] px-2 py-1 rounded-md border text-center text-label-m transition-[color,background-color,border-color,box-shadow] select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-rose-500",
                      isProfileDisabled
                        ? "opacity-45 cursor-not-allowed"
                        : "cursor-pointer",
                      isSelected
                        ? "bg-rose-500/15 border-rose-500/60 text-rose-700 dark:text-rose-200 font-bold shadow-2xs"
                        : "border-transparent text-neutral-400 font-medium hover:text-neutral-200 hover:bg-white/5",
                    )}
                  >
                    <input
                      type="radio"
                      name={debtReferenceGroupName}
                      value={profile}
                      checked={isSelected}
                      disabled={isProfileDisabled}
                      onChange={() => onDebtReferenceProfileChange(profile)}
                      className="sr-only"
                    />
                    <span className="truncate">
                      {t(`debtReferenceProfiles.${profile}`)}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="flex items-center gap-1.5 flex-wrap">
              {debtReferenceProfile === "SINGLE_USE"
                ? DEBT_SINGLE_USE_PRICE_PRESETS.map((preset) => {
                    const isSelected = parsedPrice === preset.price;
                    const isPresetLocked =
                      isHardcoreLocked &&
                      lockedMinPrincipal !== null &&
                      preset.price < lockedMinPrincipal;
                    const isPresetDisabled = isPending || isPresetLocked;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={isPresetDisabled}
                        onClick={() => onApplySuggestedPrice(preset.price)}
                        className={cn(
                          "inline-flex items-center gap-1.5 min-h-[32px] pointer-coarse:min-h-[42px] px-2.5 py-1 rounded-lg border text-label-g font-semibold transition-[color,background-color,border-color,box-shadow,transform] select-none tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500",
                          isSelected
                            ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-200 ring-2 ring-rose-500/25"
                            : "bg-surface/70 border-neutral-600 text-neutral-300 hover:text-neutral-100 hover:border-rose-500/40 dark:bg-white/5 dark:border-white/10",
                          isPresetDisabled
                            ? "opacity-40 cursor-not-allowed"
                            : "cursor-pointer active:scale-95",
                        )}
                      >
                        <span>{tOptions(`singleUseTiers.${preset.id}`)}</span>
                        <span className="opacity-60">•</span>
                        <span>{preset.price}</span>
                      </button>
                    );
                  })
                : DEBT_TIME_PRICE_PRESETS[debtReferenceProfile].map(
                    (preset) => {
                      const isSelected =
                        hasValidDebtDuration &&
                        parsedDebtDuration === preset.minutes &&
                        parsedPrice === preset.price;
                      const isPresetLocked =
                        isHardcoreLocked &&
                        lockedMinPrincipal !== null &&
                        preset.price < lockedMinPrincipal;
                      const isPresetDisabled = isPending || isPresetLocked;

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={isSelected}
                          disabled={isPresetDisabled}
                          onClick={() =>
                            onSelectDebtTimePreset(preset.minutes, preset.price)
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 min-h-[32px] pointer-coarse:min-h-[42px] px-2.5 py-1 rounded-lg border text-label-g font-semibold transition-[color,background-color,border-color,box-shadow,transform] select-none tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500",
                            isSelected
                              ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-200 ring-2 ring-rose-500/25"
                              : "bg-surface/70 border-neutral-600 text-neutral-300 hover:text-neutral-100 hover:border-rose-500/40 dark:bg-white/5 dark:border-white/10",
                            isPresetDisabled
                              ? "opacity-40 cursor-not-allowed"
                              : "cursor-pointer active:scale-95",
                          )}
                        >
                          <span>{formatFocusMinutes(preset.minutes)}</span>
                          <span className="opacity-60">•</span>
                          <span>{preset.price}</span>
                        </button>
                      );
                    },
                  )}
            </div>

            {debtReferenceProfile !== "SINGLE_USE" && (
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor={debtDurationInputId}
                    className="text-body-s text-neutral-100 font-medium"
                  >
                    {t("debtDurationLabel")}
                  </label>
                  <span
                    id={debtDurationHintId}
                    className="text-tiny text-neutral-400"
                  >
                    {t("debtDurationHint")}
                  </span>
                </div>
                <NumberStepperInput
                  id={debtDurationInputId}
                  inputMode="numeric"
                  min={1}
                  max={DEBT_MAX_DURATION_MINUTES}
                  step={1}
                  stepAmount={5}
                  value={debtDurationMinutes}
                  onChange={(e) => onDebtDurationChange(e.target.value)}
                  onBlur={() => {
                    const trimmed = debtDurationMinutes.trim();
                    if (!trimmed) return;
                    const parsed = Number.parseInt(trimmed, 10);
                    if (!Number.isFinite(parsed) || parsed < 1) {
                      onDebtDurationChange("1");
                    } else if (parsed > DEBT_MAX_DURATION_MINUTES) {
                      onDebtDurationChange(String(DEBT_MAX_DURATION_MINUTES));
                    }
                  }}
                  onStep={(delta) => {
                    const base = hasValidDebtDuration ? parsedDebtDuration : 0;
                    const next = Math.min(
                      DEBT_MAX_DURATION_MINUTES,
                      Math.max(1, base + delta),
                    );
                    onDebtDurationChange(String(next));
                  }}
                  decrementDisabled={
                    !hasValidDebtDuration || parsedDebtDuration <= 1
                  }
                  incrementDisabled={
                    hasValidDebtDuration &&
                    parsedDebtDuration >= DEBT_MAX_DURATION_MINUTES
                  }
                  placeholder={t("debtDurationPlaceholder")}
                  compact
                  icon={<Clock size={16} />}
                  aria-describedby={
                    clampedDebtDuration >= 60
                      ? `${debtDurationHintId} ${debtDurationHoursHintId}`
                      : debtDurationHintId
                  }
                  className="font-semibold h-[42px]"
                  disabled={isPending}
                />
                <DurationHoursBadge
                  id={debtDurationHoursHintId}
                  minutes={clampedDebtDuration}
                />
              </div>
            )}
          </div>
        ) : (
          /* Atalhos opcionais de horizonte/raridade ACIMA do preço */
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
                    {t("singleUseTiersTooltipBody")}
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
                      onSingleUseTierSelect(
                        tier.packageLevel,
                        adjustSuggestedPriceForCategory(
                          tier.suggestedPrice,
                          category,
                          "SingleUse",
                        ),
                      );
                    }}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-label-g font-semibold transition-[color,background-color,border-color,box-shadow,transform] select-none",
                      isTierDisabled
                        ? "opacity-40 cursor-not-allowed border-neutral-700 bg-surface/40 text-neutral-500 line-through"
                        : cn(
                            "cursor-pointer active:scale-95",
                            isSelected
                              ? tier.selectedClass
                              : tier.unselectedClass,
                          ),
                    )}
                  >
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full shrink-0",
                        tier.dotColor,
                      )}
                    />
                    <span>{tOptions(`singleUseTiers.${tier.id}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Custo */}
        <div className="pt-2 border-t border-neutral-700/40 dark:border-white/5">
          <RewardPriceField
            label={
              isDebtCategory
                ? t("debtUnitPriceFieldLabel")
                : isGamified
                  ? t("priceLabel")
                  : t("priceLabelProductivity")
            }
            hint={isDebtCategory ? t("debtUnitPriceFieldHint") : undefined}
            value={price}
            onChange={onPriceChange}
            placeholder={t("pricePlaceholder")}
            disabled={isPending}
            hasWarning={!isDebtCategory && hasPriceWarning}
            guidanceType={isDebtCategory ? undefined : type}
            category={isDebtCategory ? undefined : category}
            packageLevel={isDebtCategory ? undefined : packageLevel}
            priceAnalysis={isDebtCategory ? undefined : priceAnalysis}
            onApplySuggestedPrice={
              isDebtCategory ? undefined : onApplySuggestedPrice
            }
          />

          {isBelowHardcoreMinPrincipal && lockedMinPrincipal !== null && (
            <p
              role="alert"
              className="mt-1.5 text-tiny font-semibold text-danger-400 tabular-nums"
            >
              {t(
                isGamified
                  ? "debtInterestPreview.hardcoreMinPrincipalError"
                  : "debtInterestPreview.hardcoreMinPrincipalErrorProductivity",
                {
                  min: formatCoins(lockedMinPrincipal, { locale }),
                },
              )}
            </p>
          )}

          {isDebtCategory && debtInterestPreview && parsedPrice > 0 && (
            <div className="mt-2.5 flex flex-col gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] dark:bg-rose-950/25 px-2.5 py-2 text-tiny">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                  <TrendingUp
                    size={12}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  {isGamified
                    ? t("debtInterestPreview.title")
                    : t("debtInterestPreview.titleProductivity")}
                </span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded font-bold tabular-nums border",
                    debtInterestPreview.isReducedRate
                      ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300",
                  )}
                >
                  {debtInterestPreview.isReducedRate
                    ? t("debtInterestPreview.rateBadgeConstructive", {
                        rate: formatCoins(
                          debtInterestPreview.dailyRatePercent,
                          { locale },
                        ),
                      })
                    : t("debtInterestPreview.rateBadgeStandard", {
                        rate: formatCoins(
                          debtInterestPreview.dailyRatePercent,
                          { locale },
                        ),
                      })}
                </span>
              </div>

              <p className="text-neutral-300 leading-snug tabular-nums">
                {debtInterestPreview.isCapped
                  ? t(
                      isGamified
                        ? "debtInterestPreview.summaryCapped"
                        : "debtInterestPreview.summaryCappedProductivity",
                      {
                        capTotal: formatCoins(debtInterestPreview.maxTotal, {
                          locale,
                        }),
                      },
                    )
                  : isEditingDebt && !debtInterestPreview.inGracePeriod
                    ? t(
                        isGamified
                          ? "debtInterestPreview.summaryAccruing"
                          : "debtInterestPreview.summaryAccruingProductivity",
                        {
                          increment: formatCoins(
                            debtInterestPreview.dailyIncrement,
                            { locale },
                          ),
                          capTotal: formatCoins(debtInterestPreview.maxTotal, {
                            locale,
                          }),
                        },
                      )
                    : t(
                        isGamified
                          ? "debtInterestPreview.summary"
                          : "debtInterestPreview.summaryProductivity",
                        {
                          increment: formatCoins(
                            debtInterestPreview.dailyIncrement,
                            { locale },
                          ),
                          capTotal: formatCoins(debtInterestPreview.maxTotal, {
                            locale,
                          }),
                        },
                      )}
              </p>

              {existingAccruedInterest > 0 && existingDebtInterest && (
                <p className="text-amber-700 dark:text-amber-300 font-medium leading-snug tabular-nums pt-1 border-t border-rose-500/15">
                  {t(
                    isGamified
                      ? "debtInterestPreview.existingAccruedNotice"
                      : "debtInterestPreview.existingAccruedNoticeProductivity",
                    {
                      accrued: formatCoins(existingAccruedInterest, { locale }),
                      effectiveTotal: formatCoins(
                        debtInterestPreview.effectiveTotal,
                        { locale },
                      ),
                    },
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {isDebtCategory && (
        <DebtHardcoreModeToggle
          isHardcore={isDebtHardcore}
          onChange={onDebtHardcoreChange}
          isGamified={isGamified}
          disabled={isPending}
          isLocked={isHardcoreLocked}
        />
      )}

      <div
        className={cn(
          "flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors",
          isDebtCategory
            ? "bg-rose-500/10 border-rose-500/35 dark:bg-rose-500/10 dark:border-rose-400/40"
            : "bg-background border-neutral-700 dark:bg-surface/30 dark:border-white/10",
        )}
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="rewardDebtToggle"
              className={cn(
                "text-body-s font-semibold text-neutral-100 select-none",
                isPending || isDebtToggleDisabled || isEditingDebt
                  ? "cursor-default"
                  : "cursor-pointer",
              )}
            >
              {t("debtToggleLabel")}
            </label>
            <InfoTooltip
              title={t("debtTooltipTitle")}
              icon={
                <Info
                  size={14}
                  className="text-rose-700 dark:text-rose-300 shrink-0"
                />
              }
              size={14}
              align="left"
              side="top"
              ariaLabel={t("debtTooltipAria")}
            >
              <p className="text-neutral-300 leading-relaxed text-label-g">
                {t("debtTooltipBody")}
              </p>
              <ul className="flex flex-col gap-1 py-0.5 text-label-g text-neutral-200">
                <li>
                  •{" "}
                  {isGamified
                    ? t("debtTooltipPointDirect")
                    : t("debtTooltipPointDirectProductivity")}
                </li>
                <li>
                  •{" "}
                  {isGamified
                    ? t("debtTooltipPointExample")
                    : t("debtTooltipPointExampleProductivity")}
                </li>
              </ul>
            </InfoTooltip>
          </div>
          <span className="text-tiny text-neutral-400 leading-snug">
            {isGamified
              ? t("debtToggleSubtitle")
              : t("debtToggleSubtitleProductivity")}
          </span>
          {isDebtCategory && (
            <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 mt-0.5">
              {isEditingDebt
                ? t("debtLockedEditingHint")
                : t("debtCategoryAutoHint")}
            </span>
          )}
        </div>

        <Switch
          id="rewardDebtToggle"
          checked={isDebtCategory}
          onCheckedChange={onDebtToggleChange}
          disabled={isPending || isDebtToggleDisabled || isEditingDebt}
          aria-label={t("debtToggleAria")}
        />
      </div>
    </>
  );
}
