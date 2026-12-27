"use client";

import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";
import { cn } from "@/utils";
import { formatDurationMinSec } from "@/utils/focusFormatters";

export function buildFocusQueueDrillDownHref(
  itemTitle: string,
  queueItemId?: string,
): string {
  const trimmedTitle = itemTitle.trim();
  const trimmedId = queueItemId?.trim();
  if (trimmedId) {
    const params = new URLSearchParams({
      scope: "INVENTORY",
      queueItemId: trimmedId,
      ...(trimmedTitle ? { queueItemTitle: trimmedTitle } : {}),
    });
    return `/focus?${params.toString()}`;
  }
  const params = new URLSearchParams({
    scope: "INVENTORY",
    q: trimmedTitle,
  });
  return `/focus?${params.toString()}`;
}

interface RewardTrackTimeToggleButtonProps {
  pressed: boolean;
  onToggle: () => void;
  disabled?: boolean;
  variant?: "pill" | "icon";
  compact?: boolean;
  label?: string;
  ariaLabel?: string;
  title?: string;
  iconSize?: number;
  className?: string;
}

/**
 * Shared Focus time-tracking toggle button used across queue add/edit forms
 * and inline 1-click row toggles.
 */
export function RewardTrackTimeToggleButton({
  pressed,
  onToggle,
  disabled = false,
  variant = "icon",
  compact = false,
  label,
  ariaLabel,
  title,
  iconSize,
  className,
}: RewardTrackTimeToggleButtonProps) {
  const resolvedIconSize = iconSize ?? (variant === "pill" ? 13 : 12);

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      title={title}
      className={cn(
        "inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        variant === "pill"
          ? cn(
              "gap-1.5 font-semibold whitespace-nowrap",
              compact
                ? "min-h-7 px-2 py-0.5 text-tiny"
                : "min-h-8 sm:min-h-9 pointer-coarse:min-h-9 px-2.5 py-1 text-tiny",
              pressed
                ? "border-cyan-500/45 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                : "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 text-neutral-300 hover:text-neutral-50",
            )
          : cn(
              "min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md border-transparent",
              pressed
                ? "border-cyan-500/35 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/22"
                : "text-neutral-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10",
            ),
        className,
      )}
    >
      <Clock size={resolvedIconSize} aria-hidden="true" />
      {variant === "pill" && label && <span>{label}</span>}
    </button>
  );
}

interface RewardQueueTrackTimeBadgeProps {
  trackTime?: boolean;
  trackedSeconds?: number | null;
  completed?: boolean;
  supportsTrackTime?: boolean;
  activeLabel: string;
  activeTitle?: string;
  trackedTitle?: string;
  drillDownHref?: string;
  drillDownAriaLabel?: string;
  onDrillDown?: () => void;
  className?: string;
}

/**
 * Displays accumulated Focus time or the active time-tracking status badge.
 * When `drillDownHref` is supplied and `trackedSeconds > 0`, links directly to `/focus`.
 */
export function RewardQueueTrackTimeBadge({
  trackTime = false,
  trackedSeconds = 0,
  completed = false,
  supportsTrackTime = true,
  activeLabel,
  activeTitle,
  trackedTitle,
  drillDownHref,
  drillDownAriaLabel,
  onDrillDown,
  className,
}: RewardQueueTrackTimeBadgeProps) {
  const safeTrackedSeconds = Math.max(0, trackedSeconds ?? 0);
  const hasTrackedTime = safeTrackedSeconds > 0;
  const showActiveTag =
    !hasTrackedTime && !completed && trackTime && supportsTrackTime;

  if (!hasTrackedTime && !showActiveTag) {
    return null;
  }

  const label = hasTrackedTime
    ? formatDurationMinSec(safeTrackedSeconds)
    : activeLabel;
  const resolvedTitle = hasTrackedTime ? trackedTitle : activeTitle;

  const badgeClasses = cn(
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-500/12 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-tiny font-mono font-medium leading-none shrink-0 tabular-nums",
    drillDownHref &&
      hasTrackedTime &&
      "hover:bg-cyan-500/20 hover:border-cyan-500/50 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
    className,
  );

  if (drillDownHref && hasTrackedTime) {
    return (
      <Link
        href={drillDownHref}
        onClick={onDrillDown}
        title={resolvedTitle}
        aria-label={drillDownAriaLabel ?? resolvedTitle}
        className={badgeClasses}
      >
        <Clock size={10} aria-hidden="true" />
        <span>{label}</span>
        <ArrowUpRight size={10} aria-hidden="true" className="opacity-75" />
      </Link>
    );
  }

  return (
    <span title={resolvedTitle} className={badgeClasses}>
      <Clock size={10} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
