"use client";

import { Timer } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { normalizeTaskDifficulty } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useTaskFocusStatus } from "@/hooks/useTaskFocusStatus";
import type { TaskDifficultyOption } from "@/types/task";
import { cn } from "@/utils";
import { STOP_DRAG_PROPAGATION_PROPS } from "@/utils/dom";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  FOCUS_EFFORT_THRESHOLDS,
  getTaskFocusEffortProgress,
  resolveRelevantTaskFocusMinutes,
  resolveTaskBaselineEffortTier,
} from "@/utils/taskEffortPolicy";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";

export const TaskFocusTimeBadge = memo(function TaskFocusTimeBadge({
  taskId,
  totalFocusMinutes = 0,
  todayFocusMinutes = 0,
  focusCyclesCount = 0,
  isDaily = false,
  completed = false,
  difficulty,
  claimedEffortUnits,
  claimedDifficulty,
  isCompact = false,
  variant = "row",
  onClick,
}: {
  taskId: string;
  totalFocusMinutes?: number;
  todayFocusMinutes?: number;
  focusCyclesCount?: number;
  isDaily?: boolean;
  completed?: boolean;
  difficulty?: string;
  claimedEffortUnits?: number | null;
  claimedDifficulty?: string | null;
  isCompact?: boolean;
  variant?: "card" | "row";
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const t = useTranslations("dashboard.taskShared.badges");
  const tOptions = useTranslations("tasks.options");
  const { isGamified } = useExperienceMode();
  const focusState = useTaskFocusStatus(taskId);

  if (
    focusState === "none" &&
    totalFocusMinutes <= 0 &&
    todayFocusMinutes <= 0
  ) {
    return null;
  }

  const taskType = isDaily ? "daily" : "todo";
  const hasTodayOnDaily = isDaily && todayFocusMinutes > 0;
  const primaryMinutes = hasTodayOnDaily
    ? todayFocusMinutes
    : totalFocusMinutes;
  const relevantEffortMinutes = resolveRelevantTaskFocusMinutes(
    taskType,
    todayFocusMinutes,
    totalFocusMinutes,
  );

  const baselineTier = difficulty
    ? resolveTaskBaselineEffortTier({
        type: taskType,
        difficulty,
        claimedEffortUnits: claimedEffortUnits ?? undefined,
        claimedDifficulty: claimedDifficulty
          ? normalizeTaskDifficulty(claimedDifficulty)
          : undefined,
      })
    : null;

  const effortProgress =
    !completed &&
    relevantEffortMinutes >= FOCUS_EFFORT_THRESHOLDS.MIN_EASY_MINUTES
      ? getTaskFocusEffortProgress(
          relevantEffortMinutes,
          taskType,
          baselineTier,
        )
      : null;

  const effortTooltipSuffix = (() => {
    if (!effortProgress?.currentTier) return null;

    if (!isGamified) {
      return effortProgress.zone === "max_cap"
        ? t("focusEffortMaxCapHintProductivity")
        : null;
    }

    // Não exibe "Foco equivalente: Fácil" quando o foco ainda está abaixo do piso já configurado na tarefa
    if (
      effortProgress.baselineTier &&
      !effortProgress.isAboveBaseline &&
      !effortProgress.hasReachedLimitZone
    ) {
      return null;
    }

    const tierLabel = formatSuggestedTierLabel(
      effortProgress.currentTier.difficulty,
      effortProgress.currentTier.effortUnits,
      (diff: TaskDifficultyOption) => tOptions(`difficulties.${diff}`),
    );
    if (effortProgress.zone === "max_cap") {
      return t("focusEffortMaxCapHint", { tier: tierLabel });
    }
    if (effortProgress.zone === "soft_cap") {
      return t("focusEffortSoftCapHint", { tier: tierLabel });
    }
    if (effortProgress.zone === "full_cap") {
      return t("focusEffortFullCapHint", { tier: tierLabel });
    }
    return t("focusEffortTierHint", { tier: tierLabel });
  })();

  const formattedPrimary =
    primaryMinutes > 0 ? formatFocusMinutes(primaryMinutes) : null;
  const formattedTotal =
    totalFocusMinutes > 0 ? formatFocusMinutes(totalFocusMinutes) : "0m";
  const formattedToday =
    todayFocusMinutes > 0 ? formatFocusMinutes(todayFocusMinutes) : "0m";

  const displayTime =
    formattedPrimary && variant === "card"
      ? formattedPrimary.replace(/\s+/g, "")
      : formattedPrimary;

  const baseTooltip =
    focusState === "running"
      ? t("focusRunningTitle")
      : isDaily
        ? t("focusTimeDailyTitle", {
            today: formattedToday,
            total: formattedTotal,
            cycles: focusCyclesCount,
          })
        : t("focusTimeTitle", {
            time: formattedTotal,
            cycles: focusCyclesCount,
          });
  const tooltipWithEffort = effortTooltipSuffix
    ? `${baseTooltip} • ${effortTooltipSuffix}`
    : baseTooltip;
  const title = onClick
    ? `${tooltipWithEffort} • ${t("focusTimeClickHint")}`
    : tooltipWithEffort;

  const isCard = variant === "card";
  const isIdleCard = isCard && focusState === "none";

  const badgeClass = cn(
    "inline-flex items-center font-mono font-medium shrink-0 transition-colors leading-none tabular-nums whitespace-nowrap",
    isIdleCard
      ? cn(
          "rounded-sm gap-1 py-0.5",
          onClick && "px-1",
          isCompact ? "text-label-s" : "text-tiny",
          hasTodayOnDaily
            ? isGamified
              ? "text-gold-ink dark:text-gold/95 font-semibold"
              : "text-info font-semibold"
            : "text-neutral-300",
          onClick &&
            "cursor-pointer hover:text-neutral-50 hover:bg-neutral-50/8 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring pointer-coarse:min-h-7 pointer-coarse:px-1.5",
        )
      : cn(
          "rounded-md border",
          isCard
            ? isCompact
              ? "h-4.5 gap-0.5 px-1 text-label-s"
              : "h-5 gap-0.5 px-1.5 text-tiny"
            : isCompact
              ? "gap-1 px-1.5 py-0.5 text-label-s"
              : "gap-1 px-1.5 py-0.5 text-tiny",
          focusState === "running"
            ? isGamified
              ? "text-gold-ink bg-amber-500/15 border-amber-500/45 dark:text-gold dark:bg-gold/15 dark:border-gold/50 motion-safe:animate-pulse font-semibold"
              : "text-info bg-info/15 border-info/45 motion-safe:animate-pulse font-semibold"
            : focusState !== "none" || hasTodayOnDaily
              ? isGamified
                ? "text-gold-ink bg-amber-500/10 border-amber-500/35 dark:text-gold/95 dark:bg-gold/10 dark:border-gold/35 font-semibold"
                : "text-info bg-info/10 border-info/35 font-semibold"
              : "text-neutral-300 bg-surface border-neutral-700/75 dark:bg-white/5 dark:border-white/12",
          onClick &&
            (isGamified
              ? "cursor-pointer hover:border-amber-500/60 dark:hover:border-gold/60 hover:bg-amber-500/15 dark:hover:bg-gold/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring pointer-coarse:min-h-7 pointer-coarse:px-2"
              : "cursor-pointer hover:border-info/60 hover:bg-info/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring pointer-coarse:min-h-7 pointer-coarse:px-2"),
        ),
  );

  const labelText =
    displayTime && hasTodayOnDaily && variant === "row"
      ? `${t("focusTodayPrefix")}: ${displayTime}`
      : displayTime || t("focusActiveShort");

  const content = (
    <>
      <Timer
        size={isCompact ? 9 : 10}
        aria-hidden="true"
        className={cn(
          "shrink-0",
          focusState !== "none" || hasTodayOnDaily
            ? isGamified
              ? "text-gold-ink dark:text-gold"
              : "text-info"
            : "text-neutral-400",
        )}
      />
      <span>{labelText}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        title={title}
        aria-label={title}
        {...STOP_DRAG_PROPAGATION_PROPS}
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
        className={badgeClass}
      >
        {content}
      </button>
    );
  }

  return (
    <span title={title} className={badgeClass}>
      {content}
    </span>
  );
});
