import {
  ArrowRightLeft,
  CheckCircle2,
  Layers,
  ListTodo,
  Loader2,
  Plus,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, type ReactNode, useMemo } from "react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { FocusActiveTarget, FocusableTaskItem } from "@/types/focus";
import type { TaskDifficultyOption } from "@/types/task";
import { cn } from "@/utils";
import { formatFocusMinutes, resolveLinkedTask } from "@/utils/focusFormatters";
import {
  getTaskFocusEffortProgress,
  resolveFocusableTaskBaselineTier,
  resolveRelevantTaskFocusMinutes,
  TASK_EFFORT_ZONE_BADGE_STYLES,
  TASK_EFFORT_ZONE_BAR_STYLES,
  type TaskFocusEffortProgress,
} from "@/utils/taskEffortPolicy";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";

interface FocusStageTaskSlotProps {
  target: FocusActiveTarget | null;
  linkedTask?: FocusableTaskItem;
  isSessionIdle?: boolean;
  isCompletingLinkedTask?: boolean;
  onOpenLinkTask: () => void;
  onOpenLinkActivity: () => void;
  onCompleteLinkedTask: (taskId: string, taskName?: string) => void;
  onUnlinkTask: () => void;
}

const ICON_ACTION_SIZE_CLASSES =
  "min-w-8 min-h-8 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md inline-flex items-center justify-center transition-colors";

interface LinkedTaskBarProps {
  taskTitle: string;
  taskId?: string;
  effortProgress?: TaskFocusEffortProgress | null;
  isGamified: boolean;
  borderClassName: string;
  isCompletingLinkedTask: boolean;
  completeLabel: string;
  unlinkLabel: string;
  canUnlink: boolean;
  onCompleteLinkedTask: (taskId: string, taskName?: string) => void;
  onUnlinkTask: () => void;
  extraAction?: ReactNode;
}

