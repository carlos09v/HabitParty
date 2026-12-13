import { toast } from "sonner";
import { dispatchTaskFocusRecorded } from "@/hooks/useFocusTaskSync";
import type { AppLocale } from "@/i18n/config";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { FocusRecord, FocusRecordResponseDTO } from "@/types/focus";
import { triggerCelebrationConfetti } from "@/utils/confetti";
import { formatCoins } from "@/utils/economy";
import { buildAutoConsumedQueueToastOptions } from "@/utils/focusQueueCompletion";
import type { ParsedRecordDateParts } from "@/utils/focusRecordTimeWindow";
import { awardUserRewards, deductUserPenalty } from "@/utils/gamification";
import { soundEffects } from "@/utils/soundEffects";

function resetTimerIfTargetItemConsumed(selectedItemId?: string) {
  if (!selectedItemId) return;
  const timerState = useFocusTimerStore.getState();
  if (
    timerState.target?.type === "inventory" &&
    timerState.target.id === selectedItemId
  ) {
    timerState.resetTarget();
  }
}

export function formatSignedInt(val: number): string {
  return val > 0 ? `+${val}` : `${val}`;
}

export function formatSignedCoins(val: number, locale: AppLocale): string {
  const sign = val > 0 ? "+" : val < 0 ? "-" : "";
  return `${sign}${formatCoins(Math.abs(val), { locale })}`;
}

type ManualRecordTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export function applyUpdatedFocusRecordSideEffects(params: {
  editingRecord: FocusRecord;
  resData: FocusRecordResponseDTO;
  targetType: "ACTIVITY" | "ITEM";
  selectedTaskId: string;
  selectedItemId?: string;
  durationMinutes: number;
  resolvedCompletedPomos: number;
  editingEndParts: ParsedRecordDateParts | null;
  todayDateKey: string;
  isSessionToday: boolean;
  isGamified: boolean;
  locale: AppLocale;
  t: ManualRecordTranslator;
}) {
  const {
    editingRecord,
    resData,
    targetType,
    selectedTaskId,
    selectedItemId,
    durationMinutes,
    resolvedCompletedPomos,
    editingEndParts,
    todayDateKey,
    isSessionToday,
    isGamified,
    locale,
    t,
  } = params;

  const oldTaskId = editingRecord.taskId;
  const newTaskId =
    targetType === "ACTIVITY" && selectedTaskId ? selectedTaskId : undefined;
  const oldTaskMins = Math.max(1, editingRecord.durationMinutes);
  const oldTaskPomos = editingRecord.completedPomos ?? 0;
  const newTaskMins = Math.max(
    1,
    Number(resData.durationMinutes ?? durationMinutes),
  );
  const newTaskPomos = resolvedCompletedPomos;

  const wasOnToday = editingEndParts?.dateKey === todayDateKey;
  if (oldTaskId && oldTaskId === newTaskId) {
    const minsDelta = newTaskMins - oldTaskMins;
    const pomosDelta = newTaskPomos - oldTaskPomos;
    const todayMinsDelta =
      (isSessionToday ? newTaskMins : 0) - (wasOnToday ? oldTaskMins : 0);
    if (minsDelta !== 0 || pomosDelta !== 0 || todayMinsDelta !== 0) {
      dispatchTaskFocusRecorded({
        taskId: newTaskId,
        durationMinutes: minsDelta,
        todayDurationMinutes: todayMinsDelta,
        cycles: pomosDelta,
      });
    }
  } else {
    if (oldTaskId) {
      dispatchTaskFocusRecorded({
        taskId: oldTaskId,
        durationMinutes: -oldTaskMins,
        todayDurationMinutes: wasOnToday ? -oldTaskMins : 0,
        cycles: -oldTaskPomos,
      });
    }
    if (newTaskId) {
      dispatchTaskFocusRecorded({
        taskId: newTaskId,
        durationMinutes: newTaskMins,
        todayDurationMinutes: isSessionToday ? newTaskMins : 0,
        cycles: newTaskPomos,
      });
    }
  }

  if (targetType === "ACTIVITY") {
    const oldFocusMins = Math.max(0, editingRecord.durationMinutes);
    const newFocusMins = Math.max(
      0,
      Number(resData.durationMinutes ?? durationMinutes),
    );
    const todayFocusDelta =
      (isSessionToday ? newFocusMins : 0) - (wasOnToday ? oldFocusMins : 0);
    if (todayFocusDelta !== 0) {
      useUserStore
        .getState()
        .adjustFocusMinutesToday(todayFocusDelta, todayDateKey);
    }

    const oldXp = editingRecord.xpEarned ?? 0;
    const oldCoins = Number(editingRecord.coinsEarned ?? 0);
    const newXp = Number(resData.xpEarned ?? 0);
    const newCoins = Number(resData.coinsEarned ?? 0);
    const xpDelta = newXp - oldXp;
    const coinsDelta = Math.round((newCoins - oldCoins) * 100) / 100;

    let didLevelUp = false;
    if (xpDelta > 0 || coinsDelta > 0) {
      const rewardResult = awardUserRewards(
        Math.max(0, xpDelta),
        Math.max(0, coinsDelta),
        { locale },
      );
      didLevelUp = rewardResult.didLevelUp;
      useOptimisticDashboardStore.getState().addTransaction({
        xpAmount: Math.max(0, xpDelta),
        goldAmount: Math.max(0, coinsDelta),
        transactionType: "FOCUS_COMPLETED",
      });
    }
    if (xpDelta < 0 || coinsDelta < 0) {
      deductUserPenalty(Math.max(0, -xpDelta), Math.max(0, -coinsDelta));
      useOptimisticDashboardStore.getState().addTransaction({
        xpAmount: -Math.abs(Math.min(0, xpDelta)),
        goldAmount: -Math.abs(Math.min(0, coinsDelta)),
        transactionType: "MANUAL_ADJUSTMENT",
        isReversal: true,
      });
    }

    if (!didLevelUp) {
      soundEffects.playCreateSound();
      const hasPositiveDelta = xpDelta > 0 || coinsDelta > 0;
      const hasNegativeDelta = xpDelta < 0 || coinsDelta < 0;
      if (hasNegativeDelta) {
        toast.success(
          t(
            isGamified
              ? "toasts.recordUpdatedWithAdjustment"
              : "toasts.recordUpdatedWithAdjustmentProductivity",
            {
              xp: formatSignedInt(xpDelta),
              coins: formatSignedCoins(coinsDelta, locale),
            },
          ),
        );
      } else if (hasPositiveDelta) {
        toast.success(
          t(
            isGamified
              ? "toasts.recordUpdatedWithGain"
              : "toasts.recordUpdatedWithGainProductivity",
            {
              xp: `${xpDelta}`,
              coins: formatCoins(coinsDelta, { locale }),
            },
          ),
        );
      } else {
        toast.success(t("toasts.recordUpdated"));
      }
    }
  } else if (resData.inventoryItemConsumed) {
    resetTimerIfTargetItemConsumed(
      selectedItemId || editingRecord.inventoryItemId,
    );
    soundEffects.playFocusSessionCompleteSound();
    triggerCelebrationConfetti();
    const queueTitle = resData.inventoryQueueItemTitle;
    toast.success(
      t("toasts.itemCompletedAndLogged"),
      queueTitle
        ? buildAutoConsumedQueueToastOptions({
            queueItemId: resData.inventoryQueueItemId,
            queueItemTitle: queueTitle,
            actionLabel: t("toasts.completeAutoConsumedQueueAction", {
              title: queueTitle,
            }),
            successMessage: t("toasts.autoConsumedQueueCompletedToast", {
              title: queueTitle,
            }),
            errorMessage: t("toasts.autoConsumedQueueCompleteError"),
          })
        : undefined,
    );
  } else {
    soundEffects.playCreateSound();
    if (resData.inventoryItemReactivated) {
      toast.success(
        t(
          isGamified
            ? "toasts.itemRecordUpdatedReactivatedGamified"
            : "toasts.itemRecordUpdatedReactivatedProductivity",
        ),
      );
    } else {
      toast.success(t("toasts.itemRecordUpdated"));
    }
  }

  useUserStore.getState().triggerAchievementCheck();
}

