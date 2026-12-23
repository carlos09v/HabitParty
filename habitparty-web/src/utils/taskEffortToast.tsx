"use client";

import { toast } from "sonner";
import { upgradeTaskCompletionEffort } from "@/actions/taskActions";
import { dispatchTaskEffortUpgraded } from "@/hooks/useFocusTaskSync";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type {
  TaskDifficultyOption,
  TaskEffortSuggestion,
  TaskResponseDTO,
} from "@/types/task";
import { isNextRedirectError } from "@/utils/authRedirect";
import {
  getDateKeyInTimeZone,
  getTodayDateString,
  parseServerDate,
} from "@/utils/date";
import { formatCoins } from "@/utils/economy";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { awardUserRewards } from "@/utils/gamification";
import { soundEffects } from "@/utils/soundEffects";
import { mapTaskResponseToTask } from "@/utils/taskMapper";

/** Trava compartilhada entre toast e popover para impedir requisições duplicadas para a mesma tarefa. */
const inFlightEffortUpgradeTaskIds = new Set<string>();

export interface EffortUpgradeLabels {
  getDifficultyLabel: (difficulty: TaskDifficultyOption) => string;
  actionLabel: (deltaXp: number, xpUnit: string) => string;
  suggestionLine?: (params: {
    time: string;
    tier: string;
    deltaXp: number;
    deltaCoins: string;
    xpUnit: string;
    coinsUnit: string;
  }) => string;
  autoAppliedLine?: (params: {
    time: string;
    tier: string;
    deltaXp: number;
    deltaCoins: string;
    xpUnit: string;
    coinsUnit: string;
  }) => string;
  standalonePrompt?: (params: {
    time: string;
    tier: string;
    deltaXp: number;
    deltaCoins: string;
    xpUnit: string;
    coinsUnit: string;
  }) => string;
  successToast: (params: {
    tier: string;
    deltaXp: number;
    deltaCoins: string;
    xpUnit: string;
    coinsUnit: string;
  }) => string;
  errorToast: string;
  xpUnit: string;
  coinsUnit: string;
  levelUpTitle?: string;
  congratsPrefix?: string;
  congratsSuffix?: string;
}

export function formatSuggestedTierLabel(
  difficulty: TaskDifficultyOption,
  effortUnits: number,
  getDifficultyLabel: (difficulty: TaskDifficultyOption) => string,
): string {
  const baseLabel = getDifficultyLabel(difficulty);
  return difficulty === "HARD" && effortUnits > 1
    ? `${baseLabel} (${effortUnits}x)`
    : baseLabel;
}

export interface ExecuteEffortUpgradeParams {
  taskId: string;
  suggestion: TaskEffortSuggestion;
  locale: AppLocale;
  labels: EffortUpgradeLabels;
  onUpgraded?: (updatedTaskDto: TaskResponseDTO) => void;
}

/**
 * Executa a chamada ao servidor para elevar o esforço da conclusão recente,
 * atualiza saldos/transações otimistas, sincroniza o board via evento global e exibe feedback.
 */
export async function executeTaskEffortUpgrade({
  taskId,
  suggestion,
  locale,
  labels,
  onUpgraded,
}: ExecuteEffortUpgradeParams): Promise<boolean> {
  if (inFlightEffortUpgradeTaskIds.has(taskId)) {
    return false;
  }
  inFlightEffortUpgradeTaskIds.add(taskId);
  try {
    const res = await upgradeTaskCompletionEffort(taskId);
    if (!res.success || !res.data) {
      toast.error((!res.success ? res.error : undefined) || labels.errorToast);
      return false;
    }

    const deltaXp = Math.max(0, res.data.earnedXp ?? suggestion.deltaXp);
    const deltaCoins = Math.max(
      0,
      Number(res.data.earnedCoins ?? suggestion.deltaCoins),
    );

    const userTimeZone = useUserStore.getState().user?.timezone;
    const todayIso = getTodayDateString(new Date(), userTimeZone);
    const parsedCompletedAt = res.data.lastCompletedAt
      ? parseServerDate(res.data.lastCompletedAt)
      : null;
    const isCompletedToday = Boolean(
      parsedCompletedAt &&
        getDateKeyInTimeZone(parsedCompletedAt, userTimeZone) === todayIso,
    );

    const rewardResult = awardUserRewards(deltaXp, deltaCoins, {
      locale,
      levelUpTitle: labels.levelUpTitle,
      congratsPrefix: labels.congratsPrefix,
      congratsSuffix: labels.congratsSuffix,
      isTaskCompletion: isCompletedToday,
    });

    const optimisticStore = useOptimisticDashboardStore.getState();
    optimisticStore.adjustTaskTransaction({
      taskId,
      deltaXp,
      deltaCoins,
    });
    optimisticStore.upsertTask({
      ...mapTaskResponseToTask(res.data, "", userTimeZone),
      effortSuggestion: null,
    });

    onUpgraded?.(res.data);
    dispatchTaskEffortUpgraded({
      taskId,
      updatedTask: res.data,
    });

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("habitparty:tasks-changed"));
    }

    useUserStore.getState().triggerAchievementCheck();

    if (!rewardResult.didLevelUp) {
      soundEffects.playTaskCompleteSound();
      const tier = formatSuggestedTierLabel(
        suggestion.suggestedDifficulty,
        suggestion.suggestedEffortUnits,
        labels.getDifficultyLabel,
      );
      toast.success(
        labels.successToast({
          tier,
          deltaXp,
          deltaCoins: formatCoins(deltaCoins, { locale }),
          xpUnit: labels.xpUnit,
          coinsUnit: labels.coinsUnit,
        }),
      );
    }

    return true;
  } catch (err) {
    if (isNextRedirectError(err)) {
      throw err;
    }
    toast.error(labels.errorToast);
    return false;
  } finally {
    inFlightEffortUpgradeTaskIds.delete(taskId);
  }
}

