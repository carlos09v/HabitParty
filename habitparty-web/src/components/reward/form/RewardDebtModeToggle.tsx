"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/utils";

interface RewardDebtModeToggleProps {
  isDebtCategory: boolean;
  isEditingDebt?: boolean;
  isDisabled?: boolean;
  isDebtLimitReached?: boolean;
  isGamified: boolean;
  isPending: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * Toggle para registrar ou sinalizar uma recompensa de Uso Único como Dívida
 * com quitação direta (sem passar pela Mochila/Inventário).
 */
export function RewardDebtModeToggle({
  isDebtCategory,
  isEditingDebt = false,
  isDisabled = false,
  isDebtLimitReached = false,
  isGamified,
  isPending,
  onChange,
}: RewardDebtModeToggleProps) {
  const t = useTranslations("rewards.formModal");
  const isBlockedByLimit = !isDebtCategory && isDebtLimitReached;
  const isSwitchLocked =
    isPending || isDisabled || isEditingDebt || isBlockedByLimit;

  return (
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
              isSwitchLocked ? "cursor-default" : "cursor-pointer",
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
        {isDebtCategory ? (
          <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 mt-0.5 leading-snug">
            {isEditingDebt
              ? t("debtLockedEditingHint")
              : t("debtCategoryAutoHint")}
          </span>
        ) : isBlockedByLimit ? (
          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 mt-0.5 leading-snug">
            {t("debtLimitReachedHint")}
          </span>
        ) : null}
      </div>

      <Switch
        id="rewardDebtToggle"
        checked={isDebtCategory}
        onCheckedChange={onChange}
        disabled={isSwitchLocked}
        aria-label={t("debtToggleAria")}
      />
    </div>
  );
}
