import { toast } from "sonner";
import { changeTaskStatus } from "@/actions/taskActions";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import { pauseAmbientIfSynced } from "@/store/focus/focusAmbientSync";
import {
  buildIdleTimerPatch,
  dismissLinkedTaskPromptToasts,
  type FocusStoreGetter,
  type FocusStoreSetter,
  notifyFocusSessionSaved,
} from "@/store/focus/focusTimerState";
import { stopGlobalTicker } from "@/store/focus/focusTimerTicker";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { isNextRedirectError } from "@/utils/authRedirect";
import { triggerCelebrationConfetti } from "@/utils/confetti";
import { formatCoins, getTaskRewardBreakdown } from "@/utils/economy";
import { resolveLinkedTask } from "@/utils/focusFormatters";
import {
  getBrowserDocumentLocale,
  tStoreMsg,
  updateDocumentTitle,
} from "@/utils/focusTimerBrowser";
import { awardUserRewards, deductUserPenalty } from "@/utils/gamification";
import { soundEffects } from "@/utils/soundEffects";
import {
  normalizeTaskEffortSuggestion,
  resolveEarnedTaskReward,
} from "@/utils/taskEffortPolicy";
import {
  buildEffortSuggestionLine,
  buildEffortUpgradeToastAction,
  type EffortUpgradeLabels,
  showStandaloneEffortUpgradeToast,
} from "@/utils/taskEffortToast";

let isCompletingLinkedTaskGuard = false;

/**
 * Conclui uma tarefa vinculada ao foco atual (salvando a sessão ativa se já tiver >= 60s),
 * aplica recompensas/estrela, dispara eventos de sincronização e limpa ou desvincula o alvo.
 */
