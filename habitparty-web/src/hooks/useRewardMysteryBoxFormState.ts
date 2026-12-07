"use client";

import type { useTranslations } from "next-intl";
import { type Dispatch, type SetStateAction, useState } from "react";
import type { AppLocale } from "@/i18n/config";
import type { MysteryBoxLootItem, PackageLevel } from "@/types/reward";
import {
  createDefaultLootTuple,
  type LootTuple,
} from "@/utils/rewardFormHelpers";
import { getMysteryBoxTier, toPackageMessageKey } from "@/utils/rewardMapper";

interface UseRewardMysteryBoxFormStateParams {
  locale: AppLocale;
  isGamified: boolean;
  title: string;
  hasManuallyChangedIcon: boolean;
  isDefaultBoxTitle: (val: string) => boolean;
  tMystery: ReturnType<typeof useTranslations<"rewards.mysteryBox">>;
  setPackageLevel: Dispatch<SetStateAction<PackageLevel>>;
  setPrice: Dispatch<SetStateAction<string>>;
  setHasManuallyEditedPrice: Dispatch<SetStateAction<boolean>>;
  setSelectedIcon: Dispatch<SetStateAction<string>>;
  setTitle: Dispatch<SetStateAction<string>>;
}

export function useRewardMysteryBoxFormState({
  locale,
  isGamified,
  title,
  hasManuallyChangedIcon,
  isDefaultBoxTitle,
  tMystery,
  setPackageLevel,
  setPrice,
  setHasManuallyEditedPrice,
  setSelectedIcon,
  setTitle,
}: UseRewardMysteryBoxFormStateParams) {
  const [lootItems, setLootItems] = useState<LootTuple>(() =>
    createDefaultLootTuple("Básico", locale),
  );
  const [hasCustomizedLoot, setHasCustomizedLoot] = useState(false);

  const handleMysteryBoxTierSelect = (
    tierId: PackageLevel,
    recommendedPrice: number,
    tierName?: string,
  ) => {
    setPackageLevel(tierId);
    setPrice(String(recommendedPrice));
    setHasManuallyEditedPrice(false);
    if (!hasManuallyChangedIcon) {
      setSelectedIcon("mystery_box");
    }
    const tierObj = getMysteryBoxTier(tierId);
    if (!hasCustomizedLoot) {
      setLootItems(createDefaultLootTuple(tierObj.id, locale));
    } else {
      setLootItems((prev) => [
        {
          ...prev[0],
          minutes:
            prev[0].minutes && prev[0].minutes > 0
              ? Math.min(prev[0].minutes, tierObj.slotMaxMinutes[0])
              : null,
        },
        {
          ...prev[1],
          minutes:
            prev[1].minutes && prev[1].minutes > 0
              ? Math.min(prev[1].minutes, tierObj.slotMaxMinutes[1])
              : null,
        },
        {
          ...prev[2],
          minutes:
            prev[2].minutes && prev[2].minutes > 0
              ? Math.min(prev[2].minutes, tierObj.slotMaxMinutes[2])
              : null,
        },
      ]);
    }
    if (isDefaultBoxTitle(title)) {
      const key = toPackageMessageKey(tierId);
      const tierNamespace = isGamified ? "tiers" : "tiersProductivity";
      const fallbackTierName =
        key !== "NONE"
          ? tMystery(`${tierNamespace}.${key}.name`)
          : `Caixa ${tierId}`;
      setTitle(tierName || fallbackTierName);
    }
  };

  const handleLootSlotChange = (
    index: 0 | 1 | 2,
    updated: MysteryBoxLootItem,
  ) => {
    setHasCustomizedLoot(true);
    setLootItems((prev) => {
      const next: LootTuple = [{ ...prev[0] }, { ...prev[1] }, { ...prev[2] }];
      next[index] = updated;
      return next;
    });
  };

  const handleApplyLootPreset = (
    presetItems: readonly MysteryBoxLootItem[],
  ) => {
    setHasCustomizedLoot(true);
    setLootItems([
      { ...presetItems[0] },
      { ...presetItems[1] },
      { ...presetItems[2] },
    ]);
  };

  return {
    lootItems,
    setLootItems,
    hasCustomizedLoot,
    setHasCustomizedLoot,
    handleMysteryBoxTierSelect,
    handleLootSlotChange,
    handleApplyLootPreset,
  };
}
