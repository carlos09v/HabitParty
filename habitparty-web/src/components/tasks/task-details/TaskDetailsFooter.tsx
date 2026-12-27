"use client";

import { Copy, Loader2, MoreHorizontal, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo } from "react";
import { createPortal } from "react-dom";
import { RewardPreview } from "@/components/ui/reward/RewardPreview";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { TaskDetailsFooterProps } from "@/types/task-ui";
import { cn } from "@/utils";
import { getTodayDateString } from "@/utils/date";
import { computeTaskRewardEstimate } from "@/utils/taskEffortPolicy";

export function TaskDetailsFooter({
  task,
  isReadOnly = false,
  onDeleteTask,
  onDuplicateTask,
  isDuplicating = false,
}: TaskDetailsFooterProps) {
  const t = useTranslations("tasks.detailsPopover.footer");
  const tHardcore = useTranslations("tasks.taskModal.hardcore");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const storeQuotaUsed = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaUsedToday,
  );
  const storeQuotaLimit = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaLimit,
  );
  const storeQuotaDateKey = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaDateKey,
  );
  const todayIso = getTodayDateString(new Date(), userTimeZone);
  const effectiveQuotaUsedToday =
    storeQuotaDateKey === todayIso && typeof storeQuotaUsed === "number"
      ? storeQuotaUsed
      : task?.hardcoreBonusQuotaUsedToday;
  const effectiveQuotaLimit =
    (storeQuotaDateKey === todayIso ? storeQuotaLimit : undefined) ??
    task?.hardcoreBonusQuotaLimit;
  const menuTriggerId = useId();
  const menuId = useId();

  const {
    containerRef: menuContainerRef,
    triggerRef: menuTriggerRef,
    popoverRef: menuPopoverRef,
    isOpen: isMenuOpen,
    close: closeMenu,
    toggle: toggleMenu,
    coords: menuCoords,
    shouldRenderPortal: shouldRenderMenuPortal,
    portalContainer: menuPortalContainer,
    floatingStyle: menuFloatingStyle,
  } = useFloatingPopover<HTMLDivElement, HTMLButtonElement, HTMLDivElement>({
    align: "right",
    estimatedHeight: 112,
    estimatedWidth: 144,
    offset: 6,
    zIndex: 150,
    disabled: isReadOnly,
    restoreFocusOnEscape: true,
  });

  useEffect(() => {
    if (!isMenuOpen) return;
    const frameId = window.requestAnimationFrame(() => {
      const firstItem = menuPopoverRef.current?.querySelector<HTMLElement>(
        '[role="menuitem"]:not([disabled])',
      );
      firstItem?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isMenuOpen, menuPopoverRef]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([disabled])',
      ),
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      closeMenu();
    }
  };

  const rewardEstimate = useMemo(() => {
    if (!task) return null;
    return computeTaskRewardEstimate({
      taskType: task.type,
      difficulty: task.difficulty,
      importanceType: task.importanceType,
      repeatType: task.repeatType,
      resetCounter: task.resetCounter,
      currentStreak:
        task.currentStreak ?? task.streak ?? task.positiveCount ?? 0,
      positiveCount: task.positiveCount,
      todayRewardedCount: task.todayRewardedCount,
      lastCompletedAt: task.lastCompletedAt,
      isHardcoreModeEnabled: task.isHardcoreModeEnabled,
      hardcoreBonusEligibleFrom: task.hardcoreBonusEligibleFrom,
      hardcoreBonusEligibleToday: task.hardcoreBonusEligibleToday,
      hardcoreBonusQuotaUsedToday: effectiveQuotaUsedToday,
      hardcoreBonusQuotaLimit: effectiveQuotaLimit,
      dueDate: task.dueDate,
      isPenaltyApplied: task.isPenaltyApplied,
      claimedXp: task.claimedXp,
      claimedCoins: task.claimedCoins,
      claimedEffortUnits: task.claimedEffortUnits,
      claimedDifficulty: task.claimedDifficulty,
      checklist: task.checklist,
      baselineTask: task,
      locale,
      timeZone: userTimeZone,
      isGamified,
    });
  }, [
    task,
    effectiveQuotaUsedToday,
    effectiveQuotaLimit,
    locale,
    userTimeZone,
    isGamified,
  ]);

  const showHardcoreQuotaFullNotice = Boolean(
    task &&
      task.type !== "habit" &&
      task.isHardcoreModeEnabled &&
      typeof effectiveQuotaUsedToday === "number" &&
      effectiveQuotaUsedToday >= (effectiveQuotaLimit ?? 3),
  );

  return (
    <div className="shrink-0 flex items-start justify-between gap-2 pt-2.5 border-t border-neutral-700/60 dark:border-white/8 min-w-0">
      <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
        {rewardEstimate && (
          <RewardPreview
            estimate={rewardEstimate}
            variant="inline"
            label={
              isGamified ? t("rewardsLabel") : t("rewardsLabelProductivity")
            }
          />
        )}
        {showHardcoreQuotaFullNotice && (
          <span className="text-tiny font-mono text-warning-400 tabular-nums">
            {tHardcore("quotaFullBadge", {
              used: effectiveQuotaUsedToday ?? 0,
              limit: effectiveQuotaLimit ?? 3,
            })}
          </span>
        )}
      </div>

      {!isReadOnly && (
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {/* Menu de Mais Opções */}
          <div ref={menuContainerRef} className="relative">
            <button
              ref={menuTriggerRef}
              id={menuTriggerId}
              type="button"
              onClick={toggleMenu}
              title={t("moreOptionsTitle")}
              aria-label={t("moreOptionsTitle")}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-controls={isMenuOpen ? menuId : undefined}
              className="w-9 h-9 sm:w-7 sm:h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>

            {isMenuOpen &&
              shouldRenderMenuPortal &&
              menuCoords &&
              menuPortalContainer &&
              createPortal(
                <div
                  ref={menuPopoverRef}
                  id={menuId}
                  role="menu"
                  aria-label={t("moreOptionsTitle")}
                  data-select-for={menuTriggerId}
                  style={menuFloatingStyle}
                  onKeyDown={handleMenuKeyDown}
                  className={cn(
                    "w-36 bg-popover border border-neutral-700/75 dark:border-white/14 rounded-lg shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100",
                    menuCoords.placement === "top"
                      ? "origin-bottom"
                      : "origin-top",
                  )}
                >
                  {onDuplicateTask && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isDuplicating}
                      onClick={() => {
                        closeMenu();
                        onDuplicateTask();
                      }}
                      className="w-full min-h-7 pointer-coarse:min-h-9 flex items-center gap-2 px-3 py-1.5 text-xs text-neutral-200 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring focus-visible:bg-neutral-50/[0.08] focus-visible:text-neutral-50"
                    >
                      {isDuplicating ? (
                        <Loader2
                          size={12}
                          className="motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy size={12} aria-hidden="true" />
                      )}
                      <span>{t("duplicate")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu();
                      onDeleteTask();
                    }}
                    className="w-full min-h-7 pointer-coarse:min-h-9 flex items-center gap-2 px-3 py-1.5 text-xs text-danger-500 hover:bg-danger-500/10 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring focus-visible:bg-danger-500/15"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>{t("deleteTask")}</span>
                  </button>
                </div>,
                menuPortalContainer,
              )}
          </div>
        </div>
      )}
    </div>
  );
}