export async function executeCompleteLinkedTask(
  set: FocusStoreSetter,
  get: FocusStoreGetter,
  taskId: string,
  taskName?: string,
): Promise<boolean> {
  if (isCompletingLinkedTaskGuard || get().isCompletingLinkedTask) {
    return false;
  }
  isCompletingLinkedTaskGuard = true;
  set({ isCompletingLinkedTask: true });
  dismissLinkedTaskPromptToasts(taskId);

  try {
    const stateBeforeComplete = get();
    const { taskId: currentTargetTaskId } = resolveLinkedTask(
      stateBeforeComplete.target,
    );
    const isLinkedToTarget = currentTargetTaskId === taskId;
    if (
      isLinkedToTarget &&
      stateBeforeComplete.phase === "WORK" &&
      stateBeforeComplete.elapsedSeconds >= 60
    ) {
      const sessionSaved = await get().completeSession(undefined, {
        suppressCompleteSound: true,
        suppressLinkedTaskAction: true,
        suppressSuccessToast: true,
      });
      if (!sessionSaved) {
        return false;
      }
    }

    const res = await changeTaskStatus(taskId, "COMPLETED");
    if (res.success) {
      dismissLinkedTaskPromptToasts(taskId);
      const taskData = res.data;
      const isAlreadyCompletedNoOp = taskData?.statusChanged === false;
      if (!isAlreadyCompletedNoOp) {
        const locale = getBrowserDocumentLocale();
        const userTimeZone = useUserStore.getState().user?.timezone;
        const resolvedName =
          taskName || taskData?.name || tStoreMsg("defaultTaskName");
        const rewardGranted = taskData?.rewardGranted !== false;
        const isGamified = useUIStore.getState().experienceMode === "GAMIFIED";

        const effortSuggestion = normalizeTaskEffortSuggestion(
          taskData?.effortSuggestion,
        );
        const isDailyTask = taskData?.taskType === "DAILY";
        const effortLabels: EffortUpgradeLabels = {
          getDifficultyLabel: (diff) => tStoreMsg(`effortDifficulty${diff}`),
          actionLabel: (deltaXp, xpUnit) =>
            tStoreMsg("effortUpgradeAction", { deltaXp, xpUnit }),
          suggestionLine: (params) => tStoreMsg("effortUpgradeLine", params),
          standalonePrompt: (params) =>
            tStoreMsg(
              isDailyTask
                ? "effortUpgradeStandaloneDaily"
                : "effortUpgradeStandaloneTodo",
              params,
            ),
          successToast: (params) => tStoreMsg("effortUpgradeSuccess", params),
          errorToast: tStoreMsg("effortUpgradeError"),
          xpUnit: tStoreMsg(
            isGamified ? "xpUnitGamified" : "xpUnitProductivity",
          ),
          coinsUnit: tStoreMsg(
            isGamified ? "coinsUnitGamified" : "coinsUnitProductivity",
          ),
        };
        const effortToastAction = effortSuggestion
          ? buildEffortUpgradeToastAction({
              taskId,
              suggestion: effortSuggestion,
              locale,
              labels: effortLabels,
            })
          : undefined;
        const effortSuggestionLine = effortSuggestion
          ? buildEffortSuggestionLine(effortSuggestion, locale, effortLabels)
          : null;

        if (!rewardGranted) {
          soundEffects.playTaskCompleteSound();
          triggerCelebrationConfetti();
          toast.success(
            tStoreMsg("linkedTaskCompletedNoRewardToast", {
              name: resolvedName,
            }),
            effortToastAction || effortSuggestionLine
              ? {
                  description: effortSuggestionLine ?? undefined,
                  action: effortToastAction,
                  duration: 9500,
                }
              : undefined,
          );
        } else {
          const rewardStreak =
            taskData?.taskType === "DAILY" &&
            typeof taskData.currentStreak === "number"
              ? Math.max(0, taskData.currentStreak - 1)
              : taskData?.currentStreak;
          const optimisticStore = useOptimisticDashboardStore.getState();

          if (
            taskData?.penaltyAppliedXp !== undefined ||
            taskData?.penaltyAppliedCoins !== undefined
          ) {
            const penaltyResult = deductUserPenalty(
              taskData.penaltyAppliedXp ?? 0,
              Number(taskData.penaltyAppliedCoins ?? 0),
            );
            optimisticStore.addTransaction({
              xpAmount: -penaltyResult.xpDeducted,
              goldAmount: -penaltyResult.coinsDeducted,
              transactionType: "TASK_FAILED",
            });
          }

          const breakdown = getTaskRewardBreakdown({
            taskType: taskData?.taskType,
            difficulty: taskData?.difficulty,
            importanceType: taskData?.importanceType,
            repeatType: taskData?.repeatType,
            resetCounter: taskData?.resetCounter,
            currentStreak: rewardStreak,
            isHardcoreModeEnabled: taskData?.isHardcoreModeEnabled,
            dueDate: taskData?.dueDate,
            isPenaltyApplied: taskData?.isPenaltyApplied,
            claimedXp: taskData?.claimedXp,
            claimedCoins: taskData?.claimedCoins,
            claimedEffortUnits: taskData?.claimedEffortUnits,
            claimedDifficulty: taskData?.claimedDifficulty,
            checklist: taskData?.checklist,
            locale,
            timeZone: userTimeZone,
            isGamified,
          });
          const { xp, gold } = resolveEarnedTaskReward(
            taskData,
            breakdown.finalReward,
          );
          const rewardResult = awardUserRewards(xp, gold, {
            locale,
            isTaskCompletion: true,
          });
          optimisticStore.addTransaction({
            referenceId: taskId,
            xpAmount: xp,
            goldAmount: gold,
            transactionType: "TASK_COMPLETED",
          });

          if (!rewardResult.didLevelUp) {
            soundEffects.playTaskCompleteSound();
            triggerCelebrationConfetti();
            if (xp > 0 || gold > 0) {
              const baseMessage = tStoreMsg(
                isGamified
                  ? "linkedTaskCompletedRewardsToast"
                  : "linkedTaskCompletedRewardsToastProductivity",
                {
                  name: resolvedName,
                  xp,
                  coins: formatCoins(gold, { locale }),
                },
              );
              toast.success(
                baseMessage,
                effortToastAction || effortSuggestionLine
                  ? {
                      description: effortSuggestionLine ?? undefined,
                      action: effortToastAction,
                      duration: 9500,
                    }
                  : undefined,
              );
            } else {
              const baseMessage = tStoreMsg("linkedTaskCompletedToast", {
                name: resolvedName,
              });
              toast.success(
                baseMessage,
                effortToastAction || effortSuggestionLine
                  ? {
                      description: effortSuggestionLine ?? undefined,
                      action: effortToastAction,
                      duration: 9500,
                    }
                  : undefined,
              );
            }
          } else if (effortSuggestion) {
            showStandaloneEffortUpgradeToast({
              taskId,
              suggestion: effortSuggestion,
              locale,
              labels: effortLabels,
            });
          }
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("habitparty:task-completed-from-focus", {
              detail: { taskId, updatedTask: res.data },
            }),
          );
          window.dispatchEvent(
            new CustomEvent("habitparty:tasks-changed", {
              detail: { completedToday: true },
            }),
          );
        }
      }
      let shouldFinalizeDirectTaskSession = false;
      set((prev) => {
        if (!prev.target) return prev;
        const { taskId: currentTaskId } = resolveLinkedTask(prev.target);
        if (currentTaskId !== taskId) return prev;
        if (prev.target.type === "activity") {
          return {
            ...prev,
            target: {
              ...prev.target,
              taskId: undefined,
              taskName: undefined,
            },
          };
        }
        shouldFinalizeDirectTaskSession = true;
        return {
          ...prev,
          ...buildIdleTimerPatch(DEFAULT_POMO_MINUTES * 60, {
            mode: "POMO",
            target: null,
          }),
        };
      });
      if (shouldFinalizeDirectTaskSession) {
        stopGlobalTicker();
        pauseAmbientIfSynced();
        updateDocumentTitle(get());
        notifyFocusSessionSaved();
      }
      return true;
    }
    toast.error(res.error || tStoreMsg("linkedTaskCompleteFailedToast"));
    return false;
  } catch (err) {
    if (isNextRedirectError(err)) {
      return false;
    }
    toast.error(tStoreMsg("linkedTaskCompleteFailedToast"));
    return false;
  } finally {
    isCompletingLinkedTaskGuard = false;
    set({ isCompletingLinkedTask: false });
  }
}
