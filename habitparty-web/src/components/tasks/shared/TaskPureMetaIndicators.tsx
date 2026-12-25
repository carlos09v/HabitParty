"use client";

import {
  Bell,
  CheckSquare,
  ChevronsUp,
  Flag,
  History,
  Mail,
  MessageSquare,
  RotateCcw,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, useMemo } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { TASK_PRIORITY_META, toPriorityMessageKey } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { Task, TaskEffortSuggestion } from "@/types/task";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { markdownToPlainTextSnippet } from "@/utils/markdown";
import type { PendingEffortHint } from "@/utils/taskEffortPolicy";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";

export function TaskHardcoreBadge({
  isHardcoreOverdue,
  isCompact = false,
}: {
  isHardcoreOverdue: boolean;
  isCompact?: boolean;
}) {
  const t = useTranslations("dashboard.taskShared.badges");
  const { isGamified } = useExperienceMode();

  const title = isGamified
    ? isHardcoreOverdue
      ? t("hardcoreOverdueTitle")
      : t("hardcoreActiveTitle")
    : isHardcoreOverdue
      ? t("hardcoreOverdueTitleProductivity")
      : t("hardcoreActiveTitleProductivity");

  return (
    <span
      title={title}
      className={cn(
        "shrink-0 transition-colors",
        isHardcoreOverdue
          ? "text-danger-500"
          : "text-warning-500 hover:text-warning-hover",
      )}
    >
      <Zap size={isCompact ? 10 : 12} aria-hidden="true" />
    </span>
  );
}

export function TaskChecklistBadge({
  checklistCompleted,
  checklistTotal,
  isChecklistAllDone,
  isCompact = false,
  variant = "row",
}: {
  checklistCompleted: number;
  checklistTotal: number;
  isChecklistAllDone: boolean;
  isCompact?: boolean;
  variant?: "card" | "row";
}) {
  const t = useTranslations("dashboard.taskShared.badges");
  const { isGamified } = useExperienceMode();
  const progressPercent =
    checklistTotal > 0
      ? Math.round((checklistCompleted / checklistTotal) * 100)
      : 0;

  const isCard = variant === "card";

  return (
    <span
      className={cn(
        "inline-flex items-center font-mono font-medium shrink-0 transition-colors leading-none tabular-nums whitespace-nowrap",
        isCard
          ? cn(
              "gap-1 text-tiny",
              isChecklistAllDone
                ? "text-success-300 dark:text-emerald-400 font-semibold"
                : "text-neutral-300",
            )
          : cn(
              "rounded-md border",
              "gap-1.5 px-1.5 py-0.5 text-tiny",
              isChecklistAllDone
                ? "text-success-300 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/35 font-semibold"
                : "text-neutral-200 bg-surface border-neutral-700/75 dark:bg-white/5 dark:border-white/12",
            ),
      )}
      title={t("checklistTitle", {
        completed: checklistCompleted,
        total: checklistTotal,
      })}
    >
      <CheckSquare
        size={isCard ? (isCompact ? 10 : 11) : isCompact ? 9 : 10}
        className={
          isChecklistAllDone
            ? "text-success-300 dark:text-emerald-400"
            : "text-neutral-400"
        }
      />
      <span>
        {checklistCompleted}/{checklistTotal}
      </span>
      {!isCard && (
        <ProgressBar
          as="span"
          decorative
          percent={progressPercent}
          className={cn(
            "bg-neutral-700/40 dark:bg-white/10 shrink-0",
            isCompact ? "w-5 h-1" : "w-7 h-1",
          )}
          fillClassName={cn(
            "rounded-full transition-transform duration-300",
            isChecklistAllDone
              ? "bg-emerald-500 dark:bg-emerald-400"
              : isGamified
                ? "bg-amber-500 dark:bg-gold"
                : "bg-info",
          )}
        />
      )}
    </span>
  );
}

