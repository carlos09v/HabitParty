import { toast } from "sonner";
import { createFocusRecord } from "@/actions/focusActions";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import { dispatchTaskFocusRecorded } from "@/hooks/useFocusTaskSync";
import { pauseAmbientIfSynced } from "@/store/focus/focusAmbientSync";
import {
  buildIdleTimerPatch,
  dismissLinkedTaskPromptToasts,
  type FocusStoreGetter,
  type FocusStoreSetter,
  type FocusTimerStoreState,
  notifyFocusSessionSaved,
  registerLinkedTaskPromptToast,
  unregisterLinkedTaskPromptToast,
} from "@/store/focus/focusTimerState";
import {
  startGlobalTicker,
  stopGlobalTicker,
} from "@/store/focus/focusTimerTicker";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type { FocusRecordType } from "@/types/focus";
import { isNextRedirectError } from "@/utils/authRedirect";
import { triggerCelebrationConfetti } from "@/utils/confetti";
import {
  getTodayDateString,
  parseServerDate,
  toLocalISOString,
} from "@/utils/date";
import { formatCoins } from "@/utils/economy";
import {
  formatDurationMinSec,
  isBreakPhase,
  resolveLinkedTask,
} from "@/utils/focusFormatters";
import { buildAutoConsumedQueueToastOptions } from "@/utils/focusQueueCompletion";
import {
  getBrowserDocumentLocale,
  tStoreMsg,
  updateDocumentTitle,
} from "@/utils/focusTimerBrowser";
import { awardUserRewards } from "@/utils/gamification";
import { markOnboardingGuideStepIfPending } from "@/utils/onboardingGuideClient";
import { soundEffects } from "@/utils/soundEffects";

let isCompletingSessionGuard = false;

export function isFocusSessionCompleting(state: FocusTimerStoreState): boolean {
  return isCompletingSessionGuard || state.isSavingSession;
}

interface CompleteSessionOptions {
  suppressCompleteSound?: boolean;
  suppressLinkedTaskAction?: boolean;
  suppressSuccessToast?: boolean;
}

function notifyInventoryCompletion(
  state: FocusTimerStoreState,
  exactSeconds: number,
  resData: unknown,
) {
  soundEffects.playFocusSessionCompleteSound();
  const recordData = resData as
    | {
        inventoryItemConsumed?: boolean;
        inventoryQueueItemId?: string | null;
        inventoryQueueItemTitle?: string | null;
      }
    | undefined;
  const wasAutoConsumed = Boolean(recordData?.inventoryItemConsumed);
  const isFinished =
    wasAutoConsumed ||
    state.secondsRemaining <= 1 ||
    exactSeconds >= state.totalDurationSeconds;
  if (wasAutoConsumed) {
    triggerCelebrationConfetti();
    const queueTitle = recordData?.inventoryQueueItemTitle;
    const queueToastOptions = queueTitle
      ? buildAutoConsumedQueueToastOptions({
          queueItemId: recordData?.inventoryQueueItemId,
          queueItemTitle: queueTitle,
          actionLabel: tStoreMsg("completeAutoConsumedQueueAction", {
            title: queueTitle,
          }),
          successMessage: tStoreMsg("autoConsumedQueueCompletedToast", {
            title: queueTitle,
          }),
          errorMessage: tStoreMsg("autoConsumedQueueCompleteError"),
        })
      : undefined;
    toast.success(tStoreMsg("couponAutoConsumedToast"), queueToastOptions);
    useUserStore.getState().triggerAchievementCheck();
  } else if (isFinished) {
    triggerCelebrationConfetti();
    toast.success(tStoreMsg("couponTimeDepletedToast"));
    useUserStore.getState().triggerAchievementCheck();
  } else {
    const timeStr = formatDurationMinSec(exactSeconds);
    toast.success(tStoreMsg("couponTimeDeductedToast", { time: timeStr }));
  }
}