export function applyCreatedFocusRecordSideEffects(params: {
  resData?: FocusRecordResponseDTO;
  targetType: "ACTIVITY" | "ITEM";
  selectedTaskId: string;
  selectedItemId?: string;
  durationMinutes: number;
  resolvedCompletedPomos: number;
  todayDateKey: string;
  isSessionToday: boolean;
  isGamified: boolean;
  locale: AppLocale;
  t: ManualRecordTranslator;
}) {
  const {
    resData,
    targetType,
    selectedTaskId,
    selectedItemId,
    durationMinutes,
    resolvedCompletedPomos,
    todayDateKey,
    isSessionToday,
    isGamified,
    locale,
    t,
  } = params;

  const xp = Number(resData?.xpEarned ?? 0);
  const coins = Number(resData?.coinsEarned ?? 0);

  if (targetType === "ACTIVITY" && selectedTaskId) {
    const createdDuration = Math.max(
      1,
      Number(resData?.durationMinutes ?? durationMinutes),
    );
    dispatchTaskFocusRecorded({
      taskId: selectedTaskId,
      durationMinutes: createdDuration,
      todayDurationMinutes: isSessionToday ? createdDuration : 0,
      cycles: resolvedCompletedPomos,
    });
  }

  if (targetType === "ACTIVITY") {
    const rewardResult = awardUserRewards(xp, coins, { locale });
    if (isSessionToday) {
      const savedDuration = Math.max(
        1,
        Number(resData?.durationMinutes ?? durationMinutes),
      );
      useUserStore
        .getState()
        .recordFocusMinutesToday(savedDuration, todayDateKey);
    }
    if (xp > 0 || coins > 0) {
      useOptimisticDashboardStore.getState().addTransaction({
        xpAmount: xp,
        goldAmount: coins,
        transactionType: "FOCUS_COMPLETED",
      });
    }
    if (!rewardResult.didLevelUp) {
      soundEffects.playCreateSound();
      if (xp > 0 || coins > 0) {
        toast.success(
          t(
            isGamified
              ? "toasts.recordSavedWithRewards"
              : "toasts.recordSavedWithRewardsProductivity",
            {
              xp,
              coins: formatCoins(coins, { locale }),
            },
          ),
        );
      } else {
        toast.success(t("toasts.recordSaved"));
      }
    }
  } else if (resData?.inventoryItemConsumed) {
    resetTimerIfTargetItemConsumed(selectedItemId);
    soundEffects.playFocusSessionCompleteSound();
    triggerCelebrationConfetti();
    const queueTitle = resData.inventoryQueueItemTitle;
    toast.success(
      t("toasts.itemCompletedAndLogged"),
      queueTitle
        ? buildAutoConsumedQueueToastOptions({
            queueItemId: resData.inventoryQueueItemId,
            queueItemTitle: queueTitle,
            actionLabel: t("toasts.completeAutoConsumedQueueAction", {
              title: queueTitle,
            }),
            successMessage: t("toasts.autoConsumedQueueCompletedToast", {
              title: queueTitle,
            }),
            errorMessage: t("toasts.autoConsumedQueueCompleteError"),
          })
        : undefined,
    );
  } else {
    soundEffects.playCreateSound();
    toast.success(t("toasts.itemTimeLogged"));
  }

  if (targetType === "ITEM" || (xp <= 0 && coins <= 0)) {
    useUserStore.getState().triggerAchievementCheck();
  }
}
