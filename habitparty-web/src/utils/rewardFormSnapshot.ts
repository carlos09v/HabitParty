import type { EditableGroupVariant } from "@/components/reward/form/RewardGroupPackagesEditor";
import {
  COUPON_PACKAGE_OPTIONS,
  DEBT_DEFAULT_UNIT_PRICE,
  type DebtReferenceProfile,
  inferDebtReferenceProfile,
} from "@/constants/reward";
import type { RewardPrefillDraft } from "@/hooks/useRewardCatalogActions";
import type { AppLocale } from "@/i18n/config";
import type {
  PackageLevel,
  Reward,
  RewardCategory,
  RewardGroupContext,
  RewardType,
} from "@/types/reward";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  calculateSuggestedCouponPrice,
  calculateSuggestedSingleUsePrice,
  resolveSuggestedPackagePrice,
} from "@/utils/rewardEconomy";
import {
  buildPrefillPackageTitle,
  createDefaultLootTuple,
  type LootTuple,
  MAX_REWARD_TITLE_LENGTH,
} from "@/utils/rewardFormHelpers";
import {
  extractRewardGroupBaseTitle,
  extractRewardVariantSuffix,
  findMatchingGroupTierUsageFromIndex,
  type RewardGroupIndex,
} from "@/utils/rewardGrouping";
import {
  getMysteryBoxTier,
  toCategoryMessageKey,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";

export const DEFAULT_BATCH_PACKAGES: readonly PackageLevel[] = [
  "Básico",
  "Premium",
  "Épico",
];

export interface RewardFormSnapshot {
  title: string;
  description: string;
  price: string;
  type: RewardType;
  category: RewardCategory;
  packageLevel: PackageLevel;
  baseDurationMinutes: string;
  debtDurationMinutes: string;
  debtReferenceProfile: DebtReferenceProfile;
  isDebtHardcore: boolean;
  selectedIcon: string;
  lootItems: LootTuple;
  createMultiplePackages: boolean;
  selectedBatchPackages: PackageLevel[];
  groupVariants: EditableGroupVariant[];
}

export interface RewardFormHydrationResult {
  snapshot: RewardFormSnapshot;
  hasManuallyEditedTitle: boolean;
  lastRegularCategory: RewardCategory;
  wasSingleUseDebt: boolean;
  hasCustomizedLoot: boolean;
}

export function resolvePrefillPackageTitle(
  baseTitle: string,
  durationMinutes?: number | null,
): string {
  const cleanBase = baseTitle.trim().replace(/\s+/g, " ");
  if (!cleanBase) return "";
  if (!durationMinutes || durationMinutes <= 0) {
    return buildPrefillPackageTitle(cleanBase, durationMinutes);
  }
  const suffix = ` (${formatFocusMinutes(durationMinutes)})`;
  if (cleanBase.toLowerCase().endsWith(suffix.toLowerCase())) {
    return cleanBase.slice(0, MAX_REWARD_TITLE_LENGTH).trim();
  }
  return buildPrefillPackageTitle(cleanBase, durationMinutes);
}

function areLootTuplesEqual(a: LootTuple, b: LootTuple): boolean {
  for (let i = 0; i < 3; i++) {
    const slotA = a[i];
    const slotB = b[i];
    if (
      slotA.name !== slotB.name ||
      slotA.icon !== slotB.icon ||
      slotA.minutes !== slotB.minutes ||
      slotA.category !== slotB.category ||
      slotA.description !== slotB.description
    ) {
      return false;
    }
  }
  return true;
}

function areGroupVariantsEqual(
  a: EditableGroupVariant[],
  b: EditableGroupVariant[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const itemA = a[i];
    const itemB = b[i];
    if (
      itemA.localKey !== itemB.localKey ||
      itemA.id !== itemB.id ||
      itemA.packageLevel !== itemB.packageLevel ||
      itemA.durationMinutes !== itemB.durationMinutes ||
      itemA.price !== itemB.price ||
      itemA.originalSuffix !== itemB.originalSuffix
    ) {
      return false;
    }
  }
  return true;
}

export function areRewardFormSnapshotsEqual(
  a: RewardFormSnapshot,
  b: RewardFormSnapshot,
): boolean {
  if (
    a.title !== b.title ||
    a.description !== b.description ||
    a.price !== b.price ||
    a.type !== b.type ||
    a.category !== b.category ||
    a.packageLevel !== b.packageLevel ||
    a.baseDurationMinutes !== b.baseDurationMinutes ||
    a.debtDurationMinutes !== b.debtDurationMinutes ||
    a.debtReferenceProfile !== b.debtReferenceProfile ||
    a.isDebtHardcore !== b.isDebtHardcore ||
    a.selectedIcon !== b.selectedIcon ||
    a.createMultiplePackages !== b.createMultiplePackages ||
    a.selectedBatchPackages.length !== b.selectedBatchPackages.length
  ) {
    return false;
  }
  for (let i = 0; i < a.selectedBatchPackages.length; i++) {
    if (a.selectedBatchPackages[i] !== b.selectedBatchPackages[i]) {
      return false;
    }
  }
  return (
    areLootTuplesEqual(a.lootItems, b.lootItems) &&
    areGroupVariantsEqual(a.groupVariants, b.groupVariants)
  );
}

/**
 * Calcula de forma pura e síncrona o estado inicial completo do formulário de recompensa
 * (incluindo ajuste automático de pacote disponível em pré-preenchimentos),
 * eliminando cascades de `useEffect` e `hydrationTick` na captura de `initialSnapshot`.
 */
export function buildInitialRewardFormState(params: {
  rewardToEdit?: Reward | null;
  groupToEdit?: (RewardGroupContext & { activeVariantId?: string }) | null;
  prefillDraft?: RewardPrefillDraft | null;
  groupIndex: RewardGroupIndex;
  locale: AppLocale;
}): RewardFormHydrationResult {
  const { rewardToEdit, groupToEdit, prefillDraft, groupIndex, locale } =
    params;

  if (groupToEdit && groupToEdit.variants.length > 1) {
    const primary =
      groupToEdit.variants.find((v) => v.id === groupToEdit.activeVariantId) ??
      groupToEdit.variants[0];
    const firstNonEmptyDesc =
      groupToEdit.variants.find((v) => v.description?.trim())?.description ??
      "";
    const resolvedType = (primary.type as RewardType) || "TimeBased";
    const initialCat = (primary.category as RewardCategory) || "Nenhum";
    const initialIsDebt = toCategoryMessageKey(initialCat) === "DEBT";
    const safeCat: RewardCategory = initialIsDebt ? "Nenhum" : initialCat;

    return {
      hasManuallyEditedTitle: true,
      lastRegularCategory: safeCat,
      wasSingleUseDebt: false,
      hasCustomizedLoot: false,
      snapshot: {
        title:
          groupToEdit.displayTitle ||
          extractRewardGroupBaseTitle(primary.title),
        description: firstNonEmptyDesc,
        price: primary.price !== undefined ? String(primary.price) : "8",
        type: resolvedType,
        category: safeCat,
        packageLevel: (primary.packageLevel as PackageLevel) || "Nenhum",
        baseDurationMinutes:
          primary.baseDurationMinutes !== undefined
            ? String(primary.baseDurationMinutes)
            : "30",
        debtDurationMinutes: "",
        debtReferenceProfile: "ENTERTAINMENT",
        isDebtHardcore: false,
        selectedIcon: primary.icon || "gamepad",
        lootItems: createDefaultLootTuple("Básico", locale),
        createMultiplePackages: false,
        selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
        groupVariants: groupToEdit.variants.map((variant) => {
          const pkg = (variant.packageLevel as PackageLevel) || "Nenhum";
          return {
            localKey: variant.id,
            id: variant.id,
            packageLevel: pkg,
            durationMinutes: String(variant.baseDurationMinutes ?? 30),
            price: String(variant.price ?? 8),
            originalSuffix: extractRewardVariantSuffix(variant.title),
            originalPackageLevel: pkg,
            isOriginallySelected: variant.id === groupToEdit.activeVariantId,
          };
        }),
      },
    };
  }

  if (rewardToEdit) {
    const initialCat = (rewardToEdit.category as RewardCategory) || "Nenhum";
    const initialIsDebt = toCategoryMessageKey(initialCat) === "DEBT";
    const editablePrice =
      initialIsDebt &&
      typeof rewardToEdit.debtInterest?.principalPrice === "number"
        ? rewardToEdit.debtInterest.principalPrice
        : rewardToEdit.price;
    const resolvedInitialType =
      (rewardToEdit.type as RewardType) || "SingleUse";
    const resolvedInitialTypeKey = toRewardTypeMessageKey(resolvedInitialType);
    const initialPkg: PackageLevel = initialIsDebt
      ? "Nenhum"
      : (rewardToEdit.packageLevel as PackageLevel) || "Nenhum";
    const initialDebtDuration =
      initialIsDebt && rewardToEdit.baseDurationMinutes
        ? String(rewardToEdit.baseDurationMinutes)
        : "";
    const initialDebtProfile: DebtReferenceProfile = initialIsDebt
      ? (rewardToEdit.debtReferenceProfile ??
        inferDebtReferenceProfile(
          editablePrice ?? 0,
          rewardToEdit.baseDurationMinutes,
        ))
      : "ENTERTAINMENT";
    const tierObj = getMysteryBoxTier(initialPkg);
    const hasCustomLoot = Boolean(
      rewardToEdit.lootItems && rewardToEdit.lootItems.length === 3,
    );
    const lootItems: LootTuple =
      hasCustomLoot && rewardToEdit.lootItems
        ? [
            { ...rewardToEdit.lootItems[0] },
            { ...rewardToEdit.lootItems[1] },
            { ...rewardToEdit.lootItems[2] },
          ]
        : createDefaultLootTuple(tierObj.id, locale);

    return {
      hasManuallyEditedTitle: true,
      lastRegularCategory: initialIsDebt ? "Nenhum" : initialCat,
      wasSingleUseDebt: resolvedInitialTypeKey === "SingleUse" && initialIsDebt,
      hasCustomizedLoot: hasCustomLoot,
      snapshot: {
        title: rewardToEdit.title || "",
        description: rewardToEdit.description || "",
        price: editablePrice !== undefined ? String(editablePrice) : "4",
        type: resolvedInitialType,
        category: initialCat,
        packageLevel: initialPkg,
        baseDurationMinutes:
          rewardToEdit.baseDurationMinutes !== undefined
            ? String(rewardToEdit.baseDurationMinutes)
            : "30",
        debtDurationMinutes: initialDebtDuration,
        debtReferenceProfile: initialDebtProfile,
        isDebtHardcore: initialIsDebt
          ? Boolean(rewardToEdit.hardcoreModeEnabled)
          : false,
        selectedIcon:
          rewardToEdit.icon ||
          (resolvedInitialTypeKey === "MysteryBox" ? "mystery_box" : "gamepad"),
        lootItems,
        createMultiplePackages: false,
        selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
        groupVariants: [],
      },
    };
  }

  if (prefillDraft) {
    const draftCat = prefillDraft.category || "Nenhum";
    const draftIsDebt = toCategoryMessageKey(draftCat) === "DEBT";
    const draftTypeKey = toRewardTypeMessageKey(prefillDraft.type);

    if (draftIsDebt && draftTypeKey === "SingleUse") {
      return {
        hasManuallyEditedTitle: false,
        lastRegularCategory: "Nenhum",
        wasSingleUseDebt: true,
        hasCustomizedLoot: false,
        snapshot: {
          title: prefillDraft.title,
          description: prefillDraft.description || "",
          price: String(prefillDraft.price ?? DEBT_DEFAULT_UNIT_PRICE),
          type: "SingleUse",
          category: "Dívida",
          packageLevel: "Nenhum",
          baseDurationMinutes: "30",
          debtDurationMinutes: prefillDraft.baseDurationMinutes
            ? String(prefillDraft.baseDurationMinutes)
            : "30",
          debtReferenceProfile: "ENTERTAINMENT",
          isDebtHardcore: false,
          selectedIcon: prefillDraft.icon || "receipt",
          lootItems: createDefaultLootTuple("Básico", locale),
          createMultiplePackages: false,
          selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
          groupVariants: [],
        },
      };
    }

    if (draftTypeKey === "MysteryBox") {
      const draftTier = getMysteryBoxTier(
        prefillDraft.suggestedPackageLevel || "Básico",
      );
      const safeCat: RewardCategory = draftIsDebt ? "Sorte" : draftCat;
      const hasDraftLoot = Boolean(
        prefillDraft.lootItems && prefillDraft.lootItems.length === 3,
      );
      const draftLootItems: LootTuple =
        hasDraftLoot && prefillDraft.lootItems
          ? [
              { ...prefillDraft.lootItems[0] },
              { ...prefillDraft.lootItems[1] },
              { ...prefillDraft.lootItems[2] },
            ]
          : createDefaultLootTuple(draftTier.id, locale);
      return {
        hasManuallyEditedTitle: false,
        lastRegularCategory: safeCat,
        wasSingleUseDebt: false,
        hasCustomizedLoot: hasDraftLoot,
        snapshot: {
          title: prefillDraft.title,
          description: prefillDraft.description || "",
          price: String(prefillDraft.price ?? draftTier.recommendedPrice),
          type: "MysteryBox",
          category: safeCat,
          packageLevel: draftTier.id,
          baseDurationMinutes: "30",
          debtDurationMinutes: "",
          debtReferenceProfile: "ENTERTAINMENT",
          isDebtHardcore: false,
          selectedIcon: prefillDraft.icon || "mystery_box",
          lootItems: draftLootItems,
          createMultiplePackages: false,
          selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
          groupVariants: [],
        },
      };
    }

    if (draftTypeKey === "SingleUse") {
      const safeCat: RewardCategory = draftIsDebt ? "Nenhum" : draftCat;
      let resolvedPkg: PackageLevel =
        prefillDraft.suggestedPackageLevel || "Nenhum";
      const usage = findMatchingGroupTierUsageFromIndex(groupIndex, {
        title: prefillDraft.title,
        type: "SingleUse",
        category: safeCat,
      });
      const pkgKey = toPackageMessageKey(resolvedPkg);
      if (pkgKey !== "NONE" && usage.usedPackageKeys.has(pkgKey)) {
        resolvedPkg = "Nenhum";
      }
      const suggestedSinglePrice =
        prefillDraft.price ??
        calculateSuggestedSingleUsePrice(resolvedPkg, safeCat) ??
        4;

      return {
        hasManuallyEditedTitle: false,
        lastRegularCategory: safeCat,
        wasSingleUseDebt: false,
        hasCustomizedLoot: false,
        snapshot: {
          title: prefillDraft.title,
          description: prefillDraft.description || "",
          price: String(suggestedSinglePrice),
          type: "SingleUse",
          category: safeCat,
          packageLevel: resolvedPkg,
          baseDurationMinutes: "30",
          debtDurationMinutes: "",
          debtReferenceProfile: "ENTERTAINMENT",
          isDebtHardcore: false,
          selectedIcon: prefillDraft.icon || "gamepad",
          lootItems: createDefaultLootTuple("Básico", locale),
          createMultiplePackages: false,
          selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
          groupVariants: [],
        },
      };
    }

    // TimeBased draft
    const safeDraftCat: RewardCategory = draftIsDebt ? "Nenhum" : draftCat;
    const draftPkg =
      COUPON_PACKAGE_OPTIONS.find(
        (opt) => opt.id === (prefillDraft.suggestedPackageLevel || "Premium"),
      ) ?? COUPON_PACKAGE_OPTIONS[2];
    let resolvedDuration =
      prefillDraft.baseDurationMinutes ?? draftPkg.suggestedMinutes ?? 60;
    let resolvedPkg: PackageLevel = draftPkg.id;
    let resolvedTitle = resolvePrefillPackageTitle(
      prefillDraft.title,
      resolvedDuration,
    );
    let resolvedPrice =
      prefillDraft.price ??
      calculateSuggestedCouponPrice(resolvedDuration, safeDraftCat);

    const usage = findMatchingGroupTierUsageFromIndex(groupIndex, {
      title: resolvedTitle,
      type: "TimeBased",
      category: safeDraftCat,
    });
    const draftPkgKey = toPackageMessageKey(resolvedPkg);
    if (draftPkgKey !== "NONE" && usage.usedPackageKeys.has(draftPkgKey)) {
      const nextAvailable = COUPON_PACKAGE_OPTIONS.find((opt) => {
        const k = toPackageMessageKey(opt.id);
        return k !== "NONE" && !usage.usedPackageKeys.has(k);
      });
      if (nextAvailable) {
        resolvedPkg = nextAvailable.id;
        if (nextAvailable.suggestedMinutes) {
          resolvedDuration = nextAvailable.suggestedMinutes;
          resolvedTitle = resolvePrefillPackageTitle(
            prefillDraft.title,
            nextAvailable.suggestedMinutes,
          );
        }
        if (
          nextAvailable.suggestedMinutes ||
          typeof nextAvailable.suggestedPrice === "number"
        ) {
          resolvedPrice = resolveSuggestedPackagePrice(
            nextAvailable,
            safeDraftCat,
          );
        }
      } else {
        resolvedPkg = "Nenhum";
      }
    }

    return {
      hasManuallyEditedTitle: false,
      lastRegularCategory: safeDraftCat,
      wasSingleUseDebt: false,
      hasCustomizedLoot: false,
      snapshot: {
        title: resolvedTitle,
        description: prefillDraft.description || "",
        price: String(resolvedPrice),
        type: "TimeBased",
        category: safeDraftCat,
        packageLevel: resolvedPkg,
        baseDurationMinutes: String(resolvedDuration),
        debtDurationMinutes: "",
        debtReferenceProfile: "ENTERTAINMENT",
        isDebtHardcore: false,
        selectedIcon: prefillDraft.icon || "gamepad",
        lootItems: createDefaultLootTuple("Básico", locale),
        createMultiplePackages: false,
        selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
        groupVariants: [],
      },
    };
  }

  return {
    hasManuallyEditedTitle: false,
    lastRegularCategory: "Nenhum",
    wasSingleUseDebt: false,
    hasCustomizedLoot: false,
    snapshot: {
      title: "",
      description: "",
      price: "4",
      type: "SingleUse",
      category: "Nenhum",
      packageLevel: "Nenhum",
      baseDurationMinutes: "30",
      debtDurationMinutes: "",
      debtReferenceProfile: "ENTERTAINMENT",
      isDebtHardcore: false,
      selectedIcon: "gamepad",
      lootItems: createDefaultLootTuple("Básico", locale),
      createMultiplePackages: false,
      selectedBatchPackages: [...DEFAULT_BATCH_PACKAGES],
      groupVariants: [],
    },
  };
}