function notifyStandardCompletion(
  resData: unknown,
  exactSeconds: number,
  resolvedTaskId: string | undefined,
  resolvedTaskName: string | undefined,
  options: CompleteSessionOptions | undefined,
  get: FocusStoreGetter,
) {
  const timeStr = formatDurationMinSec(exactSeconds);
  const recordData = resData as
    | { xpEarned?: number; coinsEarned?: number; endTime?: string }
    | undefined;
  const xp = recordData?.xpEarned ?? 0;
  const coins = recordData?.coinsEarned ?? 0;
  const locale = getBrowserDocumentLocale();

  const rewardResult = awardUserRewards(xp, coins, { locale });
  if (xp > 0 || coins > 0) {
    useOptimisticDashboardStore.getState().addTransaction({
      createdAt: recordData?.endTime,
      xpAmount: xp,
      goldAmount: coins,
      transactionType: "FOCUS_COMPLETED",
    });
  } else {
    useUserStore.getState().triggerAchievementCheck();
  }

  let taskActionTriggered = false;
  const taskAction =
    resolvedTaskId && !options?.suppressLinkedTaskAction
      ? {
          label: tStoreMsg("completeLinkedTaskAction"),
          onClick: () => {
            if (taskActionTriggered) return;
            taskActionTriggered = true;
            dismissLinkedTaskPromptToasts(resolvedTaskId);
            void get().completeLinkedTask(resolvedTaskId, resolvedTaskName);
          },
        }
      : undefined;

  const buildTaskPromptToastOptions = () => {
    if (!taskAction || !resolvedTaskId) return undefined;
    dismissLinkedTaskPromptToasts(resolvedTaskId);
    return {
      action: taskAction,
      duration: 8000,
      onDismiss: (t: { id: string | number }) =>
        unregisterLinkedTaskPromptToast(resolvedTaskId, t.id),
      onAutoClose: (t: { id: string | number }) =>
        unregisterLinkedTaskPromptToast(resolvedTaskId, t.id),
    };
  };

  if (!rewardResult.didLevelUp) {
    if (!options?.suppressCompleteSound) {
      soundEffects.playFocusSessionCompleteSound();
    }
    if (!options?.suppressSuccessToast) {
      const toastOptions = buildTaskPromptToastOptions();
      if (xp > 0 || coins > 0) {
        const isGamified = useUIStore.getState().experienceMode === "GAMIFIED";
        const toastId = toast.success(
          tStoreMsg(
            isGamified
              ? "sessionCompletedRewardsToast"
              : "sessionCompletedRewardsToastProductivity",
            {
              time: timeStr,
              xp,
              coins: formatCoins(Number(coins), { locale }),
            },
          ),
          toastOptions,
        );
        if (resolvedTaskId && taskAction) {
          registerLinkedTaskPromptToast(resolvedTaskId, toastId);
        }
      } else {
        const toastId = toast.success(
          tStoreMsg("sessionCompletedLoggedToast", { time: timeStr }),
          toastOptions,
        );
        if (resolvedTaskId && taskAction) {
          registerLinkedTaskPromptToast(resolvedTaskId, toastId);
        }
      }
    }
  } else if (taskAction && resolvedTaskId && !options?.suppressSuccessToast) {
    const toastOptions = buildTaskPromptToastOptions();
    const toastId = toast.info(
      tStoreMsg("levelUpLinkedTaskPrompt", {
        name: resolvedTaskName || tStoreMsg("defaultTaskName"),
      }),
      toastOptions,
    );
    registerLinkedTaskPromptToast(resolvedTaskId, toastId);
  }
}

/**
 * Persiste uma sessão de foco concluída no backend, atualiza cache otimista/gamificação,
 * exibe toasts de feedback e reinicia o estado do timer.
 */
