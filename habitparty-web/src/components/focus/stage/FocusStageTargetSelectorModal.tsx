"use client";

import {
  ArrowRightLeft,
  Backpack,
  Layers,
  ListTodo,
  Package,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { TargetActivitiesTab } from "@/components/focus/stage/TargetActivitiesTab";
import { TargetBackpackTab } from "@/components/focus/stage/TargetBackpackTab";
import { TargetTasksTab } from "@/components/focus/stage/TargetTasksTab";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useTargetSelectorTaskFilters } from "@/hooks/useTargetSelectorTaskFilters";
import type {
  FocusActiveTarget,
  FocusActivity,
  FocusableTaskItem,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn } from "@/utils";

export interface FocusStageTargetSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  focusableTasks?: FocusableTaskItem[];
  currentTargetId?: string;
  currentTarget?: FocusActiveTarget | null;
  initialTab?: "ACTIVITIES" | "TASKS" | "BACKPACK";
  initialIsPremium?: boolean;
  /** Quando verdadeiro, oculta as abas de Tarefas/Mochila e exibe apenas Atividades para vincular à tarefa atual */
  onlyActivities?: boolean;
  /** Quando verdadeiro, oculta as abas de Atividades/Mochila e exibe apenas Tarefas para vincular à atividade atual */
  onlyTasks?: boolean;
  /** Exibe estado de carregamento enquanto as atividades são buscadas sob demanda */
  isLoadingActivities?: boolean;
  onSelectActivity?: (activity: FocusActivity) => void;
  /** Quando o alvo atual é uma tarefa direta, selecionar uma atividade vincula (Macro + Micro) mantendo o tempo */
  onLinkActivityToTask?: (activity: FocusActivity) => void;
  onSelectBackpackItem?: (item: InventoryItemResponseDTO) => void;
  onConsumeBackpackItem?: (item: InventoryItemResponseDTO) => void;
  onSelectTask?: (task: { id: string; title: string }) => void;
  onUnlinkTask?: () => void;
  onOpenUpgradeModal?: () => void;
  onCreateActivity?: () => void;
}

