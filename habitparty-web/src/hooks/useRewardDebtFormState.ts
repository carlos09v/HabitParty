"use client";

import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useMemo,
  useState,
} from "react";
import {
  calculateDebtPriceForMinutes,
  DEBT_DEFAULT_UNIT_PRICE,
  DEBT_MAX_DURATION_MINUTES,
  type DebtReferenceProfile,
  getDebtDailyInterestRate,
  inferDebtReferenceProfile,
  roundMoneyHalfUp,
} from "@/constants/reward";
import type {
  PackageLevel,
  Reward,
  RewardCategory,
  RewardType,
} from "@/types/reward";
import { parseLocalizedPrice } from "@/utils/rewardEconomy";
import {
  toCategoryMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

interface UseRewardDebtFormStateParams {
  rewardToEdit?: Reward | null;
  isEditing: boolean;
  isEditingDebt: boolean;
  isHardcoreLocked: boolean;
  restrictToDebtOnly: boolean;
  type: RewardType;
  category: RewardCategory;
  price: string;
  selectedIcon: string;
  hasManuallyChangedIcon: boolean;
  hasManuallyEditedPrice: boolean;
  lastRegularCategoryRef: MutableRefObject<RewardCategory>;
  wasSingleUseDebtRef: MutableRefObject<boolean>;
  setCategory: Dispatch<SetStateAction<RewardCategory>>;
  setPackageLevel: Dispatch<SetStateAction<PackageLevel>>;
  setSelectedIcon: Dispatch<SetStateAction<string>>;
  setPrice: Dispatch<SetStateAction<string>>;
  setHasManuallyEditedPrice: Dispatch<SetStateAction<boolean>>;
}

export function useRewardDebtFormState({
  rewardToEdit,
  isEditing,
  isEditingDebt,
  isHardcoreLocked,
  restrictToDebtOnly,
  type,
  category,
  price,
  selectedIcon,
  hasManuallyChangedIcon,
  hasManuallyEditedPrice,
  lastRegularCategoryRef,
  wasSingleUseDebtRef,
  setCategory,
  setPackageLevel,
  setSelectedIcon,
  setPrice,
  setHasManuallyEditedPrice,
}: UseRewardDebtFormStateParams) {
  const [debtDurationMinutes, setDebtDurationMinutes] = useState("");
  const [debtReferenceProfile, setDebtReferenceProfile] =
    useState<DebtReferenceProfile>("ENTERTAINMENT");
  const [isDebtHardcore, setIsDebtHardcore] = useState(false);

  const lockedMinPrincipal = useMemo(() => {
    if (!isHardcoreLocked || !rewardToEdit) return null;
    const rawPrincipal =
      typeof rewardToEdit.debtInterest?.principalPrice === "number"
        ? rewardToEdit.debtInterest.principalPrice
        : rewardToEdit.price;
    return roundMoneyHalfUp(Math.max(0, rawPrincipal ?? 0));
  }, [isHardcoreLocked, rewardToEdit]);

  const lockedMinDailyRate = useMemo(() => {
    if (!isHardcoreLocked || !rewardToEdit) return null;
    if (typeof rewardToEdit.debtInterest?.dailyRate === "number") {
      return rewardToEdit.debtInterest.dailyRate;
    }
    const baseProfile =
      rewardToEdit.debtReferenceProfile ??
      inferDebtReferenceProfile(
        rewardToEdit.debtInterest?.principalPrice ?? rewardToEdit.price ?? 0,
        rewardToEdit.baseDurationMinutes,
      );
    return getDebtDailyInterestRate(baseProfile);
  }, [isHardcoreLocked, rewardToEdit]);

  const handleDebtToggleChange = (isDebt: boolean) => {
    if ((restrictToDebtOnly || isEditingDebt) && !isDebt) {
      return;
    }
    wasSingleUseDebtRef.current = isDebt;
    if (isDebt) {
      if (toCategoryMessageKey(category) !== "DEBT") {
        lastRegularCategoryRef.current = category;
      }
      setCategory("Dívida");
      setPackageLevel("Nenhum");
      if (!hasManuallyChangedIcon) {
        setSelectedIcon("receipt");
      }
      if (!isEditing) {
        if (!hasManuallyEditedPrice) {
          setDebtReferenceProfile("ENTERTAINMENT");
          setDebtDurationMinutes("30");
          setPrice(String(DEBT_DEFAULT_UNIT_PRICE));
        } else {
          setDebtDurationMinutes("");
          setDebtReferenceProfile(
            inferDebtReferenceProfile(parseLocalizedPrice(price) || 0),
          );
        }
      }
    } else {
      setCategory(lastRegularCategoryRef.current || "Nenhum");
      setIsDebtHardcore(false);
      if (!hasManuallyChangedIcon && selectedIcon === "receipt") {
        setSelectedIcon("gamepad");
      }
      if (
        !isEditing &&
        !hasManuallyEditedPrice &&
        toRewardTypeMessageKey(type) === "SingleUse"
      ) {
        setPrice("4");
      }
    }
  };

  const handleDebtHardcoreChange = (checked: boolean) => {
    if (isHardcoreLocked && !checked) {
      return;
    }
    setIsDebtHardcore(checked);
  };

  const handleDebtReferenceProfileChange = (
    nextProfile: DebtReferenceProfile,
  ) => {
    if (
      isHardcoreLocked &&
      lockedMinDailyRate !== null &&
      getDebtDailyInterestRate(nextProfile) < lockedMinDailyRate
    ) {
      return;
    }
    const previousProfile = debtReferenceProfile;
    setDebtReferenceProfile(nextProfile);
    if (nextProfile === "SINGLE_USE") {
      return;
    }
    const parsedMinutes = Number.parseInt(debtDurationMinutes, 10);
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      return;
    }
    const clampedMinutes = Math.min(DEBT_MAX_DURATION_MINUTES, parsedMinutes);
    const currentNumericPrice = parseLocalizedPrice(price);
    const matchesPreviousFormula =
      previousProfile !== "SINGLE_USE" &&
      currentNumericPrice ===
        calculateDebtPriceForMinutes(clampedMinutes, previousProfile);
    if (!hasManuallyEditedPrice || matchesPreviousFormula) {
      const nextCalculated = calculateDebtPriceForMinutes(
        clampedMinutes,
        nextProfile,
      );
      const safePrice =
        isHardcoreLocked && lockedMinPrincipal !== null
          ? Math.max(lockedMinPrincipal, nextCalculated)
          : nextCalculated;
      setPrice(String(safePrice));
      setHasManuallyEditedPrice(false);
    }
  };

  const handleDebtDurationChange = (rawValue: string) => {
    setDebtDurationMinutes(rawValue);
    if (debtReferenceProfile === "SINGLE_USE") {
      return;
    }
    if (isEditing && hasManuallyEditedPrice) {
      return;
    }
    const parsedMinutes = Number.parseInt(rawValue, 10);
    if (Number.isFinite(parsedMinutes) && parsedMinutes > 0) {
      const clampedMinutes = Math.min(DEBT_MAX_DURATION_MINUTES, parsedMinutes);
      const calculated = calculateDebtPriceForMinutes(
        clampedMinutes,
        debtReferenceProfile,
      );
      const safePrice =
        isHardcoreLocked && lockedMinPrincipal !== null
          ? Math.max(lockedMinPrincipal, calculated)
          : calculated;
      setPrice(String(safePrice));
      setHasManuallyEditedPrice(false);
    }
  };

  const handleSelectDebtTimePreset = (minutes: number, presetPrice: number) => {
    if (
      isHardcoreLocked &&
      lockedMinPrincipal !== null &&
      presetPrice < lockedMinPrincipal
    ) {
      return;
    }
    setDebtDurationMinutes(String(minutes));
    setPrice(String(presetPrice));
    setHasManuallyEditedPrice(false);
  };

  return {
    debtDurationMinutes,
    setDebtDurationMinutes,
    debtReferenceProfile,
    setDebtReferenceProfile,
    isDebtHardcore,
    setIsDebtHardcore,
    lockedMinPrincipal,
    lockedMinDailyRate,
    handleDebtToggleChange,
    handleDebtHardcoreChange,
    handleDebtReferenceProfileChange,
    handleDebtDurationChange,
    handleSelectDebtTimePreset,
  };
}
