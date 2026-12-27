"use client";

import { hasTodoIncrementalBaseline } from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import type {
  ChecklistItem,
  Task,
  TaskEffortSuggestion,
  TaskResponseDTO,
} from "@/types/task";
import {
  calculateTaskPenalty,
  getTaskRewardBreakdown,
  type TaskRewardBreakdown,
} from "@/utils/economy";
import {
  type AwardRewardsResult,
  awardUserRewards,
  deductUserPenalty,
} from "@/utils/gamification";
import { markOnboardingGuideStepIfPending } from "@/utils/onboardingGuideClient";
import {
  normalizeTaskEffortSuggestion,
  resolveEarnedTaskReward,
} from "@/utils/taskEffortPolicy";
import { mapTaskResponseToTask } from "@/utils/taskMapper";

/**
 * Resolve o streak efetivo anterior à ação para cálculos locais de bônus/decaimento
 * alinhados ao backend (`Daily` incrementa o streak na conclusão; `Habit` reinicia em 1).
 */
export function resolveRewardStreakBeforeAction(
  task: {
    type?: string;
    taskType?: string;
    currentStreak?: number;
    streak?: number;
    positiveCount?: number;
  },
  serverStreakAfterAction?: number,
): number {
  const taskType = (task.type ?? task.taskType)?.toLowerCase();
  if (taskType === "daily" && typeof serverStreakAfterAction === "number") {
    return Math.max(0, serverStreakAfterAction - 1);
  }
  if (
    taskType === "habit" &&
    serverStreakAfterAction === 1 &&
    (task.streak ?? 0) >= 1
  ) {
    return 0;
  }
  return task.currentStreak ?? task.streak ?? task.positiveCount ?? 0;
}

/**
 * Identifica se a tarefa concluída era um Afazer (To-Do) reaberto com piso incremental já pago,
 * funcionando tanto com o snapshot pré-conclusão quanto com o DTO retornado pelo foco vinculado.
 */
export function resolveCompletedTaskIncrementalBaseline(
  preCompletionTask?: Task,
  taskData?: TaskResponseDTO,
): boolean {
  if (preCompletionTask) {
    return hasTodoIncrementalBaseline(preCompletionTask);
  }
  if (!taskData || taskData.taskType !== "TODO") {
    return false;
  }
  if (taskData.rewardGranted === false) {
    return (
      (taskData.claimedEffortUnits ?? 0) > 0 ||
      (taskData.claimedXp ?? 0) > 0 ||
      Number(taskData.claimedCoins ?? 0) > 0
    );
  }
  return (
    typeof taskData.claimedXp === "number" &&
    typeof taskData.earnedXp === "number" &&
    taskData.claimedXp > taskData.earnedXp
  );
}

export interface ApplyCompletedTaskRewardParams {
  taskId: string;
  taskData?: TaskResponseDTO;
  preCompletionTask?: Task;
  rollbackChecklist?: ChecklistItem[];
  alreadyRewardedLocally?: boolean;
  upsertOptimisticTask?: boolean;
  locale: AppLocale;
  timeZone?: string | null;
  isGamified: boolean;
  levelUpLabels?: {
    levelUpTitle?: string;
    congratsPrefix?: string;
    congratsSuffix?: string;
  };
}

export interface CompletedTaskRewardOutcome {
  rewardGranted: boolean;
  xp: number;
  gold: number;
  breakdown: TaskRewardBreakdown | null;
  rewardResult: AwardRewardsResult | null;
  hadIncrementalBaseline: boolean;
  effortSuggestion: TaskEffortSuggestion | null;
  autoUpgradedEffort: TaskEffortSuggestion | null;
}

/**
 * Orquestra de forma unificada os efeitos colaterais de conclusão de tarefa
 * (onboarding, snapshot otimista no Dashboard, penalidade tardia Hardcore,
 * cálculo/crédito de XP & moedas e sugestão de elevação de esforço),
 * compartilhado entre `useTaskMutations` (Kanban/Dashboard) e `focusLinkedTaskAction` (Modo Foco).
 */
