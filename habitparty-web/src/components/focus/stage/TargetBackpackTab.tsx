"use client";

import { Backpack, Package } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn } from "@/utils";
import {
  getItemRemainingMinutes,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";
import { getRewardIcon } from "@/utils/rewardMapper";

interface TargetBackpackTabProps {
  backpackItems: InventoryItemResponseDTO[];
  currentTargetId?: string;
  isGamified: boolean;
  isTimerIdle?: boolean;
  onSelectBackpackItem?: (item: InventoryItemResponseDTO) => void;
  onConsumeBackpackItem?: (item: InventoryItemResponseDTO) => void;
  onClose: () => void;
}

export function TargetBackpackTab({
  backpackItems,
  currentTargetId,
  isGamified,
  isTimerIdle = false,
  onSelectBackpackItem,
  onConsumeBackpackItem,
  onClose,
}: TargetBackpackTabProps) {
  const t = useTranslations("focus.targetSelector");

  if (backpackItems.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl">
        {isGamified ? t("emptyBackpack") : t("emptyInventory")}
      </div>
    );
  }

  return (
    <>
      {backpackItems.map((item) => {
        const isCurrent = currentTargetId === item.inventoryItemId;
        const isDepleted = isBackpackItemTimeDepleted(item.remainingSeconds);
        const remainingMinutes = getItemRemainingMinutes(item.remainingSeconds);
        const ItemIcon = item.rewardIcon
          ? getRewardIcon(item.rewardIcon, item.rewardType)
          : isGamified
            ? Backpack
            : Package;

        return (
          <div
            key={item.inventoryItemId}
            className={cn(
              "flex items-center justify-between p-2.5 rounded-xl border transition-colors gap-2",
              isCurrent
                ? isGamified
                  ? "bg-amber-500/8 border-amber-500/45 dark:bg-gold/10 dark:border-gold/45"
                  : "bg-sky-500/8 border-sky-600/40 dark:bg-info/10 dark:border-info/45"
                : "bg-card dark:bg-surface/65 border-neutral-700/75 dark:border-white/10 hover:border-primary/40 hover:bg-surface/60",
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="size-8 rounded-lg bg-primary/10 border border-primary/25 text-primary dark:bg-primary/18 dark:border-primary/35 flex items-center justify-center dark:text-primary-light shrink-0">
                <ItemIcon size={16} aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-bold text-neutral-100 truncate">
                  {item.rewardName || t("defaultItemName")}
                </span>
                <span
                  className={cn(
                    "text-tiny font-mono tabular-nums",
                    isDepleted
                      ? "text-success-300 dark:text-emerald-400 font-semibold"
                      : "text-neutral-400",
                  )}
                >
                  {!isDepleted && remainingMinutes > 0
                    ? t("remainingMinutesBalance", {
                        minutes: remainingMinutes,
                      })
                    : t("completedCoupon")}
                </span>
              </div>
            </div>

            {isDepleted ? (
              onConsumeBackpackItem ? (
                <button
                  type="button"
                  onClick={() => {
                    onConsumeBackpackItem(item);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors shrink-0 bg-emerald-500/15 hover:bg-emerald-500/25 text-success-300 dark:text-emerald-300 border border-emerald-500/40 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {t("completeDepletedCoupon")}
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="px-3 py-1 rounded-lg text-xs font-semibold shrink-0 bg-surface text-neutral-400 border border-neutral-700/75 dark:border-white/12 cursor-not-allowed"
                >
                  {t("completedCoupon")}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  if (isCurrent) return;
                  onSelectBackpackItem?.(item);
                  onClose();
                }}
                className={cn(
                  isCurrent
                    ? "px-3 py-1 rounded-lg text-xs font-semibold shrink-0 bg-primary text-on-primary cursor-default"
                    : cn(
                        APP_ACTION_SECONDARY,
                        "px-3 py-1 rounded-lg text-xs shrink-0",
                      ),
                )}
              >
                {isCurrent
                  ? t("selected")
                  : isTimerIdle
                    ? t("selectAction")
                    : t("switchAction")}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
