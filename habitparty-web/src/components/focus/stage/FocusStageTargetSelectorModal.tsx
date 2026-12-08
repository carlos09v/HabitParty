"use client";

import {
  ArrowRightLeft,
  Backpack,
  Calendar,
  ClockAlert,
  History,
  Layers,
  ListTodo,
  Loader2,
  Lock,
  Package,
  Plus,
  Search,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { BaseModal } from "@/components/ui/BaseModal";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { getFocusIcon } from "@/constants/focusIcons";
import { MAX_FOCUS_ACTIVITIES_FREE } from "@/constants/focusRules";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useLatestRef } from "@/hooks/useLatestRef";
import type {
  FocusActiveTarget,
  FocusActivity,
  FocusableTaskItem,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn, normalizeSearchText } from "@/utils";
import {
  formatFocusMinutes,
  getItemRemainingMinutes,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";
import {
  isTaskRecentInActivity,
  sortFocusableTasks,
} from "@/utils/focusTaskOrdering";
import { getRewardIcon } from "@/utils/rewardMapper";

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
  const [taskSearch, setTaskSearch] = useState("");
  const [taskTypeFilter, setTaskTypeFilter] = useState<
    "ALL" | "daily" | "todo"
  >("ALL");
  const [taskScope, setTaskScope] = useState<"LINKED" | "TODAY" | "ALL">("ALL");
  const [taskColumnFilter, setTaskColumnFilter] = useState<string>("ALL");
  const isPremium = useResolvedIsPremium(initialIsPremium);
  const isTaskSession = currentTarget?.type === "task";
  const activeActivityId =
    currentTarget?.type === "activity" ? currentTarget.id : null;
  const activeActivity = useMemo(
    () =>
      activeActivityId
        ? activities.find((act) => act.id === activeActivityId)
        : undefined,
    [activities, activeActivityId],
  );
  const activityHasLinkedColumns = useMemo(() => {
    if (!activeActivityId) return false;
    if ((activeActivity?.linkedColumnIds?.length ?? 0) > 0) return true;
    return focusableTasks.some(
      (task) => task.linkedFocusActivityId === activeActivityId,
    );
  }, [activeActivityId, activeActivity?.linkedColumnIds, focusableTasks]);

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

  const linkedTasksCount = useMemo(() => {
    if (!activeActivityId) return 0;
    return focusableTasks.filter(
      (task) => task.linkedFocusActivityId === activeActivityId,
    ).length;
  }, [focusableTasks, activeActivityId]);

  const todayTasksCount = useMemo(
    () =>
      focusableTasks.filter((task) => Boolean(task.dueToday || task.overdue))
        .length,
    [focusableTasks],
  );

  const defaultTaskScope: "LINKED" | "TODAY" | "ALL" =
    linkedTasksCount > 0 ? "LINKED" : todayTasksCount > 0 ? "TODAY" : "ALL";
  const defaultTaskScopeRef = useLatestRef(defaultTaskScope);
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
    if (justOpened) {
      setTaskSearch("");
      setTaskTypeFilter("ALL");
      setTaskColumnFilter("ALL");
      setTaskScope(defaultTaskScopeRef.current);
    }
  }, [isOpen, initialTab, defaultTaskScopeRef]);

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

  const indexedTasks = useMemo(
    () =>
      focusableTasks.map((task) => ({
        task,
        haystack: normalizeSearchText(
          [task.title, task.columnTitle, task.workspaceName]
            .filter(Boolean)
            .join(" "),
        ),
      })),
    [focusableTasks],
  );

  const scopedTasks = useMemo(() => {
    return indexedTasks.filter(({ task }) => {
      if (taskScope === "LINKED" && activeActivityId) {
        return task.linkedFocusActivityId === activeActivityId;
      }
      if (taskScope === "TODAY") {
        return Boolean(task.dueToday || task.overdue);
      }
      return true;
    });
  }, [indexedTasks, taskScope, activeActivityId]);

  const availableColumnsInScope = useMemo(() => {
    const map = new Map<string, string>();
    for (const { task } of scopedTasks) {
      if (task.columnId && task.columnTitle && !map.has(task.columnId)) {
        map.set(task.columnId, task.columnTitle);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [scopedTasks]);

  const effectiveColumnFilter =
    taskColumnFilter !== "ALL" &&
    availableColumnsInScope.some((col) => col.id === taskColumnFilter)
      ? taskColumnFilter
      : "ALL";

  const filteredTasks = useMemo(() => {
    const q = normalizeSearchText(taskSearch.trim());

    const matched = scopedTasks
      .filter(({ task, haystack }) => {
        if (taskTypeFilter !== "ALL" && task.type !== taskTypeFilter) {
          return false;
        }
        if (
          effectiveColumnFilter !== "ALL" &&
          task.columnId !== effectiveColumnFilter
        ) {
          return false;
        }
        if (!q) return true;
        return haystack.includes(q);
      })
      .map(({ task }) => task);

    return sortFocusableTasks(matched, {
      activeActivityId,
      selectedTaskId: currentTarget?.taskId ?? null,
      prioritizeLinkedList: Boolean(activeActivityId && taskScope !== "LINKED"),
      linkedPriority: "afterToday",
      sortTieBreaker: "original",
    });
  }, [
    scopedTasks,
    taskSearch,
    taskTypeFilter,
    effectiveColumnFilter,
    currentTarget?.taskId,
    activeActivityId,
    taskScope,
  ]);

  const taskSections = useMemo(() => {
    const isSearching = taskSearch.trim().length > 0;
    if (isSearching || filteredTasks.length === 0) {
      return [{ key: "flat", label: null, tasks: filteredTasks }];
    }

    const selected: FocusableTaskItem[] = [];
    const recent: FocusableTaskItem[] = [];
    const dueOrOverdue: FocusableTaskItem[] = [];
    const others: FocusableTaskItem[] = [];

    for (const task of filteredTasks) {
      if (currentTarget?.taskId && task.id === currentTarget.taskId) {
        selected.push(task);
      } else if (isTaskRecentInActivity(task, activeActivityId)) {
        recent.push(task);
      } else if (task.overdue || task.dueToday) {
        dueOrOverdue.push(task);
      } else {
        others.push(task);
      }
    }

    const nonEmptyBuckets = [
      recent.length > 0
        ? {
            key: "recent",
            label: t("recentInActivitySection"),
            tasks: recent,
          }
        : null,
      dueOrOverdue.length > 0
        ? {
            key: "today",
            label: t("dueTodaySection"),
            tasks: dueOrOverdue,
          }
        : null,
      others.length > 0
        ? {
            key: "others",
            label: t("otherTasksSection"),
            tasks: others,
          }
        : null,
    ].filter(
      (
        section,
      ): section is {
        key: string;
        label: string;
        tasks: FocusableTaskItem[];
      } => section !== null,
    );

    if (nonEmptyBuckets.length <= 1) {
      return [{ key: "flat", label: null, tasks: filteredTasks }];
    }

    return selected.length > 0
      ? [{ key: "selected", label: null, tasks: selected }, ...nonEmptyBuckets]
      : nonEmptyBuckets;
  }, [filteredTasks, taskSearch, activeActivityId, currentTarget?.taskId, t]);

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
      headerExtra={
        <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 flex items-center justify-center dark:text-gold">
          {onlyActivities ? (
            <Layers size={16} />
          ) : onlyTasks ? (
            <ListTodo size={16} />
          ) : (
            <ArrowRightLeft size={16} />
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-3 mt-1">
        {/* Abas: Atividades vs Tarefas vs Mochila (ocultadas quando o modal é exclusivo) */}
        {!isFilteredMode && (
          <div
            role="tablist"
            aria-label={t("title")}
            onKeyDown={handleTabListKeyDown}
            className="grid grid-cols-3 gap-1 rounded-xl bg-surface dark:bg-surface/90 p-1 border border-neutral-700 dark:border-primary/30 w-full"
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
                "relative min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer",
                selectorTab === "ACTIVITIES"
                  ? "bg-gold text-on-gold shadow-glow-gold-xs after:content-[''] after:absolute after:inset-x-2 after:bottom-0.5 after:border-b-2 after:border-on-gold/60"
                  : "text-neutral-400 hover:text-neutral-200",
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
                "relative min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer",
                selectorTab === "TASKS"
                  ? "bg-gold text-on-gold shadow-glow-gold-xs after:content-[''] after:absolute after:inset-x-2 after:bottom-0.5 after:border-b-2 after:border-on-gold/60"
                  : "text-neutral-400 hover:text-neutral-200",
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
                "relative min-w-0 px-1.5 sm:px-2 py-2 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer",
                selectorTab === "BACKPACK"
                  ? "bg-gold text-on-gold shadow-glow-gold-xs after:content-[''] after:absolute after:inset-x-2 after:bottom-0.5 after:border-b-2 after:border-on-gold/60"
                  : "text-neutral-400 hover:text-neutral-200",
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
                isLoadingActivities && activeActivities.length === 0 ? (
                  <output
                    aria-live="polite"
                    className="flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700 dark:border-primary/30 rounded-xl"
                  >
                    <Loader2
                      size={18}
                      className="animate-spin text-primary-light dark:text-gold"
                    />
                    <span>{t("loadingActivities")}</span>
                  </output>
                ) : activeActivities.length === 0 ? (
                  <div className="p-6 flex flex-col items-center justify-center gap-3 text-center text-xs text-neutral-400 border border-dashed border-neutral-700 dark:border-primary/30 rounded-xl">
                    <p>{t("emptyActivities")}</p>
                    {onCreateActivity && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCreateActivity();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-gold hover:bg-gold-hover text-on-gold text-xs font-bold shadow-glow-gold-xs transition-colors cursor-pointer"
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>{t("createActivityButton")}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {onlyActivities &&
                      canLinkActivityToTask &&
                      currentTarget && (
                        <div className="px-3 py-2 rounded-lg bg-primary/10 dark:bg-primary-dark/40 border border-primary/30 dark:border-primary-light/35 text-tiny text-neutral-100 dark:text-neutral-200 leading-relaxed">
                          {t("linkActivityToTaskHint", {
                            taskName:
                              currentTarget.taskName || currentTarget.name,
                          })}
                        </div>
                      )}
                    {activeActivities.map((act, index) => {
                      const IconComp = getFocusIcon(act.icon);
                      const isCurrent = currentTargetId === act.id;
                      const isLocked =
                        !isPremium && index >= MAX_FOCUS_ACTIVITIES_FREE;

                      return (
                        <div
                          key={act.id}
                          className={cn(
                            "flex items-center justify-between p-2.5 rounded-xl border transition-colors",
                            isLocked
                              ? "bg-surface/60 dark:bg-neutral-900/40 border-amber-500/35 dark:border-gold/30 opacity-90"
                              : isCurrent
                                ? "bg-amber-500/10 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/60 dark:text-gold"
                                : "bg-card dark:bg-surface/60 border-neutral-700 dark:border-primary/20 hover:border-amber-500/40 dark:hover:border-gold/40 hover:bg-surface",
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
                                isLocked
                                  ? "bg-amber-500/15 text-gold-ink border-amber-500/30 dark:bg-gold/15 dark:text-gold dark:border-gold/30"
                                  : "bg-primary/10 border-primary/25 text-primary dark:bg-primary-dark/40 dark:border-primary/30 dark:text-primary-light",
                              )}
                            >
                              {isLocked ? (
                                <Lock size={15} />
                              ) : (
                                <IconComp size={16} />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0 flex-1">
                              <span
                                className={cn(
                                  "text-xs font-bold truncate",
                                  isLocked
                                    ? "text-neutral-300"
                                    : "text-neutral-100",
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
                              className="px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 border border-amber-500/40 dark:bg-gold/15 dark:hover:bg-gold/25 dark:text-gold dark:border-gold/40 flex items-center gap-1 shadow-glow-gold-xs"
                            >
                              <Lock size={12} />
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
                                "px-3 py-1 rounded-lg text-xs font-bold transition-colors shrink-0",
                                isCurrent
                                  ? "bg-gold text-on-gold shadow-glow-gold-xs cursor-default"
                                  : "bg-surface dark:bg-surface/80 hover:bg-amber-500/15 dark:hover:bg-gold/20 text-neutral-200 dark:text-neutral-300 hover:text-amber-800 dark:hover:text-gold border border-neutral-700 dark:border-primary/30 cursor-pointer",
                              )}
                            >
                              {isCurrent ? t("selected") : t("link")}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </>
                )
              ) : activeTab === "TASKS" ? (
                <div className="flex flex-col gap-2">
                  {currentTarget?.type === "activity" && (
                    <div className="px-3 py-2 rounded-lg bg-primary/10 dark:bg-primary-dark/30 border border-primary/25 text-tiny text-neutral-300 leading-relaxed">
                      {t("macroMicroHint", {
                        activityName: currentTarget.name,
                      })}
                    </div>
                  )}

                  {currentTarget?.type === "inventory" && (
                    <div className="px-3 py-2 rounded-lg bg-amber-500/10 dark:bg-gold/10 border border-amber-500/30 dark:border-gold/30 text-tiny text-amber-800 dark:text-gold leading-relaxed">
                      {isGamified
                        ? t("backpackCouponTaskHint")
                        : t("inventoryCouponTaskHint")}
                    </div>
                  )}

                  {focusableTasks.length > 0 && (
                    <search
                      aria-label={t("searchTasksRegionAria")}
                      className="flex flex-col gap-2"
                    >
                      {/* Escopo inteligente: Da atividade / Para hoje / Todas */}
                      {(activityHasLinkedColumns || todayTasksCount > 0) && (
                        <fieldset className="flex items-center gap-1.5 flex-wrap border-0 p-0 m-0">
                          <legend className="sr-only">
                            {t("taskScopeLegend")}
                          </legend>
                          {activityHasLinkedColumns && (
                            <button
                              type="button"
                              aria-pressed={taskScope === "LINKED"}
                              onClick={() => {
                                setTaskScope("LINKED");
                                setTaskColumnFilter("ALL");
                              }}
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-bold transition-colors cursor-pointer",
                                taskScope === "LINKED"
                                  ? "bg-amber-500/15 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/50 dark:text-gold shadow-glow-gold-xs"
                                  : "bg-surface/60 border-neutral-700 text-neutral-300 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                              )}
                            >
                              <Sparkles size={11} aria-hidden="true" />
                              <span>
                                {t("taskScopeLinked", {
                                  count: linkedTasksCount,
                                })}
                              </span>
                            </button>
                          )}
                          {todayTasksCount > 0 && (
                            <button
                              type="button"
                              aria-pressed={taskScope === "TODAY"}
                              onClick={() => {
                                setTaskScope("TODAY");
                                setTaskColumnFilter("ALL");
                              }}
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-bold transition-colors cursor-pointer",
                                taskScope === "TODAY"
                                  ? "bg-amber-500/15 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/50 dark:text-gold"
                                  : "bg-surface/60 border-neutral-700 text-neutral-300 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                              )}
                            >
                              <Calendar size={11} aria-hidden="true" />
                              <span>
                                {t("taskScopeToday", {
                                  count: todayTasksCount,
                                })}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            aria-pressed={taskScope === "ALL"}
                            onClick={() => {
                              setTaskScope("ALL");
                              setTaskColumnFilter("ALL");
                            }}
                            className={cn(
                              "px-2.5 py-1 pointer-coarse:min-h-9 rounded-lg border text-tiny font-bold transition-colors cursor-pointer",
                              taskScope === "ALL"
                                ? "bg-amber-500/15 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/50 dark:text-gold"
                                : "bg-surface/60 border-neutral-700 text-neutral-300 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                            )}
                          >
                            {t("taskScopeAll", {
                              count: focusableTasks.length,
                            })}
                          </button>
                        </fieldset>
                      )}

                      <div className="relative flex items-center">
                        <Search
                          size={13}
                          className="absolute left-3 text-neutral-400 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={taskSearch}
                          onChange={(e) => setTaskSearch(e.target.value)}
                          placeholder={t("searchTasksPlaceholder")}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          aria-label={t("searchTasksPlaceholder")}
                          className="w-full pl-8 pr-9 py-1.5 rounded-lg border border-neutral-700 dark:border-primary/30 bg-surface/70 text-xs text-neutral-100 placeholder:text-neutral-400 outline-none focus:border-focus-ring transition-colors"
                        />
                        {taskSearch && (
                          <button
                            type="button"
                            onClick={() => setTaskSearch("")}
                            aria-label={t("clearSearchAria")}
                            className="absolute right-1 min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md flex items-center justify-center text-neutral-400 hover:text-neutral-200 hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <fieldset className="flex items-center gap-1.5 flex-wrap border-0 p-0 m-0">
                          <legend className="sr-only">
                            {t("taskFilterLegend")}
                          </legend>
                          {(
                            [
                              { id: "ALL", label: t("taskFilterAll") },
                              { id: "daily", label: t("taskFilterDaily") },
                              { id: "todo", label: t("taskFilterTodo") },
                            ] as const
                          ).map((filterOpt) => {
                            const active = taskTypeFilter === filterOpt.id;
                            return (
                              <button
                                key={filterOpt.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setTaskTypeFilter(filterOpt.id)}
                                className={cn(
                                  "px-2.5 py-0.5 pointer-coarse:min-h-8 rounded-md border text-tiny font-semibold transition-colors cursor-pointer",
                                  active
                                    ? "bg-amber-500/15 border-amber-500/45 text-amber-800 dark:bg-gold/15 dark:border-gold/45 dark:text-gold"
                                    : "bg-surface/60 border-neutral-700 text-neutral-400 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                                )}
                              >
                                {filterOpt.label}
                              </button>
                            );
                          })}
                        </fieldset>
                      </div>

                      {/* Chips rápidos de lista quando há > 1 coluna no escopo atual */}
                      {availableColumnsInScope.length > 1 && (
                        <fieldset className="min-w-0 w-full border-0 p-0 m-0">
                          <legend className="sr-only">
                            {t("taskColumnFilterLegend")}
                          </legend>
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full min-w-0 pb-0.5">
                            <button
                              type="button"
                              aria-pressed={effectiveColumnFilter === "ALL"}
                              onClick={() => setTaskColumnFilter("ALL")}
                              className={cn(
                                "px-2 py-0.5 pointer-coarse:min-h-8 rounded-md border text-label-m font-semibold shrink-0 transition-colors cursor-pointer",
                                effectiveColumnFilter === "ALL"
                                  ? "bg-primary/15 border-primary/40 text-primary dark:bg-primary/25 dark:border-primary-light/40 dark:text-neutral-50"
                                  : "bg-surface/50 border-neutral-700/80 text-neutral-400 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                              )}
                            >
                              {t("taskColumnAll")}
                            </button>
                            {availableColumnsInScope.map((col) => {
                              const active = effectiveColumnFilter === col.id;
                              return (
                                <button
                                  key={col.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setTaskColumnFilter(col.id)}
                                  className={cn(
                                    "px-2 py-0.5 pointer-coarse:min-h-8 rounded-md border text-label-m font-semibold shrink-0 max-w-[140px] truncate transition-colors cursor-pointer",
                                    active
                                      ? "bg-primary/15 border-primary/40 text-primary dark:bg-primary/25 dark:border-primary-light/40 dark:text-neutral-50"
                                      : "bg-surface/50 border-neutral-700/80 text-neutral-400 hover:text-neutral-100 dark:bg-white/5 dark:border-white/10",
                                  )}
                                >
                                  {col.title}
                                </button>
                              );
                            })}
                          </div>
                        </fieldset>
                      )}
                    </search>
                  )}

                  {filteredTasks.length === 0 ? (
                    taskScope === "LINKED" &&
                    activeActivityId &&
                    focusableTasks.length > 0 &&
                    taskTypeFilter === "ALL" &&
                    effectiveColumnFilter === "ALL" &&
                    !taskSearch.trim() ? (
                      <div className="p-5 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-neutral-400 border border-dashed border-neutral-700 dark:border-primary/30 rounded-xl">
                        <p>
                          {t("emptyLinkedTasks", {
                            activityName: currentTarget?.name || "",
                          })}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setTaskScope("ALL");
                            setTaskColumnFilter("ALL");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 border border-amber-500/40 dark:bg-gold/15 dark:hover:bg-gold/25 dark:text-gold dark:border-gold/40 text-xs font-bold transition-colors cursor-pointer"
                        >
                          {t("showAllTasksCta", {
                            count: focusableTasks.length,
                          })}
                        </button>
                      </div>
                    ) : (
                      <div className="p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700 dark:border-primary/30 rounded-xl">
                        {t("emptyTasks")}
                      </div>
                    )
                  ) : (
                    taskSections.map((section) => (
                      <div key={section.key} className="flex flex-col gap-1.5">
                        {section.label && (
                          <span className="text-label-m font-bold uppercase tracking-wider text-neutral-400 px-1 pt-1">
                            {section.label}
                          </span>
                        )}
                        {section.tasks.map((task) => {
                          const isLinked = currentTarget?.taskId === task.id;
                          const canUnlink =
                            isLinked && currentTarget?.type === "activity";
                          const isRecentInActivity = isTaskRecentInActivity(
                            task,
                            activeActivityId,
                          );
                          const isFromLinkedColumn = Boolean(
                            activeActivityId &&
                              task.linkedFocusActivityId === activeActivityId,
                          );

                          return (
                            <div
                              key={task.id}
                              className={cn(
                                "flex items-center justify-between p-2.5 rounded-xl border transition-colors gap-2",
                                isLinked
                                  ? "bg-amber-500/10 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/60 dark:text-gold"
                                  : "bg-card dark:bg-surface/60 border-neutral-700 dark:border-primary/20 hover:border-amber-500/40 dark:hover:border-gold/40 hover:bg-surface",
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="hidden sm:flex w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 text-primary dark:bg-primary-dark/40 dark:border-primary/30 items-center justify-center dark:text-primary-light shrink-0">
                                  <ListTodo size={15} aria-hidden="true" />
                                </div>
                                <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                                  <span className="text-xs font-bold text-neutral-100 line-clamp-2 sm:truncate leading-snug">
                                    {task.title}
                                  </span>
                                  <div className="flex items-center gap-1.5 text-tiny text-neutral-400 flex-wrap">
                                    <span>
                                      {task.type === "daily"
                                        ? t("taskTypeDaily")
                                        : t("taskTypeTodo")}
                                    </span>
                                    {task.columnTitle && (
                                      <span className="px-1.5 py-px rounded bg-surface border border-neutral-700/80 dark:bg-white/5 dark:border-white/10 text-neutral-300 truncate max-w-[140px]">
                                        {task.columnTitle}
                                      </span>
                                    )}
                                    {task.overdue && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-danger-500/12 border border-danger-500/35 text-danger-500 font-semibold">
                                        <ClockAlert
                                          size={10}
                                          aria-hidden="true"
                                        />
                                        <span>{t("overdueBadge")}</span>
                                      </span>
                                    )}
                                    {!task.overdue && task.dueToday && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:bg-gold/12 dark:border-gold/35 dark:text-gold font-semibold">
                                        <Calendar
                                          size={10}
                                          aria-hidden="true"
                                        />
                                        <span>{t("dueTodayBadge")}</span>
                                      </span>
                                    )}
                                    {isRecentInActivity && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-primary/12 border border-primary/30 text-primary dark:text-primary-light font-semibold">
                                        <History size={10} aria-hidden="true" />
                                        <span>{t("recentBadge")}</span>
                                      </span>
                                    )}
                                    {isFromLinkedColumn &&
                                      taskScope !== "LINKED" && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:bg-gold/10 dark:border-gold/30 dark:text-gold font-medium">
                                          <Sparkles
                                            size={9}
                                            aria-hidden="true"
                                          />
                                          <span>{t("linkedListBadge")}</span>
                                        </span>
                                      )}
                                    {(() => {
                                      const isDailyTask = task.type === "daily";
                                      const todayMins = Math.max(
                                        0,
                                        task.todayFocusMinutes ?? 0,
                                      );
                                      const totalMins = Math.max(
                                        0,
                                        task.totalFocusMinutes ?? 0,
                                      );
                                      const displayMins = isDailyTask
                                        ? todayMins
                                        : Math.max(todayMins, totalMins);
                                      if (displayMins <= 0) return null;
                                      const formattedDisplay =
                                        formatFocusMinutes(displayMins);
                                      const badgeTitle =
                                        isDailyTask && totalMins > todayMins
                                          ? t("todayFocusWithTotalTitle", {
                                              today: formattedDisplay,
                                              total:
                                                formatFocusMinutes(totalMins),
                                            })
                                          : undefined;
                                      return (
                                        <span
                                          title={badgeTitle}
                                          className="inline-flex items-center gap-0.5 text-gold font-medium"
                                        >
                                          <Timer size={10} aria-hidden="true" />
                                          {isDailyTask
                                            ? t("todayFocusBadge", {
                                                time: formattedDisplay,
                                              })
                                            : formattedDisplay}
                                        </span>
                                      );
                                    })()}
                                  </div>
                                </div>
                              </div>

                              {canUnlink ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUnlinkTask?.();
                                    onClose();
                                  }}
                                  className="px-3 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/35 cursor-pointer"
                                >
                                  {t("unlink")}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isLinked}
                                  onClick={() => {
                                    if (isLinked) return;
                                    onSelectTask?.({
                                      id: task.id,
                                      title: task.title,
                                    });
                                    onClose();
                                  }}
                                  className={cn(
                                    "px-3 py-1 rounded-lg text-xs font-bold transition-colors shrink-0",
                                    isLinked
                                      ? "bg-gold text-on-gold shadow-glow-gold-xs cursor-default"
                                      : "bg-surface dark:bg-surface/80 hover:bg-amber-500/15 dark:hover:bg-gold/20 text-neutral-200 dark:text-neutral-300 hover:text-amber-800 dark:hover:text-gold border border-neutral-700 dark:border-primary/30 cursor-pointer",
                                  )}
                                >
                                  {isLinked
                                    ? t("selected")
                                    : isTaskSession ||
                                        currentTarget?.type === "inventory"
                                      ? t("switchAction")
                                      : t("link")}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>
              ) : backpackItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-700 dark:border-primary/30 rounded-xl">
                  {isGamified ? t("emptyBackpack") : t("emptyInventory")}
                </div>
              ) : (
                backpackItems.map((item) => {
                  const isCurrent = currentTargetId === item.inventoryItemId;
                  const isDepleted = isBackpackItemTimeDepleted(
                    item.remainingSeconds,
                  );
                  const remainingMinutes = getItemRemainingMinutes(
                    item.remainingSeconds,
                  );
                  const ItemIcon = item.rewardIcon
                    ? getRewardIcon(item.rewardIcon, item.rewardType)
                    : isGamified
                      ? Backpack
                      : Package;

                  return (
                    <div
                      key={item.inventoryItemId}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-xl border transition-colors",
                        isCurrent
                          ? "bg-amber-500/10 border-amber-500/50 text-amber-800 dark:bg-gold/15 dark:border-gold/60 dark:text-gold"
                          : "bg-card dark:bg-surface/60 border-neutral-700 dark:border-primary/20 hover:border-amber-500/40 dark:hover:border-gold/40 hover:bg-surface",
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 text-primary dark:bg-primary-dark/40 dark:border-primary/30 flex items-center justify-center dark:text-primary-light shrink-0">
                          <ItemIcon size={16} />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-xs font-bold text-neutral-100 truncate">
                            {item.rewardName || t("defaultItemName")}
                          </span>
                          <span
                            className={cn(
                              "text-tiny",
                              isDepleted
                                ? "text-success-300 dark:text-emerald-400 font-semibold"
                                : isCurrent
                                  ? "text-neutral-300"
                                  : "text-neutral-400",
                            )}
                          >
                            {!isDepleted && remainingMinutes > 0
                              ? t("remainingMinutesBalance", {
                                  minutes: remainingMinutes,
                                })
                              : t("completedCoupon")}
                          </span>
                        </div>
                      </div>

                      {isDepleted ? (
                        onConsumeBackpackItem ? (
                          <button
                            type="button"
                            onClick={() => {
                              onConsumeBackpackItem(item);
                              onClose();
                            }}
                            className="px-3 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 bg-emerald-500/20 hover:bg-emerald-500/30 text-success-300 dark:text-emerald-300 border border-emerald-500/40 cursor-pointer"
                          >
                            {t("completeDepletedCoupon")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="px-3 py-1 rounded-lg text-xs font-bold shrink-0 bg-surface text-neutral-400 border border-neutral-600 dark:border-neutral-700 cursor-not-allowed"
                          >
                            {t("completedCoupon")}
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => {
                            if (isCurrent) return;
                            onSelectBackpackItem?.(item);
                            onClose();
                          }}
                          className={cn(
                            "px-3 py-1 rounded-lg text-xs font-bold transition-colors shrink-0",
                            isCurrent
                              ? "bg-gold text-on-gold shadow-glow-gold-xs cursor-default"
                              : "bg-surface dark:bg-surface/80 hover:bg-amber-500/15 dark:hover:bg-gold/20 text-neutral-200 dark:text-neutral-300 hover:text-amber-800 dark:hover:text-gold border border-neutral-700 dark:border-primary/30 cursor-pointer",
                          )}
                        >
                          {isCurrent ? t("selected") : t("link")}
                        </button>
                      )}
                    </div>
                  );
                })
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
