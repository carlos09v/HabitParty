"use client";

import { CheckCircle2, ChevronsUp, Info, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import type { TaskDifficultyOption } from "@/types/task";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import {
  TASK_EFFORT_ZONE_BADGE_STYLES,
  TASK_EFFORT_ZONE_BAR_STYLES,
  type TaskFocusEffortProgress,
} from "@/utils/taskEffortPolicy";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";

interface TaskFocusEffortMeterProps {
  progress: TaskFocusEffortProgress;
  isGamified: boolean;
  /** Aviso enxuto de ganho extra pendente ao concluir (evita duplicar tempo e tier em dois blocos). */
  pendingUpgradeNotice?: string | null;
}

/**
 * Medidor visual do progresso de esforço focado da tarefa, ancorado ao piso configurado/pago
 * do card, exibindo a zona plena (100%), a zona de taxa reduzida (Afazeres) e o teto do card.
 */
export function TaskFocusEffortMeter({
  progress,
  isGamified,
  pendingUpgradeNotice,
}: TaskFocusEffortMeterProps) {
  const t = useTranslations("tasks.detailsPopover.focusSection.effortMeter");
  const tOptions = useTranslations("tasks.options");

  const getDifficultyLabel = (diff: TaskDifficultyOption) =>
    tOptions(`difficulties.${diff}`);

  const baselineTierLabel = progress.baselineTier
    ? formatSuggestedTierLabel(
        progress.baselineTier.difficulty,
        progress.baselineTier.effortUnits,
        getDifficultyLabel,
      )
    : null;

  const currentTierLabel = progress.currentTier
    ? formatSuggestedTierLabel(
        progress.currentTier.difficulty,
        progress.currentTier.effortUnits,
        getDifficultyLabel,
      )
    : null;

  const effectiveTierLabel = progress.effectiveTier
    ? formatSuggestedTierLabel(
        progress.effectiveTier.difficulty,
        progress.effectiveTier.effortUnits,
        getDifficultyLabel,
      )
    : null;

  const targetUpgradeTier = progress.nextUpgradeTier;
  const targetUpgradeMinutes = progress.nextUpgradeTierMinutes;
  const minutesToTargetUpgrade = progress.minutesToNextUpgradeTier;

  const nextUpgradeLabel = targetUpgradeTier
    ? formatSuggestedTierLabel(
        targetUpgradeTier.difficulty,
        targetUpgradeTier.effortUnits,
        getDifficultyLabel,
      )
    : null;

  const nextUpgradeShortLabel = targetUpgradeTier
    ? targetUpgradeTier.difficulty === "HARD" &&
      targetUpgradeTier.effortUnits > 1
      ? `${targetUpgradeTier.effortUnits}x`
      : getDifficultyLabel(targetUpgradeTier.difficulty)
    : null;

  const isTodo = progress.taskType === "todo";
  const isAtConfiguredBaseline =
    Boolean(progress.baselineTier) && !progress.isAboveBaseline;

  const badgeLabel = (() => {
    if (!isGamified) {
      if (progress.zone === "max_cap") {
        return t("maxCapBadgeProductivity");
      }
      if (progress.zone === "soft_cap") {
        return t("softCapBadgeProductivity");
      }
      if (progress.zone === "full_cap") {
        return t("fullCapBadgeProductivity", {
          cap: formatFocusMinutes(progress.fullCapMinutes),
        });
      }
    }

    if (progress.zone === "max_cap") {
      return t("maxCapBadge", { max: progress.maxUnits });
    }
    if (progress.zone === "soft_cap" && currentTierLabel) {
      return t("softCapBadge", { tier: currentTierLabel });
    }
    if (progress.zone === "full_cap" && currentTierLabel) {
      return t("fullCapBadge", { tier: currentTierLabel });
    }
    if (isAtConfiguredBaseline && baselineTierLabel) {
      return progress.isBaselineAtMaxCap
        ? t("configuredMaxCapBadge", { tier: baselineTierLabel })
        : t("configuredBadge", { tier: baselineTierLabel });
    }
    if (effectiveTierLabel) {
      return t("tierBadge", { tier: effectiveTierLabel });
    }
    return t("belowEasyBadge");
  })();

  const compactTargetLabel = (() => {
    if (!isGamified) {
      if (progress.zone === "max_cap") {
        return t("maxTargetCompact", {
          current: formatFocusMinutes(progress.focusedMinutes),
          cap: formatFocusMinutes(progress.hardCapMinutes),
        });
      }
      return t("nextTargetCompactProductivity", {
        current: formatFocusMinutes(progress.focusedMinutes),
        cap: formatFocusMinutes(progress.hardCapMinutes),
      });
    }

    if (progress.isBaselineAtMaxCap && progress.zone !== "max_cap") {
      return t("configuredMaxTargetCompact", {
        current: formatFocusMinutes(progress.focusedMinutes),
      });
    }
    if (targetUpgradeMinutes !== null && nextUpgradeShortLabel) {
      return t("nextTargetCompact", {
        current: formatFocusMinutes(progress.focusedMinutes),
        next: formatFocusMinutes(targetUpgradeMinutes),
        nextTier: nextUpgradeShortLabel,
      });
    }
    return t("maxTargetCompact", {
      current: formatFocusMinutes(progress.focusedMinutes),
      cap: formatFocusMinutes(progress.hardCapMinutes),
    });
  })();

  const BadgeIcon =
    progress.zone === "max_cap" || progress.isBaselineAtMaxCap
      ? CheckCircle2
      : Zap;

  const badgeStyle =
    progress.zone === "max_cap"
      ? TASK_EFFORT_ZONE_BADGE_STYLES.max_cap
      : isAtConfiguredBaseline && !progress.hasReachedLimitZone
        ? TASK_EFFORT_ZONE_BADGE_STYLES.below_easy
        : TASK_EFFORT_ZONE_BADGE_STYLES[progress.zone];

  const contextualNotice = (() => {
    if (progress.zone === "max_cap") {
      if (!isTodo) {
        return isGamified
          ? t("noticeMaxCapDaily")
          : t("noticeMaxCapDailyProductivity");
      }
      return isGamified
        ? t("noticeMaxCapTodo")
        : t("noticeMaxCapTodoProductivity");
    }
    if (
      progress.zone === "soft_cap" &&
      nextUpgradeLabel &&
      targetUpgradeMinutes !== null
    ) {
      return t(
        isGamified ? "noticeSoftCapTodo" : "noticeSoftCapTodoProductivity",
        {
          remaining: formatFocusMinutes(minutesToTargetUpgrade),
          nextTier: nextUpgradeLabel,
          nextTime: formatFocusMinutes(targetUpgradeMinutes),
        },
      );
    }
    if (
      progress.zone === "full_cap" &&
      nextUpgradeLabel &&
      targetUpgradeMinutes !== null
    ) {
      return t(
        isGamified ? "noticeFullCapTodo" : "noticeFullCapTodoProductivity",
        {
          nextTier: nextUpgradeLabel,
          nextTime: formatFocusMinutes(targetUpgradeMinutes),
          remaining: formatFocusMinutes(minutesToTargetUpgrade),
        },
      );
    }
    return null;
  })();

  const fullSegmentBarClass =
    progress.zone === "max_cap"
      ? TASK_EFFORT_ZONE_BAR_STYLES.max_cap
      : isAtConfiguredBaseline && !progress.hasReachedLimitZone
        ? TASK_EFFORT_ZONE_BAR_STYLES.below_easy
        : TASK_EFFORT_ZONE_BAR_STYLES[
            progress.zone === "below_easy" ? "below_easy" : "full"
          ];

  const softCapSegmentBarClass =
    progress.zone === "max_cap"
      ? TASK_EFFORT_ZONE_BAR_STYLES.max_cap
      : TASK_EFFORT_ZONE_BAR_STYLES.soft_cap;

  return (
    <div className="pt-2 border-t border-neutral-700/50 dark:border-white/10 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-label-g font-bold leading-none max-w-full truncate",
              badgeStyle,
            )}
          >
            <BadgeIcon size={10} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{badgeLabel}</span>
          </span>

          <InfoTooltip
            title={
              isGamified ? t("tooltipTitle") : t("tooltipTitleProductivity")
            }
            icon={<Info size={12} className="text-neutral-400 shrink-0" />}
            size={12}
            align="left"
            side="bottom"
            ariaLabel={
              isGamified ? t("tooltipAria") : t("tooltipAriaProductivity")
            }
          >
            <p className="text-label-g text-neutral-300 leading-relaxed">
              {isTodo
                ? isGamified
                  ? t("tooltipIntroTodo")
                  : t("tooltipIntroTodoProductivity")
                : isGamified
                  ? t("tooltipIntroDaily")
                  : t("tooltipIntroDailyProductivity")}
            </p>
            {baselineTierLabel && isGamified && (
              <p className="text-tiny text-neutral-300">
                {t("tooltipBaselineNote", { baseline: baselineTierLabel })}
              </p>
            )}
            <ul className="flex flex-col gap-0.5 text-label-g text-neutral-200 py-0.5 tabular-nums">
              {isGamified && <li>• {t("tooltipRangeBase")}</li>}
              <li>
                •{" "}
                {isTodo
                  ? isGamified
                    ? t("tooltipRangeFullTodo")
                    : t("tooltipRangeFullTodoProductivity")
                  : isGamified
                    ? t("tooltipRangeFullDaily")
                    : t("tooltipRangeFullDailyProductivity")}
              </li>
              {isTodo && (
                <li>
                  •{" "}
                  {isGamified
                    ? t("tooltipRangeSoftCapTodo")
                    : t("tooltipRangeSoftCapTodoProductivity")}
                </li>
              )}
            </ul>
            <p className="text-tiny text-neutral-400">
              {nextUpgradeLabel &&
              targetUpgradeMinutes !== null &&
              minutesToTargetUpgrade > 0
                ? isGamified
                  ? t("tooltipRemainingNext", {
                      remaining: formatFocusMinutes(minutesToTargetUpgrade),
                      nextTier: nextUpgradeLabel,
                    })
                  : t("tooltipRemainingNextProductivity", {
                      remaining: formatFocusMinutes(minutesToTargetUpgrade),
                      nextTime: formatFocusMinutes(targetUpgradeMinutes),
                    })
                : isTodo
                  ? isGamified
                    ? t("tooltipMaxReachedTodo")
                    : t("tooltipMaxReachedTodoProductivity")
                  : isGamified
                    ? t("tooltipMaxReachedDaily")
                    : t("tooltipMaxReachedDailyProductivity")}
            </p>
          </InfoTooltip>
        </div>

        <span className="font-mono text-label-g font-semibold text-neutral-300 tabular-nums shrink-0">
          {compactTargetLabel}
        </span>
      </div>

      {/* Barra segmentada animada na GPU (scaleX) com suporte a prefers-reduced-motion */}
      <div className="flex flex-col gap-1">
        <div
          role="progressbar"
          aria-label={
            isGamified ? t("progressAria") : t("progressAriaProductivity")
          }
          aria-valuemin={0}
          aria-valuemax={progress.hardCapMinutes}
          aria-valuenow={Math.min(
            progress.hardCapMinutes,
            progress.focusedMinutes,
          )}
          aria-valuetext={`${badgeLabel} (${compactTargetLabel})`}
          className="flex items-center gap-1 h-1.5 w-full"
        >
          <div
            className={cn(
              "h-full bg-neutral-800/80 dark:bg-white/10 overflow-hidden",
              isTodo ? "flex-[3] rounded-l-full" : "flex-1 rounded-full",
            )}
          >
            <div
              className={cn(
                "w-full h-full origin-left motion-safe:transition-transform duration-300",
                fullSegmentBarClass,
              )}
              style={{
                transform: `scaleX(${progress.fullZoneFillPercent / 100})`,
              }}
            />
          </div>

          {isTodo && (
            <div className="flex-[2] h-full rounded-r-full bg-neutral-800/80 dark:bg-white/10 overflow-hidden">
              <div
                className={cn(
                  "w-full h-full origin-left motion-safe:transition-transform duration-300",
                  softCapSegmentBarClass,
                )}
                style={{
                  transform: `scaleX(${progress.softCapZoneFillPercent / 100})`,
                }}
              />
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="flex items-center gap-1 font-mono text-tiny font-medium text-neutral-400 tabular-nums"
        >
          {isTodo ? (
            <>
              <span className="flex-[3] flex items-center justify-between pr-0.5">
                <span>0h</span>
                <span className="text-purple-700 dark:text-purple-300/90">
                  {isGamified
                    ? t("scaleFullTodo")
                    : t("scaleFullTodoProductivity")}
                </span>
                <span>{formatFocusMinutes(progress.fullCapMinutes)}</span>
              </span>
              <span className="flex-[2] flex items-center justify-between pl-0.5">
                <span className="text-gold-ink dark:text-amber-400/90">
                  {isGamified
                    ? t("scaleSoftCapTodo")
                    : t("scaleSoftCapTodoProductivity")}
                </span>
                <span>{formatFocusMinutes(progress.hardCapMinutes)}</span>
              </span>
            </>
          ) : (
            <span className="flex-1 flex items-center justify-between">
              <span>0h</span>
              <span className="text-purple-700 dark:text-purple-300/90">
                {isGamified
                  ? t("scaleFullDaily")
                  : t("scaleFullDailyProductivity")}
              </span>
              <span>{formatFocusMinutes(progress.hardCapMinutes)}</span>
            </span>
          )}
        </div>
      </div>

      {contextualNotice && (
        <output
          className={cn(
            "block text-label-g leading-snug",
            progress.zone === "max_cap"
              ? "text-success-300 dark:text-emerald-300/95"
              : progress.zone === "soft_cap"
                ? "text-amber-800 dark:text-amber-300/90"
                : "text-purple-800 dark:text-purple-300/90",
          )}
        >
          {contextualNotice}
        </output>
      )}

      {pendingUpgradeNotice && (
        <div
          className={cn(
            "flex items-start gap-1.5 text-label-g leading-snug",
            isGamified ? "text-gold-ink dark:text-gold/95" : "text-info",
          )}
        >
          <ChevronsUp
            size={12}
            className="shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{pendingUpgradeNotice}</span>
        </div>
      )}
    </div>
  );
}
