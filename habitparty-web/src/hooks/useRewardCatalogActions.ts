"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  checkRewardGroupHasHistory,
  checkRewardHasHistory,
  clearRewardGoalAction,
  deleteReward,
  deleteRewardGroup,
  payDebtPartial,
  redeemReward,
  revalidateRewardsCacheAction,
  setRewardGoalAction,
} from "@/actions/rewardActions";
import {
  COUPON_PACKAGE_OPTIONS,
  MAX_REWARD_PACKAGES_PER_CARD,
} from "@/constants/reward";
import { useContextMenu } from "@/hooks/useContextMenu";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  MysteryBoxLootItem,
  PackageLevel,
  Reward,
  RewardCategory,
  RewardGroupContext,
} from "@/types/reward";
import { formatCoins } from "@/utils";
import { isNextRedirectError } from "@/utils/authRedirect";
import { markOnboardingGuideStepIfPending } from "@/utils/onboardingGuideClient";
import { MAX_REWARD_TITLE_LENGTH } from "@/utils/rewardFormHelpers";
import {
  extractRewardGroupBaseTitle,
  isDebtReward,
  normalizeRewardTitleKey,
  sortRewardsWithDebtsFirst,
} from "@/utils/rewardGrouping";
import {
  mapRewardDtoToReward,
  toCategoryMessageKey,
  toPackageMessageKey,
  toRewardTypeMessageKey,
} from "@/utils/rewardMapper";
import { soundEffects } from "@/utils/soundEffects";

export interface RewardPrefillDraft {
  title: string;
  description?: string;
  category: RewardCategory;
  type: "TimeBased" | "SingleUse" | "MysteryBox";
  icon: string;
  price?: number;
  baseDurationMinutes?: number;
  suggestedPackageLevel?: PackageLevel;
  lootItems?: MysteryBoxLootItem[];
}

export interface RewardEditingGroup extends RewardGroupContext {
  activeVariantId?: string;
}

export interface RewardToDelete {
  reward: Reward;
  hasHistory: boolean;
  isCheckingHistory?: boolean;
}

export interface RewardGroupToDelete extends RewardGroupContext {
  hasHistory: boolean;
  isCheckingHistory?: boolean;
}

function isStaleDebtBalanceError(message?: string | null): boolean {
  if (!message) return false;
  return /saldo desta d[íi]vida foi atualizado|juros do novo dia|atualize a tela/i.test(
    message,
  );
}

interface UseRewardCatalogActionsParams {
  rewards: Reward[];
  setRewards: Dispatch<SetStateAction<Reward[]>>;
  fallbackCoins?: number;
  isBackpackFull?: boolean;
  getOwnedCountsSnapshot?: () => Readonly<Record<string, number>>;
  onRewardBought?: (
    reward: Reward,
    snapshotBeforeBuy?: Readonly<Record<string, number>>,
  ) => void;
}

