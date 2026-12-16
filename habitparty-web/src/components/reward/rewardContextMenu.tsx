import {
  Copy,
  ListChecks,
  Lock,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingDown,
} from "lucide-react";
import type { useTranslations } from "next-intl";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import { MAX_REWARD_PACKAGES_PER_CARD } from "@/constants/reward";
import type {
  PackageMessageKey,
  Reward,
  RewardGroupContext,
} from "@/types/reward";
import { formatRewardVariantBadge, isDebtReward } from "@/utils/rewardGrouping";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

export interface BuildRewardContextMenuParams {
  reward: Reward | null;
  groupContext?: RewardGroupContext;
  resolvedCoins: number;
  isGamified: boolean;
  isCardLimitReached?: boolean;
  t: ReturnType<typeof useTranslations<"rewards.container">>;
  formatPackageLabel: (pkgKey: PackageMessageKey) => string;
  onEdit: () => void;
  onDuplicate?: () => void;
  onAddPackage: () => void;
  onPayPartial: () => void;
  onOpenQueue?: () => void;
  onSetGoal?: () => void;
  onClearGoal?: () => void;
  onDelete: () => void;
  onDeleteGroup: () => void;
}

export function buildRewardContextMenuItems({
  reward,
  groupContext,
  resolvedCoins,
  isGamified,
  isCardLimitReached = false,
  t,
  formatPackageLabel,
  onEdit,
  onDuplicate,
  onAddPackage,
  onPayPartial,
  onOpenQueue,
  onSetGoal,
  onClearGoal,
  onDelete,
  onDeleteGroup,
}: BuildRewardContextMenuParams): ContextMenuItem[] {
  if (!reward) return [];

  const isDebt = isDebtReward(reward);
  const isGrouped = Boolean(groupContext && groupContext.variants.length > 1);
  const typeKey = toRewardTypeMessageKey(reward.type);
  const canAddPackage = Boolean(
    !isDebt &&
      (typeKey === "TimeBased" || typeKey === "SingleUse") &&
      (!groupContext ||
        groupContext.variants.length < MAX_REWARD_PACKAGES_PER_CARD),
  );
  const canManageQueue = Boolean(
    !isDebt &&
      (typeKey === "TimeBased" || typeKey === "SingleUse") &&
      onOpenQueue,
  );
  const isGoal = Boolean(!isDebt && reward.isGoal);
  const goalMenuItem: ContextMenuItem[] =
    !isDebt && (isGoal ? onClearGoal : onSetGoal)
      ? [
          {
            label: t(isGoal ? "contextMenu.clearGoal" : "contextMenu.setGoal"),
            icon: <Target size={14} />,
            active: isGoal,
            onClick: isGoal ? onClearGoal : onSetGoal,
          },
        ]
      : [];
  const queueMenuItem: ContextMenuItem[] =
    canManageQueue && onOpenQueue
      ? [
          {
            label: t("contextMenu.manageQueue"),
            icon: <ListChecks size={14} />,
            onClick: onOpenQueue,
          },
        ]
      : [];
  const duplicateItem: ContextMenuItem[] =
    !isDebt && onDuplicate
      ? [
          {
            label: t("contextMenu.duplicate"),
            icon: <Copy size={14} />,
            disabled: isCardLimitReached,
            title: isCardLimitReached ? t("limitReachedShort") : undefined,
            onClick: isCardLimitReached ? undefined : onDuplicate,
          },
        ]
      : [];

  if (isGrouped && groupContext) {
    return [
      {
        label: t("contextMenu.editGroup"),
        icon: <Pencil size={14} />,
        onClick: onEdit,
      },
      ...goalMenuItem,
      ...queueMenuItem,
      ...(canAddPackage
        ? [
            {
              label: t("contextMenu.addPackage"),
              icon: <Plus size={14} />,
              onClick: onAddPackage,
            },
          ]
        : []),
      ...duplicateItem,
      {
        label: t("contextMenu.deleteSinglePackage", {
          variant: formatRewardVariantBadge(reward, formatPackageLabel),
        }),
        icon: <Trash2 size={14} />,
        variant: "warning" as const,
        onClick: onDelete,
      },
      {
        label: t("contextMenu.deleteWholeGroup", {
          count: groupContext.variants.length,
        }),
        icon: <Trash2 size={14} />,
        variant: "destructive" as const,
        onClick: onDeleteGroup,
      },
    ];
  }

  const canPayPartial = Boolean(isDebt && resolvedCoins >= 0.01);
  const isHardcoreDebt = Boolean(isDebt && reward.hardcoreModeEnabled);

  return [
    ...(canPayPartial
      ? [
          {
            label: t("contextMenu.payPartial"),
            icon: <TrendingDown size={14} />,
            onClick: onPayPartial,
          },
        ]
      : []),
    ...(canAddPackage
      ? [
          {
            label: t("contextMenu.addPackage"),
            icon: <Plus size={14} />,
            onClick: onAddPackage,
          },
        ]
      : []),
    ...duplicateItem,
    ...goalMenuItem,
    ...queueMenuItem,
    {
      label: t("contextMenu.edit"),
      icon: <Pencil size={14} />,
      onClick: onEdit,
    },
    {
      label: t("contextMenu.delete"),
      icon: isHardcoreDebt ? <Lock size={14} /> : <Trash2 size={14} />,
      variant: "destructive",
      disabled: isHardcoreDebt,
      title: isHardcoreDebt
        ? t(
            isGamified
              ? "contextMenu.hardcoreDeleteLockedTitle"
              : "contextMenu.hardcoreDeleteLockedTitleProductivity",
          )
        : undefined,
      onClick: isHardcoreDebt ? undefined : onDelete,
    },
  ];
}