export function FocusStageTargetSelectorModal({
  isOpen,
  onClose,
  activities,
  backpackItems,
  focusableTasks = [],
  currentTargetId,
  currentTarget,
  initialTab = "ACTIVITIES",
  initialIsPremium = false,
  onlyActivities = false,
  onlyTasks = false,
  isLoadingActivities = false,
  onSelectActivity,
  onLinkActivityToTask,
  onSelectBackpackItem,
  onConsumeBackpackItem,
  onSelectTask,
  onUnlinkTask,
  onOpenUpgradeModal,
  onCreateActivity,
}: FocusStageTargetSelectorModalProps) {
  const t = useTranslations("focus.targetSelector");
  const { isGamified } = useExperienceMode();
  const [selectorTab, setSelectorTab] = useState<
    "ACTIVITIES" | "TASKS" | "BACKPACK"
  >(initialTab);
  const isPremium = useResolvedIsPremium(initialIsPremium);
  const isTaskSession = currentTarget?.type === "task";
  const canLinkActivityToTask = isTaskSession && Boolean(onLinkActivityToTask);
  const isFilteredMode = onlyActivities || onlyTasks;
  const activeTab = onlyActivities
    ? "ACTIVITIES"
    : onlyTasks
      ? "TASKS"
      : selectorTab;

  const tabRefs = useRef<
    Partial<
      Record<"ACTIVITIES" | "TASKS" | "BACKPACK", HTMLButtonElement | null>
    >
  >({});

  const {
    activeActivityId,
    activityHasLinkedColumns,
    taskSearch,
    setTaskSearch,
    taskTypeFilter,
    setTaskTypeFilter,
    taskScope,
    setTaskScope,
    setTaskColumnFilter,
    showRestDayDailies,
    setShowRestDayDailies,
    linkedTasksCount,
    todayTasksCount,
    allActiveTasksCount,
    availableColumnsInScope,
    effectiveColumnFilter,
    filteredTasks,
    restDayTasks,
    taskSections,
  } = useTargetSelectorTaskFilters({
    isOpen,
    activities,
    focusableTasks,
    currentTarget,
  });

  const wasOpenRef = useRef(false);
  const prevInitialTabRef = useRef(initialTab);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    const initialTabChangedWhileOpen =
      isOpen && wasOpenRef.current && prevInitialTabRef.current !== initialTab;
    wasOpenRef.current = isOpen;
    prevInitialTabRef.current = initialTab;

    if (!justOpened && !initialTabChangedWhileOpen) return;

    setSelectorTab(initialTab);
  }, [isOpen, initialTab]);

  const handleTabListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tabOrder = ["ACTIVITIES", "TASKS", "BACKPACK"] as const;
    const currentIndex = tabOrder.indexOf(selectorTab);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabOrder.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabOrder.length) % tabOrder.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabOrder.length - 1;
    }

    if (nextIndex === -1) return;
    e.preventDefault();
    const nextTab = tabOrder[nextIndex];
    setSelectorTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const activeActivities = activities;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        onlyActivities
          ? t("linkActivityModalTitle")
          : onlyTasks
            ? t("linkTaskModalTitle")
            : t("title")
      }
      description={
        onlyActivities
          ? t("linkActivityModalDescription")
          : onlyTasks
            ? t("linkTaskModalDescription", {
                activityName: currentTarget?.name || "",
              })
            : t("description")
      }
      headerIconVariant="plain"
      headerIconClassName="text-neutral-300"
      headerIcon={
        onlyActivities ? (
          <Layers size={20} />
        ) : onlyTasks ? (
          <ListTodo size={20} />
        ) : (
          <ArrowRightLeft size={20} />
        )
      }
    >
      <div className="flex flex-col gap-3 mt-1">
        {/* Abas: Atividades vs Tarefas vs Mochila (ocultadas quando o modal é exclusivo) */}
        {!isFilteredMode && (
          <div
            role="tablist"
            aria-label={t("title")}
            onKeyDown={handleTabListKeyDown}
            className={cn(APP_SEGMENT_CONTAINER, "grid grid-cols-3 w-full")}
          >
            <button
              ref={(el) => {
                tabRefs.current.ACTIVITIES = el;
              }}
              id="target-selector-tab-ACTIVITIES"
              type="button"
              role="tab"
              aria-selected={selectorTab === "ACTIVITIES"}
              aria-controls="target-selector-panel-ACTIVITIES"
              tabIndex={selectorTab === "ACTIVITIES" ? 0 : -1}
              onClick={() => setSelectorTab("ACTIVITIES")}
              className={cn(
                "min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-label-g sm:text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                selectorTab === "ACTIVITIES"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              <Layers size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">
                {t("activitiesTab", { count: activeActivities.length })}
              </span>
            </button>
            <button
              ref={(el) => {
                tabRefs.current.TASKS = el;
              }}
              id="target-selector-tab-TASKS"
              type="button"
              role="tab"
              aria-selected={selectorTab === "TASKS"}
              aria-controls="target-selector-panel-TASKS"
              tabIndex={selectorTab === "TASKS" ? 0 : -1}
              onClick={() => setSelectorTab("TASKS")}
              className={cn(
                "min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-label-g sm:text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                selectorTab === "TASKS"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              <ListTodo size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">
                {t("tasksTab", { count: focusableTasks.length })}
              </span>
            </button>
            <button
              ref={(el) => {
                tabRefs.current.BACKPACK = el;
              }}
              id="target-selector-tab-BACKPACK"
              type="button"
              role="tab"
              aria-selected={selectorTab === "BACKPACK"}
              aria-controls="target-selector-panel-BACKPACK"
              tabIndex={selectorTab === "BACKPACK" ? 0 : -1}
              onClick={() => setSelectorTab("BACKPACK")}
              className={cn(
                "min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-label-g sm:text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                selectorTab === "BACKPACK"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              {isGamified ? (
                <Backpack size={13} aria-hidden="true" className="shrink-0" />
              ) : (
                <Package size={13} aria-hidden="true" className="shrink-0" />
              )}
              <span className="truncate">
                {isGamified
                  ? t("backpackTab", { count: backpackItems.length })
                  : t("inventoryTab", { count: backpackItems.length })}
              </span>
            </button>
          </div>
        )}

        {/* Lista de Conteúdo */}
        {(() => {
          const listClassName =
            "overflow-y-auto overscroll-contain custom-scrollbar flex flex-col gap-2 pr-1 max-h-[55dvh] sm:max-h-[340px]";
          const listBody = (
            <>
              {activeTab === "ACTIVITIES" ? (
                <TargetActivitiesTab
                  activities={activeActivities}
                  isLoadingActivities={isLoadingActivities}
                  isPremium={isPremium}
                  isGamified={isGamified}
                  currentTargetId={currentTargetId}
                  currentTarget={currentTarget}
                  onlyActivities={onlyActivities}
                  canLinkActivityToTask={canLinkActivityToTask}
                  onClose={onClose}
                  onCreateActivity={onCreateActivity}
                  onOpenUpgradeModal={onOpenUpgradeModal}
                  onSelectActivity={onSelectActivity}
                  onLinkActivityToTask={onLinkActivityToTask}
                />
              ) : activeTab === "TASKS" ? (
                <TargetTasksTab
                  currentTarget={currentTarget}
                  activeActivityId={activeActivityId}
                  isTaskSession={isTaskSession}
                  isGamified={isGamified}
                  focusableTasks={focusableTasks}
                  taskSearch={taskSearch}
                  setTaskSearch={setTaskSearch}
                  taskTypeFilter={taskTypeFilter}
                  setTaskTypeFilter={setTaskTypeFilter}
                  taskScope={taskScope}
                  setTaskScope={setTaskScope}
                  effectiveColumnFilter={effectiveColumnFilter}
                  setTaskColumnFilter={setTaskColumnFilter}
                  showRestDayDailies={showRestDayDailies}
                  setShowRestDayDailies={setShowRestDayDailies}
                  activityHasLinkedColumns={activityHasLinkedColumns}
                  linkedTasksCount={linkedTasksCount}
                  todayTasksCount={todayTasksCount}
                  allActiveTasksCount={allActiveTasksCount}
                  availableColumnsInScope={availableColumnsInScope}
                  filteredTasks={filteredTasks}
                  restDayTasks={restDayTasks}
                  taskSections={taskSections}
                  onSelectTask={onSelectTask}
                  onUnlinkTask={onUnlinkTask}
                  onClose={onClose}
                />
              ) : (
                <TargetBackpackTab
                  backpackItems={backpackItems}
                  currentTargetId={currentTargetId}
                  isGamified={isGamified}
                  onSelectBackpackItem={onSelectBackpackItem}
                  onConsumeBackpackItem={onConsumeBackpackItem}
                  onClose={onClose}
                />
              )}
            </>
          );

          return isFilteredMode ? (
            <div className={listClassName}>{listBody}</div>
          ) : (
            <div
              id={`target-selector-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`target-selector-tab-${activeTab}`}
              className={listClassName}
            >
              {listBody}
            </div>
          );
        })()}
      </div>
    </BaseModal>
  );
}