export function applyCompletedTaskRewardSideEffects({
  taskId,
  taskData,
  preCompletionTask,
  rollbackChecklist,
  alreadyRewardedLocally = false,
  upsertOptimisticTask = false,
  locale,
  timeZone,
  isGamified,
  levelUpLabels,
}: ApplyCompletedTaskRewardParams): CompletedTaskRewardOutcome {
  markOnboardingGuideStepIfPending("COMPLETE_FIRST_TASK");

  const optimisticStore = useOptimisticDashboardStore.getState();
  if (upsertOptimisticTask && taskData) {
    optimisticStore.upsertTask(
      mapTaskResponseToTask(
        taskData,
        preCompletionTask?.columnId || "",
        timeZone,
      ),
    );
  }

  const hadIncrementalBaseline = resolveCompletedTaskIncrementalBaseline(
    preCompletionTask,
    taskData,
  );
  const effortSuggestion = normalizeTaskEffortSuggestion(
    taskData?.effortSuggestion,
  );
  const autoUpgradedEffort = normalizeTaskEffortSuggestion(
    taskData?.autoUpgradedEffort,
  );

  // Prioriza o veredicto explícito do backend (ex.: Dia 2 pós-meia-noite ou To-Do reaberto sem delta)
  const serverAlreadyRewarded =
    taskData?.rewardGranted === false ||
    (taskData?.rewardGranted !== true && alreadyRewardedLocally);

  if (serverAlreadyRewarded) {
    return {
      rewardGranted: false,
      xp: 0,
      gold: 0,
      breakdown: null,
      rewardResult: null,
      hadIncrementalBaseline,
      effortSuggestion,
      autoUpgradedEffort,
    };
  }

  const sourceType = preCompletionTask?.type ?? taskData?.taskType;
  const sourceDifficulty =
    preCompletionTask?.difficulty ?? taskData?.difficulty;
  const sourceImportance =
    preCompletionTask?.importanceType ?? taskData?.importanceType;
  const sourceRepeatType =
    preCompletionTask?.repeatType ?? taskData?.repeatType;
  const sourceResetCounter =
    preCompletionTask?.resetCounter ?? taskData?.resetCounter;
  const sourceHardcore =
    preCompletionTask?.isHardcoreModeEnabled ?? taskData?.isHardcoreModeEnabled;
  const sourceDueDate = preCompletionTask?.dueDate ?? taskData?.dueDate;
  const sourcePenaltyApplied =
    preCompletionTask?.isPenaltyApplied || taskData?.isPenaltyApplied;

  // Se era um To-Do Hardcore atrasado sem penalidade aplicada antes da conclusão,
  // o backend deduz a penalidade antes de conceder a recompensa tardia
  const hasServerPenalty =
    taskData?.penaltyAppliedXp !== undefined ||
    taskData?.penaltyAppliedCoins !== undefined;
  const transitionedOverdueHardcorePenalty = Boolean(
    preCompletionTask &&
      preCompletionTask.type?.toLowerCase() === "todo" &&
      preCompletionTask.isHardcoreModeEnabled &&
      !preCompletionTask.isPenaltyApplied &&
      taskData?.isPenaltyApplied,
  );

  if (hasServerPenalty || transitionedOverdueHardcorePenalty) {
    const overduePenalty = hasServerPenalty
      ? {
          xp: taskData?.penaltyAppliedXp ?? 0,
          gold: Number(taskData?.penaltyAppliedCoins ?? 0),
        }
      : calculateTaskPenalty({
          taskType: sourceType,
          difficulty: sourceDifficulty,
          importanceType: sourceImportance,
          repeatType: sourceRepeatType,
          resetCounter: sourceResetCounter,
          currentStreak:
            preCompletionTask?.currentStreak ?? preCompletionTask?.streak ?? 0,
          isHardcoreModeEnabled: sourceHardcore,
          dueDate: sourceDueDate,
          checklist: rollbackChecklist,
          timeZone,
        });
    const penaltyResult = deductUserPenalty(
      overduePenalty.xp,
      overduePenalty.gold,
    );
    optimisticStore.addTransaction({
      xpAmount: -penaltyResult.xpDeducted,
      goldAmount: -penaltyResult.coinsDeducted,
      transactionType: "TASK_FAILED",
    });
  }

  const rewardStreak = resolveRewardStreakBeforeAction(
    preCompletionTask ?? {
      taskType: taskData?.taskType,
      currentStreak: taskData?.currentStreak,
    },
    taskData?.currentStreak,
  );

  const breakdown = getTaskRewardBreakdown({
    taskType: sourceType,
    difficulty: sourceDifficulty,
    importanceType: sourceImportance,
    repeatType: sourceRepeatType,
    resetCounter: sourceResetCounter,
    currentStreak: rewardStreak,
    isHardcoreModeEnabled: sourceHardcore,
    hardcoreBonusEligibleFrom:
      preCompletionTask?.hardcoreBonusEligibleFrom ??
      taskData?.hardcoreBonusEligibleFrom,
    hardcoreBonusEligibleToday:
      preCompletionTask?.hardcoreBonusEligibleToday ??
      taskData?.hardcoreBonusEligibleToday,
    hardcoreBonusQuotaUsedToday:
      preCompletionTask?.hardcoreBonusQuotaUsedToday ??
      taskData?.hardcoreBonusQuotaUsedToday,
    hardcoreBonusQuotaLimit:
      preCompletionTask?.hardcoreBonusQuotaLimit ??
      taskData?.hardcoreBonusQuotaLimit,
    dueDate: sourceDueDate,
    isPenaltyApplied: sourcePenaltyApplied,
    claimedXp: preCompletionTask?.claimedXp,
    claimedCoins: preCompletionTask?.claimedCoins,
    claimedEffortUnits: preCompletionTask?.claimedEffortUnits,
    claimedDifficulty: preCompletionTask?.claimedDifficulty,
    checklist: taskData?.checklist ?? rollbackChecklist,
    locale,
    timeZone,
    isGamified,
  });

  const { xp, gold } = resolveEarnedTaskReward(taskData, breakdown.finalReward);
  const rewardResult = awardUserRewards(xp, gold, {
    locale,
    levelUpTitle: levelUpLabels?.levelUpTitle,
    congratsPrefix: levelUpLabels?.congratsPrefix,
    congratsSuffix: levelUpLabels?.congratsSuffix,
    isTaskCompletion: true,
  });

  optimisticStore.addTransaction({
    referenceId: taskId,
    xpAmount: xp,
    goldAmount: gold,
    transactionType: "TASK_COMPLETED",
  });

  return {
    rewardGranted: true,
    xp,
    gold,
    breakdown,
    rewardResult,
    hadIncrementalBaseline,
    effortSuggestion,
    autoUpgradedEffort,
  };
}