export const TaskDescriptionBadge = memo(function TaskDescriptionBadge({
  description,
  isCompact = false,
  variant = "row",
  className,
}: {
  description?: string;
  isCompact?: boolean;
  variant?: "card" | "row";
  className?: string;
}) {
  const t = useTranslations("dashboard.taskShared.badges");
  const preview = useMemo(
    () => markdownToPlainTextSnippet(description, 140),
    [description],
  );
  const label = preview || t("descriptionTitle");
  const iconSize =
    variant === "card" ? (isCompact ? 10 : 11) : isCompact ? 10 : 12;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center text-neutral-400 shrink-0 leading-none",
        className,
      )}
    >
      <MessageSquare size={iconSize} aria-hidden="true" />
    </span>
  );
});

export function TaskPriorityBadge({
  priority,
  isCompact = false,
  sizeVariant = "row",
}: {
  priority?: Task["priority"];
  isCompact?: boolean;
  sizeVariant?: "card" | "row";
}) {
  const t = useTranslations("dashboard.taskShared");
  if (!priority || (priority as string).toUpperCase() === "NONE") {
    return null;
  }
  const meta = TASK_PRIORITY_META[priority];
  const priorityLabel = t(`priorities.${toPriorityMessageKey(priority)}`);
  const isCard = sizeVariant === "card";
  return (
    <span
      title={t("badges.priorityTitle", { label: priorityLabel })}
      className={cn(
        "flex items-center justify-center transition-colors select-none shrink-0",
        isCard
          ? "p-0.5"
          : cn(
              "border p-1 rounded-md",
              meta?.badgeColor ||
                "text-neutral-400 bg-surface border-neutral-700 dark:bg-white/5 dark:border-white/10",
            ),
      )}
    >
      <Flag
        size={isCard ? (isCompact ? 10 : 12) : isCompact ? 9 : 11}
        className={meta?.color}
        aria-hidden="true"
      />
    </span>
  );
}

export function TaskHabitScoreBadge({
  habitScore,
  resetCounter,
  variant = "row",
  isCompact = false,
}: {
  habitScore: number;
  resetCounter?: Task["resetCounter"];
  variant?: "card" | "row";
  isCompact?: boolean;
}) {
  const t = useTranslations("dashboard.taskShared");
  const formattedScore = habitScore > 0 ? `+${habitScore}` : String(habitScore);

  if (variant === "card") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 font-bold px-1.5 rounded-md leading-none shrink-0",
          "text-tiny",
          isCompact ? "h-[17px]" : "h-[19px]",
          habitScore >= 0
            ? "text-success-300 dark:text-emerald-300 bg-emerald-500/12"
            : "text-danger-500 dark:text-rose-400 bg-danger-500/12",
        )}
        title={t("badges.habitScoreCardTitle", { score: formattedScore })}
      >
        <span className="font-mono tabular-nums">{formattedScore}</span>
        <span className="font-normal">
          {resetCounter === "WEEKLY"
            ? t("habitCycles.WEEKLY")
            : resetCounter === "MONTHLY"
              ? t("habitCycles.MONTHLY")
              : t("habitCycles.DAILY")}
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "font-mono font-semibold tabular-nums text-tiny px-1.5 py-0.5 rounded",
        habitScore >= 0
          ? "text-success-300 dark:text-emerald-300 bg-emerald-500/12"
          : "text-danger-500 dark:text-rose-400 bg-danger-500/12",
      )}
      title={t("badges.habitScoreRowTitle", { score: formattedScore })}
    >
      {t("badges.habitScoreRowLabel", { score: formattedScore })}
    </span>
  );
}

