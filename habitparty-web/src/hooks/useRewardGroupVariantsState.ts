"use client";

import { useState } from "react";
import type { EditableGroupVariant } from "@/components/reward/form/RewardGroupPackagesEditor";
import {
  COUPON_PACKAGE_OPTIONS,
  MAX_REWARD_PACKAGES_PER_CARD,
  SINGLE_USE_TIER_OPTIONS,
} from "@/constants/reward";
import type {
  RewardCategory,
  RewardGroupContext,
  RewardType,
} from "@/types/reward";
import {
  adjustSuggestedPriceForCategory,
  calculateSuggestedCouponPrice,
} from "@/utils/rewardEconomy";
import {
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

interface UseRewardGroupVariantsStateParams {
  groupToEdit?: (RewardGroupContext & { activeVariantId?: string }) | null;
  type: RewardType;
  category: RewardCategory;
}

export function useRewardGroupVariantsState({
  groupToEdit,
  type,
  category,
}: UseRewardGroupVariantsStateParams) {
  const [groupVariants, setGroupVariants] = useState<EditableGroupVariant[]>(
    [],
  );
  const [deleteRemovedHistory, setDeleteRemovedHistory] = useState(false);

  const handleAddGroupVariant = () => {
    if (groupVariants.length >= MAX_REWARD_PACKAGES_PER_CARD) return;
    const isTimeBasedGroup = toRewardTypeMessageKey(type) === "TimeBased";
    const usedPackages = new Set(
      groupVariants.map((v) => toPackageMessageKey(v.packageLevel)),
    );

    if (isTimeBasedGroup) {
      const candidate =
        COUPON_PACKAGE_OPTIONS.find(
          (opt) =>
            opt.id !== "Nenhum" &&
            !usedPackages.has(toPackageMessageKey(opt.id)),
        ) ?? COUPON_PACKAGE_OPTIONS[2];
      setGroupVariants((prev) => [
        ...prev,
        {
          localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          packageLevel: candidate.id,
          durationMinutes: String(candidate.suggestedMinutes ?? 60),
          price: String(
            calculateSuggestedCouponPrice(
              candidate.suggestedMinutes ?? 60,
              category,
            ),
          ),
          originalSuffix: "",
          originalPackageLevel: candidate.id,
          isOriginallySelected: false,
        },
      ]);
      return;
    }

    const candidateSingle =
      SINGLE_USE_TIER_OPTIONS.find((opt) => !usedPackages.has(opt.id)) ??
      SINGLE_USE_TIER_OPTIONS[0];
    setGroupVariants((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        packageLevel: candidateSingle.packageLevel,
        durationMinutes: "30",
        price: String(
          adjustSuggestedPriceForCategory(
            candidateSingle.suggestedPrice,
            category,
            "SingleUse",
          ),
        ),
        originalSuffix: "",
        originalPackageLevel: candidateSingle.packageLevel,
        isOriginallySelected: false,
      },
    ]);
  };

  const handleUpdateGroupVariant = (
    localKey: string,
    patch: Partial<EditableGroupVariant>,
  ) => {
    setGroupVariants((prev) =>
      prev.map((item) =>
        item.localKey === localKey ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleRemoveGroupVariant = (localKey: string) => {
    setGroupVariants((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.localKey !== localKey);
    });
  };

  const removedGroupVariantsCount = groupToEdit
    ? groupToEdit.variants.filter(
        (orig) => !groupVariants.some((current) => current.id === orig.id),
      ).length
    : 0;

  return {
    groupVariants,
    setGroupVariants,
    removedGroupVariantsCount,
    deleteRemovedHistory,
    setDeleteRemovedHistory,
    handleAddGroupVariant,
    handleUpdateGroupVariant,
    handleRemoveGroupVariant,
  };
}
