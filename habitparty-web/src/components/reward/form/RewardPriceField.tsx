import { type Ref, useId } from "react";
import { RewardPriceGuidance } from "@/components/reward/RewardPriceGuidance";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { Input } from "@/components/ui/Input";
import type { PackageLevel, RewardCategory, RewardType } from "@/types/reward";
import { cn } from "@/utils";
import type { RewardPriceAnalysis } from "@/utils/rewardEconomy";

export interface RewardPriceFieldProps {
  inputRef?: Ref<HTMLInputElement>;
  label: string;
  hint?: string;
  hintPlacement?: "label" | "below";
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled: boolean;
  hasWarning?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  inputClassName?: string;
  guidanceType?: RewardType;
  category?: RewardCategory;
  packageLevel?: PackageLevel;
  priceAnalysis?: RewardPriceAnalysis;
  onApplySuggestedPrice?: (suggestedPrice: number) => void;
}

export function RewardPriceField({
  inputRef,
  label,
  hint,
  hintPlacement = "label",
  value,
  onChange,
  placeholder,
  disabled,
  hasWarning = false,
  ariaInvalid = false,
  ariaDescribedBy,
  inputClassName,
  guidanceType,
  category,
  packageLevel,
  priceAnalysis,
  onApplySuggestedPrice,
}: RewardPriceFieldProps) {
  const belowHintId = useId();
  const hasBelowHint = Boolean(hint && hintPlacement === "below");
  const resolvedDescribedBy =
    [ariaDescribedBy, hasBelowHint ? belowHintId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2 min-h-5">
        <label
          htmlFor="rewardPrice"
          className="text-body-s text-neutral-100 font-medium truncate"
        >
          {label} <span className="text-gold">*</span>
        </label>
        {hint && hintPlacement === "label" && (
          <span className="text-label-m text-amber-700 dark:text-gold font-medium">
            {hint}
          </span>
        )}
      </div>
      <Input
        ref={inputRef}
        id="rewardPrice"
        type="number"
        step="any"
        min="0.01"
        max={99999}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        compact
        icon={<CoinIcon size={16} withGlow />}
        aria-describedby={resolvedDescribedBy}
        {...(ariaInvalid ? { "aria-invalid": true } : {})}
        className={cn(
          "font-bold h-[42px]",
          hasWarning &&
            "border-amber-500/60 focus:border-amber-500 dark:border-amber-400/50 dark:focus:border-amber-400",
          ariaInvalid &&
            "border-danger-500/90 focus:border-danger-500 dark:border-danger-400 dark:focus:border-danger-400",
          inputClassName,
        )}
        required
        disabled={disabled}
      />
      {hasBelowHint && (
        <span
          id={belowHintId}
          className="text-tiny text-neutral-400 leading-snug"
        >
          {hint}
        </span>
      )}
      {guidanceType && (
        <RewardPriceGuidance
          type={guidanceType}
          category={category}
          price={value}
          packageLevel={packageLevel}
          analysis={priceAnalysis}
          onApplySuggestedPrice={onApplySuggestedPrice}
          disabled={disabled}
        />
      )}
    </div>
  );
}
