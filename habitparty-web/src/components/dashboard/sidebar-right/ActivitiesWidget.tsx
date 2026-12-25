"use client";

import { Crown, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useDashboardSharedData } from "@/components/dashboard/DashboardSharedDataProvider";
import { ActivityWidgetRow } from "@/components/dashboard/sidebar-right/ActivityWidgetRow";
import {
  APP_ACTION_SECONDARY,
  APP_ICON_BUTTON,
  APP_SECTION_COUNT,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import { ACTIVITY_PERIOD_OPTIONS } from "@/constants/dashboard";
import { useActivitiesWidget } from "@/hooks/useActivitiesWidget";
import type { ActivitiesWidgetProps } from "@/types/dashboard";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";

const FocusActivityModal = dynamic(
  () =>
    import("@/components/focus/modals/FocusActivityModal").then((mod) => ({
      default: mod.FocusActivityModal,
    })),
  { ssr: false },
);

const DeleteFocusActivityModal = dynamic(
  () =>
    import("@/components/focus/modals/DeleteFocusActivityModal").then(
      (mod) => ({
        default: mod.DeleteFocusActivityModal,
      }),
    ),
  { ssr: false },
);

const SwitchFocusTargetModal = dynamic(
  () =>
    import("@/components/focus/modals/SwitchFocusTargetModal").then((mod) => ({
      default: mod.SwitchFocusTargetModal,
    })),
  { ssr: false },
);

/**
 * Widget de Atividades de Foco com seletor de período próprio (Hoje | Semana | Mês),
 * total focado no período e botão rápido de Play/Pause por atividade.
 */
const EMPTY_ACTIVITIES: NonNullable<ActivitiesWidgetProps["activities"]> = [];
const EMPTY_RECORDS: NonNullable<ActivitiesWidgetProps["records"]> = [];

export function ActivitiesWidget({
  userId,
  activities: activitiesProp,
  records: recordsProp,
  initialIsPremium = false,
  timeZone,
}: ActivitiesWidgetProps) {
  const sharedData = useDashboardSharedData();
  const activities =
    activitiesProp ?? sharedData?.focusActivities ?? EMPTY_ACTIVITIES;
  const records = recordsProp ?? sharedData?.focusRecords ?? EMPTY_RECORDS;

  const t = useTranslations("dashboard.sidebarRight.activitiesWidget");
  const {
    period,
    setPeriod,
    isPremium,
    maxActivities,
    isLimitReached,
    activitiesList,
    activeActivities,
    blockedActivitiesCount,
    activityTimeMap,
    totalPeriodMinutes,
    contextMenu,
    closeContextMenu,
    activityToEdit,
    setActivityToEdit,
    isActivityModalOpen,
    setIsActivityModalOpen,
    activityToDelete,
    setActivityToDelete,
    deleteHistory,
    setDeleteHistory,
    deleteActivityPartialReversal,
    isDeleting,
    openUpgradeModal,
    handleOpenCreateModal,
    handleContextMenu,
    handleMenuButtonClick,
    handleConfirmDelete,
    handleActivitySaved,
    pendingFocusActivity,
    currentFocusTarget,
    clearPendingFocusActivity,
    handleStartActivityFocus,
    handleTransferToPendingActivity,
    handleSaveAndStartPendingActivity,
    handleDiscardAndStartPendingActivity,
  } = useActivitiesWidget(
    activities,
    records,
    initialIsPremium,
    timeZone,
    userId,
  );

  const contextMenuItems: ContextMenuItem[] = useMemo(() => {
    if (!contextMenu.activity) return [];
    return [
      {
        label: t("contextMenu.edit"),
        icon: <Pencil size={14} aria-hidden="true" />,
        onClick: () => {
          setActivityToEdit(contextMenu.activity);
          setIsActivityModalOpen(true);
        },
      },
      {
        label: t("contextMenu.delete"),
        icon: <Trash2 size={14} aria-hidden="true" />,
        variant: "destructive",
        onClick: () => {
          setActivityToDelete(contextMenu.activity);
        },
      },
    ];
  }, [
    contextMenu.activity,
    setActivityToDelete,
    setActivityToEdit,
    setIsActivityModalOpen,
    t,
  ]);

  return (
    <div className="flex flex-col gap-2.5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-body-m font-bold text-neutral-100 truncate">
            {t("title")}
          </h3>
          <span className={APP_SECTION_COUNT}>
            {activeActivities.length}/{maxActivities}
          </span>
          {totalPeriodMinutes > 0 && (
            <span
              className="font-mono text-label-g font-semibold text-info tabular-nums shrink-0"
              title={t("periodTotalTitle", {
                duration: formatFocusMinutes(totalPeriodMinutes),
              })}
            >
              {formatFocusMinutes(totalPeriodMinutes)}
            </span>
          )}
          {blockedActivitiesCount === 0 && !isLimitReached && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              aria-label={t("addButton")}
              title={t("addButton")}
              className={cn(APP_ICON_BUTTON, "size-6")}
            >
              <Plus size={13} strokeWidth={2.25} aria-hidden="true" />
            </button>
          )}
        </div>

        <fieldset className={cn(APP_SEGMENT_CONTAINER, "shrink-0 m-0")}>
          <legend className="sr-only">{t("periodAriaLabel")}</legend>
          {ACTIVITY_PERIOD_OPTIONS.map((opt) => {
            const isActive = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                aria-pressed={isActive}
                className={cn(
                  "min-h-6 px-1.5 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-2.5 rounded-md text-label-g font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                )}
              >
                {t(`periods.${opt.id}`)}
              </button>
            );
          })}
        </fieldset>
      </div>

      <div className="flex flex-col gap-1.5 w-full">
        {activeActivities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-600/70 dark:border-white/15 bg-card/50 dark:bg-surface/30 p-3.5 text-center flex flex-col items-center gap-2">
            <span className="text-xs text-neutral-400">{t("empty")}</span>
            {blockedActivitiesCount === 0 && !isLimitReached && (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className={APP_ACTION_SECONDARY}
              >
                <Plus size={13} strokeWidth={2.25} aria-hidden="true" />
                <span>{t("createFirstCta")}</span>
              </button>
            )}
          </div>
        ) : (
          activeActivities.map((act) => (
            <ActivityWidgetRow
              key={act.id}
              activity={act}
              minutes={activityTimeMap[act.id] || 0}
              isContextMenuOpen={
                contextMenu.isOpen && contextMenu.activity?.id === act.id
              }
              onContextMenu={handleContextMenu}
              onMenuButtonClick={handleMenuButtonClick}
              onQuickFocus={handleStartActivityFocus}
            />
          ))
        )}

        {blockedActivitiesCount > 0 && (
          <button
            type="button"
            onClick={openUpgradeModal}
            title={t("lockedPreservedTitle", { count: blockedActivitiesCount })}
            className="app-card group flex items-center justify-between rounded-lg hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/22 transition-colors text-left w-full cursor-pointer px-2.5 py-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span className="flex items-center min-w-0 gap-2">
              <Lock
                size={13}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium text-neutral-300 group-hover:text-neutral-100 truncate text-body-s tabular-nums">
                {t("lockedCount", { count: blockedActivitiesCount })}
              </span>
            </span>

            <span className="inline-flex items-center gap-1 text-label-g font-semibold text-gold-ink dark:text-gold shrink-0 ml-2">
              <Crown size={12} aria-hidden="true" />
              <span>VIP</span>
            </span>
          </button>
        )}

        {blockedActivitiesCount === 0 &&
          isLimitReached &&
          (!isPremium ? (
            <button
              type="button"
              onClick={openUpgradeModal}
              title={t("upgradeTitle")}
              className={cn(APP_ACTION_SECONDARY, "w-full justify-center py-2")}
            >
              <Crown
                size={13}
                className="text-gold-ink dark:text-gold shrink-0"
                aria-hidden="true"
              />
              <span>{t("upgradeLabel")}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled
              title={t("limitReachedTitle", { max: maxActivities })}
              className="flex items-center justify-center gap-1.5 rounded-lg border transition-colors cursor-not-allowed font-medium w-full py-2 text-xs border-neutral-700/75 dark:border-white/9 bg-surface/60 dark:bg-surface/40 text-neutral-400"
            >
              <Lock size={13} className="shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {t("limitReachedLabel", { max: maxActivities })}
              </span>
            </button>
          ))}
      </div>

      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeContextMenu}
        items={contextMenuItems}
      />

      {isActivityModalOpen && (
        <FocusActivityModal
          isOpen={isActivityModalOpen}
          activityToEdit={activityToEdit}
          allActivities={activitiesList}
          onClose={() => {
            setIsActivityModalOpen(false);
            setActivityToEdit(null);
          }}
          onSuccess={handleActivitySaved}
        />
      )}

      {Boolean(activityToDelete) && (
        <DeleteFocusActivityModal
          activity={activityToDelete}
          isDeleting={isDeleting}
          deleteHistory={deleteHistory}
          onDeleteHistoryChange={setDeleteHistory}
          onClose={() => {
            if (!isDeleting) setActivityToDelete(null);
          }}
          onConfirm={handleConfirmDelete}
          serverPartialReversal={deleteActivityPartialReversal}
        />
      )}

      {pendingFocusActivity && currentFocusTarget && (
        <SwitchFocusTargetModal
          isOpen={true}
          onClose={clearPendingFocusActivity}
          currentName={currentFocusTarget.name}
          newTargetName={pendingFocusActivity.name}
          isCurrentInventory={currentFocusTarget.type === "inventory"}
          isCurrentTask={currentFocusTarget.type === "task"}
          onTransfer={handleTransferToPendingActivity}
          onSaveAndStartNew={handleSaveAndStartPendingActivity}
          onDiscardAndStartNew={handleDiscardAndStartPendingActivity}
        />
      )}
    </div>
  );
}