/**
 * Constrói o botão de ação idempotente (protegido contra clique duplo) para o toast inteligente.
 */
export function buildEffortUpgradeToastAction(
  params: ExecuteEffortUpgradeParams,
) {
  let upgrading = false;
  const { suggestion, labels } = params;
  return {
    label: labels.actionLabel(suggestion.deltaXp, labels.xpUnit),
    onClick: () => {
      if (upgrading || inFlightEffortUpgradeTaskIds.has(params.taskId)) return;
      upgrading = true;
      void executeTaskEffortUpgrade(params)
        .then((ok) => {
          if (!ok) upgrading = false;
        })
        .catch(() => {
          upgrading = false;
        });
    },
  };
}

export function buildEffortSuggestionLine(
  suggestion: TaskEffortSuggestion,
  locale: AppLocale,
  labels: EffortUpgradeLabels,
): string {
  if (!labels.suggestionLine) return "";
  const tier = formatSuggestedTierLabel(
    suggestion.suggestedDifficulty,
    suggestion.suggestedEffortUnits,
    labels.getDifficultyLabel,
  );
  return labels.suggestionLine({
    time: formatFocusMinutes(suggestion.focusedMinutes),
    tier,
    deltaXp: suggestion.deltaXp,
    deltaCoins: formatCoins(suggestion.deltaCoins, { locale }),
    xpUnit: labels.xpUnit,
    coinsUnit: labels.coinsUnit,
  });
}

export function buildAutoUpgradedEffortLine(
  upgraded: TaskEffortSuggestion,
  locale: AppLocale,
  labels: EffortUpgradeLabels,
): string {
  if (!labels.autoAppliedLine) return "";
  const tier = formatSuggestedTierLabel(
    upgraded.suggestedDifficulty,
    upgraded.suggestedEffortUnits,
    labels.getDifficultyLabel,
  );
  return labels.autoAppliedLine({
    time: formatFocusMinutes(upgraded.focusedMinutes),
    tier,
    deltaXp: upgraded.deltaXp,
    deltaCoins: formatCoins(upgraded.deltaCoins, { locale }),
    xpUnit: labels.xpUnit,
    coinsUnit: labels.coinsUnit,
  });
}

export function showStandaloneAutoUpgradedEffortToast(params: {
  upgraded: TaskEffortSuggestion;
  locale: AppLocale;
  labels: EffortUpgradeLabels;
}) {
  const line = buildAutoUpgradedEffortLine(
    params.upgraded,
    params.locale,
    params.labels,
  );
  if (!line) return;
  toast.success(line, { duration: 6000 });
}

export function showStandaloneEffortUpgradeToast(
  params: ExecuteEffortUpgradeParams,
) {
  const { suggestion, locale, labels } = params;
  if (!labels.standalonePrompt) return;
  const tier = formatSuggestedTierLabel(
    suggestion.suggestedDifficulty,
    suggestion.suggestedEffortUnits,
    labels.getDifficultyLabel,
  );
  toast.info(
    labels.standalonePrompt({
      time: formatFocusMinutes(suggestion.focusedMinutes),
      tier,
      deltaXp: suggestion.deltaXp,
      deltaCoins: formatCoins(suggestion.deltaCoins, { locale }),
      xpUnit: labels.xpUnit,
      coinsUnit: labels.coinsUnit,
    }),
    {
      duration: 9500,
      action: buildEffortUpgradeToastAction(params),
    },
  );
}
