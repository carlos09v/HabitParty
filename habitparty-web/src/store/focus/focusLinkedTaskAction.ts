import { toast } from "sonner";
import { changeTaskStatus } from "@/actions/taskActions";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import { pauseAmbientIfSynced } from "@/store/focus/focusAmbientSync";
import {
  buildIdleTimerPatch,
  dismissLinkedTaskPromptToasts,
  type FocusStoreGetter,
  type FocusStoreSetter,
} from "@/store/focus/focusTimerState";
import { stopGlobalTicker } from "@/store/focus/focusTimerTicker";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { clearBoardStaleIfNoPendingMoves } from "@/store/workspaceStore";
import { isNextRedirectError } from "@/utils/authRedirect";
import { triggerCelebrationConfetti } from "@/utils/confetti";
import { formatCoins } from "@/utils/economy";
import { resolveLinkedTask } from "@/utils/focusFormatters";
import {
  getBrowserDocumentLocale,
  tStoreMsg,
  updateDocumentTitle,
} from "@/utils/focusTimerBrowser";
import { soundEffects } from "@/utils/soundEffects";
import { applyCompletedTaskRewardSideEffects } from "@/utils/taskCompletionRewards";
import {
  buildAutoUpgradedEffortLine,
  buildEffortSuggestionLine,
  buildEffortUpgradeToastAction,
  type EffortUpgradeLabels,
  showStandaloneAutoUpgradedEffortToast,
  showStandaloneEffortUpgradeToast,
} from "@/utils/taskEffortToast";
import { mapTaskResponseToTask } from "@/utils/taskMapper";
import { applyOptimisticTodayTaskBadgeForToggle } from "@/utils/todayTasksBadgeSync";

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
      clearBoardStaleIfNoPendingMoves();
      dismissLinkedTaskPromptToasts(taskId);
      const taskData = res.data;
      const isAlreadyCompletedNoOp = taskData?.statusChanged === false;
      if (!isAlreadyCompletedNoOp) {
        const locale = getBrowserDocumentLocale();
        const userTimeZone = useUserStore.getState().user?.timezone;
        if (taskData) {
          const mappedTask = mapTaskResponseToTask(taskData, "", userTimeZone);
          applyOptimisticTodayTaskBadgeForToggle(
            {
              ...mappedTask,
              completed: false,
              lastCompletedAt: undefined,
            },
            true,
            userTimeZone,
          );
        }
        const resolvedName =
          taskName || taskData?.name || tStoreMsg("defaultTaskName");
        const isGamified = useUIStore.getState().experienceMode === "GAMIFIED";

        const rewardOutcome = applyCompletedTaskRewardSideEffects({
          taskId,
          taskData,
          upsertOptimisticTask: true,
          locale,
          timeZone: userTimeZone,
          isGamified,
        });

        const {
          rewardGranted,
          xp,
          gold,
          rewardResult,
          hadIncrementalBaseline,
          effortSuggestion,
          autoUpgradedEffort,
        } = rewardOutcome;

        const isDailyTask = taskData?.taskType === "DAILY";
        const effortLabels: EffortUpgradeLabels = {
          getDifficultyLabel: (diff) => tStoreMsg(`effortDifficulty${diff}`),
          actionLabel: (deltaXp, xpUnit) =>
            tStoreMsg("effortUpgradeAction", { deltaXp, xpUnit }),
          suggestionLine: (params) => tStoreMsg("effortUpgradeLine", params),
          autoAppliedLine: (params) =>
            tStoreMsg("effortAutoUpgradedLine", params),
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
        const autoUpgradedLine = autoUpgradedEffort
          ? buildAutoUpgradedEffortLine(
              autoUpgradedEffort,
              locale,
              effortLabels,
            )
          : null;

        if (!rewardGranted) {
          soundEffects.playTaskCompleteSound();
          triggerCelebrationConfetti();
          const noRewardKey = hadIncrementalBaseline
            ? isGamified
              ? "linkedTaskCompletedIncrementalNoDeltaToast"
              : "linkedTaskCompletedIncrementalNoDeltaToastProductivity"
            : "linkedTaskCompletedNoRewardToast";
          toast.success(
            tStoreMsg(noRewardKey, { name: resolvedName }),
            effortToastAction || effortSuggestionLine
              ? {
                  description: effortSuggestionLine ?? undefined,
                  action: effortToastAction,
                  duration: 9500,
                }
              : undefined,
          );
        } else if (!rewardResult?.didLevelUp) {
          soundEffects.playTaskCompleteSound();
          triggerCelebrationConfetti();
          if (xp > 0 || gold > 0) {
            const rewardsKey = hadIncrementalBaseline
              ? isGamified
                ? "linkedTaskCompletedIncrementalRewardsToast"
                : "linkedTaskCompletedIncrementalRewardsToastProductivity"
              : isGamified
                ? "linkedTaskCompletedRewardsToast"
                : "linkedTaskCompletedRewardsToastProductivity";
            const baseMessage = tStoreMsg(rewardsKey, {
              name: resolvedName,
              xp,
              coins: formatCoins(gold, { locale }),
            });
            toast.success(
              baseMessage,
              effortToastAction || effortSuggestionLine
                ? {
                    description: effortSuggestionLine ?? undefined,
                    action: effortToastAction,
                    duration: 9500,
                  }
                : autoUpgradedLine
                  ? { description: autoUpgradedLine, duration: 6000 }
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
                : autoUpgradedLine
                  ? { description: autoUpgradedLine, duration: 6000 }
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
        } else if (autoUpgradedEffort) {
          showStandaloneAutoUpgradedEffortToast({
            upgraded: autoUpgradedEffort,
            locale,
            labels: effortLabels,
          });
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
