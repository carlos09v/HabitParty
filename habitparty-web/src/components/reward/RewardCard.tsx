import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { GamifiedItemCard } from "@/components/ui/GamifiedItemCard";
import { ItemRow } from "@/components/ui/ItemRow";
import type { RewardCardProps, RewardGroupContext } from "@/types/reward";
import { isDebtReward } from "@/utils/rewardGrouping";

function useRewardItemPresentation({
  reward,
  groupId,
  displayTitle,
  variants,
  fullGroupContext,
  activeVariantId,
  canAfford = true,
  currentCoins,
  ownedQuantity,
  isGamified = true,
  isDeleteChecking = false,
  isRedeeming = false,
  isReorderDisabled,
  isStoreLocked = false,
  storeLockReason,
  hasGoalVariant = false,
  onSelectVariant,
  onBuy,
  onPayPartial,
  onEdit,
  onContextMenu,
  onOpenQueue,
  onSetGoal,
  onClearGoal,
}: RewardCardProps) {
  const t = useTranslations("rewards.container");

  const isDebt = isDebtReward(reward);
  const effectivePrice = reward.price;
  const effectiveCanAfford =
    typeof currentCoins === "number"
      ? currentCoins >= effectivePrice
      : canAfford;
  const canPayPartial =
    isDebt &&
    Boolean(onPayPartial) &&
    typeof currentCoins === "number" &&
    currentCoins >= 0.01;
  const usePartialAsPrimary = isDebt && !effectiveCanAfford && canPayPartial;
  const showSecondaryPartial = isDebt && effectiveCanAfford && canPayPartial;
  const effectiveLocked = !isDebt && isStoreLocked;

  const groupContext = useMemo<RewardGroupContext | undefined>(() => {
    if (fullGroupContext && fullGroupContext.variants.length > 1) {
      return fullGroupContext;
    }
    if (!variants || variants.length <= 1) return undefined;
    return {
      groupId: groupId ?? reward.id,
      displayTitle: displayTitle || reward.title,
      variants,
    };
  }, [
    fullGroupContext,
    variants,
    groupId,
    displayTitle,
    reward.id,
    reward.title,
  ]);

  const handleBuy = useCallback(() => {
    onBuy?.(reward);
  }, [onBuy, reward]);

  const handleToggleGoal = useCallback(() => {
    if (isDebt) return;
    if (reward.isGoal) {
      onClearGoal?.();
    } else {
      onSetGoal?.(reward);
    }
  }, [isDebt, onClearGoal, onSetGoal, reward]);

  const handlePayPartial = useCallback(() => {
    onPayPartial?.(reward);
  }, [onPayPartial, reward]);

  const handleDoubleClick = useCallback(() => {
    onEdit?.(reward, groupContext);
  }, [onEdit, reward, groupContext]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      onContextMenu?.(e, reward, groupContext);
    },
    [onContextMenu, reward, groupContext],
  );

  const handleSelectVariant = useCallback(
    (variantId: string) => {
      onSelectVariant?.(groupId ?? reward.id, variantId);
    },
    [onSelectVariant, groupId, reward.id],
  );

  const canOpenQueue =
    !isDebt &&
    reward.type !== "MysteryBox" &&
    reward.type !== "MISTERY_BOX" &&
    Boolean(onOpenQueue);

  const handleOpenQueue = useCallback(() => {
    onOpenQueue?.(reward, groupContext);
  }, [onOpenQueue, reward, groupContext]);

  const dragData = useMemo(
    () => ({ type: "Reward" as const, reward }),
    [reward],
  );

  const actionLabel = usePartialAsPrimary
    ? t("payPartial")
    : isDebt
      ? t("payDebt")
      : isGamified
        ? t("buy")
        : t("buyProductivity");

  const insufficientBalanceTitle = isGamified
    ? t("insufficientCoinsShort")
    : t("insufficientCreditsShort");

  const sharedItemProps = {
    id: reward.id,
    sortableId: groupId ?? reward.id,
    title: displayTitle || reward.title,
    description: reward.description,
    type: reward.type,
    packageLevel: reward.packageLevel,
    category: reward.category,
    iconName: reward.icon,
    baseDurationMinutes: reward.baseDurationMinutes,
    price: effectivePrice,
    ownedQuantity: isDebt ? undefined : ownedQuantity,
    isGamified,
    variants,
    activeVariantId,
    onSelectVariant: onSelectVariant ? handleSelectVariant : undefined,
    actionLabel,
    onAction: usePartialAsPrimary ? handlePayPartial : handleBuy,
    isPartialDebtAction: usePartialAsPrimary,
    secondaryActionLabel: showSecondaryPartial ? t("payPartial") : undefined,
    onSecondaryAction: showSecondaryPartial ? handlePayPartial : undefined,
    onDoubleClick: onEdit ? handleDoubleClick : undefined,
    onContextMenu: handleContextMenu,
    onOpenQueue: canOpenQueue ? handleOpenQueue : undefined,
    isDeleteChecking,
    isActionLoading: isRedeeming,
    isDragDisabled: isReorderDisabled ?? isDebt,
    dragData,
    lootItems: reward.lootItems,
    createdAt: isDebt ? reward.createdAt : undefined,
    queueItems: !isDebt ? reward.queueItems : undefined,
    debtInterest: isDebt ? reward.debtInterest : undefined,
    isHardcoreDebt: isDebt ? Boolean(reward.hardcoreModeEnabled) : false,
    isStoreLocked: effectiveLocked,
    isGoal: !isDebt && Boolean(reward.isGoal),
    hasGoalVariant: !isDebt && (hasGoalVariant || Boolean(reward.isGoal)),
    onToggleGoal:
      !isDebt && (reward.isGoal ? Boolean(onClearGoal) : Boolean(onSetGoal))
        ? handleToggleGoal
        : undefined,
  };

  return {
    sharedItemProps,
    effectiveCanAfford,
    effectiveLocked,
    resolvedDisabledTitle: effectiveLocked
      ? storeLockReason
      : !effectiveCanAfford
        ? insufficientBalanceTitle
        : undefined,
  };
}

export const RewardCard = memo(function RewardCard(props: RewardCardProps) {
  const { sharedItemProps, effectiveCanAfford, resolvedDisabledTitle } =
    useRewardItemPresentation(props);

  return (
    <GamifiedItemCard
      {...sharedItemProps}
      currentCoins={props.currentCoins}
      canAfford={effectiveCanAfford}
      disabledTitle={resolvedDisabledTitle}
    />
  );
});

export const RewardItemRow = memo(function RewardItemRow(
  props: RewardCardProps,
) {
  const { sharedItemProps, effectiveCanAfford, resolvedDisabledTitle } =
    useRewardItemPresentation(props);

  return (
    <ItemRow
      {...sharedItemProps}
      currentCoins={props.currentCoins}
      canAfford={effectiveCanAfford}
      disabledTitle={resolvedDisabledTitle}
    />
  );
});