export function TaskReminderBadge({
  reminderType,
  sendEmailReminder = false,
  emailReminderSent = false,
  isCompact = false,
  variant = "row",
}: {
  reminderType?: Task["reminderType"];
  sendEmailReminder?: boolean;
  emailReminderSent?: boolean;
  isCompact?: boolean;
  variant?: "card" | "row";
}) {
  const t = useTranslations("dashboard.taskShared.badges");
  if (!reminderType || reminderType === "NONE") {
    return null;
  }

  const whenLabel = t(`reminderTypes.${reminderType}`);
  const title = sendEmailReminder
    ? emailReminderSent
      ? t("reminderEmailSentTitle", { when: whenLabel })
      : t("reminderWithEmailTitle", { when: whenLabel })
    : t("reminderScheduledTitle", { when: whenLabel });

  const iconSize = isCompact ? 10 : 11;
  const isCard = variant === "card";

  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-0.5 shrink-0 transition-colors leading-none",
        isCard
          ? sendEmailReminder
            ? "text-gold-ink dark:text-gold"
            : "text-sky-700 dark:text-info"
          : cn(
              "rounded-md border px-1.5 py-0.5",
              sendEmailReminder
                ? "text-gold-ink bg-amber-500/10 border-amber-500/30 dark:text-gold dark:bg-gold/10 dark:border-gold/30"
                : "text-sky-700 bg-sky-500/10 border-sky-500/30 dark:text-info dark:bg-info/10 dark:border-info/30",
            ),
        emailReminderSent && "opacity-65",
      )}
    >
      <Bell size={iconSize} className="shrink-0" aria-hidden="true" />
      {sendEmailReminder && (
        <Mail size={iconSize} className="shrink-0" aria-hidden="true" />
      )}
    </span>
  );
}

function getResponsivePillSizeClass(
  variant: "card" | "row",
  isCompact: boolean,
): string {
  if (variant === "card") {
    return isCompact
      ? "h-[17px] min-w-[17px] px-0.5 @[300px]/card:px-1.5 text-tiny"
      : "h-[19px] min-w-[19px] px-0.5 @[300px]/card:px-1.5 text-tiny";
  }
  return "h-5 min-w-5 px-1 @md:px-1.5 text-tiny";
}

function getResponsivePillLabelClass(variant: "card" | "row"): string {
  return cn(
    "hidden whitespace-nowrap",
    variant === "row" ? "@md:inline" : "@[300px]/card:inline",
  );
}

function resolveRewardUnitLabels(
  isGamified: boolean,
  tMutations: (
    key:
      | "xpLabel"
      | "xpLabelProductivity"
      | "goldLabel"
      | "goldLabelProductivity",
  ) => string,
) {
  return {
    xpUnit: isGamified
      ? tMutations("xpLabel")
      : tMutations("xpLabelProductivity"),
    coinsUnit: isGamified
      ? tMutations("goldLabel")
      : tMutations("goldLabelProductivity"),
  };
}

export const TaskEffortUpgradeBadge = memo(function TaskEffortUpgradeBadge({
  activeSuggestion,
  pendingHint,
  isCompact = false,
  variant = "row",
}: {
  activeSuggestion?: TaskEffortSuggestion | null;
  pendingHint?: PendingEffortHint | null;
  isCompact?: boolean;
  variant?: "card" | "row";
}) {
  const tBadges = useTranslations("dashboard.taskShared.badges");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const isReady = Boolean(activeSuggestion);
  if (!activeSuggestion && !pendingHint) {
    return null;
  }

  const { xpUnit, coinsUnit } = resolveRewardUnitLabels(isGamified, tMutations);

  const label = activeSuggestion
    ? tBadges("effortUpgradeReadyTitle", {
        time: formatFocusMinutes(activeSuggestion.focusedMinutes),
        tier: formatSuggestedTierLabel(
          activeSuggestion.suggestedDifficulty,
          activeSuggestion.suggestedEffortUnits,
          (diff) => tMutations(`effortDifficulties.${diff}`),
        ),
        xp: activeSuggestion.deltaXp,
        coins: formatCoins(activeSuggestion.deltaCoins, { locale }),
        xpUnit,
        coinsUnit,
      })
    : tBadges("effortUpgradePendingTitle", {
        time: formatFocusMinutes(
          (pendingHint as PendingEffortHint).focusedMinutes,
        ),
        tier: formatSuggestedTierLabel(
          (pendingHint as PendingEffortHint).suggestedDifficulty,
          (pendingHint as PendingEffortHint).suggestedEffortUnits,
          (diff) => tMutations(`effortDifficulties.${diff}`),
        ),
        xp: (pendingHint as PendingEffortHint).estimatedDeltaXp,
        coins: formatCoins(
          (pendingHint as PendingEffortHint).estimatedDeltaCoins,
          { locale },
        ),
        xpUnit,
        coinsUnit,
      });

  const iconSize = variant === "card" ? (isCompact ? 10 : 11) : 11;
  const deltaXp = activeSuggestion
    ? activeSuggestion.deltaXp
    : (pendingHint as PendingEffortHint).estimatedDeltaXp;
  const showInlineLabel = deltaXp > 0;

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center gap-0.5 rounded-md border shrink-0 select-none transition-colors leading-none font-mono font-bold tabular-nums",
        getResponsivePillSizeClass(variant, isCompact),
        isReady
          ? isGamified
            ? "text-gold-ink bg-amber-500/15 border-amber-500/50 dark:text-gold dark:bg-gold/18 dark:border-gold/55"
            : "text-info bg-info/15 border-info/50"
          : isGamified
            ? "text-gold-ink bg-amber-500/10 border-dashed border-amber-600/50 dark:text-gold/95 dark:bg-gold/10 dark:border-gold/50"
            : "text-info bg-info/10 border-dashed border-info/45",
      )}
    >
      <ChevronsUp size={iconSize} strokeWidth={2.5} aria-hidden="true" />
      {showInlineLabel && (
        <span
          aria-hidden="true"
          className={getResponsivePillLabelClass(variant)}
        >
          +{deltaXp}
        </span>
      )}
    </span>
  );
});

