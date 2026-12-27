"use client";

import { arrayMove } from "@dnd-kit/sortable";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { getArchivedCompletedColumnTasks } from "@/actions/taskActions";
import { TasksBoardModals } from "@/components/tasks/TasksBoardModals";
import { TasksBoardViewport } from "@/components/tasks/TasksBoardViewport";
import { TasksSkeleton } from "@/components/tasks/TasksSkeleton";
import { WorkspaceReadOnlyBanner } from "@/components/tasks/WorkspaceReadOnlyBanner";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import { useBoardFilters } from "@/hooks/useBoardFilters";
import { useBoardModals } from "@/hooks/useBoardModals";
import { useBoardStaleRefresh } from "@/hooks/useBoardStaleRefresh";
import { useBoardTaskActions } from "@/hooks/useBoardTaskActions";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useInFlightSet } from "@/hooks/useInFlightSet";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useLatestRef } from "@/hooks/useLatestRef";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useQuickFocusTask } from "@/hooks/useQuickFocusTask";
import { useResolvedSelectedTask } from "@/hooks/useResolvedSelectedTask";
import { useRoutineBoardDnd } from "@/hooks/useRoutineBoardDnd";
import { useRoutineBoardLayout } from "@/hooks/useRoutineBoardLayout";
import { useRoutineColumns } from "@/hooks/useRoutineColumns";
import { useSyncWorkspaceSwitchReset } from "@/hooks/useSyncWorkspaceSwitchReset";
import { useTaskDeleteFlow } from "@/hooks/useTaskDeleteFlow";
import { useTasksWelcomeStats } from "@/hooks/useTasksWelcomeStats";
import { useViewMode } from "@/hooks/useViewMode";
import { useWorkspaceWriteGuard } from "@/hooks/useWorkspaceWriteGuard";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  BoardColumn,
  CreateTaskDTO,
  Task,
  TaskTypeOption,
} from "@/types/task";
import type {
  InitialTaskFormData,
  TasksBoardContainerProps,
} from "@/types/task-ui";
import {
  isCompletedTodoSectionTask,
  reindexTasksOrder,
} from "@/utils/boardDnd";
import { getTodayDateString } from "@/utils/date";
import {
  buildUnlockedFocusActivityMap,
  resolveColumnLinkedFocusActivity,
} from "@/utils/focusMapper";
import { shouldIgnoreGlobalShortcut } from "@/utils/keyboardShortcuts";
import { markOnboardingGuideStepIfPending } from "@/utils/onboardingGuideClient";
import {
  mapTaskResponseToTask,
  resetTaskOnMidnightRollover,
} from "@/utils/taskMapper";
import { setActiveWorkspaceCookie } from "@/utils/urlParams";

const EMPTY_BOARD_COLUMNS: BoardColumn[] = [];
const EMPTY_FORM_COLUMNS: { id: string; title: string }[] = [];

/**
 * Container Orquestrador do Quadro Kanban de Rotinas.
 * Desacoplado: consome hooks especializados para estado de colunas,
 * filtros, modais/menus, estatísticas e ações assíncronas de tarefas.
 */
