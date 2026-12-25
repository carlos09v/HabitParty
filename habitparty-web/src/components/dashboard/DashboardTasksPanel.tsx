"use client";

import { Layers } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createTask, deleteTask } from "@/actions/taskActions";
import { DashboardQuickAddBar } from "@/components/dashboard/DashboardQuickAddBar";
import { TaskFilters } from "@/components/dashboard/TaskFilters";
import { TaskTable } from "@/components/dashboard/TaskTable";
import { useResolvedReadOnlySets } from "@/components/dashboard/useResolvedReadOnlySets";
import { TaskModalsHost } from "@/components/tasks/shared";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_META_TEXT,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { useDashboardTaskActions } from "@/hooks/useDashboardTaskActions";
import { useDashboardTaskFilters } from "@/hooks/useDashboardTaskFilters";
import {
  applyFocusRecordedToTask,
  useFocusTaskSync,
} from "@/hooks/useFocusTaskSync";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useQuickFocusTask } from "@/hooks/useQuickFocusTask";
import { useResolvedSelectedTask } from "@/hooks/useResolvedSelectedTask";
import { useTaskDeleteFlow } from "@/hooks/useTaskDeleteFlow";
import { useTaskInteractionModals } from "@/hooks/useTaskInteractionModals";
import { useDashboardFilterStore } from "@/store/dashboardFilterStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import {
  clearBoardStaleIfNoPendingMoves,
  registerPendingBoardMove,
  useWorkspaceStore,
} from "@/store/workspaceStore";
import type { DashboardTasksPanelProps } from "@/types/dashboard";
import type { CreateTaskDTO, Task, TaskTypeOption } from "@/types/task";
import type { InitialTaskFormData } from "@/types/task-ui";
import { cn } from "@/utils";
import { isCompletedTodoSectionTask } from "@/utils/boardDnd";
import {
  buildUnlockedFocusActivityMap,
  resolveColumnLinkedFocusActivity,
} from "@/utils/focusMapper";
import { shouldIgnoreGlobalShortcut } from "@/utils/keyboardShortcuts";
import { soundEffects } from "@/utils/soundEffects";
import { computeTagTaskCounts, extractAvailableTagOptions } from "@/utils/tags";
import { awaitTaskAutoSaves } from "@/utils/taskAutoSaveQueue";
import {
  buildQuickCreateTaskPayload,
  enrichTaskWithColumnWorkspace,
  isTaskInReadOnlyScope,
  mapTaskResponseToTask,
} from "@/utils/taskMapper";
import { persistTaskMoveUpdates } from "@/utils/taskMoveApi";
import { replaceUrlSearchParams } from "@/utils/urlParams";

let dashboardQuickAddTempSeq = 0;

