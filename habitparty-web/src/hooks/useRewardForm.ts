"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  addRewardQueueItemsBatchAction,
  createReward,
  createRewardsBatch,
  saveRewardGroup,
  updateReward,
} from "@/actions/rewardActions";
import type { DraftInitialQueueItem } from "@/components/reward/form/RewardInitialQueueSection";
import {
  COUPON_PACKAGE_OPTIONS,
  DEBT_DEFAULT_UNIT_PRICE,
  MAX_REWARD_PACKAGES_PER_CARD,
  REWARD_MAX_PRICE,
  roundMoneyHalfUp,
} from "@/constants/reward";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { RewardPrefillDraft } from "@/hooks/useRewardCatalogActions";
import { useRewardDebtFormState } from "@/hooks/useRewardDebtFormState";
import { useRewardGroupVariantsState } from "@/hooks/useRewardGroupVariantsState";
import { useRewardMysteryBoxFormState } from "@/hooks/useRewardMysteryBoxFormState";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  PackageLevel,
  Reward,
  RewardCategory,
  RewardGroupContext,
  RewardQueueItemDTO,
  RewardType,
} from "@/types/reward";
import { isNextRedirectError } from "@/utils/authRedirect";
import {
  calculateSuggestedCouponPrice,
  calculateSuggestedSingleUsePrice,
  isValidRewardPriceBounds,
  parseLocalizedPrice,
} from "@/utils/rewardEconomy";
import {
  buildBatchCouponPayloads,
  buildGroupUpdateDto,
  buildSingleRewardFormInput,
  createDefaultLootTuple,
} from "@/utils/rewardFormHelpers";
import {
  areRewardFormSnapshotsEqual,
  buildInitialRewardFormState,
  DEFAULT_BATCH_PACKAGES,
  type RewardFormSnapshot,
  resolvePrefillPackageTitle,
} from "@/utils/rewardFormSnapshot";
import {
  buildRewardGroupIndex,
  findMatchingGroupTierUsageFromIndex,
} from "@/utils/rewardGrouping";
import {
  getMysteryBoxTier,
  mapRewardDtoToReward,
  mapRewardFormToCreatePayload,
  mapRewardFormToUpdatePayload,
  suggestRewardIconFromTitle,
  toCategoryMessageKey,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";
import { getMaxPendingQueueItems } from "@/utils/rewardQueue";
import { soundEffects } from "@/utils/soundEffects";

interface UseRewardFormProps {
  isOpen: boolean;
  rewardToEdit?: Reward | null;
  groupToEdit?: (RewardGroupContext & { activeVariantId?: string }) | null;
  prefillDraft?: RewardPrefillDraft | null;
  existingRewards?: Reward[];
  restrictToDebtOnly?: boolean;
  onSuccess?: (reward: Reward | Reward[]) => void;
  onGroupSuccess?: (sourceIds: string[], savedRewards: Reward[]) => void;
  onClose: () => void;
}

export function useRewardForm({
  isOpen,
  rewardToEdit,
  groupToEdit,
  prefillDraft,
  existingRewards = [],
  restrictToDebtOnly = false,
  onSuccess,
  onGroupSuccess,
  onClose,
}: UseRewardFormProps) {
  const t = useTranslations("rewards.hook");
  const tFormModal = useTranslations("rewards.formModal");
  const tMystery = useTranslations("rewards.mysteryBox");
  const tOptions = useTranslations("rewards.options");
  const locale = useLocale() as AppLocale;
  const isPremium = useUserStore((s) => s.is_Premium);
  const { isGamified } = useExperienceMode();

  const isEditingGroup = Boolean(
    groupToEdit && groupToEdit.variants.length > 1,
  );
  const isEditing = Boolean(rewardToEdit) || isEditingGroup;
  const isEditingDebt = Boolean(
    rewardToEdit &&
      !isEditingGroup &&
      toCategoryMessageKey(rewardToEdit.category) === "DEBT",
  );
  const isHardcoreLocked = Boolean(
    isEditingDebt && rewardToEdit?.hardcoreModeEnabled,
  );

  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("4");
  const [type, setType] = useState<RewardType>("SingleUse");
  const [category, setCategory] = useState<RewardCategory>("Nenhum");
  const [packageLevel, setPackageLevel] = useState<PackageLevel>("Nenhum");
  const [baseDurationMinutes, setBaseDurationMinutes] = useState("30");
  const [selectedIcon, setSelectedIcon] = useState("gamepad");
  const [hasManuallyChangedIcon, setHasManuallyChangedIcon] = useState(false);
  const [hasManuallyEditedPrice, setHasManuallyEditedPrice] = useState(false);
  const [createMultiplePackages, setCreateMultiplePackages] = useState(false);
  const [selectedBatchPackages, setSelectedBatchPackages] = useState<
    PackageLevel[]
  >([...DEFAULT_BATCH_PACKAGES]);
  const [initialQueueItems, setInitialQueueItems] = useState<
    DraftInitialQueueItem[]
  >([]);
  const [initialSnapshot, setInitialSnapshot] =
    useState<RewardFormSnapshot | null>(null);

  const lastRegularCategoryRef = useRef<RewardCategory>("Nenhum");
  const wasSingleUseDebtRef = useRef<boolean>(false);
  const hasManuallyEditedTitleRef = useRef<boolean>(false);

  const defaultBoxTitles = useMemo(
    () =>
      new Set([
        t("defaultMysteryBoxTitle"),
        t("defaultMysteryBoxTitleProductivity"),
        tMystery("tiers.BASIC.name"),
        tMystery("tiers.PREMIUM.name"),
        tMystery("tiers.EPIC.name"),
        tMystery("tiers.LEGENDARY.name"),
        tMystery("tiersProductivity.BASIC.name"),
        tMystery("tiersProductivity.PREMIUM.name"),
        tMystery("tiersProductivity.EPIC.name"),
        tMystery("tiersProductivity.LEGENDARY.name"),
        "Caixa Misteriosa",
        "Mystery Box",
        "Sorteio de Pausa",
        "Break Draw",
        "Caixa Básica",
        "Caixa Premium",
        "Caixa Épica",
        "Caixa Lendária",
        "Basic Box",
        "Premium Box",
        "Epic Box",
        "Legendary Box",
      ]),
    [t, tMystery],
  );

  const isDefaultBoxTitle = useCallback(
    (val: string) => {
      const trimmed = val.trim();
      return !trimmed || defaultBoxTitles.has(trimmed);
    },
    [defaultBoxTitles],
  );

  const {
    groupVariants,
    setGroupVariants,
    removedGroupVariantsCount,
    deleteRemovedHistory,
    setDeleteRemovedHistory,
    handleAddGroupVariant,
    handleUpdateGroupVariant,
    handleRemoveGroupVariant,
  } = useRewardGroupVariantsState({
    groupToEdit,
    type,
    category,
  });

  const {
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
  } = useRewardDebtFormState({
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
  });

  const {
    lootItems,
    setLootItems,
    hasCustomizedLoot,
    setHasCustomizedLoot,
    handleMysteryBoxTierSelect,
    handleLootSlotChange,
    handleApplyLootPreset,
  } = useRewardMysteryBoxFormState({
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
  });

  // Índice O(N) construído uma vez por lista de recompensas → lookup O(1) a cada tecla no título
  const rewardGroupIndex = useMemo(
    () => buildRewardGroupIndex(existingRewards),
    [existingRewards],
  );
  const rewardGroupIndexRef = useRef(rewardGroupIndex);
  useEffect(() => {
    rewardGroupIndexRef.current = rewardGroupIndex;
  }, [rewardGroupIndex]);

  const groupTierUsage = useMemo(
    () =>
      findMatchingGroupTierUsageFromIndex(rewardGroupIndex, {
        title,
        type,
        category,
        excludeRewardId: rewardToEdit?.id,
      }),
    [rewardGroupIndex, title, type, category, rewardToEdit?.id],
  );

  const availableBatchPackageLevels = useMemo(
    () =>
      COUPON_PACKAGE_OPTIONS.filter((opt) => {
        const k = toPackageMessageKey(opt.id);
        return k !== "NONE" && !groupTierUsage.usedPackageKeys.has(k);
      }).map((opt) => opt.id),
    [groupTierUsage.usedPackageKeys],
  );

  const remainingGroupPackageSlots = Math.max(
    0,
    MAX_REWARD_PACKAGES_PER_CARD - groupTierUsage.matchingCount,
  );
  const canCreateMultiplePackages =
    availableBatchPackageLevels.length >= 2 && remainingGroupPackageSlots >= 2;

  useEffect(() => {
    if (!createMultiplePackages) return;
    if (!canCreateMultiplePackages) {
      setCreateMultiplePackages(false);
      return;
    }
    setSelectedBatchPackages((prev) => {
      const valid = prev.filter((pkg) => {
        const k = toPackageMessageKey(pkg);
        return k !== "NONE" && !groupTierUsage.usedPackageKeys.has(k);
      });
      if (valid.length > 0 && valid.length === prev.length) {
        return prev;
      }
      if (valid.length > 0) {
        return valid;
      }
      return availableBatchPackageLevels.slice(
        0,
        Math.min(remainingGroupPackageSlots, 3),
      );
    });
  }, [
    createMultiplePackages,
    canCreateMultiplePackages,
    availableBatchPackageLevels,
    remainingGroupPackageSlots,
    groupTierUsage.usedPackageKeys,
  ]);

  // Hidratação única e síncrona ao abrir/trocar item, capturando o snapshot inicial exato sem hydrationTick
  useEffect(() => {
    if (!isOpen) {
      setInitialSnapshot(null);
      return;
    }

    const hydrated = buildInitialRewardFormState({
      rewardToEdit,
      groupToEdit,
      prefillDraft,
      groupIndex: rewardGroupIndexRef.current,
      locale,
    });
    const { snapshot } = hydrated;

    hasManuallyEditedTitleRef.current = hydrated.hasManuallyEditedTitle;
    lastRegularCategoryRef.current = hydrated.lastRegularCategory;
    wasSingleUseDebtRef.current = hydrated.wasSingleUseDebt;

    setTitle(snapshot.title);
    setDescription(snapshot.description);
    setPrice(snapshot.price);
    setType(snapshot.type);
    setCategory(snapshot.category);
    setPackageLevel(snapshot.packageLevel);
    setBaseDurationMinutes(snapshot.baseDurationMinutes);
    setDebtDurationMinutes(snapshot.debtDurationMinutes);
    setDebtReferenceProfile(snapshot.debtReferenceProfile);
    setIsDebtHardcore(snapshot.isDebtHardcore);
    setSelectedIcon(snapshot.selectedIcon);
    setLootItems(snapshot.lootItems);
    setHasCustomizedLoot(hydrated.hasCustomizedLoot);
    setCreateMultiplePackages(snapshot.createMultiplePackages);
    setSelectedBatchPackages(snapshot.selectedBatchPackages);
    setGroupVariants(snapshot.groupVariants);
    setInitialQueueItems([]);
    setDeleteRemovedHistory(false);
    setHasManuallyChangedIcon(false);
    setHasManuallyEditedPrice(false);
    setInitialSnapshot(snapshot);
  }, [
    isOpen,
    rewardToEdit,
    groupToEdit,
    prefillDraft,
    locale,
    setDebtDurationMinutes,
    setDebtReferenceProfile,
    setIsDebtHardcore,
    setLootItems,
    setHasCustomizedLoot,
    setGroupVariants,
    setDeleteRemovedHistory,
  ]);

  const handleAddInitialQueueItem = (
    itemTitle: string,
    url: string | null,
    trackTime = false,
  ) => {
    const canTrackTime = toRewardTypeMessageKey(type) === "TimeBased";
    const maxItems = getMaxPendingQueueItems(
      useUserStore.getState().is_Premium,
    );
    setInitialQueueItems((prev) => {
      if (prev.length >= maxItems) return prev;
      return [
        ...prev,
        {
          tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: itemTitle,
          url,
          trackTime: canTrackTime && trackTime,
        },
      ];
    });
  };

  const handleRemoveInitialQueueItem = (tempId: string) => {
    setInitialQueueItems((prev) =>
      prev.filter((item) => item.tempId !== tempId),
    );
  };

  const persistInitialQueueItems = async (
    targetRewardId: string,
    drafts: DraftInitialQueueItem[],
  ): Promise<RewardQueueItemDTO[]> => {
    if (!targetRewardId || drafts.length === 0) return [];
    const canTrackTime = toRewardTypeMessageKey(type) === "TimeBased";
    const res = await addRewardQueueItemsBatchAction(
      targetRewardId,
      drafts.map((draft) => ({
        title: draft.title,
        url: draft.url,
        trackTime: canTrackTime && draft.trackTime,
      })),
    );
    if (!res.success || !res.data) {
      toast.warning(
        tFormModal("initialQueuePartialError", {
          failedCount: drafts.length,
        }),
      );
      return [];
    }
    if (res.data.failedCount > 0) {
      toast.warning(
        tFormModal("initialQueuePartialError", {
          failedCount: res.data.failedCount,
        }),
      );
    }
    return res.data.created;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error(t("titleRequired"));
      return;
    }

    if (isEditingGroup && groupToEdit) {
      const built = buildGroupUpdateDto({
        groupToEdit,
        groupVariants,
        title,
        description,
        selectedIcon,
        type,
        category,
        deleteRemovedHistory:
          removedGroupVariantsCount > 0 ? deleteRemovedHistory : false,
        formatPackageLabel: (pkgKey) => tOptions(`packages.${pkgKey}`),
      });
      if (!built.ok) {
        toast.error(t(built.errorKey));
        return;
      }

      startTransition(async () => {
        try {
          const result = await saveRewardGroup(built.dto);
          if (!result.success || !result.data) {
            toast.error(!result.success ? result.error : t("updateError"));
            return;
          }

          const savedRewards = result.data.map(mapRewardDtoToReward);
          toast.success(
            t("groupUpdateSuccess", {
              title: title.trim(),
              count: savedRewards.length,
            }),
          );
          onGroupSuccess?.(built.dto.sourceRewardIds, savedRewards);
          onClose();
        } catch (err) {
          if (isNextRedirectError(err)) return;
          toast.error(t("updateError"));
        }
      });
      return;
    }

    const currentTypeKey = toRewardTypeMessageKey(type);
    const isBatchCouponCreation =
      !isEditing && currentTypeKey === "TimeBased" && createMultiplePackages;

    if (isBatchCouponCreation) {
      const { baseName, payloads } = buildBatchCouponPayloads({
        title,
        description,
        category,
        selectedIcon,
        selectedBatchPackages,
        usedPackageKeys: groupTierUsage.usedPackageKeys,
      });

      if (payloads.length === 0) {
        toast.error(t("batchPackagesRequired"));
        return;
      }
      if (
        groupTierUsage.matchingCount + payloads.length >
        MAX_REWARD_PACKAGES_PER_CARD
      ) {
        toast.error(
          t("groupTooManyPackagesError", {
            max: MAX_REWARD_PACKAGES_PER_CARD,
          }),
        );
        return;
      }

      startTransition(async () => {
        try {
          const result = await createRewardsBatch(payloads);
          if (!result.success) {
            toast.error(result.error || t("createError"));
            return;
          }

          let createdRewards = result.data.created.map(mapRewardDtoToReward);
          const supportsDraftQueue =
            toCategoryMessageKey(category) !== "DEBT" &&
            toRewardTypeMessageKey(type) !== "MysteryBox";
          if (
            supportsDraftQueue &&
            initialQueueItems.length > 0 &&
            createdRewards[0]?.id
          ) {
            const savedQueue = await persistInitialQueueItems(
              createdRewards[0].id,
              initialQueueItems,
            );
            if (savedQueue.length > 0) {
              createdRewards = createdRewards.map((reward) => ({
                ...reward,
                queueItems: savedQueue,
              }));
            }
          }
          if (result.data.partialError) {
            onSuccess?.(createdRewards);
            toast.error(result.data.partialError);
            return;
          }

          soundEffects.playCreateSound();
          toast.success(
            t("batchCreateSuccess", {
              count: createdRewards.length,
              title: baseName,
            }),
          );
          onSuccess?.(createdRewards);
          onClose();
        } catch (err) {
          if (isNextRedirectError(err)) return;
          toast.error(t("createError"));
        }
      });
      return;
    }

    const numericPrice = parseLocalizedPrice(price);
    if (
      Number.isNaN(numericPrice) ||
      numericPrice <= 0 ||
      numericPrice > REWARD_MAX_PRICE
    ) {
      toast.error(t("invalidPrice"));
      return;
    }

    if (!isValidRewardPriceBounds(price, numericPrice, REWARD_MAX_PRICE)) {
      toast.error(t("invalidPriceBounds"));
      return;
    }

    if (
      isHardcoreLocked &&
      lockedMinPrincipal !== null &&
      roundMoneyHalfUp(numericPrice) < lockedMinPrincipal
    ) {
      toast.error(t("hardcorePriceCannotDecrease"));
      return;
    }

    const submittedPkgKey = toPackageMessageKey(packageLevel);
    if (
      submittedPkgKey !== "NONE" &&
      (currentTypeKey === "TimeBased" ||
        (currentTypeKey === "SingleUse" &&
          toCategoryMessageKey(category) !== "DEBT")) &&
      groupTierUsage.usedPackageKeys.has(submittedPkgKey)
    ) {
      toast.error(t("duplicatePackageTierError"));
      return;
    }

    if (currentTypeKey === "MysteryBox" && submittedPkgKey === "NONE") {
      toast.error(
        t(
          isGamified
            ? "mysteryBoxPackageRequired"
            : "mysteryBoxPackageRequiredProductivity",
        ),
      );
      return;
    }

    startTransition(async () => {
      try {
        const formInput = buildSingleRewardFormInput({
          title,
          description,
          numericPrice,
          type,
          category,
          packageLevel,
          baseDurationMinutes,
          debtDurationMinutes,
          debtReferenceProfile,
          hardcoreModeEnabled: isDebtHardcore,
          selectedIcon,
          lootItems,
          locale,
        });

        if (isEditing && rewardToEdit) {
          const payload = mapRewardFormToUpdatePayload(formInput);
          const result = await updateReward(rewardToEdit.id, payload);

          if (!result.success) {
            toast.error(result.error || t("updateError"));
            return;
          }

          const updatedReward: Reward = result.data
            ? mapRewardDtoToReward(result.data)
            : { ...rewardToEdit, ...formInput };

          toast.success(t("updateSuccess"));
          onSuccess?.(updatedReward);
          onClose();
          return;
        }

        const payload = mapRewardFormToCreatePayload(formInput);
        const result = await createReward(payload);

        if (!result.success) {
          toast.error(result.error || t("createError"));
          return;
        }

        let newReward: Reward = result.data
          ? mapRewardDtoToReward(result.data)
          : {
              id: `rew-${Date.now()}`,
              ...formInput,
              description: formInput.description ?? "",
              orderIndex: existingRewards.length,
            };

        const supportsDraftQueue =
          toCategoryMessageKey(category) !== "DEBT" &&
          toRewardTypeMessageKey(type) !== "MysteryBox";
        if (
          supportsDraftQueue &&
          initialQueueItems.length > 0 &&
          result.data?.id
        ) {
          const savedQueue = await persistInitialQueueItems(
            result.data.id,
            initialQueueItems,
          );
          if (savedQueue.length > 0) {
            newReward = { ...newReward, queueItems: savedQueue };
          }
        }

        soundEffects.playCreateSound();
        toast.success(t("createSuccess", { title: formInput.title }), {
          description: t("createSuccessDescription"),
        });
        onSuccess?.(newReward);
        onClose();
      } catch (err) {
        if (isNextRedirectError(err)) return;
        toast.error(isEditing ? t("updateError") : t("createError"));
      }
    });
  };

  const handleTypeChange = (newType: RewardType) => {
    const newTypeKey = toRewardTypeMessageKey(newType);
    const prevTypeKey = toRewardTypeMessageKey(type);

    if ((restrictToDebtOnly || isEditingDebt) && newTypeKey !== "SingleUse") {
      return;
    }
    if (newTypeKey !== "SingleUse" && prevTypeKey === "SingleUse") {
      wasSingleUseDebtRef.current = toCategoryMessageKey(category) === "DEBT";
    }
    setType(newType);
    if (
      newTypeKey !== "SingleUse" &&
      toCategoryMessageKey(category) === "DEBT"
    ) {
      setCategory(lastRegularCategoryRef.current || "Nenhum");
    }
    if (newTypeKey !== "TimeBased") {
      setCreateMultiplePackages(false);
      setInitialQueueItems((prev) =>
        prev.some((item) => item.trackTime)
          ? prev.map((item) =>
              item.trackTime ? { ...item, trackTime: false } : item,
            )
          : prev,
      );
    }
    setHasManuallyEditedPrice(false);

    if (newTypeKey === "MysteryBox") {
      const targetLevel =
        toPackageMessageKey(packageLevel) === "NONE" ? "Básico" : packageLevel;
      const tierObj = getMysteryBoxTier(targetLevel);
      setPackageLevel(targetLevel);
      if (!isEditing || price === "" || price === "0") {
        setPrice(String(tierObj.recommendedPrice));
      }
      if (!hasCustomizedLoot) {
        setLootItems(createDefaultLootTuple(tierObj.id, locale));
      }
      if (!hasManuallyChangedIcon) {
        setSelectedIcon("mystery_box");
      }
      if (isDefaultBoxTitle(title)) {
        const tierKey = tierObj.backendPackageLevel;
        const tierNamespace = isGamified ? "tiers" : "tiersProductivity";
        setTitle(
          targetLevel === "Básico"
            ? t(
                isGamified
                  ? "defaultMysteryBoxTitle"
                  : "defaultMysteryBoxTitleProductivity",
              )
            : tMystery(`${tierNamespace}.${tierKey}.name`),
        );
      }
    } else if (newTypeKey === "SingleUse") {
      if (prevTypeKey === "MysteryBox" && isDefaultBoxTitle(title)) {
        setTitle("");
      }
      if (wasSingleUseDebtRef.current) {
        setCategory("Dívida");
        setPackageLevel("Nenhum");
        if (!isEditing) {
          setDebtReferenceProfile("ENTERTAINMENT");
          setDebtDurationMinutes("30");
          setPrice(String(DEBT_DEFAULT_UNIT_PRICE));
        }
      } else if (!isEditing) {
        setPackageLevel("Nenhum");
        setPrice("4");
      }
      if (!hasManuallyChangedIcon && selectedIcon === "mystery_box") {
        setSelectedIcon("gamepad");
      }
    } else if (newTypeKey === "TimeBased") {
      if (prevTypeKey === "MysteryBox" && isDefaultBoxTitle(title)) {
        setTitle("");
      }
      if (!hasManuallyChangedIcon && selectedIcon === "mystery_box") {
        setSelectedIcon("gamepad");
      }
      if (!isEditing) {
        if (toPackageMessageKey(packageLevel) === "NONE") {
          setPackageLevel("Básico");
          setBaseDurationMinutes("30");
          setPrice(String(calculateSuggestedCouponPrice(30, category)));
        } else {
          const suggested = calculateSuggestedCouponPrice(
            Number(baseDurationMinutes) || 30,
            category,
          );
          setPrice(String(suggested));
        }
      }
    }
  };

  const handleSingleUseTierSelect = (
    tierPackageLevel: PackageLevel,
    suggestedPrice?: number,
  ) => {
    if (toPackageMessageKey(tierPackageLevel) === "NONE") {
      setPackageLevel("Nenhum");
      return;
    }

    const isAlreadySelected =
      toPackageMessageKey(packageLevel) ===
        toPackageMessageKey(tierPackageLevel) &&
      (typeof suggestedPrice !== "number" ||
        parseLocalizedPrice(price) === suggestedPrice);

    if (isAlreadySelected) {
      setPackageLevel("Nenhum");
      return;
    }

    setPackageLevel(tierPackageLevel);
    if (typeof suggestedPrice === "number") {
      setPrice(String(suggestedPrice));
      setHasManuallyEditedPrice(false);
    }
  };

  const toggleBatchPackage = (pkgLevel: PackageLevel) => {
    const key = toPackageMessageKey(pkgLevel);
    setSelectedBatchPackages((prev) => {
      const exists = prev.some((item) => toPackageMessageKey(item) === key);
      if (exists) {
        const availableSelected = prev.filter(
          (item) =>
            !groupTierUsage.usedPackageKeys.has(toPackageMessageKey(item)),
        );
        if (availableSelected.length <= 1) return prev;
        return prev.filter((item) => toPackageMessageKey(item) !== key);
      }
      return [...prev, pkgLevel];
    });
  };

  const handleTitleChange = (newTitle: string) => {
    hasManuallyEditedTitleRef.current = true;
    setTitle(newTitle);
    if (
      !hasManuallyChangedIcon &&
      toRewardTypeMessageKey(type) !== "MysteryBox"
    ) {
      const suggested = suggestRewardIconFromTitle(newTitle, isPremium);
      if (suggested) {
        setSelectedIcon(suggested);
      }
    }
  };

  const handlePriceChange = (newPrice: string) => {
    setPrice(newPrice);
    setHasManuallyEditedPrice(true);
  };

  const applySuggestedPrice = (suggested: number) => {
    setPrice(String(suggested));
    setHasManuallyEditedPrice(false);
  };

  const syncDurationAndPrefillTitle = (newDuration: string) => {
    setBaseDurationMinutes(newDuration);
    if (
      !isEditing &&
      prefillDraft &&
      !hasManuallyEditedTitleRef.current &&
      toRewardTypeMessageKey(type) === "TimeBased"
    ) {
      const parsed = Number.parseInt(newDuration, 10);
      setTitle(
        resolvePrefillPackageTitle(
          prefillDraft.title,
          Number.isFinite(parsed) && parsed >= 5 ? parsed : null,
        ),
      );
    }
  };

  const handleBaseDurationChange = (newDuration: string) => {
    syncDurationAndPrefillTitle(newDuration);
    if (
      toRewardTypeMessageKey(type) === "TimeBased" &&
      !isEditing &&
      !hasManuallyEditedPrice
    ) {
      const parsed = Number.parseInt(newDuration, 10);
      if (Number.isFinite(parsed) && parsed >= 5) {
        setPrice(String(calculateSuggestedCouponPrice(parsed, category)));
      }
    }
  };

  const handleCategoryChange = (nextCategory: RewardCategory) => {
    setCategory(nextCategory);
    const isDebt = toCategoryMessageKey(nextCategory) === "DEBT";
    wasSingleUseDebtRef.current = isDebt;
    if (!isDebt) {
      lastRegularCategoryRef.current = nextCategory;
      if (!isEditing && !hasManuallyEditedPrice) {
        const typeKey = toRewardTypeMessageKey(type);
        if (typeKey === "TimeBased") {
          const parsedDuration = Number.parseInt(baseDurationMinutes, 10) || 30;
          setPrice(
            String(calculateSuggestedCouponPrice(parsedDuration, nextCategory)),
          );
        } else if (typeKey === "SingleUse") {
          const suggestedSingle = calculateSuggestedSingleUsePrice(
            packageLevel,
            nextCategory,
          );
          if (suggestedSingle !== null) {
            setPrice(String(suggestedSingle));
          }
        }
      }
    }
  };

  const handleIconSelect = (iconId: string) => {
    setSelectedIcon(iconId);
    setHasManuallyChangedIcon(true);
  };

  const currentSnapshot = useMemo<RewardFormSnapshot>(
    () => ({
      title,
      description,
      price,
      type,
      category,
      packageLevel,
      baseDurationMinutes,
      debtDurationMinutes,
      debtReferenceProfile,
      isDebtHardcore,
      selectedIcon,
      lootItems,
      createMultiplePackages,
      selectedBatchPackages,
      groupVariants,
    }),
    [
      title,
      description,
      price,
      type,
      category,
      packageLevel,
      baseDurationMinutes,
      debtDurationMinutes,
      debtReferenceProfile,
      isDebtHardcore,
      selectedIcon,
      lootItems,
      createMultiplePackages,
      selectedBatchPackages,
      groupVariants,
    ],
  );

  const hasDraftInitialQueue =
    !isEditing &&
    initialQueueItems.length > 0 &&
    toCategoryMessageKey(category) !== "DEBT" &&
    toRewardTypeMessageKey(type) !== "MysteryBox";

  const isDirty =
    isOpen &&
    (hasDraftInitialQueue ||
      (initialSnapshot !== null &&
        !areRewardFormSnapshotsEqual(initialSnapshot, currentSnapshot)));

  const handleCreateMultiplePackagesChange = (checked: boolean) => {
    if (checked && !canCreateMultiplePackages) {
      return;
    }
    setCreateMultiplePackages(checked);
  };

  return {
    isEditing,
    isEditingGroup,
    isEditingDebt,
    isHardcoreLocked,
    lockedMinPrincipal,
    lockedMinDailyRate,
    isPending,
    isDirty,
    groupTierUsage,
    canCreateMultiplePackages,
    groupVariants,
    removedGroupVariantsCount,
    deleteRemovedHistory,
    setDeleteRemovedHistory,
    handleAddGroupVariant,
    handleUpdateGroupVariant,
    handleRemoveGroupVariant,
    title,
    handleTitleChange,
    description,
    setDescription,
    price,
    handlePriceChange,
    applySuggestedPrice,
    type,
    handleTypeChange,
    category,
    handleCategoryChange,
    handleDebtToggleChange,
    debtReferenceProfile,
    handleDebtReferenceProfileChange,
    debtDurationMinutes,
    handleDebtDurationChange,
    handleSelectDebtTimePreset,
    isDebtHardcore,
    setIsDebtHardcore: handleDebtHardcoreChange,
    packageLevel,
    setPackageLevel,
    handleSingleUseTierSelect,
    handleMysteryBoxTierSelect,
    baseDurationMinutes,
    setBaseDurationMinutes: syncDurationAndPrefillTitle,
    handleBaseDurationChange,
    createMultiplePackages,
    setCreateMultiplePackages: handleCreateMultiplePackagesChange,
    selectedBatchPackages,
    toggleBatchPackage,
    selectedIcon,
    handleIconSelect,
    lootItems,
    handleLootSlotChange,
    handleApplyLootPreset,
    initialQueueItems,
    handleAddInitialQueueItem,
    handleRemoveInitialQueueItem,
    handleSubmit,
  };
}