export const TaskYesterdayMissedBadge = memo(function TaskYesterdayMissedBadge({
  isCompact = false,
  variant = "row",
}: {
  isCompact?: boolean;
  variant?: "card" | "row";
}) {
  const tBadges = useTranslations("dashboard.taskShared.badges");
  const { isGamified } = useExperienceMode();

  const label = isGamified
    ? tBadges("yesterdayMissedTitle")
    : tBadges("yesterdayMissedTitleProductivity");
  const shortLabel = tBadges("yesterdayMissedShort");

  const iconSize = variant === "card" ? (isCompact ? 10 : 11) : 11;

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center gap-0.5 rounded-md border shrink-0 select-none transition-colors leading-none font-semibold",
        getResponsivePillSizeClass(variant, isCompact),
        "text-orange-800 bg-orange-500/15 border-orange-500/55 dark:text-warning-400 dark:bg-warning-500/15 dark:border-warning-400/55",
      )}
    >
      <History size={iconSize} strokeWidth={2.3} aria-hidden="true" />
      <span aria-hidden="true" className={getResponsivePillLabelClass(variant)}>
        {shortLabel}
      </span>
    </span>
  );
});

export const TaskReopenedBadge = memo(function TaskReopenedBadge({
  claimedXp = 0,
  claimedCoins = 0,
  isCompact = false,
  variant = "row",
}: {
  claimedXp?: number;
  claimedCoins?: number;
  isCompact?: boolean;
  variant?: "card" | "row";
}) {
  const tBadges = useTranslations("dashboard.taskShared.badges");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const { xpUnit, coinsUnit } = resolveRewardUnitLabels(isGamified, tMutations);
  const label = tBadges(
    isGamified ? "reopenedTodoTitle" : "reopenedTodoTitleProductivity",
    {
      xp: Math.max(0, Math.round(claimedXp)),
      coins: formatCoins(Math.max(0, claimedCoins), { locale }),
      xpUnit,
      coinsUnit,
    },
  );
  const shortLabel = tBadges("reopenedTodoShort");
  const iconSize = variant === "card" ? (isCompact ? 9 : 10) : 10;

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center gap-0.5 rounded-md border shrink-0 select-none transition-colors leading-none font-semibold",
        getResponsivePillSizeClass(variant, isCompact),
        isGamified
          ? "text-primary bg-primary/10 border-primary/30 dark:text-gold/95 dark:bg-gold/10 dark:border-gold/35"
          : "text-info bg-info/10 border-info/35",
      )}
    >
      <RotateCcw size={iconSize} strokeWidth={2.2} aria-hidden="true" />
      <span aria-hidden="true" className={getResponsivePillLabelClass(variant)}>
        {shortLabel}
      </span>
    </span>
  );
});
