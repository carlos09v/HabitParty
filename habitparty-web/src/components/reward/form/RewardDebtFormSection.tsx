import { Clock, Info, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { RewardPriceField } from "@/components/reward/form/RewardPriceField";
import { DurationHoursBadge } from "@/components/ui/DurationHoursBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { NumberStepperInput } from "@/components/ui/NumberStepperInput";
import {
  DEBT_MAX_DURATION_MINUTES,
  DEBT_REFERENCE_PROFILES,
  DEBT_SINGLE_USE_PRICE_PRESETS,
  DEBT_TIME_PRICE_PRESETS,
  type DebtReferenceProfile,
  getDebtDailyInterestRate,
  previewDebtInterestRule,
  roundMoneyHalfUp,
} from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type { DebtInterestResponseDTO } from "@/types/reward";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { parseLocalizedPrice } from "@/utils/rewardEconomy";

export interface RewardDebtFormSectionProps {
  isEditingDebt?: boolean;
  isHardcoreLocked?: boolean;
  lockedMinPrincipal?: number | null;
  lockedMinDailyRate?: number | null;
  isGamified: boolean;
  isPending: boolean;
  price: string;
  onPriceChange: (value: string) => void;
  onApplySuggestedPrice: (price: number) => void;
  debtReferenceProfile: DebtReferenceProfile;
  onDebtReferenceProfileChange: (profile: DebtReferenceProfile) => void;
  debtDurationMinutes: string;
  onDebtDurationChange: (value: string) => void;
  onSelectDebtTimePreset: (minutes: number, price: number) => void;
  existingDebtInterest?: DebtInterestResponseDTO;
}

export function RewardDebtFormSection({
  isEditingDebt = false,
  isHardcoreLocked = false,
  lockedMinPrincipal = null,
  lockedMinDailyRate = null,
  isGamified,
  isPending,
  price,
  onPriceChange,
  onApplySuggestedPrice,
  debtReferenceProfile,
  onDebtReferenceProfileChange,
  debtDurationMinutes,
  onDebtDurationChange,
  onSelectDebtTimePreset,
  existingDebtInterest,
}: RewardDebtFormSectionProps) {
  const t = useTranslations("rewards.formModal");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;
  const debtReferenceGroupName = useId();
  const debtDurationInputId = useId();
  const debtDurationHintId = useId();
  const debtDurationHoursHintId = useId();
  const hardcoreMinErrorId = useId();

  const parsedPrice = parseLocalizedPrice(price) || 0;
  const isBelowHardcoreMinPrincipal =
    isHardcoreLocked &&
    lockedMinPrincipal !== null &&
    parsedPrice > 0 &&
    roundMoneyHalfUp(parsedPrice) < lockedMinPrincipal;
  const debtInterestPreview = previewDebtInterestRule(
    parsedPrice,
    debtReferenceProfile,
    existingDebtInterest,
  );
  const existingAccruedInterest = debtInterestPreview.accruedInterest;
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

  const showSideBySideDebtDuration = debtReferenceProfile !== "SINGLE_USE";

  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-background border border-neutral-700 dark:bg-surface/30 dark:border-white/10">
      {/* Calculadora rápida de referência para Dívida por contexto */}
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
          <legend className="sr-only">{t("debtReferenceProfileLegend")}</legend>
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
                    ? t(
                        isGamified
                          ? "debtInterestPreview.hardcoreRateLockedTitle"
                          : "debtInterestPreview.hardcoreRateLockedTitleProductivity",
                      )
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
            : DEBT_TIME_PRICE_PRESETS[debtReferenceProfile].map((preset) => {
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
              })}
        </div>
      </div>

      {/* Duração (quando Dívida baseada em tempo) + Valor da Dívida */}
      <div className="pt-2 border-t border-neutral-700/40 dark:border-white/5">
        <div
          className={cn(
            showSideBySideDebtDuration &&
              "grid grid-cols-1 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-2.5 items-start",
          )}
        >
          {showSideBySideDebtDuration && (
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 min-h-5">
                <label
                  htmlFor={debtDurationInputId}
                  className="text-body-s text-neutral-100 font-medium truncate"
                >
                  {t("debtDurationLabel")}
                </label>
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
                className="font-semibold h-[42px] pl-10 pr-16"
                disabled={isPending}
              />
              <DurationHoursBadge
                id={debtDurationHoursHintId}
                minutes={clampedDebtDuration}
              />
              <span
                id={debtDurationHintId}
                className="text-tiny text-neutral-400 leading-snug"
              >
                {t("debtDurationHint")}
              </span>
            </div>
          )}

          <RewardPriceField
            label={t("debtUnitPriceFieldLabel")}
            hint={t("debtUnitPriceFieldHint")}
            hintPlacement="below"
            value={price}
            onChange={onPriceChange}
            placeholder={t("pricePlaceholder")}
            disabled={isPending}
            hasWarning={false}
            ariaInvalid={isBelowHardcoreMinPrincipal}
            ariaDescribedBy={
              isBelowHardcoreMinPrincipal ? hardcoreMinErrorId : undefined
            }
            inputClassName={
              showSideBySideDebtDuration ? "pl-10 pr-3" : undefined
            }
          />
        </div>

        {isBelowHardcoreMinPrincipal && lockedMinPrincipal !== null && (
          <p
            id={hardcoreMinErrorId}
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

        {parsedPrice > 0 && (
          <div className="mt-2.5 flex flex-col gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] dark:bg-rose-950/25 px-2.5 py-2 text-tiny">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                <TrendingUp size={12} className="shrink-0" aria-hidden="true" />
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
                      rate: formatCoins(debtInterestPreview.dailyRatePercent, {
                        locale,
                      }),
                    })
                  : t("debtInterestPreview.rateBadgeStandard", {
                      rate: formatCoins(debtInterestPreview.dailyRatePercent, {
                        locale,
                      }),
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
  );
}
