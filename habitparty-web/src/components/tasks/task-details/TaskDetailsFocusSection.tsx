"use client";

import {
  ArrowRightLeft,
  CheckCircle2,
  ChevronsUp,
  ExternalLink,
  History,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Target,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { normalizeTaskType } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusTimerActions } from "@/hooks/useFocusTimer";
import { useQuickFocusTask } from "@/hooks/useQuickFocusTask";
import type { AppLocale } from "@/i18n/config";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type { FocusActivity } from "@/types/focus";
import type { Task } from "@/types/task";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  evaluatePendingTaskEffortHint,
  getTaskFocusEffortProgress,
  resolveRelevantTaskFocusMinutes,
  resolveTaskBaselineEffortTier,
} from "@/utils/taskEffortPolicy";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";
import { TaskFocusEffortMeter } from "./TaskFocusEffortMeter";

interface TaskDetailsFocusSectionProps {
  task: Task;
  currentTitle?: string;
  completed?: boolean;
  isReadOnly?: boolean;
  linkedFocusActivity?: FocusActivity;
  onOpenFocusHistory?: () => void;
}

export function TaskDetailsFocusSection({
  task,
  currentTitle,
  completed = false,
  isReadOnly = false,
  linkedFocusActivity,
  onOpenFocusHistory,
}: TaskDetailsFocusSectionProps) {
  const t = useTranslations("tasks.detailsPopover.focusSection");
  const tOptions = useTranslations("tasks.options");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const pathname = usePathname();
  const focusHref =
    pathname === "/dashboard" ? "/focus?from=dashboard" : "/focus?from=tasks";

  const { toggleTimer } = useFocusTimerActions();

  const resolveLinkedActivity = useCallback(
    () => linkedFocusActivity,
    [linkedFocusActivity],
  );
  const {
    pendingFocusTask,
    currentFocusTarget,
    clearPendingFocusTask,
    handleStartFocusTask,
    handleTransferFocusTask,
    handleSaveAndStartFocusTask,
    handleDiscardAndStartFocusTask,
  } = useQuickFocusTask({ resolveLinkedActivity });

  // Seletores booleanos/estáveis sem alocação: evitam re-render a cada tick 1Hz do timer
  const isTargetTask = useFocusTimerStore(
    (s) =>
      (s.target?.type === "task" ? s.target.id : s.target?.taskId) === task.id,
  );
  const isTimerActive = useFocusTimerStore((s) => s.isActive);
  const isTimerPaused = useFocusTimerStore((s) => s.isPaused);
  const isWorkPhase = useFocusTimerStore((s) => s.phase === "WORK");
  const canSaveCurrentSession = useFocusTimerStore(
    (s) => s.elapsedSeconds >= 60,
  );
  // Seletor granulado por minuto inteiro: atualiza o medidor no máximo 1x/min sem re-render 1Hz
  const liveElapsedMinutes = useFocusTimerStore((s) =>
    (s.target?.type === "task" ? s.target.id : s.target?.taskId) === task.id &&
    s.phase === "WORK"
      ? Math.floor(s.elapsedSeconds / 60)
      : 0,
  );

  const [isSavingCurrent, setIsSavingCurrent] = useState(false);

  const isConflictOpen = Boolean(
    pendingFocusTask && pendingFocusTask.id === task.id && !isTargetTask,
  );
  const currentTargetType = currentFocusTarget?.type;
  const currentTargetName = currentFocusTarget?.name;

  // Lê diretamente do task vivo (DashboardTasksPanel e TasksBoardContainer já escutam useFocusTaskSync)
  const localMinutes = task.totalFocusMinutes ?? 0;
  const localTodayMinutes = task.todayFocusMinutes ?? 0;
  const localCycles = task.focusCyclesCount ?? 0;
  const normalizedTaskType = normalizeTaskType(task);
  const isDailyTask = normalizedTaskType === "daily";

  const savedRelevantMinutes = resolveRelevantTaskFocusMinutes(
    normalizedTaskType,
    localTodayMinutes,
    localMinutes,
  );
  const relevantEffortMinutes = savedRelevantMinutes + liveElapsedMinutes;

  const baselineTier = useMemo(
    () => resolveTaskBaselineEffortTier(task),
    [task],
  );

  const effortProgress = useMemo(
    () =>
      !completed && !isReadOnly && relevantEffortMinutes > 0
        ? getTaskFocusEffortProgress(
            relevantEffortMinutes,
            normalizedTaskType,
            baselineTier,
          )
        : null,
    [
      completed,
      isReadOnly,
      relevantEffortMinutes,
      normalizedTaskType,
      baselineTier,
    ],
  );

  // No Modo Produtividade, oculta a barra de cap até atingir o limite (teto pleno / taxa reduzida / teto máximo)
  const showEffortMeter = Boolean(
    effortProgress && (isGamified || effortProgress.hasReachedLimitZone),
  );

  const pendingEffortHint = useMemo(
    () =>
      !completed && !isReadOnly
        ? evaluatePendingTaskEffortHint(
            {
              ...task,
              completed,
            },
            userTimeZone,
          )
        : null,
    [task, completed, isReadOnly, userTimeZone],
  );

  const pendingUpgradeInlineNotice = useMemo(() => {
    if (!pendingEffortHint) return null;
    const xpUnit = isGamified
      ? tMutations("xpLabel")
      : tMutations("xpLabelProductivity");
    const coinsUnit = isGamified
      ? tMutations("goldLabel")
      : tMutations("goldLabelProductivity");
    return t("effortMeter.noticePendingUpgradeInline", {
      xp: pendingEffortHint.estimatedDeltaXp,
      coins: formatCoins(pendingEffortHint.estimatedDeltaCoins, { locale }),
      xpUnit,
      coinsUnit,
    });
  }, [pendingEffortHint, isGamified, tMutations, t, locale]);

  const summaryText = useMemo(() => {
    const cyclesSuffix =
      localCycles > 0 ? ` • ${t("cyclesShort", { cycles: localCycles })}` : "";
    const liveSuffix =
      liveElapsedMinutes > 0
        ? ` • ${t("liveSuffix", { live: formatFocusMinutes(liveElapsedMinutes) })}`
        : "";
    if (isDailyTask && localTodayMinutes > 0) {
      if (localMinutes > localTodayMinutes) {
        return `${t("todayAndTotalSummary", {
          today: formatFocusMinutes(localTodayMinutes),
          total: formatFocusMinutes(localMinutes),
        })}${liveSuffix}${cyclesSuffix}`;
      }
      return `${t("todayOnlySummary", {
        today: formatFocusMinutes(localTodayMinutes),
      })}${liveSuffix}${cyclesSuffix}`;
    }
    if (localMinutes > 0) {
      const baseSummary =
        localCycles > 0
          ? t("accumulatedSummary", {
              time: formatFocusMinutes(localMinutes),
              cycles: localCycles,
            })
          : t("accumulatedSummaryNoCycles", {
              time: formatFocusMinutes(localMinutes),
            });
      return liveSuffix ? `${baseSummary}${liveSuffix}` : baseSummary;
    }
    if (liveElapsedMinutes > 0) {
      return t("liveOnlySummary", {
        live: formatFocusMinutes(liveElapsedMinutes),
      });
    }
    return t("noFocusYet");
  }, [
    isDailyTask,
    localTodayMinutes,
    localMinutes,
    localCycles,
    liveElapsedMinutes,
    t,
  ]);

  const isTimerRunning = isTimerActive && !isTimerPaused;
  const isFocusingThisTask = isTargetTask && isTimerRunning && isWorkPhase;

  // Cupom da mochila não pode ter o tempo transferido para tarefas
  const canAttachToCurrent = currentTargetType !== "inventory";

  const handleToggleTimer = () => {
    if (isReadOnly) return;
    toggleTimer();
  };

  const handleStartFocus = () => {
    if (isReadOnly) return;
    handleStartFocusTask({
      ...task,
      title: currentTitle?.trim() || task.title,
    });
  };

  const handleAttachToCurrent = () => {
    if (isReadOnly) return;
    handleTransferFocusTask();
  };

  const handleSaveAndStart = async () => {
    if (isReadOnly || !canSaveCurrentSession || isSavingCurrent) return;
    setIsSavingCurrent(true);
    try {
      await handleSaveAndStartFocusTask();
    } finally {
      setIsSavingCurrent(false);
    }
  };

  const handleDiscardAndStart = () => {
    if (isReadOnly) return;
    handleDiscardAndStartFocusTask();
  };

  return (
    <div className="shrink-0 flex flex-col gap-2 rounded-xl border border-neutral-700/80 dark:border-primary/25 bg-surface/60 dark:bg-surface/40 p-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border",
              isFocusingThisTask
                ? "bg-gold/20 border-gold/50 text-gold-ink dark:text-gold motion-safe:animate-pulse"
                : "bg-primary/10 dark:bg-primary-dark/40 border-primary/30 text-primary dark:text-primary-light",
            )}
          >
            <Timer size={14} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-neutral-100 leading-tight">
              {t("title")}
            </span>
            <span className="text-tiny text-neutral-400 truncate">
              {summaryText}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isTargetTask && isTimerActive ? (
            <>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={handleToggleTimer}
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                    isTimerRunning
                      ? "bg-amber-500/20 hover:bg-amber-500/30 text-gold border border-gold/40"
                      : "bg-gold hover:bg-gold-hover text-on-gold shadow-glow-gold-xs",
                  )}
                >
                  {isTimerRunning ? (
                    <>
                      <Pause
                        size={12}
                        className="fill-current"
                        aria-hidden="true"
                      />
                      <span>{t("pauseButton")}</span>
                    </>
                  ) : (
                    <>
                      <Play
                        size={12}
                        className="fill-current"
                        aria-hidden="true"
                      />
                      <span>{t("resumeButton")}</span>
                    </>
                  )}
                </button>
              )}
              <Link
                href={focusHref}
                title={t("openStageTooltip")}
                aria-label={t("openStageTooltip")}
                className="w-7 h-7 rounded-lg border border-neutral-700 dark:border-primary/30 bg-card hover:border-gold/40 text-neutral-300 hover:text-gold flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <ExternalLink size={12} aria-hidden="true" />
              </Link>
            </>
          ) : !completed && !isReadOnly ? (
            <button
              type="button"
              onClick={handleStartFocus}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gold/15 hover:bg-gold text-gold hover:text-on-gold border border-gold/40 text-xs font-bold transition-colors cursor-pointer shadow-glow-gold-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Play size={11} className="fill-current" aria-hidden="true" />
              <span>{t("startFocusButton")}</span>
            </button>
          ) : null}

          {onOpenFocusHistory && (
            <button
              type="button"
              onClick={onOpenFocusHistory}
              title={t("openHistoryTooltip")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-700 dark:border-primary/30 bg-card/70 hover:bg-surface text-neutral-300 hover:text-neutral-100 text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <History size={12} className="text-gold" aria-hidden="true" />
              <span>{t("openHistoryButton")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Medidor de progresso de esforço focado (no Modo Produtividade, exibido apenas ao atingir limite) */}
      {showEffortMeter && effortProgress && (
        <TaskFocusEffortMeter
          progress={effortProgress}
          isGamified={isGamified}
          pendingUpgradeNotice={pendingUpgradeInlineNotice}
        />
      )}

      {/* Sinalização preventiva quando o medidor não está exibido (ex.: Modo Produtividade abaixo do limite) */}
      {!showEffortMeter && pendingEffortHint && (
        <div className="flex items-start gap-1.5 text-label-m text-amber-800 dark:text-gold/95 pt-1.5 border-t border-amber-500/25 dark:border-gold/20 leading-snug">
          <ChevronsUp
            size={12}
            className="shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            {t(
              isDailyTask
                ? isGamified
                  ? "pendingEffortHintDaily"
                  : "pendingEffortHintDailyProductivity"
                : isGamified
                  ? "pendingEffortHintTodo"
                  : "pendingEffortHintTodoProductivity",
              {
                time: formatFocusMinutes(pendingEffortHint.focusedMinutes),
                tier: formatSuggestedTierLabel(
                  pendingEffortHint.suggestedDifficulty,
                  pendingEffortHint.suggestedEffortUnits,
                  (diff) => tOptions(`difficulties.${diff}`),
                ),
                xp: pendingEffortHint.estimatedDeltaXp,
                coins: formatCoins(pendingEffortHint.estimatedDeltaCoins, {
                  locale,
                }),
                xpUnit: isGamified
                  ? tMutations("xpLabel")
                  : tMutations("xpLabelProductivity"),
                coinsUnit: isGamified
                  ? tMutations("goldLabel")
                  : tMutations("goldLabelProductivity"),
              },
            )}
          </span>
        </div>
      )}

      {/* Indicação discreta quando a lista possui atividade de foco vinculada automaticamente */}
      {linkedFocusActivity &&
        !completed &&
        !isReadOnly &&
        !(isTargetTask && isTimerActive) && (
          <div className="flex items-center gap-1.5 text-label-m text-amber-800 dark:text-gold/90 pt-1.5 border-t border-neutral-700/50 dark:border-white/8 min-w-0">
            <Target size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t("linkedActivityHint", { activity: linkedFocusActivity.name })}
            </span>
          </div>
        )}

      {/* Confirmação inline quando já existe outra sessão de foco com tempo decorrido */}
      {!isReadOnly && isConflictOpen && (
        <div className="flex flex-col gap-2 pt-2 border-t border-neutral-700/60 dark:border-white/10">
          <p className="text-tiny text-neutral-300 leading-relaxed">
            {t.rich("conflictDescription", {
              name: currentTargetName || t("conflictFallbackName"),
              strong: (chunks) => (
                <strong className="text-neutral-100 font-semibold">
                  {chunks}
                </strong>
              ),
            })}
          </p>
          <div className="flex flex-col gap-1.5">
            {canAttachToCurrent && (
              <button
                type="button"
                onClick={handleAttachToCurrent}
                className="w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gold/15 hover:bg-gold/25 text-gold border border-gold/40 text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowRightLeft size={12} />
                <span>
                  {currentTargetType === "activity"
                    ? t("conflictAttachToActivity")
                    : t("conflictTransferTime")}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveAndStart}
              disabled={!canSaveCurrentSession || isSavingCurrent}
              title={
                canSaveCurrentSession ? undefined : t("conflictSaveMinHint")
              }
              className="w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-success-300 dark:text-emerald-300 border border-emerald-500/35 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavingCurrent ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <CheckCircle2 size={12} />
              )}
              <span>{t("conflictSaveAndStart")}</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardAndStart}
              disabled={isSavingCurrent}
              className="w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-card/70 hover:bg-red-500/15 text-neutral-300 hover:text-red-400 border border-neutral-700 dark:border-primary/30 hover:border-red-500/40 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={12} />
              <span>{t("conflictDiscardAndStart")}</span>
            </button>
            <button
              type="button"
              onClick={clearPendingFocusTask}
              disabled={isSavingCurrent}
              className="self-end px-2 py-1 text-tiny font-semibold text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer"
            >
              {t("conflictKeepCurrent")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
