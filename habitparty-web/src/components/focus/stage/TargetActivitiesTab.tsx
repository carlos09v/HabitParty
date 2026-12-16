"use client";

import { Loader2, Lock, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { getFocusIcon } from "@/constants/focusIcons";
import { MAX_FOCUS_ACTIVITIES_FREE } from "@/constants/focusRules";
import type { FocusActiveTarget, FocusActivity } from "@/types/focus";
import { cn } from "@/utils";

interface TargetActivitiesTabProps {
  activities: FocusActivity[];
  isLoadingActivities: boolean;
  isPremium: boolean;
  isGamified: boolean;
  isTimerIdle?: boolean;
  currentTargetId?: string;
  currentTarget?: FocusActiveTarget | null;
  onlyActivities: boolean;
  canLinkActivityToTask: boolean;
  onClose: () => void;
  onCreateActivity?: () => void;
  onOpenUpgradeModal?: () => void;
  onSelectActivity?: (activity: FocusActivity) => void;
  onLinkActivityToTask?: (activity: FocusActivity) => void;
}

export function TargetActivitiesTab({
  activities,
  isLoadingActivities,
  isPremium,
  isGamified,
  isTimerIdle = false,
  currentTargetId,
  currentTarget,
  onlyActivities,
  canLinkActivityToTask,
  onClose,
  onCreateActivity,
  onOpenUpgradeModal,
  onSelectActivity,
  onLinkActivityToTask,
}: TargetActivitiesTabProps) {
  const t = useTranslations("focus.targetSelector");

  if (isLoadingActivities && activities.length === 0) {
    return (
      <output
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl"
      >
        <Loader2
          size={18}
          aria-hidden="true"
          className="motion-safe:animate-spin text-primary dark:text-primary-light"
        />
        <span>{t("loadingActivities")}</span>
      </output>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center gap-3 text-center text-xs text-neutral-400 border border-dashed border-neutral-700/75 dark:border-white/14 rounded-xl">
        <p>{t("emptyActivities")}</p>
        {onCreateActivity && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onCreateActivity();
            }}
            className={cn(APP_ACTION_PRIMARY, "px-3.5 py-2 rounded-lg text-xs")}
          >
            <Plus size={14} aria-hidden="true" />
            <span>{t("createActivityButton")}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {onlyActivities && canLinkActivityToTask && currentTarget && (
        <div className="px-3 py-2 rounded-lg bg-primary/8 dark:bg-primary/15 border border-primary/25 text-tiny text-neutral-200 leading-relaxed">
          {t("linkActivityToTaskHint", {
            taskName: currentTarget.taskName || currentTarget.name,
          })}
        </div>
      )}
      {activities.map((act, index) => {
        const IconComp = getFocusIcon(act.icon);
        const isCurrent = currentTargetId === act.id;
        const isLocked = !isPremium && index >= MAX_FOCUS_ACTIVITIES_FREE;

        return (
          <div
            key={act.id}
            className={cn(
              "flex items-center justify-between p-2.5 rounded-xl border transition-colors gap-2",
              isLocked
                ? "bg-surface/60 dark:bg-white/3 border-amber-500/35 dark:border-gold/30 opacity-90"
                : isCurrent
                  ? isGamified
                    ? "bg-amber-500/8 border-amber-500/45 dark:bg-gold/10 dark:border-gold/45"
                    : "bg-sky-500/8 border-sky-600/40 dark:bg-info/10 dark:border-info/45"
                  : "bg-card dark:bg-surface/65 border-neutral-700/75 dark:border-white/10 hover:border-primary/40 hover:bg-surface/60",
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={cn(
                  "size-8 rounded-lg flex items-center justify-center shrink-0 border",
                  isLocked
                    ? "bg-amber-500/12 text-gold-ink border-amber-500/30 dark:bg-gold/12 dark:text-gold dark:border-gold/30"
                    : "bg-primary/10 border-primary/25 text-primary dark:bg-primary/18 dark:border-primary/35 dark:text-primary-light",
                )}
              >
                {isLocked ? (
                  <Lock size={15} aria-hidden="true" />
                ) : (
                  <IconComp size={16} aria-hidden="true" />
                )}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span
                  className={cn(
                    "text-xs font-bold truncate",
                    isLocked ? "text-neutral-300" : "text-neutral-100",
                  )}
                >
                  {act.name}
                </span>
                <span className="text-tiny text-neutral-400">
                  {isLocked
                    ? t("pausedStatus")
                    : act.recordType === "POMO"
                      ? t("pomodoroDuration", {
                          minutes: act.targetTimeMinutes || 35,
                        })
                      : t("freeStopwatch")}
                </span>
              </div>
            </div>

            {isLocked ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpgradeModal?.();
                }}
                title={t("lockedActivityTitle")}
                className={cn(
                  APP_ACTION_VIP,
                  "px-2.5 py-1 rounded-lg text-xs shrink-0",
                )}
              >
                <Lock size={12} aria-hidden="true" />
                <span>{t("pausedBadge")}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  if (isCurrent) return;
                  if (onlyActivities && canLinkActivityToTask) {
                    onLinkActivityToTask?.(act);
                  } else {
                    onSelectActivity?.(act);
                  }
                  onClose();
                }}
                className={cn(
                  isCurrent
                    ? "px-3 py-1 rounded-lg text-xs font-semibold shrink-0 bg-primary text-on-primary cursor-default"
                    : cn(
                        APP_ACTION_SECONDARY,
                        "px-3 py-1 rounded-lg text-xs shrink-0",
                      ),
                )}
              >
                {isCurrent
                  ? t("selected")
                  : onlyActivities && canLinkActivityToTask
                    ? t("link")
                    : isTimerIdle
                      ? t("selectAction")
                      : t("switchAction")}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