export function TasksBoardContainer({
  initialColumns,
  initialVisibleColumnIds,
  initialViewMode,
  initialBoardLayout,
  initialOpenCreateColumn = false,
  targetColumnId: targetColumnIdProp,
  isPremium: isPremiumProp,
  workspaceId: workspaceIdProp,
  initialWorkspaces,
  initialFocusActivities = [],
  initialHardcoreBonusQuotaUsedToday,
  initialHardcoreBonusQuotaLimit,
}: TasksBoardContainerProps) {
  const t = useTranslations("tasks.container");
  const tColumn = useTranslations("tasks.column");
  const tFilters = useTranslations("tasks.filters");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const searchParams = useSearchParams();
  const urlWorkspaceId = searchParams.get("workspaceId") || undefined;
  const effectiveTargetColumnId =
    targetColumnIdProp || searchParams.get("columnId") || undefined;

  const storeUserId = useUserStore((state) => state.user?.id ?? null);
  const hasStoreUser = Boolean(storeUserId);
  const userStorePremium = useUserStore((state) => state.is_Premium);

  useEffect(() => {
    if (storeUserId) {
      markOnboardingGuideStepIfPending("EXPLORE_KANBAN");
    }
  }, [storeUserId]);
  const activeWorkspaceIdFromStore = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const storeWorkspaces = useWorkspaceStore((state) => state.workspaces);
  const workspaces = useMemo(
    () =>
      storeWorkspaces.length > 0 ? storeWorkspaces : (initialWorkspaces ?? []),
    [storeWorkspaces, initialWorkspaces],
  );
  const isSwitchingWorkspace = useSyncWorkspaceSwitchReset(
    workspaceIdProp,
    workspaces,
  );
  const is_Premium = hasStoreUser
    ? userStorePremium
    : (isPremiumProp ?? userStorePremium);
  const activeWorkspaceId = workspaceIdProp ?? activeWorkspaceIdFromStore;

  // Mantém useWorkspaceStore e cookie sincronizados quando /tasks é aberto via ?workspaceId=...
  useEffect(() => {
    if (!workspaceIdProp) return;
    const wsState = useWorkspaceStore.getState();
    if (wsState.isSwitchingWorkspace) return;
    if (wsState.activeWorkspaceId !== workspaceIdProp) {
      wsState.setActiveWorkspaceId(workspaceIdProp);
    }
    if (urlWorkspaceId && urlWorkspaceId === workspaceIdProp) {
      setActiveWorkspaceCookie(workspaceIdProp);
    }
  }, [workspaceIdProp, urlWorkspaceId]);

  // Se houve reordenação via `/api/tasks/move` neste workspace antes de sair e retornar
  // dentro da janela de 3 min do Router Cache, aguarda o PUT em voo e solicita 1 refresh único.
  useBoardStaleRefresh({ scope: "workspace", workspaceId: workspaceIdProp });

  const [viewMode, setViewMode] = useViewMode("tasks", "card", initialViewMode);
  const [isColumnsDrawerOpen, setIsColumnsDrawerOpen] = useState(false);

  const hasPendingTaskMovesRef = useRef(false);
  const syncSelectedTaskDetailsRef = useRef<
    ((taskId: string, updater: (task: Task) => Task) => void) | null
  >(null);

  // 1. Hook de Colunas, Visibilidade e Mutações de Coluna
  const {
    columns,
    setColumns,
    flushDeferredInitialColumns,
    registerLoadedArchivedTasks,
    unregisterLoadedArchivedTask,
    restoreLoadedArchivedTask,
    visibleColumnIds,
    toggleColumnVisibility,
    showAllColumns,
    ensureColumnVisible,
    canCreateColumn,
    maxColumns,
    handleColumnSaved,
    handleDeleteColumn,
    isDeletingColumn,
    handleMoveColumnToWorkspace,
    handleColumnReorder,
    handleToggleColumnFocusVisibility,
  } = useRoutineColumns(
    initialColumns,
    is_Premium,
    activeWorkspaceId,
    initialVisibleColumnIds,
    effectiveTargetColumnId,
    (taskId, updater) => syncSelectedTaskDetailsRef.current?.(taskId, updater),
    hasPendingTaskMovesRef,
  );

  const columnsRef = useRef(columns);
  const createColumnParamHandlerRef = useRef<(() => void) | null>(null);

  const userTimezone = useUserStore((state) => state.user?.timezone);
  useEffect(() => {
    const quotaFromProps =
      typeof initialHardcoreBonusQuotaUsedToday === "number"
        ? initialHardcoreBonusQuotaUsedToday
        : initialColumns
            .flatMap((col) => col.tasks)
            .find((t) => typeof t.hardcoreBonusQuotaUsedToday === "number")
            ?.hardcoreBonusQuotaUsedToday;
    if (typeof quotaFromProps === "number") {
      const todayKey = getTodayDateString(new Date(), userTimezone);
      useOptimisticDashboardStore.getState().setHardcoreBonusQuota({
        usedToday: quotaFromProps,
        limit: initialHardcoreBonusQuotaLimit,
        dateKey: todayKey,
      });
    }
  }, [
    initialHardcoreBonusQuotaUsedToday,
    initialHardcoreBonusQuotaLimit,
    initialColumns,
    userTimezone,
  ]);
  useMidnightRollover(userTimezone, () => {
    const nextDayKey = getTodayDateString(new Date(), userTimezone);
    useOptimisticDashboardStore
      .getState()
      .resetHardcoreBonusQuotaForNewDay(nextDayKey);
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        tasks: col.tasks.map((task) =>
          resetTaskOnMidnightRollover(task, userTimezone),
        ),
      })),
    );
  });

  // 1.1 Hook de Alinhamento e Largura das Colunas do Quadro
  const {
    alignment,
    setAlignment,
    columnWidths,
    setColumnWidth,
    getColumnWidthClass,
  } = useRoutineBoardLayout({
    workspaceId: activeWorkspaceId,
    initialLayout: initialBoardLayout,
  });

  const handleCreateColumnParamRequest = useCallback(() => {
    createColumnParamHandlerRef.current?.();
  }, []);

  // 2. Hook de Modais e Menus de Contexto
  const {
    columnModalState,
    setColumnModalState,
    closeColumnModal,
    taskModalState,
    setTaskModalState,
    selectedTaskDetails,
    setSelectedTaskDetails,
    contextMenu,
    setContextMenu,
    columnContextMenu,
    closeColumnContextMenu,
    columnToDelete,
    setColumnToDelete,
    selectedColumnId,
    setSelectedColumnId,
    handleOpenTaskContextMenu,
    handleOpenColumnContextMenu,
  } = useBoardModals({
    initialOpenCreateColumn,
    ensureColumnVisible,
    onCreateColumnParamRequest: handleCreateColumnParamRequest,
  });

  // 3. Hook de Filtros e Busca em Memória
  const initialSearchFromUrl = searchParams.get("q") || "";
  const {
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    hasActiveFilters,
    hasActiveFilterCriteria,
    clearAllFilters,
    availableTags,
    tagCounts,
    filteredColumns,
    hiddenColumnMatches,
  } = useBoardFilters(columns, initialSearchFromUrl, {
    visibleColumnIds,
    timeZone: userTimezone,
  });

  const { localMatchCount, tasksStats } = useTasksWelcomeStats({
    columns,
    filteredColumns,
    filters,
    setFilters,
    hasActiveFilters,
    clearAllFilters,
    locale,
    isGamified,
  });

  const handleTaskUpdatedInDetails = useCallback(
    (updated: Task) => {
      setSelectedTaskDetails((prev) =>
        prev && prev.task.id === updated.id ? { ...prev, task: updated } : prev,
      );
    },
    [setSelectedTaskDetails],
  );

  const handleOpenDetails = useCallback(
    (task: Task, columnId: string, anchorRect?: DOMRect) => {
      setSelectedTaskDetails({ task, columnId, anchorRect });
    },
    [setSelectedTaskDetails],
  );

  const focusActivitiesById = useMemo(
    () => buildUnlockedFocusActivityMap(initialFocusActivities, is_Premium),
    [initialFocusActivities, is_Premium],
  );

  const columnsById = useMemo(
    () => new Map(columns.map((col) => [col.id, col])),
    [columns],
  );

  const resolveLinkedFocusActivity = useCallback(
    (task: Task) => {
      const col =
        (task.columnId ? columnsById.get(task.columnId) : undefined) ??
        columnsRef.current.find((c) =>
          c.tasks.some((item) => item.id === task.id),
        );
      return resolveColumnLinkedFocusActivity(col, focusActivitiesById);
    },
    [columnsById, focusActivitiesById],
  );

  const quickFocus = useQuickFocusTask({
    resolveLinkedActivity: resolveLinkedFocusActivity,
  });
  const handleStartFocusTaskFromHook = quickFocus.handleStartFocusTask;

  useIsomorphicLayoutEffect(() => {
    columnsRef.current = columns;
    syncSelectedTaskDetailsRef.current = (
      taskId: string,
      updater: (task: Task) => Task,
    ) => {
      setSelectedTaskDetails((prev) =>
        prev && prev.task.id === taskId
          ? { ...prev, task: updater(prev.task) }
          : prev,
      );
    };
  }, [columns, setSelectedTaskDetails]);

  const handleOpenColumnsDrawer = useCallback(() => {
    setIsColumnsDrawerOpen(true);
  }, []);

  const handleTempTaskReconciled = useCallback(
    (tempId: string, realTask: Task) => {
      setSelectedTaskDetails((prev) =>
        prev && prev.task.id === tempId
          ? {
              ...prev,
              task: realTask,
              columnId: realTask.columnId ?? prev.columnId,
            }
          : prev,
      );
    },
    [setSelectedTaskDetails],
  );

  // Deriva selectedTaskDetails ao vivo a partir de columns (reflete rollover, reconciliação e exclusões)
  const findLiveTaskInColumns = useCallback(
    (taskId: string) => {
      for (const col of columns) {
        const liveTask = col.tasks.find((item) => item.id === taskId);
        if (liveTask) {
          return { task: liveTask, columnId: col.id };
        }
      }
      return null;
    },
    [columns],
  );

  const resolvedSelectedTaskDetails = useResolvedSelectedTask(
    selectedTaskDetails,
    setSelectedTaskDetails,
    findLiveTaskInColumns,
  );

  const {
    activeIds: loadingArchivedColumnIds,
    has: isLoadingArchivedColumn,
    setPending: setLoadingArchivedColumn,
  } = useInFlightSet();

  // 4. Hook de Ações e Mutações de Tarefas
  const {
    handleDuplicateTask,
    duplicatingTaskIds,
    handleTaskSaved,
    handleQuickCreateTask,
    handleDeleteTask,
    scheduleUndoDeleteTask,
    handleTaskMove,
    handleTaskDetailsUpdate,
    handleToggleComplete,
    pendingUncheckConfirmation,
    isConfirmingUncheck,
    confirmPendingUncheck,
    cancelPendingUncheck,
    handleReopenTodo,
    reopenPendingUncheck,
    isReopeningTodo,
    handleHabitChange,
  } = useBoardTaskActions({
    columns,
    setColumns,
    workspaceId: activeWorkspaceId,
    workspaces,
    hasPendingTaskMovesRef,
    onPendingMovesSettled: flushDeferredInitialColumns,
    onTaskUpdatedInDetails: handleTaskUpdatedInDetails,
    onTempTaskReconciled: handleTempTaskReconciled,
    onTaskDeleted: unregisterLoadedArchivedTask,
    onTaskDeleteRolledBack: restoreLoadedArchivedTask,
  });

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

  const handleHideColumn = useCallback(
    (colId: string) => {
      toggleColumnVisibility(colId);
    },
    [toggleColumnVisibility],
  );

  const handleLoadArchivedCompleted = useCallback(
    async (columnId: string) => {
      if (isLoadingArchivedColumn(columnId)) return;
      setLoadingArchivedColumn(columnId, true);
      try {
        const res = await getArchivedCompletedColumnTasks(columnId);
        if (!res.success || !res.data) {
          toast.error(
            (!res.success ? res.error : undefined) ||
              tColumn("loadArchivedCompletedError"),
          );
          return;
        }

        const activeWorkspace = workspaces.find(
          (ws) => ws.id === activeWorkspaceId,
        );
        const workspaceMeta = activeWorkspace
          ? { id: activeWorkspace.id, name: activeWorkspace.name }
          : activeWorkspaceId
            ? { id: activeWorkspaceId }
            : undefined;

        const mappedArchivedTasks = res.data.map((taskDto) =>
          mapTaskResponseToTask(taskDto, columnId, userTimezone, workspaceMeta),
        );

        registerLoadedArchivedTasks(mappedArchivedTasks);

        setColumns((prev) =>
          prev.map((col) => {
            if (col.id !== columnId) return col;
            const existingIds = new Set(col.tasks.map((item) => item.id));
            const uniqueArchived = mappedArchivedTasks.filter(
              (item) => !existingIds.has(item.id),
            );
            return {
              ...col,
              tasks: [...col.tasks, ...uniqueArchived],
              archivedTotalCount: 0,
              archivedCompletedCount: 0,
            };
          }),
        );
      } finally {
        setLoadingArchivedColumn(columnId, false);
      }
    },
    [
      activeWorkspaceId,
      isLoadingArchivedColumn,
      registerLoadedArchivedTasks,
      setColumns,
      setLoadingArchivedColumn,
      tColumn,
      userTimezone,
      workspaces,
    ],
  );

  // 5. Guardas de escrita do Workspace (somente-leitura para ambientes excedentes sem VIP)
  const {
    isWorkspaceReadOnly,
    openUpgradeModal,
    ensureWriteAccess,
    availableTargetWorkspaces,
    handleMoveLockedWorkspace,
    handleMoveColumnToWorkspaceSafe,
  } = useWorkspaceWriteGuard({
    workspaces,
    activeWorkspaceId,
    isPremium: is_Premium,
    onMoveColumnToWorkspace: handleMoveColumnToWorkspace,
    onColumnMoved: useCallback(
      (columnId: string) => {
        setSelectedTaskDetails((prev) =>
          prev?.columnId === columnId ? null : prev,
        );
        setColumnModalState((prev) =>
          prev.columnToEdit?.id === columnId
            ? { isOpen: false, columnToEdit: null, insertTarget: null }
            : prev,
        );
      },
      [setSelectedTaskDetails, setColumnModalState],
    ),
  });

  const isTaskDragDisabled = filters.sortBy !== "manual";

  // Instância única de Drag-and-Drop compartilhada entre modo Card e modo Lista
  // Opera sobre `allColumns: columns` para jamais descartar tarefas ocultadas por filtro (B1)
  const boardDnd = useRoutineBoardDnd({
    columns: filteredColumns,
    allColumns: columns,
    setColumns,
    disabled: isWorkspaceReadOnly,
    disableTaskDrag: isTaskDragDisabled,
    onTaskMove: handleTaskMove,
    onColumnReorder: handleColumnReorder,
    onHideColumn: handleHideColumn,
  });

  const formColumnsRef = useRef<{ id: string; title: string }[]>([]);
  const formColumns = useMemo(() => {
    const next = columns.map((c) => ({ id: c.id, title: c.title }));
    const prev = formColumnsRef.current;
    if (
      prev.length === next.length &&
      prev.every(
        (item, idx) =>
          item.id === next[idx]?.id && item.title === next[idx]?.title,
      )
    ) {
      return prev;
    }
    return next;
  }, [columns]);

  useIsomorphicLayoutEffect(() => {
    formColumnsRef.current = formColumns;
  }, [formColumns]);

  const handleOpenCreateColumn = useCallback(() => {
    if (!ensureWriteAccess(t("readOnlyCreateColumnToast"))) {
      return;
    }
    if (!canCreateColumn) {
      if (!is_Premium) {
        openUpgradeModal();
      } else {
        toast.info(tFilters("newColumnMaxReachedTitle", { max: maxColumns }));
      }
      return;
    }
    setColumnModalState({
      isOpen: true,
      columnToEdit: null,
      insertTarget: null,
    });
  }, [
    canCreateColumn,
    ensureWriteAccess,
    is_Premium,
    maxColumns,
    openUpgradeModal,
    setColumnModalState,
    t,
    tFilters,
  ]);

  useIsomorphicLayoutEffect(() => {
    createColumnParamHandlerRef.current = handleOpenCreateColumn;
  }, [handleOpenCreateColumn]);

  const handleOpenCreateTask = useCallback(() => {
    if (!ensureWriteAccess(t("readOnlyCreateTaskToast"))) {
      return;
    }
    if (columnsRef.current.length === 0) {
      toast.info(tFilters("newTaskNoColumnsTitle"));
      return;
    }
    setTaskModalState({
      isOpen: true,
      columnId: columnsRef.current[0]?.id,
      taskToEdit: null,
    });
  }, [ensureWriteAccess, setTaskModalState, t, tFilters]);

  const handleOpenCreateTaskRef = useLatestRef(handleOpenCreateTask);
  const viewModeRef = useLatestRef(viewMode);

  // Atalhos de teclado globais em /tasks: "N" cria tarefa, "V" alterna Cards ↔ Lista ("/" já existe no FilterBar)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreGlobalShortcut(e)) return;
      const lower = e.key.toLowerCase();
      if (lower === "n") {
        e.preventDefault();
        handleOpenCreateTaskRef.current();
        return;
      }
      if (lower === "v") {
        e.preventDefault();
        setViewMode(viewModeRef.current === "card" ? "list" : "card");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleOpenCreateTaskRef, setViewMode, viewModeRef]);

  const handleEditTask = useCallback(
    (task: Task, columnId?: string) => {
      if (!ensureWriteAccess(t("readOnlyModifyTaskToast"))) {
        return;
      }
      setSelectedTaskDetails(null);
      setTaskModalState({
        isOpen: true,
        columnId: columnId || task.columnId || columnsRef.current[0]?.id,
        taskToEdit: task,
      });
    },
    [ensureWriteAccess, setSelectedTaskDetails, setTaskModalState, t],
  );

  const handleAddTaskToColumnSafe = useCallback(
    (
      colId: string,
      initialType?: TaskTypeOption,
      initialTitle?: string,
      initialValues?: InitialTaskFormData,
    ) => {
      if (!ensureWriteAccess(t("readOnlyCreateTaskToast"))) {
        return;
      }
      setTaskModalState({
        isOpen: true,
        columnId: colId,
        defaultTaskType: initialType ?? initialValues?.taskType,
        initialTitle: initialTitle ?? initialValues?.title,
        initialValues,
        taskToEdit: null,
      });
    },
    [ensureWriteAccess, setTaskModalState, t],
  );

  const handleQuickCreateTaskSafe = useCallback(
    async (
      title: string,
      columnId: string,
      taskType: TaskTypeOption = "TODO",
      extraPayload?: Partial<CreateTaskDTO>,
    ) => {
      if (!ensureWriteAccess(t("readOnlyCreateTaskToast"))) {
        return false;
      }
      return handleQuickCreateTask(title, columnId, taskType, extraPayload);
    },
    [ensureWriteAccess, handleQuickCreateTask, t],
  );

  const guardedActions = useMemo(() => {
    const taskToast = () => t("readOnlyModifyTaskToast");
    const colToast = () => t("readOnlyColumnActionToast");
    return {
      toggleComplete: (taskId: string, completed: boolean) => {
        if (!ensureWriteAccess(taskToast())) return false;
        return handleToggleComplete(taskId, completed);
      },
      reopenTodo: async (taskId: string) => {
        if (!ensureWriteAccess(taskToast())) return false;
        return handleReopenTodo(taskId);
      },
      habitChange: (taskId: string, delta: number) => {
        if (!ensureWriteAccess(taskToast())) return false;
        return handleHabitChange(taskId, delta);
      },
      duplicateTask: (task: Task, columnId: string) => {
        if (!ensureWriteAccess(taskToast())) return;
        handleDuplicateTask(task, columnId);
      },
      requestDeleteTask: (task: Task, columnId?: string) => {
        if (!ensureWriteAccess(taskToast())) return;
        requestDeleteTask(task, columnId);
      },
      taskDetailsUpdate: (updated: Task) => {
        if (!ensureWriteAccess(taskToast())) return;
        handleTaskDetailsUpdate(updated);
      },
      deleteColumn: async (col: BoardColumn) => {
        if (!ensureWriteAccess(colToast())) return false;
        const deleted = await handleDeleteColumn(col);
        if (deleted) {
          setSelectedTaskDetails((prev) =>
            prev?.columnId === col.id ? null : prev,
          );
          setSelectedColumnId((prev) => (prev === col.id ? null : prev));
        }
        return deleted;
      },
      startFocusTask: (task: Task) => {
        if (!ensureWriteAccess(taskToast())) return;
        handleStartFocusTaskFromHook(task);
      },
      toggleColumnFocusVisibility: (col: BoardColumn) => {
        if (!ensureWriteAccess(colToast())) return;
        void handleToggleColumnFocusVisibility(col);
      },
    };
  }, [
    ensureWriteAccess,
    handleDeleteColumn,
    handleDuplicateTask,
    handleHabitChange,
    handleReopenTodo,
    handleStartFocusTaskFromHook,
    handleTaskDetailsUpdate,
    handleToggleColumnFocusVisibility,
    handleToggleComplete,
    requestDeleteTask,
    setSelectedColumnId,
    setSelectedTaskDetails,
    t,
  ]);

  // Alternativa acessível sem drag-and-drop: mover tarefa entre colunas via menu de contexto
  const handleMoveTaskToColumn = useCallback(
    (task: Task, targetColumnId: string) => {
      if (!ensureWriteAccess(t("readOnlyReorderToast"))) return;
      const previousColumns = columnsRef.current;
      const sourceCol = previousColumns.find((c) =>
        c.tasks.some((item) => item.id === task.id),
      );
      const targetCol = previousColumns.find((c) => c.id === targetColumnId);
      if (!targetCol || sourceCol?.id === targetColumnId) return;

      const movedTask: Task = { ...task, columnId: targetColumnId };
      const targetWithoutTask = targetCol.tasks.filter(
        (item) => item.id !== task.id,
      );
      let insertIndex = 0;
      if (isCompletedTodoSectionTask(movedTask)) {
        const firstCompletedIdx = targetWithoutTask.findIndex((item) =>
          isCompletedTodoSectionTask(item),
        );
        insertIndex =
          firstCompletedIdx >= 0 ? firstCompletedIdx : targetWithoutTask.length;
      }
      const nextTargetList = [...targetWithoutTask];
      nextTargetList.splice(insertIndex, 0, movedTask);
      const nextTargetTasks = reindexTasksOrder(nextTargetList);

      const nextColumns = previousColumns.map((col) => {
        if (col.id === targetColumnId) {
          return { ...col, tasks: nextTargetTasks };
        }
        if (col.id === sourceCol?.id) {
          return {
            ...col,
            tasks: reindexTasksOrder(
              col.tasks.filter((item) => item.id !== task.id),
            ),
          };
        }
        return col;
      });

      columnsRef.current = nextColumns;
      setColumns(nextColumns);
      ensureColumnVisible(targetColumnId);
      const targetTitle = targetCol.title || t("defaultColumnTitle");
      handleTaskMove(
        task.id,
        targetColumnId,
        insertIndex,
        nextTargetTasks,
        previousColumns,
        () => {
          toast.success(
            tMutations("moveTaskSuccess", {
              column: targetTitle,
            }),
          );
        },
      );
    },
    [
      ensureColumnVisible,
      ensureWriteAccess,
      handleTaskMove,
      setColumns,
      t,
      tMutations,
    ],
  );

  // Alternativa acessível sem drag-and-drop (WCAG 2.5.7): reordenar colunas no drawer de gerenciamento
  const handleReorderColumnInDrawer = useCallback(
    (columnId: string, direction: "up" | "down") => {
      if (!ensureWriteAccess(t("readOnlyReorderToast"))) return;
      const previousColumns = columnsRef.current;
      const currentIdx = previousColumns.findIndex((c) => c.id === columnId);
      if (currentIdx < 0) return;
      const targetIdx = direction === "up" ? currentIdx - 1 : currentIdx + 1;
      if (targetIdx < 0 || targetIdx >= previousColumns.length) return;

      const reordered = arrayMove(previousColumns, currentIdx, targetIdx).map(
        (col, idx) => ({ ...col, order: idx }),
      );
      columnsRef.current = reordered;
      setColumns(reordered);
      handleColumnReorder(reordered, previousColumns);
    },
    [ensureWriteAccess, handleColumnReorder, setColumns, t],
  );

  const sharedFilterProps = useMemo(
    () => ({
      search: searchQuery,
      onSearch: setSearchQuery,
      viewMode: {
        value: viewMode,
        onChange: setViewMode,
      },
      filters,
      onFilterChange: setFilters,
      alignment,
      onAlignmentChange: setAlignment,
      availableTags,
      tagCounts,
      maxColumns,
      isPremium: is_Premium,
      isReadOnly: isWorkspaceReadOnly,
      canCreateColumn: isWorkspaceReadOnly ? false : canCreateColumn,
      canCreateTask: !isWorkspaceReadOnly && columns.length > 0,
      visibleColumnIds,
      totalColumnsCount: columns.length,
      onOpenColumnsDrawer: handleOpenColumnsDrawer,
      onOpenCreateColumn: handleOpenCreateColumn,
      onOpenCreateTask: handleOpenCreateTask,
    }),
    [
      alignment,
      availableTags,
      canCreateColumn,
      columns.length,
      filters,
      handleOpenColumnsDrawer,
      handleOpenCreateColumn,
      handleOpenCreateTask,
      isWorkspaceReadOnly,
      is_Premium,
      maxColumns,
      searchQuery,
      setAlignment,
      setFilters,
      setSearchQuery,
      setViewMode,
      tagCounts,
      viewMode,
      visibleColumnIds,
    ],
  );

  const anyModalNeedsColumns =
    columnModalState.isOpen ||
    taskModalState.isOpen ||
    Boolean(resolvedSelectedTaskDetails) ||
    contextMenu.isOpen ||
    columnContextMenu.isOpen ||
    Boolean(columnToDelete) ||
    isColumnsDrawerOpen ||
    Boolean(taskToDelete) ||
    Boolean(pendingUncheckConfirmation);

  if (isSwitchingWorkspace) {
    return <TasksSkeleton />;
  }

  return (
    <>
      {/* Banner de Boas-vindas */}
      <WelcomeCard stats={tasksStats} storageKey="tasks" />

      {/* Aviso de Ambiente Preservado em Modo Somente Leitura */}
      {isWorkspaceReadOnly && (
        <WorkspaceReadOnlyBanner onOpenUpgrade={openUpgradeModal} />
      )}

      {/* Quadro Kanban ou Visualização em Lista */}
      <TasksBoardViewport
        viewMode={viewMode}
        isReadOnly={isWorkspaceReadOnly}
        isTaskDragDisabled={isTaskDragDisabled}
        sharedFilterProps={sharedFilterProps}
        searchQuery={searchQuery}
        localMatchCount={localMatchCount}
        hiddenColumnMatches={hiddenColumnMatches}
        onRevealColumn={ensureColumnVisible}
        filteredColumns={filteredColumns}
        visibleColumnIds={visibleColumnIds}
        focusActivitiesById={focusActivitiesById}
        selectedColumnId={selectedColumnId}
        selectedTaskId={resolvedSelectedTaskDetails?.task.id}
        deletingTaskIds={checkingDeleteTaskIds}
        alignment={alignment}
        columnWidths={columnWidths}
        getColumnWidthClass={getColumnWidthClass}
        forceExpandCompleted={filters.status === "completed"}
        hasActiveFilters={hasActiveFilterCriteria}
        onClearFilters={clearAllFilters}
        onManageColumns={handleOpenColumnsDrawer}
        boardDnd={boardDnd}
        onOpenCreateColumn={handleOpenCreateColumn}
        onAddTaskToColumn={handleAddTaskToColumnSafe}
        onQuickCreateTask={handleQuickCreateTaskSafe}
        onOpenDetails={handleOpenDetails}
        onContextMenu={handleOpenTaskContextMenu}
        onOpenColumnMenu={handleOpenColumnContextMenu}
        onToggleComplete={guardedActions.toggleComplete}
        onHabitChange={guardedActions.habitChange}
        onStartFocusTask={guardedActions.startFocusTask}
        onLoadArchivedCompleted={handleLoadArchivedCompleted}
        loadingArchivedColumnIds={loadingArchivedColumnIds}
      />

      {/* Modais, Popovers e Menus de Contexto desacoplados */}
      <TasksBoardModals
        columns={anyModalNeedsColumns ? columns : EMPTY_BOARD_COLUMNS}
        formColumns={anyModalNeedsColumns ? formColumns : EMPTY_FORM_COLUMNS}
        defaultColumnId={columns[0]?.id}
        findLiveTask={anyModalNeedsColumns ? findLiveTaskInColumns : undefined}
        visibleColumnIds={visibleColumnIds}
        availableTags={availableTags}
        maxColumns={maxColumns}
        isPremium={is_Premium}
        workspaceId={activeWorkspaceId}
        columnModalState={columnModalState}
        closeColumnModal={closeColumnModal}
        setColumnModalState={setColumnModalState}
        handleColumnSaved={handleColumnSaved}
        taskModalState={taskModalState}
        setTaskModalState={setTaskModalState}
        handleTaskSaved={handleTaskSaved}
        selectedTaskDetails={resolvedSelectedTaskDetails}
        setSelectedTaskDetails={setSelectedTaskDetails}
        contextMenu={contextMenu}
        setContextMenu={setContextMenu}
        columnContextMenu={columnContextMenu}
        onCloseColumnContextMenu={closeColumnContextMenu}
        columnToDelete={columnToDelete}
        setColumnToDelete={setColumnToDelete}
        isDeletingColumn={isDeletingColumn}
        handleDeleteColumn={guardedActions.deleteColumn}
        handleDuplicateTask={guardedActions.duplicateTask}
        duplicatingTaskIds={duplicatingTaskIds}
        taskToDelete={taskToDelete}
        deleteHistory={deleteHistory}
        onDeleteHistoryChange={setDeleteHistory}
        requestDeleteTask={guardedActions.requestDeleteTask}
        onConfirmDeleteTask={confirmDeleteTask}
        onCancelDeleteTask={cancelDeleteTask}
        pendingUncheckConfirmation={pendingUncheckConfirmation}
        isConfirmingUncheck={isConfirmingUncheck}
        onConfirmUncheck={confirmPendingUncheck}
        onCancelUncheck={cancelPendingUncheck}
        onReopenTodo={guardedActions.reopenTodo}
        onReopenPendingUncheck={reopenPendingUncheck}
        isReopeningTodo={isReopeningTodo}
        onReorderColumn={handleReorderColumnInDrawer}
        handleTaskDetailsUpdate={guardedActions.taskDetailsUpdate}
        handleToggleComplete={guardedActions.toggleComplete}
        handleHabitChange={guardedActions.habitChange}
        isColumnsDrawerOpen={isColumnsDrawerOpen}
        setIsColumnsDrawerOpen={setIsColumnsDrawerOpen}
        toggleColumnVisibility={toggleColumnVisibility}
        showAllColumns={showAllColumns}
        columnWidths={columnWidths}
        onColumnWidthChange={setColumnWidth}
        availableTargetWorkspaces={availableTargetWorkspaces}
        isWorkspaceReadOnly={isWorkspaceReadOnly}
        onMoveColumnToWorkspace={handleMoveColumnToWorkspaceSafe}
        onMoveLockedWorkspace={handleMoveLockedWorkspace}
        onMoveTaskToColumn={handleMoveTaskToColumn}
        focusActivities={initialFocusActivities}
        onToggleColumnFocusVisibility={
          guardedActions.toggleColumnFocusVisibility
        }
        resolveLinkedFocusActivity={resolveLinkedFocusActivity}
        onStartFocus={guardedActions.startFocusTask}
        quickFocus={quickFocus}
        onOpenEditTask={handleEditTask}
        onOpenCreateColumn={handleOpenCreateColumn}
        openUpgradeModal={openUpgradeModal}
        ensureWriteAccess={ensureWriteAccess}
      />
    </>
  );
}