export function useRewardCatalogActions({
  rewards,
  setRewards,
  fallbackCoins,
  isBackpackFull = false,
  getOwnedCountsSnapshot,
  onRewardBought,
}: UseRewardCatalogActionsParams) {
  const t = useTranslations("rewards.container");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const { isGamified } = useExperienceMode();

  const currentCoins = useUserStore((s) => s.user?.currentCoins);
  const updateUserPartial = useUserStore((s) => s.updateUserPartial);

  const {
    activeIds: redeemingRewardIds,
    has: isRewardRedeeming,
    setPending: setRewardRedeeming,
  } = useInFlightSet();
  // Lock global por sessão de compra para impedir double-spend simultâneo em múltiplos cards
  const isRedeemingAnyRef = useRef(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [editingGroup, setEditingGroup] = useState<RewardEditingGroup | null>(
    null,
  );
  const [prefillDraft, setPrefillDraft] = useState<RewardPrefillDraft | null>(
    null,
  );
  const [pendingPurchaseWithDebtWarning, setPendingPurchaseWithDebtWarning] =
    useState<Reward | null>(null);
  const [debtToPayPartial, setDebtToPayPartial] = useState<Reward | null>(null);
  const [isPayingPartial, setIsPayingPartial] = useState(false);
  const [isUpdatingGoal, setIsUpdatingGoal] = useState(false);
  const isUpdatingGoalRef = useRef(false);
  const [isDeleting, startDeleteTransition] = useTransition();

  const {
    contextMenu: rawContextMenu,
    openContextMenu,
    closeContextMenu,
  } = useContextMenu<{ reward: Reward; groupContext?: RewardGroupContext }>();

  const contextMenu = {
    isOpen: rawContextMenu.isOpen,
    position: rawContextMenu.position,
    reward: rawContextMenu.data?.reward ?? null,
    groupContext: rawContextMenu.data?.groupContext,
  };

  const executeBuy = useCallback(
    async (reward: Reward): Promise<boolean> => {
      if (isRedeemingAnyRef.current || isRewardRedeeming(reward.id)) {
        return false;
      }

      const isDebt = isDebtReward(reward);
      const totalCost = reward.price;

      const preAwaitCoins =
        useUserStore.getState().user?.currentCoins ?? fallbackCoins;
      if (typeof preAwaitCoins === "number" && preAwaitCoins < totalCost) {
        toast.error(
          isGamified
            ? t("toasts.insufficientCoins")
            : t("toasts.insufficientCredits"),
        );
        return false;
      }

      const ownedSnapshotBeforeBuy = isDebt
        ? undefined
        : getOwnedCountsSnapshot?.();

      isRedeemingAnyRef.current = true;
      setRewardRedeeming(reward.id, true);
      try {
        if (isDebt) {
          // Fluxo unificado de quitação de dívida com proteção contra aumento silencioso pós-meia-noite
          const res = await payDebtPartial(reward.id, {
            payFull: true,
            expectedMaxAmount: totalCost,
          });
          if (!res.success || !res.data) {
            const errorMessage = !res.success ? res.error : null;
            toast.error(errorMessage || t("toasts.redeemError"));
            // Revalida o cache de recompensas apenas quando o erro indicar saldo desatualizado pós-meia-noite
            if (isStaleDebtBalanceError(errorMessage)) {
              void revalidateRewardsCacheAction().then(() => {
                router.refresh();
              });
            }
            return false;
          }

          if (typeof res.data.updatedUserCoins === "number") {
            updateUserPartial({
              currentCoins: res.data.updatedUserCoins,
            });
          }

          setRewards((prev) => prev.filter((item) => item.id !== reward.id));
          soundEffects.playBuySound();
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("habitparty:notifications-changed"));
          }
          toast.success(
            isGamified
              ? t("toasts.debtPaidSuccessGamified", { title: reward.title })
              : t("toasts.debtPaidSuccessProductivity", {
                  title: reward.title,
                }),
          );
          return true;
        }

        const res = await redeemReward(reward.id);
        if (!res.success) {
          toast.error(res.error || t("toasts.redeemError"));
          return false;
        }

        const freshCoins = useUserStore.getState().user?.currentCoins;
        // Só aplica débito otimista se o RSC ainda não tiver reidratado o novo saldo
        if (
          typeof freshCoins === "number" &&
          typeof preAwaitCoins === "number" &&
          freshCoins === preAwaitCoins
        ) {
          const nextCoins = Math.max(
            0,
            Math.round((freshCoins - totalCost) * 100) / 100,
          );
          updateUserPartial({
            currentCoins: nextCoins,
          });
        }

        onRewardBought?.(reward, ownedSnapshotBeforeBuy);
        if (reward.isGoal) {
          setRewards((prev) =>
            prev.map((item) =>
              item.id === reward.id ? { ...item, isGoal: false } : item,
            ),
          );
        }
        useUserStore.getState().triggerAchievementCheck();

        soundEffects.playBuySound();

        toast.success(
          isGamified
            ? t("toasts.buySuccessGamified", { title: reward.title })
            : t("toasts.buySuccessProductivity", { title: reward.title }),
          {
            action: {
              label: isGamified
                ? t("toasts.openBackpackAction")
                : t("toasts.openInventoryAction"),
              onClick: () => router.push("/inventory"),
            },
          },
        );
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(t("toasts.serverError"));
        return false;
      } finally {
        isRedeemingAnyRef.current = false;
        setRewardRedeeming(reward.id, false);
      }
    },
    [
      fallbackCoins,
      getOwnedCountsSnapshot,
      isGamified,
      isRewardRedeeming,
      onRewardBought,
      router,
      setRewardRedeeming,
      setRewards,
      updateUserPartial,
      t,
    ],
  );

  const handleBuy = useCallback(
    async (reward: Reward): Promise<boolean> => {
      if (isRedeemingAnyRef.current || isRewardRedeeming(reward.id)) {
        return false;
      }

      const isDebt = isDebtReward(reward);
      if (!isDebt) {
        const activeDebts = rewardsRef.current.filter(isDebtReward);
        if (activeDebts.some((debt) => Boolean(debt.hardcoreModeEnabled))) {
          toast.error(
            isGamified
              ? t("hardcoreLock.blockedToast")
              : t("hardcoreLock.blockedToastProductivity"),
          );
          return false;
        }

        if (isBackpackFull) {
          toast.error(
            isGamified
              ? t("backpackFull.blockedToastGamified")
              : t("backpackFull.blockedToastProductivity"),
            {
              action: {
                label: isGamified
                  ? t("toasts.openBackpackAction")
                  : t("toasts.openInventoryAction"),
                onClick: () => router.push("/inventory"),
              },
            },
          );
          return false;
        }

        const preCheckCoins =
          useUserStore.getState().user?.currentCoins ?? fallbackCoins;
        if (typeof preCheckCoins === "number" && preCheckCoins < reward.price) {
          toast.error(
            isGamified
              ? t("toasts.insufficientCoins")
              : t("toasts.insufficientCredits"),
          );
          return false;
        }

        if (activeDebts.length > 0) {
          setPendingPurchaseWithDebtWarning(reward);
          return false;
        }
      }

      return executeBuy(reward);
    },
    [
      executeBuy,
      fallbackCoins,
      isBackpackFull,
      isGamified,
      isRewardRedeeming,
      router,
      t,
    ],
  );

  const dismissDebtPurchaseWarning = useCallback(() => {
    setPendingPurchaseWithDebtWarning(null);
  }, []);

  const confirmPurchaseDespiteDebts = useCallback(async () => {
    const target = pendingPurchaseWithDebtWarning;
    if (!target) return false;
    setPendingPurchaseWithDebtWarning(null);
    return executeBuy(target);
  }, [executeBuy, pendingPurchaseWithDebtWarning]);

  const confirmPayCheapestDebt = useCallback(
    async (debt: Reward) => {
      setPendingPurchaseWithDebtWarning(null);
      return executeBuy(debt);
    },
    [executeBuy],
  );

  const handleOpenPartialPayment = useCallback(
    (reward: Reward) => {
      if (!isDebtReward(reward)) return;
      const availableCoins =
        useUserStore.getState().user?.currentCoins ?? fallbackCoins ?? 0;
      if (availableCoins < 0.01) {
        toast.error(
          isGamified
            ? t("toasts.insufficientCoins")
            : t("toasts.insufficientCredits"),
        );
        return;
      }
      setDebtToPayPartial(reward);
    },
    [fallbackCoins, isGamified, t],
  );

  const handleClosePartialPayment = useCallback(() => {
    if (isPayingPartial) return;
    setDebtToPayPartial(null);
  }, [isPayingPartial]);

  const handlePayPartialFromContextMenu = useCallback(() => {
    if (contextMenu.reward) {
      handleOpenPartialPayment(contextMenu.reward);
    }
  }, [contextMenu.reward, handleOpenPartialPayment]);

  const handleConfirmPartialPayment = useCallback(
    async (
      amount: number,
      options?: { payFull?: boolean; expectedMaxAmount?: number },
    ): Promise<boolean> => {
      const target = debtToPayPartial;
      if (
        !target ||
        isRedeemingAnyRef.current ||
        isRewardRedeeming(target.id)
      ) {
        return false;
      }

      isRedeemingAnyRef.current = true;
      setIsPayingPartial(true);
      setRewardRedeeming(target.id, true);
      try {
        const res = await payDebtPartial(
          target.id,
          options?.payFull
            ? {
                payFull: true,
                expectedMaxAmount: options.expectedMaxAmount,
              }
            : amount,
        );
        if (!res.success) {
          toast.error(res.error || t("toasts.payPartialError"));
          if (options?.payFull && isStaleDebtBalanceError(res.error)) {
            setDebtToPayPartial(null);
            void revalidateRewardsCacheAction().then(() => {
              router.refresh();
            });
          }
          return false;
        }
        if (!res.data) {
          toast.error(t("toasts.payPartialError"));
          return false;
        }

        const result = res.data;
        if (typeof result.updatedUserCoins === "number") {
          updateUserPartial({ currentCoins: result.updatedUserCoins });
        }

        if (result.fullyPaid) {
          setRewards((prev) => prev.filter((item) => item.id !== target.id));
          toast.success(
            isGamified
              ? t("toasts.debtPaidSuccessGamified", { title: target.title })
              : t("toasts.debtPaidSuccessProductivity", {
                  title: target.title,
                }),
          );
        } else {
          if (result.updatedReward) {
            const mapped = mapRewardDtoToReward(result.updatedReward);
            setRewards((prev) =>
              sortRewardsWithDebtsFirst(
                prev.map((item) => (item.id === target.id ? mapped : item)),
              ),
            );
          }
          const paidFormatted = formatCoins(result.amountPaid ?? amount, {
            locale,
          });
          const remainingFormatted = formatCoins(result.remainingBalance ?? 0, {
            locale,
          });
          toast.success(
            isGamified
              ? t("toasts.debtPartialPaidSuccessGamified", {
                  paid: paidFormatted,
                  remaining: remainingFormatted,
                  title: target.title,
                })
              : t("toasts.debtPartialPaidSuccessProductivity", {
                  paid: paidFormatted,
                  remaining: remainingFormatted,
                  title: target.title,
                }),
          );
        }

        soundEffects.playBuySound();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("habitparty:notifications-changed"));
        }
        setDebtToPayPartial(null);
        return true;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        toast.error(t("toasts.serverError"));
        return false;
      } finally {
        isRedeemingAnyRef.current = false;
        setIsPayingPartial(false);
        setRewardRedeeming(target.id, false);
      }
    },
    [
      debtToPayPartial,
      isGamified,
      isRewardRedeeming,
      locale,
      router,
      setRewardRedeeming,
      setRewards,
      t,
      updateUserPartial,
    ],
  );

  const handleAddProduct = useCallback(() => {
    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft(null);
    setIsFormModalOpen(true);
  }, []);

  const handleOpenTemplateDraft = useCallback((draft: RewardPrefillDraft) => {
    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft(draft);
    setIsFormModalOpen(true);
  }, []);

  const handleAddDebt = useCallback(() => {
    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft({
      title: "",
      category: "Dívida",
      type: "SingleUse",
      icon: "receipt",
    });
    setIsFormModalOpen(true);
  }, []);

  const handleCloseFormModal = useCallback(() => {
    setIsFormModalOpen(false);
    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft(null);
  }, []);

  const handleContextMenu = useCallback(
    (e: MouseEvent, reward: Reward, groupContext?: RewardGroupContext) => {
      openContextMenu(e, { reward, groupContext });
    },
    [openContextMenu],
  );

  const handleEditReward = useCallback(
    (reward: Reward, groupContext?: RewardGroupContext) => {
      setPrefillDraft(null);
      if (groupContext && groupContext.variants.length > 1) {
        setEditingReward(null);
        setEditingGroup({
          ...groupContext,
          activeVariantId: reward.id,
        });
      } else {
        setEditingGroup(null);
        setEditingReward(reward);
      }
      setIsFormModalOpen(true);
    },
    [],
  );

  const [rewardToDelete, setRewardToDelete] = useState<RewardToDelete | null>(
    null,
  );
  const [deleteRewardHistory, setDeleteRewardHistory] = useState(false);
  const [groupToDelete, setGroupToDelete] =
    useState<RewardGroupToDelete | null>(null);
  const [deleteGroupHistory, setDeleteGroupHistory] = useState(false);
  const {
    activeIds: checkingDeleteRewardIds,
    has: isRewardChecking,
    setPending: setRewardCheckingState,
  } = useInFlightSet();
  const deleteCheckSeqRef = useRef(0);
  const deleteGroupCheckSeqRef = useRef(0);
  const rewardsRef = useRef(rewards);
  useEffect(() => {
    rewardsRef.current = rewards;
  }, [rewards]);

  const executeDeleteReward = useCallback(
    async (target: Reward, shouldDeleteHistory: boolean) => {
      const removedIndex = rewardsRef.current.findIndex(
        (r) => r.id === target.id,
      );
      setRewards((prev) => prev.filter((r) => r.id !== target.id));

      const rollback = () => {
        setRewards((prev) => {
          if (prev.some((r) => r.id === target.id)) return prev;
          const next = [...prev];
          const insertAt =
            removedIndex >= 0 && removedIndex <= next.length
              ? removedIndex
              : next.length;
          next.splice(insertAt, 0, target);
          return sortRewardsWithDebtsFirst(next);
        });
      };

      try {
        const res = await deleteReward(target.id, shouldDeleteHistory);
        if (res.success) {
          toast.success(t("toasts.deleteSuccess", { title: target.title }));
          setRewardToDelete((prev) =>
            prev?.reward.id === target.id ? null : prev,
          );
          return true;
        }
        rollback();
        toast.error(res.error || t("toasts.deleteError"));
        return false;
      } catch (error) {
        if (isNextRedirectError(error)) return false;
        rollback();
        toast.error(t("toasts.serverError"));
        return false;
      }
    },
    [setRewards, t],
  );

  const runGoalUpdate = useCallback(
    async (params: {
      previousGoalId: string | undefined;
      nextGoalId: string | null;
      request: () => Promise<{ success: boolean; error?: string }>;
      onSuccessMessage: string;
    }) => {
      isUpdatingGoalRef.current = true;
      setIsUpdatingGoal(true);
      setRewards((prev) =>
        prev.map((item) => {
          const nextIsGoal =
            params.nextGoalId !== null && item.id === params.nextGoalId;
          return Boolean(item.isGoal) === nextIsGoal
            ? item
            : { ...item, isGoal: nextIsGoal };
        }),
      );
      const rollback = () => {
        setRewards((prev) =>
          prev.map((item) => {
            const restored = item.id === params.previousGoalId;
            return Boolean(item.isGoal) === restored
              ? item
              : { ...item, isGoal: restored };
          }),
        );
      };
      try {
        const res = await params.request();
        if (!res.success) {
          rollback();
          toast.error(res.error || t("toasts.goalUpdateError"));
          return;
        }
        toast.success(params.onSuccessMessage);
      } catch (error) {
        if (isNextRedirectError(error)) return;
        rollback();
        toast.error(t("toasts.serverError"));
      } finally {
        isUpdatingGoalRef.current = false;
        setIsUpdatingGoal(false);
      }
    },
    [setRewards, t],
  );

  const handleSetGoal = useCallback(
    async (target: Reward) => {
      if (isDebtReward(target) || isUpdatingGoalRef.current) return;
      const previousGoalId = rewardsRef.current.find((r) => r.isGoal)?.id;
      await runGoalUpdate({
        previousGoalId,
        nextGoalId: target.id,
        request: () => setRewardGoalAction(target.id),
        onSuccessMessage: t("toasts.goalSetSuccess", { title: target.title }),
      });
    },
    [runGoalUpdate, t],
  );

  const handleClearGoal = useCallback(async () => {
    const previousGoalId = rewardsRef.current.find((r) => r.isGoal)?.id;
    if (!previousGoalId || isUpdatingGoalRef.current) return;
    await runGoalUpdate({
      previousGoalId,
      nextGoalId: null,
      request: () => clearRewardGoalAction(),
      onSuccessMessage: t("toasts.goalClearedSuccess"),
    });
  }, [runGoalUpdate, t]);

  const handleSetGoalFromContextMenu = useCallback(() => {
    if (contextMenu.reward) {
      void handleSetGoal(contextMenu.reward);
    }
  }, [contextMenu.reward, handleSetGoal]);

  const handleClearGoalFromContextMenu = useCallback(() => {
    void handleClearGoal();
  }, [handleClearGoal]);

  const handleEditFromContextMenu = useCallback(() => {
    if (contextMenu.reward) {
      handleEditReward(contextMenu.reward, contextMenu.groupContext);
    }
  }, [contextMenu.reward, contextMenu.groupContext, handleEditReward]);

  const handleDeleteFromContextMenu = useCallback(async () => {
    const target = contextMenu.reward;
    if (!target || isRewardChecking(target.id)) return;

    if (isDebtReward(target) && target.hardcoreModeEnabled) {
      toast.error(
        isGamified
          ? t("hardcoreLock.deleteBlockedToast")
          : t("hardcoreLock.deleteBlockedToastProductivity"),
      );
      return;
    }

    // Abre o modal de confirmação imediatamente (0ms) e resolve a existência de histórico em segundo plano
    const reqSeq = ++deleteCheckSeqRef.current;
    setDeleteRewardHistory(false);
    setRewardToDelete({
      reward: target,
      hasHistory: false,
      isCheckingHistory: true,
    });

    setRewardCheckingState(target.id, true);
    try {
      const res = await checkRewardHasHistory(target.id);
      if (reqSeq !== deleteCheckSeqRef.current) return;
      const hasHistory = !res.success || Boolean(res.data);
      setRewardToDelete((prev) =>
        prev && prev.reward.id === target.id
          ? { ...prev, hasHistory, isCheckingHistory: false }
          : prev,
      );
    } catch (error) {
      if (isNextRedirectError(error)) return;
      if (reqSeq === deleteCheckSeqRef.current) {
        setRewardToDelete((prev) =>
          prev && prev.reward.id === target.id
            ? { ...prev, hasHistory: true, isCheckingHistory: false }
            : prev,
        );
      }
    } finally {
      setRewardCheckingState(target.id, false);
    }
  }, [
    contextMenu.reward,
    isGamified,
    isRewardChecking,
    setRewardCheckingState,
    t,
  ]);

  const handleDeleteGroupFromContextMenu = useCallback(async () => {
    const group = contextMenu.groupContext;
    if (!group || group.variants.length <= 1) return;
    const ids = group.variants.map((v) => v.id);
    if (ids.some((id) => isRewardChecking(id))) return;

    const reqSeq = ++deleteGroupCheckSeqRef.current;
    setDeleteGroupHistory(false);
    setGroupToDelete({
      ...group,
      hasHistory: false,
      isCheckingHistory: true,
    });

    for (const id of ids) {
      setRewardCheckingState(id, true);
    }
    try {
      const res = await checkRewardGroupHasHistory(ids);
      if (reqSeq !== deleteGroupCheckSeqRef.current) return;
      const hasHistory = !res.success || Boolean(res.data);
      setGroupToDelete((prev) =>
        prev && prev.groupId === group.groupId
          ? { ...prev, hasHistory, isCheckingHistory: false }
          : prev,
      );
    } catch (error) {
      if (isNextRedirectError(error)) return;
      if (reqSeq === deleteGroupCheckSeqRef.current) {
        setGroupToDelete((prev) =>
          prev && prev.groupId === group.groupId
            ? { ...prev, hasHistory: true, isCheckingHistory: false }
            : prev,
        );
      }
    } finally {
      for (const id of ids) {
        setRewardCheckingState(id, false);
      }
    }
  }, [contextMenu.groupContext, isRewardChecking, setRewardCheckingState]);

  const handleConfirmDeleteReward = useCallback(() => {
    const target = rewardToDelete;
    if (!target || target.isCheckingHistory || isDeleting) return;

    startDeleteTransition(async () => {
      await executeDeleteReward(
        target.reward,
        target.hasHistory ? deleteRewardHistory : false,
      );
    });
  }, [rewardToDelete, isDeleting, deleteRewardHistory, executeDeleteReward]);

  const handleConfirmDeleteGroup = useCallback(() => {
    const targetGroup = groupToDelete;
    if (!targetGroup || targetGroup.isCheckingHistory || isDeleting) return;

    startDeleteTransition(async () => {
      const ids = targetGroup.variants.map((v) => v.id);
      const idSet = new Set(ids);
      const firstRemovedIdx = rewardsRef.current.findIndex((r) =>
        idSet.has(r.id),
      );
      const removedVariants = rewardsRef.current.filter((r) => idSet.has(r.id));

      setRewards((prev) => prev.filter((r) => !idSet.has(r.id)));
      const rollbackGroup = () => {
        setRewards((prev) => {
          const existingIds = new Set(prev.map((r) => r.id));
          const toRestore = removedVariants.filter(
            (v) => !existingIds.has(v.id),
          );
          if (toRestore.length === 0) return prev;
          const next = [...prev];
          const insertAt =
            firstRemovedIdx >= 0 && firstRemovedIdx <= next.length
              ? firstRemovedIdx
              : next.length;
          next.splice(insertAt, 0, ...toRestore);
          return sortRewardsWithDebtsFirst(next);
        });
      };

      try {
        const res = await deleteRewardGroup(
          ids,
          targetGroup.hasHistory ? deleteGroupHistory : false,
        );
        if (res.success) {
          toast.success(
            t("toasts.deleteGroupSuccess", {
              title: targetGroup.displayTitle,
              count: targetGroup.variants.length,
            }),
          );
          setGroupToDelete(null);
          return;
        }

        rollbackGroup();
        toast.error(res.error || t("toasts.deleteError"));
      } catch (error) {
        if (isNextRedirectError(error)) return;
        rollbackGroup();
        toast.error(t("toasts.serverError"));
      }
    });
  }, [groupToDelete, isDeleting, deleteGroupHistory, setRewards, t]);

  const handleAddPackageFromContextMenu = useCallback(() => {
    const target = contextMenu.reward;
    if (!target || isDebtReward(target)) return;
    const targetTypeKey = toRewardTypeMessageKey(target.type);
    if (targetTypeKey !== "TimeBased" && targetTypeKey !== "SingleUse") return;

    const targetCategoryKey = toCategoryMessageKey(target.category);
    const baseTitle = extractRewardGroupBaseTitle(target.title);
    const normalizedBase = normalizeRewardTitleKey(baseTitle);
    const sameGroup =
      contextMenu.groupContext?.variants ??
      rewardsRef.current.filter(
        (r) =>
          !isDebtReward(r) &&
          toRewardTypeMessageKey(r.type) === targetTypeKey &&
          toCategoryMessageKey(r.category) === targetCategoryKey &&
          normalizeRewardTitleKey(extractRewardGroupBaseTitle(r.title)) ===
            normalizedBase,
      );
    if (sameGroup.length >= MAX_REWARD_PACKAGES_PER_CARD) return;

    const usedPackages = new Set(
      sameGroup.map((r) => toPackageMessageKey(r.packageLevel)),
    );
    const nextTier =
      COUPON_PACKAGE_OPTIONS.find((opt) => {
        const pkgKey = toPackageMessageKey(opt.id);
        return pkgKey !== "NONE" && !usedPackages.has(pkgKey);
      })?.id ?? "Premium";

    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft({
      title: baseTitle,
      description: target.description || undefined,
      category: target.category,
      type: targetTypeKey,
      icon: target.icon || "gamepad",
      suggestedPackageLevel: nextTier,
    });
    setIsFormModalOpen(true);
  }, [contextMenu.reward, contextMenu.groupContext]);

  const handleDuplicateFromContextMenu = useCallback(() => {
    const target = contextMenu.reward;
    if (!target || isDebtReward(target)) return;
    const typeKey = toRewardTypeMessageKey(target.type);
    const copySuffix = t("contextMenu.duplicateCopySuffix");
    const rawBase =
      typeKey === "TimeBased"
        ? extractRewardGroupBaseTitle(target.title)
        : target.title.trim();
    const durationReserve = typeKey === "TimeBased" ? 7 : 0;
    const maxBaseLength = Math.max(
      4,
      MAX_REWARD_TITLE_LENGTH - copySuffix.length - durationReserve,
    );
    const safeBase = rawBase.slice(0, maxBaseLength).trim();
    const duplicatedTitle = `${safeBase}${copySuffix}`;

    setEditingReward(null);
    setEditingGroup(null);
    setPrefillDraft({
      title: duplicatedTitle,
      description: target.description || undefined,
      category: target.category,
      type: typeKey,
      icon:
        target.icon || (typeKey === "MysteryBox" ? "mystery_box" : "gamepad"),
      price: target.price,
      baseDurationMinutes:
        typeKey === "TimeBased" ? target.baseDurationMinutes : undefined,
      suggestedPackageLevel:
        (target.packageLevel as PackageLevel | undefined) ?? "Nenhum",
      lootItems:
        typeKey === "MysteryBox" && target.lootItems?.length === 3
          ? target.lootItems.map((slot) => ({ ...slot }))
          : undefined,
    });
    setIsFormModalOpen(true);
  }, [contextMenu.reward, t]);

  const handleRewardSuccess = useCallback(
    (saved: Reward | Reward[]) => {
      const savedList = Array.isArray(saved) ? saved : [saved];
      const previousIds = new Set(rewardsRef.current.map((r) => r.id));
      const createdPersonalReward = savedList.some(
        (reward) => !previousIds.has(reward.id) && !isDebtReward(reward),
      );
      setRewards((prev) => {
        const savedById = new Map(
          savedList.map((reward) => [reward.id, reward]),
        );
        const next = prev.map(
          (existing) => savedById.get(existing.id) ?? existing,
        );
        const existingIds = new Set(prev.map((reward) => reward.id));
        const newRewards = savedList
          .filter((reward) => !existingIds.has(reward.id))
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
        return sortRewardsWithDebtsFirst([...next, ...newRewards]);
      });
      if (createdPersonalReward) {
        markOnboardingGuideStepIfPending("CREATE_FIRST_REWARD");
      }
    },
    [setRewards],
  );

  const handleRewardGroupSuccess = useCallback(
    (sourceIds: string[], savedRewards: Reward[]) => {
      const sourceSet = new Set(sourceIds);
      setRewards((prev) => {
        const firstIdx = prev.findIndex((item) => sourceSet.has(item.id));
        const remaining = prev.filter((item) => !sourceSet.has(item.id));
        if (firstIdx === -1) {
          return sortRewardsWithDebtsFirst([...savedRewards, ...remaining]);
        }
        const safeIdx = Math.min(firstIdx, remaining.length);
        const next = [...remaining];
        next.splice(safeIdx, 0, ...savedRewards);
        return sortRewardsWithDebtsFirst(next);
      });
    },
    [setRewards],
  );

  return {
    currentCoins,
    contextMenu,
    closeContextMenu,
    handleContextMenu,
    handleEditReward,
    handleEditFromContextMenu,
    handleDuplicateFromContextMenu,
    handleAddPackageFromContextMenu,
    handleDeleteFromContextMenu,
    handleDeleteGroupFromContextMenu,
    checkingDeleteRewardIds,
    rewardToDelete,
    setRewardToDelete,
    deleteRewardHistory,
    setDeleteRewardHistory,
    handleConfirmDeleteReward,
    groupToDelete,
    setGroupToDelete,
    deleteGroupHistory,
    setDeleteGroupHistory,
    handleConfirmDeleteGroup,
    isFormModalOpen,
    editingReward,
    editingGroup,
    prefillDraft,
    handleAddProduct,
    handleOpenTemplateDraft,
    handleAddDebt,
    handleCloseFormModal,
    handleRewardSuccess,
    handleRewardGroupSuccess,
    isDeleting,
    redeemingRewardIds,
    handleBuy,
    pendingPurchaseWithDebtWarning,
    dismissDebtPurchaseWarning,
    confirmPurchaseDespiteDebts,
    confirmPayCheapestDebt,
    debtToPayPartial,
    isPayingPartial,
    handleOpenPartialPayment,
    handleClosePartialPayment,
    handlePayPartialFromContextMenu,
    handleConfirmPartialPayment,
    isUpdatingGoal,
    handleSetGoal,
    handleClearGoal,
    handleSetGoalFromContextMenu,
    handleClearGoalFromContextMenu,
  };
}