export async function executeCompleteSession(
  set: FocusStoreSetter,
  get: FocusStoreGetter,
  notes?: string,
  options?: CompleteSessionOptions,
): Promise<boolean> {
  if (isFocusSessionCompleting(get())) {
    return false;
  }

  const state = get();
  if (isBreakPhase(state.phase)) {
    get().skipBreak();
    return true;
  }

  if (!state.target) {
    const isGamified = useUIStore.getState().experienceMode === "GAMIFIED";
    toast.warning(
      tStoreMsg(
        isGamified
          ? "linkTargetBeforeSaveToast"
          : "linkTargetBeforeSaveToastProductivity",
      ),
    );
    return false;
  }

  const isInventory = state.target.type === "inventory";
  const elapsed = state.elapsedSeconds;
  const isDepletedInventory =
    isInventory && state.secondsRemaining <= 1 && elapsed > 0;
  if (elapsed < 60 && !isDepletedInventory) {
    toast.warning(tStoreMsg("minDurationWarningToast"));
    return false;
  }

  const wasRunning =
    state.isActive &&
    !state.isPaused &&
    !(isInventory && state.secondsRemaining <= 1);
  isCompletingSessionGuard = true;
  set({ isSavingSession: true });
  stopGlobalTicker();

  const now = new Date();
  const exactSeconds = Math.max(1, elapsed);
  const userTimeZone = useUserStore.getState().user?.timezone;
  const endTime = toLocalISOString(now, userTimeZone);
  const startTime = toLocalISOString(
    new Date(now.getTime() - exactSeconds * 1000),
    userTimeZone,
  );

  const recordType: FocusRecordType = isInventory ? "STOPWATCH" : state.mode;
  const pomoTargetMinutes =
    recordType === "POMO"
      ? Math.max(1, Math.round(state.totalDurationSeconds / 60))
      : undefined;
  const isCompletedPomo =
    !isInventory &&
    state.mode === "POMO" &&
    exactSeconds >= state.totalDurationSeconds;

  const resolvedActivityId =
    !isInventory && state.target?.type === "activity"
      ? state.target.id
      : undefined;
  const { taskId: resolvedTaskId, taskName: resolvedTaskName } =
    resolveLinkedTask(state.target);

  try {
    const res = await createFocusRecord({
      focusActivityId: resolvedActivityId,
      inventoryItemId: isInventory ? state.target?.id : undefined,
      taskId: resolvedTaskId,
      recordType,
      completedPomos: isCompletedPomo ? 1 : 0,
      pomoTargetMinutes,
      autoConsumeOnDepletion: isInventory ? true : undefined,
      anchorToServerTime: true,
      startTime,
      endTime,
      notes:
        (notes !== undefined ? notes : state.sessionNotes)?.trim() || undefined,
    });

    if (res.success) {
      const serverDurationMinutes =
        typeof res.data?.durationMinutes === "number" &&
        res.data.durationMinutes > 0
          ? res.data.durationMinutes
          : Math.max(1, Math.floor(exactSeconds / 60));
      if (resolvedTaskId) {
        dispatchTaskFocusRecorded({
          taskId: resolvedTaskId,
          durationMinutes: serverDurationMinutes,
          todayDurationMinutes: serverDurationMinutes,
          cycles: isCompletedPomo ? 1 : 0,
          activityId: resolvedActivityId,
        });
      }

      if (isInventory) {
        notifyInventoryCompletion(state, exactSeconds, res.data);
      } else {
        markOnboardingGuideStepIfPending("COMPLETE_FIRST_FOCUS");
        const recordedDurationMinutes = Math.max(
          0,
          Math.floor(exactSeconds / 60),
        );
        if (recordedDurationMinutes > 0) {
          const serverEndDate = parseServerDate(res.data?.endTime) ?? now;
          useUserStore
            .getState()
            .recordFocusMinutesToday(
              recordedDurationMinutes,
              getTodayDateString(serverEndDate, userTimeZone),
            );
        }
        notifyStandardCompletion(
          res.data,
          exactSeconds,
          resolvedTaskId,
          resolvedTaskName,
          options,
          get,
        );
      }

      stopGlobalTicker();
      pauseAmbientIfSynced();
      set((prev) =>
        buildIdleTimerPatch(
          isInventory
            ? DEFAULT_POMO_MINUTES * 60
            : prev.totalDurationSeconds || DEFAULT_POMO_MINUTES * 60,
          {
            target: isInventory ? null : prev.target,
            completedCycles: isCompletedPomo
              ? prev.completedCycles + 1
              : prev.completedCycles,
          },
        ),
      );
      updateDocumentTitle(get());

      // Notifica componentes inscritos fora da store reativa (ex: router.refresh())
      notifyFocusSessionSaved();
      return true;
    }

    if (wasRunning) {
      startGlobalTicker(() => get().tick());
    }
    toast.error(res.error || tStoreMsg("saveSessionFailedToast"));
    return false;
  } catch (err) {
    if (isNextRedirectError(err)) {
      return false;
    }
    if (wasRunning) {
      startGlobalTicker(() => get().tick());
    }
    toast.error(tStoreMsg("saveSessionServerErrorToast"));
    return false;
  } finally {
    isCompletingSessionGuard = false;
    set({ isSavingSession: false });
  }
}
