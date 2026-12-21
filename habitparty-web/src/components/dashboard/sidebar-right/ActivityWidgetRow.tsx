"use client";

import { MoreVertical, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { getFocusIcon } from "@/constants/focusIcons";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useActivityFocusStatus } from "@/hooks/useTaskFocusStatus";
import type { FocusActivity } from "@/types/focus";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";

interface ActivityWidgetRowProps {
  activity: FocusActivity;
  minutes: number;
  isContextMenuOpen: boolean;
  onContextMenu: (e: React.MouseEvent, act: FocusActivity) => void;
  onMenuButtonClick: (
    e: React.MouseEvent<HTMLButtonElement>,
    act: FocusActivity,
  ) => void;
  onQuickFocus?: (activity: FocusActivity) => void;
}

export const ActivityWidgetRow = memo(function ActivityWidgetRow({
  activity,
  minutes,
  isContextMenuOpen,
  onContextMenu,
  onMenuButtonClick,
  onQuickFocus,
}: ActivityWidgetRowProps) {
  const t = useTranslations("dashboard.sidebarRight.activitiesWidget");
  const { isGamified } = useExperienceMode();
  const focusStatus = useActivityFocusStatus(activity.id);
  const isTarget = focusStatus !== "none";
  const isRunning = focusStatus === "running";

  const Icon = getFocusIcon(activity.icon);
  const typeLabel =
    activity.recordType === "POMO"
      ? t("pomodoroDuration", {
          minutes: activity.targetTimeMinutes || DEFAULT_POMO_MINUTES,
        })
      : t("freeStopwatch");

  return (
    <div className="relative w-full group/act">
      <Link
        href={`/focus?activityId=${activity.id}&from=dashboard`}
        onContextMenu={(e) => onContextMenu(e, activity)}
        title={t("rightClickHint", {
          name: activity.name,
          type: typeLabel,
        })}
        className={cn(
          "app-card group flex items-center justify-between rounded-lg hover:bg-card-hover dark:hover:bg-surface/80 transition-colors duration-150 px-2.5 py-2 pr-14 pointer-coarse:pr-24 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          isRunning
            ? isGamified
              ? "border-gold-warm/50 dark:border-gold/50"
              : "border-info/55"
            : "hover:border-neutral-500/80 dark:hover:border-white/20",
        )}
      >
        <div className="flex items-center min-w-0 flex-1 gap-2">
          <Icon
            size={14}
            className={cn(
              "shrink-0 transition-colors",
              isRunning
                ? isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-info"
                : "text-neutral-400 group-hover:text-neutral-200",
            )}
            aria-hidden="true"
          />
          <span className="font-medium text-neutral-100 truncate group-hover:text-neutral-50 transition-colors text-body-s">
            {activity.name}
          </span>
        </div>

        <span
          className={cn(
            "font-mono text-xs font-semibold transition-colors tabular-nums shrink-0 ml-2",
            isRunning
              ? isGamified
                ? "text-gold-ink dark:text-gold"
                : "text-info"
              : "text-neutral-300 group-hover:text-neutral-100",
          )}
        >
          {formatFocusMinutes(minutes)}
        </span>
      </Link>

      <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
        {onQuickFocus && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onQuickFocus(activity);
            }}
            aria-label={
              isRunning
                ? t("pauseFocusAria", { name: activity.name })
                : t("startFocusAria", { name: activity.name })
            }
            title={
              isRunning
                ? t("pauseFocusAria", { name: activity.name })
                : t("startFocusAria", { name: activity.name })
            }
            className={cn(
              "flex items-center justify-center size-6 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isRunning
                ? isGamified
                  ? "bg-gold-warm text-on-gold hover:bg-gold-warm-hover"
                  : "bg-info text-white dark:text-neutral-900 hover:bg-info-hover"
                : isTarget
                  ? isGamified
                    ? "bg-gold-warm/15 dark:bg-gold/15 text-gold-ink dark:text-gold hover:bg-gold-warm hover:text-on-gold"
                    : "bg-info/15 text-info hover:bg-info hover:text-white dark:hover:text-neutral-900"
                  : "text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6",
            )}
          >
            {isRunning ? (
              <Pause size={11} className="fill-current" aria-hidden="true" />
            ) : (
              <Play size={11} className="fill-current" aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          aria-label={t("optionsAria", { name: activity.name })}
          aria-haspopup="menu"
          aria-expanded={isContextMenuOpen}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => onMenuButtonClick(e, activity)}
          className={cn(
            "flex items-center justify-center size-6 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md transition-[opacity,background-color,color] cursor-pointer",
            "text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6",
            "opacity-85 sm:opacity-65 group-hover/act:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          )}
        >
          <MoreVertical size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