export function DashboardTasksPanel({
  columns,
  workspaces = [],
  defaultColumnId: explicitDefaultColumnId,
  isReadOnly = false,
  isPremium = false,
  readOnlyWorkspaceIds: propReadOnlyWorkspaceIds,
  readOnlyColumnIds: propReadOnlyColumnIds,
  tasks: tasksState,
  onTasksChange: setTasksState,
  hasColumns = true,
  hasWritableColumns,
  onCreateFirstColumn,
  focusActivities = [],
  timeZone,
}: DashboardTasksPanelProps) {
  const t = useTranslations("dashboard.tasksPanel");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const tTaskHooks = useTranslations("tasks.hooks");
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickAddInputRef = useRef<HTMLInputElement | null>(null);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const itemsPerPage = useDashboardFilterStore((s) => s.itemsPerPage);
  const setItemsPerPage = useDashboardFilterStore((s) => s.setItemsPerPage);
  const resetAdvancedFilters = useDashboardFilterStore(
    (s) => s.resetAdvancedFilters,
  );

  const tasksStateRef = useLatestRef(tasksState);
  const deletedTempTaskIdsRef = useRef<Set<string>>(new Set());

  const handleTaskOptimisticallyDeleted = useCallback((taskId: string) => {
    if (taskId.startsWith("temp-")) {
      deletedTempTaskIdsRef.current.add(taskId);
    }
  }, []);

  const {
    taskModalState,
    setTaskModalState,
    closeTaskModal,
    selectedTaskDetails,
    setSelectedTaskDetails,
    handleOpenTaskDetails,
    closeTaskDetails,
    contextMenu,
    handleOpenTaskContextMenu,
    closeContextMenu,
  } = useTaskInteractionModals();

  // Sincroniza eventos de foco com a lista controlada (resolvedSelectedTaskDetails deriva o task vivo automaticamente)
  useFocusTaskSync({
    onFocusRecorded: useCallback(
      (
        taskId: string,
        durationMinutes: number,
        cycles: number,
        todayDurationMinutes?: number,
      ) => {
        setTasksState((prev) =>
          prev.map((task) =>
            task.id === taskId
              ? applyFocusRecordedToTask(
                  task,
                  durationMinutes,
                  cycles,
                  todayDurationMinutes,
                )
              : task,
          ),
        );
      },
      [setTasksState],
    ),
    onTaskCompleted: useCallback(
      (taskId: string, transformTask: (task: Task) => Task) => {
        const existing = tasksStateRef.current.find(
          (task) => task.id === taskId,
        );
        if (existing) {
          useOptimisticDashboardStore
            .getState()
            .upsertTask(transformTask(existing));
        }
        setTasksState((prev) =>
          prev.map((task) => (task.id === taskId ? transformTask(task) : task)),
        );
      },
      [setTasksState, tasksStateRef],
    ),
  });

  const hasMultipleWorkspaces = workspaces.length > 1;
  const unlockedFocusActivitiesById = useMemo(
    () => buildUnlockedFocusActivityMap(focusActivities, isPremium),
    [focusActivities, isPremium],
  );
  const columnsById = useMemo(
    () =>
      new Map(
        columns
          .filter((c): c is typeof c & { id: string } => Boolean(c.id))
          .map((c) => [c.id, c]),
      ),
    [columns],
  );

  const resolveLinkedFocusActivity = useCallback(
    (task: Task) => {
      if (!task.columnId) return undefined;
      return resolveColumnLinkedFocusActivity(
        columnsById.get(task.columnId),
        unlockedFocusActivitiesById,
      );
    },
    [columnsById, unlockedFocusActivitiesById],
  );

  const quickFocus = useQuickFocusTask({
    resolveLinkedActivity: resolveLinkedFocusActivity,
  });
  const handleStartFocusTaskFromHook = quickFocus.handleStartFocusTask;

  const validWorkspaceIds = useMemo(
    () => workspaces.map((w) => w.id).filter((id): id is string => Boolean(id)),
    [workspaces],
  );

  const { readOnlyWorkspaceIds, readOnlyColumnIds } = useResolvedReadOnlySets(
    workspaces,
    columns,
    propReadOnlyWorkspaceIds,
    propReadOnlyColumnIds,
  );

  const writableColumns = useMemo(
    () => columns.filter((c) => c.id && !readOnlyColumnIds.has(c.id)),
    [columns, readOnlyColumnIds],
  );

  const defaultColumnId =
    explicitDefaultColumnId || writableColumns[0]?.id || columns[0]?.id;

  const availableTags = useMemo(
    () => extractAvailableTagOptions(tasksState),
    [tasksState],
  );

  const tagCounts = useMemo(
    () => computeTagTaskCounts(tasksState, availableTags),
    [tasksState, availableTags],
  );

  const {
    activeFilter,
    setActiveFilter,
    selectedDate,
    handleClearDate,
    searchQuery,
    setSearchQuery,
    advancedFilters,
    setAdvancedFilters,
    filteredTasks,
    overdueCount,
  } = useDashboardTaskFilters(tasksState, validWorkspaceIds, columns, {
    readOnlyWorkspaceIds,
    readOnlyColumnIds,
    timeZone,
  });

  const {
    handleToggleComplete,
    pendingUncheckConfirmation,
    isConfirmingUncheck,
    confirmPendingUncheck,
    cancelPendingUncheck,
    handleReopenTodo,
    reopenPendingUncheck,
    isReopeningTodo,
    handleHabitChange,
    handleDeleteTask,
    scheduleUndoDeleteTask,
    handleDuplicateTask,
    duplicatingTaskIds,
    handleTaskSaved,
    handleTaskDetailsUpdate,
  } = useDashboardTaskActions({
    tasks: tasksState,
    columns,
    setTasks: setTasksState,
    defaultColumnId,
    onTaskDeleted: handleTaskOptimisticallyDeleted,
  });

  // Paginação local inteligente sem recarregar o servidor a cada clique
  const pageParam = searchParams.get("page");
  const [currentPage, setCurrentPage] = useState<number>(
    pageParam ? Math.max(1, parseInt(pageParam, 10) || 1) : 1,
  );

  // Sincroniza página caso o parâmetro de busca da URL mude externamente (ex: filtro do calendário)
  useEffect(() => {
    if (pageParam) {
      const parsed = parseInt(pageParam, 10);
      if (!Number.isNaN(parsed) && parsed >= 1) {
        setCurrentPage(parsed);
      }
    } else {
      setCurrentPage(1);
    }
  }, [pageParam]);

  const syncPageUrlToFirst = useCallback(() => {
    replaceUrlSearchParams((params) => {
      params.delete("page");
    });
  }, []);

  const resetPagination = useCallback(() => {
    setCurrentPage(1);
    syncPageUrlToFirst();
  }, [syncPageUrlToFirst]);

  // Reseta página e limpa ?page= da URL em uma única fonte de verdade quando qualquer filtro/aba/data muda
  const paginationResetKey = `${activeFilter}|${selectedDate ?? ""}|${advancedFilters.workspaceId}|${advancedFilters.taskType}|${advancedFilters.columnId}|${advancedFilters.difficulty}|${advancedFilters.priority}|${advancedFilters.tag ?? ""}|${advancedFilters.hideCompleted}|${advancedFilters.sortBy}|${searchQuery}|${itemsPerPage}`;
  const prevPaginationResetKeyRef = useRef(paginationResetKey);

  useEffect(() => {
    if (prevPaginationResetKeyRef.current === paginationResetKey) return;
    prevPaginationResetKeyRef.current = paginationResetKey;
    resetPagination();
  }, [paginationResetKey, resetPagination]);

  // Ajusta ?page= na URL quando o total encolhe (ex: após excluir/concluir tarefas na última página)
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTasks.length / itemsPerPage),
  );
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
      replaceUrlSearchParams((params) => {
        if (totalPages <= 1) {
          params.delete("page");
        } else {
          params.set("page", String(totalPages));
        }
      });
    }
  }, [currentPage, totalPages]);

  const {
    taskToDelete,
    deleteHistory,
    setDeleteHistory,
    checkingDeleteTaskIds,
    requestDeleteTask,
    confirmDeleteTask,
    cancelDeleteTask,
  } = useTaskDeleteFlow({
    onConfirmDelete: handleDeleteTask,
    onSimpleDelete: scheduleUndoDeleteTask,
  });

  const handleOpenContextMenu = useCallback(
    (e: React.MouseEvent, task: Task) => {
      handleOpenTaskContextMenu(e, task, task.columnId);
    },
    [handleOpenTaskContextMenu],
  );

  const handleOpenDetails = useCallback(
    (task: Task, anchorRect?: DOMRect) => {
      handleOpenTaskDetails(task, task.columnId, anchorRect);
    },
    [handleOpenTaskDetails],
  );

  const isTaskReadOnly = useCallback(
    (task: Task, columnId?: string) =>
      isTaskInReadOnlyScope(
        task,
        readOnlyWorkspaceIds,
        readOnlyColumnIds,
        columnId,
      ),
    [readOnlyWorkspaceIds, readOnlyColumnIds],
  );

  const ensureTaskWritable = useCallback(
    (task: Task, columnId?: string): boolean => {
      if (isTaskReadOnly(task, columnId)) {
        openUpgradeModal();
        toast.error(t("readOnlyTaskActionError"));
        return false;
      }
      return true;
    },
    [isTaskReadOnly, openUpgradeModal, t],
  );

  const ensureTaskIdWritable = useCallback(
    (taskId: string): boolean => {
      const target = tasksStateRef.current.find((item) => item.id === taskId);
      if (target && isTaskReadOnly(target)) {
        openUpgradeModal();
        toast.error(t("readOnlyTaskActionError"));
        return false;
      }
      return true;
    },
    [isTaskReadOnly, openUpgradeModal, t, tasksStateRef],
  );

  const defaultWritableColumnId = useMemo(() => {
    if (
      advancedFilters.columnId !== "all" &&
      writableColumns.some((c) => c.id === advancedFilters.columnId)
    ) {
      return advancedFilters.columnId;
    }
    const filteredWsCol =
      advancedFilters.workspaceId !== "all"
        ? writableColumns.find(
            (c) => c.workspaceId === advancedFilters.workspaceId && c.id,
          )?.id
        : undefined;
    return filteredWsCol || defaultColumnId;
  }, [
    writableColumns,
    advancedFilters.columnId,
    advancedFilters.workspaceId,
    defaultColumnId,
  ]);

  const effectiveHasWritableColumns =
    hasWritableColumns ?? writableColumns.length > 0;
  const isFilteredToReadOnlyWorkspace =
    advancedFilters.workspaceId !== "all" &&
    readOnlyWorkspaceIds.has(advancedFilters.workspaceId);

  const handleOpenCreateTaskModal = useCallback(() => {
    if (isFilteredToReadOnlyWorkspace) {
      openUpgradeModal();
      toast.error(t("readOnlyTaskActionError"));
      return;
    }
    if (writableColumns.length === 0) {
      if (!isReadOnly && onCreateFirstColumn) {
        onCreateFirstColumn();
        return;
      }
      openUpgradeModal();
      toast.error(t("newTaskNoWritableTitle"));
      return;
    }
    closeTaskDetails();
    const contextualTaskType =
      advancedFilters.taskType !== "all" ? advancedFilters.taskType : undefined;
    const contextualInitialValues = selectedDate
      ? { dueDate: selectedDate }
      : undefined;
    setTaskModalState({
      isOpen: true,
      taskToEdit: null,
      columnId: defaultWritableColumnId,
      defaultTaskType: contextualTaskType,
      initialValues: contextualInitialValues,
    });
  }, [
    isFilteredToReadOnlyWorkspace,
    writableColumns.length,
    isReadOnly,
    onCreateFirstColumn,
    defaultWritableColumnId,
    advancedFilters.taskType,
    selectedDate,
    closeTaskDetails,
    setTaskModalState,
    openUpgradeModal,
    t,
  ]);

  const openCreateTaskRef = useLatestRef(handleOpenCreateTaskModal);

  const handleEditTask = useCallback(
    (task: Task, columnId?: string) => {
      if (!ensureTaskWritable(task, columnId)) return;
      closeTaskDetails();
      setTaskModalState({
        isOpen: true,
        taskToEdit: task,
        columnId: columnId || task.columnId || defaultWritableColumnId,
      });
    },
    [
      ensureTaskWritable,
      defaultWritableColumnId,
      closeTaskDetails,
      setTaskModalState,
    ],
  );

  const guardedActions = useMemo(
    () => ({
      toggleComplete: (taskId: string, completed: boolean) => {
        if (!ensureTaskIdWritable(taskId)) return false;
        return handleToggleComplete(taskId, completed);
      },
      reopenTodo: async (taskId: string) => {
        if (!ensureTaskIdWritable(taskId)) return false;
        return handleReopenTodo(taskId);
      },
      habitChange: (taskId: string, delta: number) => {
        if (!ensureTaskIdWritable(taskId)) return false;
        return handleHabitChange(taskId, delta);
      },
      duplicateTask: (task: Task, columnId?: string) => {
        if (!ensureTaskWritable(task, columnId)) return;
        handleDuplicateTask(task, columnId);
      },
      requestDeleteTask: (task: Task, columnId?: string) => {
        if (!ensureTaskWritable(task, columnId)) return;
        requestDeleteTask(task, columnId);
      },
      taskDetailsUpdate: (updated: Task) => {
        if (!ensureTaskWritable(updated)) return;
        handleTaskDetailsUpdate(updated);
      },
      startFocusTask: (task: Task) => {
        if (!ensureTaskWritable(task)) return;
        handleStartFocusTaskFromHook(task);
      },
    }),
    [
      ensureTaskIdWritable,
      ensureTaskWritable,
      handleDuplicateTask,
      handleHabitChange,
      handleReopenTodo,
      handleStartFocusTaskFromHook,
      handleTaskDetailsUpdate,
      handleToggleComplete,
      requestDeleteTask,
    ],
  );

  // Mover tarefa para outra lista diretamente pelo Dashboard (Menu de Contexto e Popover de Detalhes)
  const handleMoveTaskToColumn = useCallback(
    (task: Task, targetColumnId: string) => {
      if (
        !targetColumnId ||
        task.columnId === targetColumnId ||
        task.id.startsWith("temp-")
      ) {
        return;
      }
      if (!ensureTaskWritable(task)) return;
      const targetColumn = columnsById.get(targetColumnId);
      if (!targetColumn) return;
      if (
        readOnlyColumnIds.has(targetColumnId) ||
        (targetColumn.workspaceId &&
          readOnlyWorkspaceIds.has(targetColumn.workspaceId))
      ) {
        openUpgradeModal();
        toast.error(t("readOnlyTaskActionError"));
        return;
      }

      const previousTask =
        tasksStateRef.current.find((item) => item.id === task.id) ?? task;
      const mergedTaskBase: Task = {
        ...previousTask,
        ...task,
        columnId: targetColumnId,
      };
      const newOrderIndex = isCompletedTodoSectionTask(mergedTaskBase)
        ? tasksStateRef.current.filter(
            (item) =>
              item.id !== task.id &&
              item.columnId === targetColumnId &&
              !isCompletedTodoSectionTask(item),
          ).length
        : 0;
      const movedTask: Task = enrichTaskWithColumnWorkspace(
        {
          ...mergedTaskBase,
          order: newOrderIndex,
        },
        columns,
      );

      setTasksState((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? enrichTaskWithColumnWorkspace(
                {
                  ...item,
                  ...task,
                  columnId: targetColumnId,
                  order: newOrderIndex,
                },
                columns,
              )
            : item,
        ),
      );
      useOptimisticDashboardStore.getState().upsertTask(movedTask);

      const rollbackMove = () => {
        setTasksState((prev) =>
          prev.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  columnId: previousTask.columnId,
                  workspaceId: previousTask.workspaceId,
                  workspaceName: previousTask.workspaceName,
                  order: previousTask.order,
                }
              : item,
          ),
        );
        useOptimisticDashboardStore.getState().upsertTask(previousTask);
      };

      const wsStore = useWorkspaceStore.getState();
      wsStore.markBoardOrderDirty(previousTask.workspaceId);
      if (
        movedTask.workspaceId &&
        movedTask.workspaceId !== previousTask.workspaceId
      ) {
        wsStore.markBoardOrderDirty(movedTask.workspaceId);
      }

      const targetTitle = targetColumn.name || t("defaultList");
      const movePromise = (async () => {
        await awaitTaskAutoSaves(task.id);
        const res = await persistTaskMoveUpdates([
          {
            taskId: task.id,
            boardColumnId: targetColumnId,
            newOrderIndex,
          },
        ]);

        if (res.success) {
          toast.success(tMutations("moveTaskSuccess", { column: targetTitle }));
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("habitparty:tasks-changed"));
          }
          return;
        }

        if (res.sessionExpired) return;

        rollbackMove();
        toast.error(res.error || tTaskHooks("moveTaskColumnError"));
      })();

      registerPendingBoardMove(movePromise);
    },
    [
      columns,
      columnsById,
      ensureTaskWritable,
      openUpgradeModal,
      readOnlyColumnIds,
      readOnlyWorkspaceIds,
      setTasksState,
      t,
      tMutations,
      tTaskHooks,
      tasksStateRef,
    ],
  );

  // Captura rápida inline (Quick-Add) diretamente no Dashboard com inserção otimista
  const handleQuickCreateTask = useCallback(
    async (
      title: string,
      targetColumnId: string,
      taskType: TaskTypeOption = "TODO",
      extraPayload?: Partial<CreateTaskDTO>,
    ): Promise<boolean> => {
      const targetColumn = columnsById.get(targetColumnId);
      if (
        !targetColumn ||
        readOnlyColumnIds.has(targetColumnId) ||
        (targetColumn.workspaceId &&
          readOnlyWorkspaceIds.has(targetColumn.workspaceId))
      ) {
        openUpgradeModal();
        toast.error(t("readOnlyTaskActionError"));
        return false;
      }

      dashboardQuickAddTempSeq += 1;
      const tempId = `temp-dash-${Date.now()}-${dashboardQuickAddTempSeq}`;
      const userTimeZone = timeZone ?? useUserStore.getState().user?.timezone;
      const workspaceMeta = targetColumn.workspaceId
        ? {
            id: targetColumn.workspaceId,
            name: targetColumn.workspaceName,
          }
        : undefined;

      const { payload, optimisticTask } = buildQuickCreateTaskPayload(
        title,
        targetColumnId,
        taskType,
        extraPayload,
        tempId,
        userTimeZone,
      );
      const enrichedOptimistic = enrichTaskWithColumnWorkspace(
        optimisticTask,
        columns,
      );

      setTasksState((prev) => [enrichedOptimistic, ...prev]);

      const res = await createTask(targetColumnId, payload);
      if (res.success && res.data) {
        // Se o usuário excluiu a tarefa temporária enquanto o POST estava em voo, deleta imediatamente no servidor
        if (deletedTempTaskIdsRef.current.has(tempId)) {
          deletedTempTaskIdsRef.current.delete(tempId);
          if (res.data.id) {
            void deleteTask(res.data.id, false);
          }
          setTasksState((prev) => prev.filter((item) => item.id !== tempId));
          return true;
        }

        const realTask = enrichTaskWithColumnWorkspace(
          mapTaskResponseToTask(
            res.data,
            targetColumnId,
            userTimeZone,
            workspaceMeta,
          ),
          columns,
        );
        setTasksState((prev) =>
          prev.map((item) => (item.id === tempId ? realTask : item)),
        );
        setSelectedTaskDetails((prev) =>
          prev && prev.task.id === tempId
            ? {
                ...prev,
                task: realTask,
                columnId: realTask.columnId ?? prev.columnId,
              }
            : prev,
        );
        useOptimisticDashboardStore.getState().upsertTask(realTask);
        clearBoardStaleIfNoPendingMoves();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("habitparty:tasks-changed"));
        }
        soundEffects.playCreateSound();
        return true;
      }

      deletedTempTaskIdsRef.current.delete(tempId);
      setTasksState((prev) => prev.filter((item) => item.id !== tempId));
      const errMsg = !res.success ? res.error : tTaskHooks("quickCreateError");
      toast.error(errMsg || tTaskHooks("quickCreateError"));
      return false;
    },
    [
      columns,
      columnsById,
      openUpgradeModal,
      readOnlyColumnIds,
      readOnlyWorkspaceIds,
      setSelectedTaskDetails,
      setTasksState,
      t,
      tTaskHooks,
      timeZone,
    ],
  );

  const handleOpenDetailedFromQuickAdd = useCallback(
    (params: {
      columnId: string;
      taskType: TaskTypeOption;
      initialTitle: string;
      initialValues: InitialTaskFormData;
    }) => {
      closeTaskDetails();
      setTaskModalState({
        isOpen: true,
        taskToEdit: null,
        columnId: params.columnId,
        defaultTaskType: params.taskType,
        initialTitle: params.initialTitle,
        initialValues: params.initialValues,
      });
    },
    [closeTaskDetails, setTaskModalState],
  );

  // Atalhos de teclado globais no Dashboard: "/" foca busca, "N" foca Quick-Add (Shift+N abre modal)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/") {
        if (shouldIgnoreGlobalShortcut(e, { allowShift: true })) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === "n" || e.key === "N") {
        if (shouldIgnoreGlobalShortcut(e, { allowShift: true })) return;
        e.preventDefault();
        if (!e.shiftKey && quickAddInputRef.current) {
          quickAddInputRef.current.focus();
          return;
        }
        openCreateTaskRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openCreateTaskRef]);

  const findLiveTask = useCallback(
    (taskId: string) => {
      const liveTask = tasksState.find((item) => item.id === taskId);
      return liveTask ? { task: liveTask, columnId: liveTask.columnId } : null;
    },
    [tasksState],
  );

  const resolvedSelectedTaskDetails = useResolvedSelectedTask(
    selectedTaskDetails,
    setSelectedTaskDetails,
    findLiveTask,
  );

  const hasActiveSearchOrFilters =
    searchQuery.trim() !== "" ||
    advancedFilters.workspaceId !== "all" ||
    advancedFilters.taskType !== "all" ||
    advancedFilters.columnId !== "all" ||
    advancedFilters.difficulty !== "all" ||
    advancedFilters.priority !== "all" ||
    advancedFilters.tag !== null ||
    advancedFilters.hideCompleted;

  const handleResetSearchAndFilters = useCallback(() => {
    setSearchQuery("");
    resetAdvancedFilters();
    resetPagination();
  }, [setSearchQuery, resetAdvancedFilters, resetPagination]);

  const handleTaskSavedAndClose = useCallback(
    (savedTask: Task) => {
      handleTaskSaved(savedTask);
      closeTaskModal();
    },
    [handleTaskSaved, closeTaskModal],
  );

  const deleteModalLabels = useMemo(
    () => ({
      title: t("deleteModalTitle"),
      description: (
        <>
          {t("deleteModalDescPrefix")}{" "}
          <span className="font-bold text-neutral-100">
            &quot;{taskToDelete?.task.title}&quot;
          </span>
          {t("deleteModalDescSuffix")}
        </>
      ),
      confirmText: t("deleteModalConfirm"),
      cancelText: t("deleteModalCancel"),
      deleteHistoryLabel: t("deleteHistoryLabel"),
      deleteHistoryHint: t("deleteHistoryHint"),
    }),
    [t, taskToDelete?.task.title],
  );

  const formColumns = useMemo(
    () =>
      writableColumns.map((c) => {
        const listName = c.name || t("defaultList");
        return {
          id: c.id || "",
          title:
            hasMultipleWorkspaces && c.workspaceName
              ? `${listName} (${c.workspaceName})`
              : listName,
        };
      }),
    [writableColumns, hasMultipleWorkspaces, t],
  );

  const activeScopeLabel = useMemo(() => {
    if (!hasMultipleWorkspaces) return null;
    if (advancedFilters.workspaceId === "all") {
      return t("scopeAllWorkspaces");
    }
    return (
      workspaces.find((ws) => ws.id === advancedFilters.workspaceId)?.name ||
      t("scopeAllWorkspaces")
    );
  }, [hasMultipleWorkspaces, advancedFilters.workspaceId, workspaces, t]);

  return (
    <section
      id="dashboard-tasks-panel"
      className="flex flex-col shrink-0 gap-2 scroll-mt-4"
    >
      <AppSectionHeader title={t("title")}>
        <output
          aria-live="polite"
          aria-label={t("tasksCountAria", { count: filteredTasks.length })}
          className={APP_SECTION_COUNT}
        >
          {filteredTasks.length}
        </output>
        {activeScopeLabel && (
          <span
            title={t("scopeWorkspaceAria", { scope: activeScopeLabel })}
            className={cn(APP_META_TEXT, "max-w-50")}
          >
            <Layers size={12} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">
              {t("scopeWorkspaceAria", { scope: activeScopeLabel })}
            </span>
            <span aria-hidden="true" className="truncate">
              {activeScopeLabel}
            </span>
          </span>
        )}
      </AppSectionHeader>

      <TaskFilters
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        selectedDate={selectedDate}
        onClearDate={handleClearDate}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        columns={columns}
        workspaces={workspaces}
        availableTags={availableTags}
        tagCounts={tagCounts}
        advancedFilters={advancedFilters}
        onAdvancedFiltersChange={setAdvancedFilters}
        onClearAllFilters={handleResetSearchAndFilters}
        onCreateTask={handleOpenCreateTaskModal}
        canCreateTask={
          writableColumns.length > 0 && !isFilteredToReadOnlyWorkspace
        }
        createTaskBlockedByPlan={
          isFilteredToReadOnlyWorkspace ||
          (writableColumns.length === 0 && isReadOnly)
        }
        needsFirstColumn={
          !isFilteredToReadOnlyWorkspace &&
          !isReadOnly &&
          writableColumns.length === 0
        }
        createTaskDisabledReason={
          isFilteredToReadOnlyWorkspace ||
          (writableColumns.length === 0 && isReadOnly)
            ? t("newTaskNoWritableTitle")
            : writableColumns.length === 0
              ? t("newTaskCreateFirstListTitle")
              : undefined
        }
        overdueCount={overdueCount}
        timeZone={timeZone}
        searchInputRef={searchInputRef}
      />

      {writableColumns.length > 0 && !isFilteredToReadOnlyWorkspace && (
        <DashboardQuickAddBar
          columns={formColumns}
          defaultColumnId={defaultWritableColumnId}
          activeFilter={activeFilter}
          selectedDate={selectedDate}
          defaultTaskType={
            advancedFilters.taskType !== "all"
              ? advancedFilters.taskType
              : undefined
          }
          timeZone={timeZone}
          inputRef={quickAddInputRef}
          onQuickCreate={handleQuickCreateTask}
          onOpenDetailedModal={handleOpenDetailedFromQuickAdd}
        />
      )}

      <TaskTable
        itemsPerPage={itemsPerPage}
        onItemsPerPageChange={setItemsPerPage}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        tasks={filteredTasks}
        columns={columns}
        workspaces={workspaces}
        readOnlyWorkspaceIds={readOnlyWorkspaceIds}
        readOnlyColumnIds={readOnlyColumnIds}
        activeFilter={activeFilter}
        onToggle={guardedActions.toggleComplete}
        onHabitChange={guardedActions.habitChange}
        onContextMenu={handleOpenContextMenu}
        onOpenDetails={handleOpenDetails}
        onStartFocus={guardedActions.startFocusTask}
        selectedDate={selectedDate}
        timeZone={timeZone}
        emptyVariant={
          !hasColumns ||
          (!effectiveHasWritableColumns && !isFilteredToReadOnlyWorkspace)
            ? isReadOnly
              ? "no_columns_readonly"
              : "no_columns"
            : "default"
        }
        onEmptyAction={
          !hasColumns ||
          (!effectiveHasWritableColumns && !isFilteredToReadOnlyWorkspace)
            ? isReadOnly
              ? openUpgradeModal
              : onCreateFirstColumn
            : undefined
        }
        onCreateTask={
          writableColumns.length > 0 ? handleOpenCreateTaskModal : undefined
        }
        hasActiveFilters={hasActiveSearchOrFilters}
        onClearFilters={handleResetSearchAndFilters}
        deletingTaskIds={checkingDeleteTaskIds}
      />

      <TaskModalsHost
        columns={columns}
        formColumns={formColumns}
        availableTags={availableTags}
        defaultColumnId={defaultWritableColumnId}
        defaultColumnTitle={t("defaultList")}
        showWorkspaceName={hasMultipleWorkspaces}
        isTaskReadOnly={isTaskReadOnly}
        quickFocus={quickFocus}
        focusActivities={focusActivities}
        resolveLinkedFocusActivity={resolveLinkedFocusActivity}
        contextMenu={contextMenu}
        onCloseContextMenu={closeContextMenu}
        selectedTaskDetails={resolvedSelectedTaskDetails}
        onCloseTaskDetails={closeTaskDetails}
        taskModalState={taskModalState}
        onCloseTaskModal={closeTaskModal}
        onOpenEditTask={handleEditTask}
        onTaskSaved={handleTaskSavedAndClose}
        onTaskDetailsUpdate={guardedActions.taskDetailsUpdate}
        onDuplicateTask={guardedActions.duplicateTask}
        duplicatingTaskIds={duplicatingTaskIds}
        onRequestDeleteTask={guardedActions.requestDeleteTask}
        onMoveTaskToColumn={handleMoveTaskToColumn}
        onToggleComplete={guardedActions.toggleComplete}
        onHabitChange={guardedActions.habitChange}
        onStartFocus={guardedActions.startFocusTask}
        findLiveTask={findLiveTask}
        taskToDelete={taskToDelete}
        deleteHistory={deleteHistory}
        onDeleteHistoryChange={setDeleteHistory}
        onConfirmDeleteTask={confirmDeleteTask}
        onCancelDeleteTask={cancelDeleteTask}
        deleteModalLabels={deleteModalLabels}
        pendingUncheckConfirmation={pendingUncheckConfirmation}
        isConfirmingUncheck={isConfirmingUncheck}
        onConfirmUncheck={confirmPendingUncheck}
        onCancelUncheck={cancelPendingUncheck}
        onReopenTodo={guardedActions.reopenTodo}
        onReopenPendingUncheck={reopenPendingUncheck}
        isReopeningTodo={isReopeningTodo}
      />
    </section>
  );
}