function LinkedTaskBar({
  taskTitle,
  taskId,
  effortProgress,
  isGamified,
  borderClassName,
  isCompletingLinkedTask,
  completeLabel,
  unlinkLabel,
  canUnlink,
  onCompleteLinkedTask,
  onUnlinkTask,
  extraAction,
}: LinkedTaskBarProps) {
  const tEffort = useTranslations("focus.hero.linkedTaskEffort");
  const tOptions = useTranslations("tasks.options");

  const effortMeta = useMemo(() => {
    if (!effortProgress) return null;
    const getDiffLabel = (diff: TaskDifficultyOption) =>
      tOptions(`difficulties.${diff}`);
    const compactTime = formatFocusMinutes(
      effortProgress.focusedMinutes,
    ).replace(/\s+/g, "");
    const formattedTime = formatFocusMinutes(effortProgress.focusedMinutes);
    const baselineTierLabel = effortProgress.baselineTier
      ? formatSuggestedTierLabel(
          effortProgress.baselineTier.difficulty,
          effortProgress.baselineTier.effortUnits,
          getDiffLabel,
        )
      : null;
    const currentTierLabel = effortProgress.currentTier
      ? formatSuggestedTierLabel(
          effortProgress.currentTier.difficulty,
          effortProgress.currentTier.effortUnits,
          getDiffLabel,
        )
      : null;
    const nextUpgradeTierLabel = effortProgress.nextUpgradeTier
      ? formatSuggestedTierLabel(
          effortProgress.nextUpgradeTier.difficulty,
          effortProgress.nextUpgradeTier.effortUnits,
          getDiffLabel,
        )
      : null;
    const remaining = formatFocusMinutes(
      effortProgress.minutesToNextUpgradeTier,
    );
    const nextTime =
      effortProgress.nextUpgradeTierMinutes !== null
        ? formatFocusMinutes(effortProgress.nextUpgradeTierMinutes)
        : null;

    const isAtConfiguredBaseline =
      Boolean(effortProgress.baselineTier) && !effortProgress.isAboveBaseline;

    if (!isGamified) {
      const showLimitState = effortProgress.hasReachedLimitZone;
      const pillLabel =
        effortProgress.zone === "max_cap"
          ? tEffort("pillProductivityLimit", { time: compactTime })
          : tEffort("pillBase", { time: compactTime });

      let tooltip: string;
      if (effortProgress.zone === "max_cap") {
        tooltip = tEffort("tooltipProductivityMaxCap", { time: formattedTime });
      } else if (effortProgress.zone === "soft_cap") {
        tooltip = tEffort("tooltipProductivitySoftCap", {
          time: formattedTime,
          cap: formatFocusMinutes(effortProgress.hardCapMinutes),
          remaining,
        });
      } else if (effortProgress.zone === "full_cap" && nextTime) {
        tooltip = tEffort("tooltipProductivityFullCap", {
          time: formattedTime,
          fullCap: formatFocusMinutes(effortProgress.fullCapMinutes),
          nextTime,
        });
      } else {
        tooltip = tEffort("tooltipProductivityNormal", { time: formattedTime });
      }

      return {
        pillLabel,
        tooltip,
        pillStyle: showLimitState
          ? TASK_EFFORT_ZONE_BADGE_STYLES[effortProgress.zone]
          : "bg-surface/80 dark:bg-white/5 border-neutral-700/80 dark:border-white/15 text-neutral-300",
        showProgressBar: showLimitState,
        barPercent: effortProgress.progressToNextUpgradePercent,
        barColorClass: TASK_EFFORT_ZONE_BAR_STYLES[effortProgress.zone],
        iconKind:
          effortProgress.zone === "max_cap"
            ? ("check" as const)
            : ("timer" as const),
      };
    }

    const effectiveUnits =
      effortProgress.effectiveTier?.difficulty === "HARD"
        ? effortProgress.effectiveTier.effortUnits
        : null;

    const pillLabel =
      effortProgress.zone === "max_cap"
        ? tEffort("pillMax", {
            units: effortProgress.maxUnits,
            time: compactTime,
          })
        : effectiveUnits !== null &&
            (effortProgress.isAboveBaseline || effectiveUnits > 1)
          ? tEffort("pillWithUnits", {
              units: effectiveUnits,
              time: compactTime,
            })
          : tEffort("pillBase", { time: compactTime });

    let tooltip: string;
    if (effortProgress.zone === "max_cap" && currentTierLabel) {
      tooltip = tEffort("tooltipMaxCap", {
        tier: currentTierLabel,
        time: formattedTime,
      });
    } else if (
      effortProgress.zone === "soft_cap" &&
      currentTierLabel &&
      nextUpgradeTierLabel
    ) {
      tooltip = tEffort("tooltipSoftCap", {
        tier: currentTierLabel,
        time: formattedTime,
        remaining,
        nextTier: nextUpgradeTierLabel,
      });
    } else if (
      effortProgress.zone === "full_cap" &&
      currentTierLabel &&
      nextUpgradeTierLabel
    ) {
      tooltip = tEffort("tooltipFullCap", {
        tier: currentTierLabel,
        time: formattedTime,
        remaining,
        nextTier: nextUpgradeTierLabel,
      });
    } else if (isAtConfiguredBaseline && baselineTierLabel) {
      tooltip =
        effortProgress.isBaselineAtMaxCap || !nextUpgradeTierLabel || !nextTime
          ? tEffort("tooltipBaselineAtCap", {
              baseline: baselineTierLabel,
              time: formattedTime,
            })
          : tEffort("tooltipBaseline", {
              baseline: baselineTierLabel,
              time: formattedTime,
              nextTime,
              nextTier: nextUpgradeTierLabel,
            });
    } else if (currentTierLabel && nextUpgradeTierLabel) {
      tooltip = tEffort("tooltipNext", {
        tier: currentTierLabel,
        time: formattedTime,
        remaining,
        nextTier: nextUpgradeTierLabel,
      });
    } else if (nextUpgradeTierLabel) {
      tooltip = tEffort("tooltipBelowEasy", {
        time: formattedTime,
        remaining,
        nextTier: nextUpgradeTierLabel,
      });
    } else {
      tooltip = formattedTime;
    }

    const pillStyle =
      isAtConfiguredBaseline && !effortProgress.hasReachedLimitZone
        ? TASK_EFFORT_ZONE_BADGE_STYLES.below_easy
        : TASK_EFFORT_ZONE_BADGE_STYLES[effortProgress.zone];

    const barColorClass =
      isAtConfiguredBaseline && !effortProgress.hasReachedLimitZone
        ? TASK_EFFORT_ZONE_BAR_STYLES.below_easy
        : TASK_EFFORT_ZONE_BAR_STYLES[effortProgress.zone];

    return {
      pillLabel,
      tooltip,
      pillStyle,
      showProgressBar: true,
      barPercent: effortProgress.progressToNextUpgradePercent,
      barColorClass,
      iconKind:
        effortProgress.zone === "max_cap" || effortProgress.isBaselineAtMaxCap
          ? ("check" as const)
          : effectiveUnits !== null && effortProgress.isAboveBaseline
            ? ("zap" as const)
            : ("none" as const),
    };
  }, [effortProgress, isGamified, tEffort, tOptions]);

  return (
    <div
      className={`relative overflow-hidden w-full min-h-[38px] rounded-lg border ${borderClassName} bg-surface/65 dark:bg-surface/60 px-2.5 py-1 flex items-center justify-between gap-2`}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <ListTodo
          size={13}
          className="text-primary dark:text-gold shrink-0"
          aria-hidden="true"
        />
        <span
          className="text-xs font-semibold text-neutral-100 truncate"
          title={taskTitle}
        >
          {taskTitle}
        </span>
        {effortProgress && effortMeta && (
          <InfoTooltip
            title={
              isGamified
                ? tEffort("tooltipTitle")
                : tEffort("tooltipTitleProductivity")
            }
            ariaLabel={`${tEffort("tooltipAria")}: ${effortMeta.pillLabel}`}
            align="left"
            side="top"
            className="shrink-0"
            triggerIcon={
              <>
                {effortMeta.iconKind === "check" && (
                  <CheckCircle2
                    size={9}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                )}
                {effortMeta.iconKind === "zap" && (
                  <Zap size={9} className="shrink-0" aria-hidden="true" />
                )}
                {effortMeta.iconKind === "timer" && (
                  <Timer size={9} className="shrink-0" aria-hidden="true" />
                )}
                <span>{effortMeta.pillLabel}</span>
              </>
            }
            triggerClassName={cn(
              "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[10px] font-bold leading-none tabular-nums whitespace-nowrap shrink-0 hover:opacity-90 focus-visible:ring-2 focus-visible:ring-focus-ring",
              effortMeta.pillStyle,
            )}
          >
            <p className="text-label-g text-neutral-200 leading-relaxed">
              {effortMeta.tooltip}
            </p>
          </InfoTooltip>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {taskId && (
          <button
            type="button"
            disabled={isCompletingLinkedTask}
            onClick={() => onCompleteLinkedTask(taskId, taskTitle)}
            title={completeLabel}
            aria-label={completeLabel}
            className={`${ICON_ACTION_SIZE_CLASSES} bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-success-300 dark:text-emerald-300 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            {isCompletingLinkedTask ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <CheckCircle2 size={13} />
            )}
          </button>
        )}

        {extraAction}

        {canUnlink && (
          <button
            type="button"
            onClick={onUnlinkTask}
            title={unlinkLabel}
            aria-label={unlinkLabel}
            className={`${ICON_ACTION_SIZE_CLASSES} bg-card/80 dark:bg-surface hover:bg-red-500/20 border border-neutral-700 dark:border-primary/30 hover:border-red-500/40 text-neutral-400 hover:text-red-400 cursor-pointer`}
          >
            <X size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Micro-barra de progresso (2px) — no Modo Produtividade, exibida apenas ao atingir limite */}
      {effortProgress && effortMeta?.showProgressBar && (
        <div
          role="progressbar"
          aria-label={tEffort("progressAria")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={effortMeta.barPercent}
          aria-valuetext={effortMeta.tooltip}
          className="absolute inset-x-0 bottom-0 h-[2px] bg-neutral-800/40 dark:bg-white/10 pointer-events-none"
        >
          <div
            className={cn(
              "w-full h-full origin-left motion-safe:transition-transform duration-300",
              effortMeta.barColorClass,
            )}
            style={{
              transform: `scaleX(${effortMeta.barPercent / 100})`,
            }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Painel de tarefa vinculada posicionado na coluna principal de ações do Hero de Foco
 * (logo abaixo de Começar / Salvar Tempo Parcial) para alta visibilidade e acesso rápido.
 */
export const FocusStageTaskSlot = memo(function FocusStageTaskSlot({
  target,
  linkedTask,
  isSessionIdle = true,
  isCompletingLinkedTask = false,
  onOpenLinkTask,
  onOpenLinkActivity,
  onCompleteLinkedTask,
  onUnlinkTask,
}: FocusStageTaskSlotProps) {
  const t = useTranslations("focus.hero");
  const { isGamified } = useExperienceMode();
  const { taskId, taskName } = resolveLinkedTask(target);

  // Atualiza no máximo 1x por minuto (nunca 1Hz) sem alocar objetos no seletor
  const liveElapsedMinutes = useFocusTimerStore((s) =>
    taskId &&
    (s.target?.type === "task" ? s.target.id : s.target?.taskId) === taskId &&
    s.phase === "WORK"
      ? Math.floor(s.elapsedSeconds / 60)
      : 0,
  );

  const effortProgress = useMemo(() => {
    if (!linkedTask) return null;
    const baseMinutes = resolveRelevantTaskFocusMinutes(
      linkedTask.type,
      linkedTask.todayFocusMinutes,
      linkedTask.totalFocusMinutes,
    );
    const totalMinutes = baseMinutes + liveElapsedMinutes;
    if (totalMinutes <= 0) return null;
    return getTaskFocusEffortProgress(
      totalMinutes,
      linkedTask.type,
      resolveFocusableTaskBaselineTier(linkedTask),
    );
  }, [linkedTask, liveElapsedMinutes]);

  if (!target || target.type === "inventory") {
    return null;
  }

  // 1. Foco direto em uma Tarefa (barra horizontal compacta)
  if (target.type === "task") {
    return (
      <LinkedTaskBar
        taskTitle={taskName || target.name}
        taskId={taskId}
        effortProgress={effortProgress}
        isGamified={isGamified}
        borderClassName="border-primary/30 dark:border-primary/40"
        isCompletingLinkedTask={isCompletingLinkedTask}
        completeLabel={t("completeLinkedTask")}
        unlinkLabel={t("unlinkTask")}
        canUnlink={isSessionIdle}
        onCompleteLinkedTask={onCompleteLinkedTask}
        onUnlinkTask={onUnlinkTask}
        extraAction={
          <button
            type="button"
            onClick={onOpenLinkActivity}
            title={t("linkActivityTooltip")}
            aria-label={t("linkActivityButton")}
            className="min-h-8 pointer-coarse:min-h-11 px-2.5 rounded-md inline-flex items-center gap-1 bg-amber-500/10 dark:bg-gold/15 hover:bg-amber-500/20 dark:hover:bg-gold/25 border border-amber-500/40 dark:border-gold/45 text-amber-800 dark:text-gold text-[11px] font-bold transition-colors cursor-pointer"
          >
            <Layers size={12} aria-hidden="true" />
            <span className="truncate max-w-[92px]">
              {t("linkActivityShort")}
            </span>
          </button>
        }
      />
    );
  }

  // 2. Atividade com Tarefa Vinculada (barra horizontal compacta)
  if (target.type === "activity" && taskId && taskName) {
    return (
      <LinkedTaskBar
        taskTitle={taskName}
        taskId={taskId}
        effortProgress={effortProgress}
        isGamified={isGamified}
        borderClassName="border-primary/35 dark:border-primary-light/40"
        isCompletingLinkedTask={isCompletingLinkedTask}
        completeLabel={t("completeLinkedTask")}
        unlinkLabel={t("unlinkTask")}
        canUnlink={true}
        onCompleteLinkedTask={onCompleteLinkedTask}
        onUnlinkTask={onUnlinkTask}
        extraAction={
          <button
            type="button"
            onClick={onOpenLinkTask}
            title={t("switchLinkedTask")}
            aria-label={t("switchLinkedTask")}
            className={`${ICON_ACTION_SIZE_CLASSES} bg-card/80 dark:bg-surface hover:bg-amber-500/15 dark:hover:bg-gold/15 border border-neutral-700 dark:border-primary/30 hover:border-amber-500/45 dark:hover:border-gold/45 text-neutral-300 hover:text-gold-ink dark:hover:text-gold cursor-pointer`}
          >
            <ArrowRightLeft size={12} aria-hidden="true" />
          </button>
        }
      />
    );
  }

  // 3. Atividade sem Tarefa Vinculada (barra horizontal compacta)
  if (target.type === "activity") {
    return (
      <button
        type="button"
        onClick={onOpenLinkTask}
        title={t("linkTaskTooltip")}
        className="w-full min-h-[38px] py-1.5 px-2.5 rounded-lg border border-dashed border-amber-500/45 dark:border-gold/40 bg-amber-500/5 dark:bg-gold/5 hover:bg-amber-500/15 dark:hover:bg-gold/15 hover:border-amber-500/75 dark:hover:border-gold/70 text-amber-800 dark:text-gold text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <ListTodo size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{t("linkTaskButton")}</span>
        </span>
        <Plus size={13} className="shrink-0 opacity-80" aria-hidden="true" />
      </button>
    );
  }

  return null;
});
