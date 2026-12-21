"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  buildColumnContextMenuItems,
  buildColumnContextMenuLabels,
  TaskModalsHost,
} from "@/components/tasks/shared";
import { ContextMenu } from "@/components/ui/ContextMenu";
import type { TasksBoardModalsProps } from "@/types/task-ui";

const CreateBoardColumnModal = dynamic(
  () =>
    import("@/components/tasks/CreateBoardColumnModal").then((mod) => ({
      default: mod.CreateBoardColumnModal,
    })),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

const RoutineColumnsDrawer = dynamic(
  () =>
    import("@/components/tasks/RoutineColumnsDrawer").then((mod) => ({
      default: mod.RoutineColumnsDrawer,
    })),
  { ssr: false },
);

/**
 * Componente modular que isola todos os modais, popovers e menus de contexto do Kanban,
 * deixando o TasksBoardContainer focado exclusivamente na orquestração dos dados e layout.
 */
export const TasksBoardModals = memo(function TasksBoardModals({
  columns,
  formColumns,
  visibleColumnIds,
  availableTags = [],
  maxColumns,
  isPremium,
  workspaceId,
  columnModalState,
  closeColumnModal,
  setColumnModalState,
  handleColumnSaved,
  taskModalState,
  setTaskModalState,
  handleTaskSaved,
  selectedTaskDetails,
  setSelectedTaskDetails,
  contextMenu,
  setContextMenu,
  columnContextMenu,
  onCloseColumnContextMenu,
  columnToDelete,
  setColumnToDelete,
  isDeletingColumn,
  handleDeleteColumn,
  handleDuplicateTask,
  duplicatingTaskIds,
  taskToDelete,
  deleteHistory,
  onDeleteHistoryChange,
  requestDeleteTask,
  onConfirmDeleteTask,
  onCancelDeleteTask,
  pendingUncheckConfirmation,
  isConfirmingUncheck,
  onConfirmUncheck,
  onCancelUncheck,
  onReopenTodo,
  onReopenPendingUncheck,
  isReopeningTodo,
  onReorderColumn,
  handleTaskDetailsUpdate,
  handleToggleComplete,
  handleHabitChange,
  isColumnsDrawerOpen,
  setIsColumnsDrawerOpen,
  toggleColumnVisibility,
  showAllColumns,
  columnWidths,
  onColumnWidthChange,
  availableTargetWorkspaces,
  isWorkspaceReadOnly = false,
  onMoveColumnToWorkspace,
  onMoveLockedWorkspace,
  onMoveTaskToColumn,
  focusActivities,
  onToggleColumnFocusVisibility,
  resolveLinkedFocusActivity,
  defaultColumnId,
  findLiveTask,
  onStartFocus,
  quickFocus,
  onOpenEditTask,
  onOpenCreateColumn,
  openUpgradeModal,
  ensureWriteAccess,
}: TasksBoardModalsProps) {
  const t = useTranslations("tasks.container");
  const tFilters = useTranslations("tasks.filters");
  const tMenus = useTranslations("dashboard.taskShared.contextMenu");

  const handleInsertColumnRelative = useCallback(
    (refColumn: (typeof columns)[number], position: "left" | "right") => {
      if (
        ensureWriteAccess &&
        !ensureWriteAccess(t("readOnlyCreateColumnToast"))
      ) {
        return;
      }
      if (columns.length >= maxColumns) {
        toast.info(
          isPremium
            ? tFilters("newColumnMaxReachedTitle", { max: maxColumns })
            : tFilters("newColumnFreeLimitTitle", { max: maxColumns }),
        );
        if (!isPremium) {
          openUpgradeModal?.();
        }
        return;
      }
      const refIdx = columns.findIndex((c) => c.id === refColumn.id);
      const baseIndex = refIdx >= 0 ? refIdx : columns.length;
      const orderIndex = position === "left" ? baseIndex : baseIndex + 1;
      setColumnModalState({
        isOpen: true,
        columnToEdit: null,
        insertTarget: {
          referenceColumnId: refColumn.id,
          position,
          orderIndex,
        },
      });
    },
    [
      columns,
      ensureWriteAccess,
      isPremium,
      maxColumns,
      openUpgradeModal,
      setColumnModalState,
      t,
      tFilters,
    ],
  );

  const handleRequestEditColumn = useCallback(
    (col: (typeof columns)[number]) => {
      if (
        ensureWriteAccess &&
        !ensureWriteAccess(t("readOnlyColumnActionToast"))
      ) {
        return;
      }
      setColumnModalState({
        isOpen: true,
        columnToEdit: col,
        insertTarget: null,
      });
    },
    [ensureWriteAccess, setColumnModalState, t],
  );

  const handleRequestDeleteColumn = useCallback(
    (col: (typeof columns)[number]) => {
      if (
        ensureWriteAccess &&
        !ensureWriteAccess(t("readOnlyColumnActionToast"))
      ) {
        return;
      }
      setColumnToDelete(col);
    },
    [ensureWriteAccess, setColumnToDelete, t],
  );

  const handleCloseColumnsDrawer = useCallback(() => {
    setIsColumnsDrawerOpen(false);
  }, [setIsColumnsDrawerOpen]);

  const columnContextMenuItems = useMemo(() => {
    if (!columnContextMenu.isOpen || !columnContextMenu.column) return [];
    return buildColumnContextMenuItems({
      column: columnContextMenu.column,
      columnWidths,
      availableWorkspaces: availableTargetWorkspaces,
      isSourceWorkspaceReadOnly: isWorkspaceReadOnly,
      onColumnWidthChange,
      onEdit: handleRequestEditColumn,
      onInsertLeft: (col) => handleInsertColumnRelative(col, "left"),
      onInsertRight: (col) => handleInsertColumnRelative(col, "right"),
      onMoveToWorkspace: onMoveColumnToWorkspace
        ? (col, targetWorkspaceId, targetWorkspaceName) => {
            void onMoveColumnToWorkspace(
              col,
              targetWorkspaceId,
              targetWorkspaceName,
            );
          }
        : undefined,
      onMoveLockedWorkspace,
      onToggleFocusVisibility: onToggleColumnFocusVisibility,
      onDelete: handleRequestDeleteColumn,
      labels: buildColumnContextMenuLabels(tMenus, { includeInsert: true }),
    });
  }, [
    columnContextMenu.isOpen,
    columnContextMenu.column,
    columnWidths,
    availableTargetWorkspaces,
    isWorkspaceReadOnly,
    onColumnWidthChange,
    handleRequestEditColumn,
    handleInsertColumnRelative,
    onMoveColumnToWorkspace,
    onMoveLockedWorkspace,
    onToggleColumnFocusVisibility,
    handleRequestDeleteColumn,
    tMenus,
  ]);

  const handleCloseTaskContextMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, isOpen: false }));
  }, [setContextMenu]);

  const handleCloseTaskDetails = useCallback(() => {
    setSelectedTaskDetails(null);
  }, [setSelectedTaskDetails]);

  const handleCloseTaskModal = useCallback(() => {
    setTaskModalState({
      isOpen: false,
      taskToEdit: null,
      defaultTaskType: undefined,
      initialTitle: undefined,
      initialValues: undefined,
    });
  }, [setTaskModalState]);

  const handleDuplicateTaskSafe = useCallback(
    (
      task: TasksBoardModalsProps["columns"][number]["tasks"][number],
      columnId?: string,
    ) => {
      if (columnId) {
        handleDuplicateTask(task, columnId);
      }
    },
    [handleDuplicateTask],
  );

  const handleRequestDeleteTaskSafe = useCallback(
    (
      task: TasksBoardModalsProps["columns"][number]["tasks"][number],
      columnId?: string,
    ) => {
      if (columnId) {
        requestDeleteTask(task, columnId);
      }
    },
    [requestDeleteTask],
  );

  const deleteModalLabels = useMemo(
    () => ({
      title: t("deleteTaskModal.title"),
      description: t.rich("deleteTaskModal.description", {
        title: taskToDelete?.task.title ?? "",
        bold: (chunks) => (
          <span className="font-bold text-neutral-100">{chunks}</span>
        ),
      }),
      confirmText: t("deleteTaskModal.confirmText"),
      cancelText: t("deleteTaskModal.cancelText"),
      deleteHistoryLabel: t("deleteTaskModal.deleteHistoryLabel"),
      deleteHistoryHint: t("deleteTaskModal.deleteHistoryHint"),
    }),
    [t, taskToDelete?.task.title],
  );

  return (
    <>
      <TaskModalsHost
        columns={columns}
        formColumns={formColumns}
        availableTags={availableTags}
        defaultColumnId={defaultColumnId ?? columns[0]?.id}
        defaultColumnTitle={t("defaultColumnTitle")}
        findLiveTask={findLiveTask}
        isReadOnly={isWorkspaceReadOnly}
        quickFocus={quickFocus}
        focusActivities={focusActivities}
        resolveLinkedFocusActivity={resolveLinkedFocusActivity}
        contextMenu={contextMenu}
        onCloseContextMenu={handleCloseTaskContextMenu}
        selectedTaskDetails={selectedTaskDetails}
        onCloseTaskDetails={handleCloseTaskDetails}
        taskModalState={taskModalState}
        onCloseTaskModal={handleCloseTaskModal}
        onOpenEditTask={onOpenEditTask}
        onTaskSaved={handleTaskSaved}
        onTaskDetailsUpdate={handleTaskDetailsUpdate}
        onDuplicateTask={handleDuplicateTaskSafe}
        duplicatingTaskIds={duplicatingTaskIds}
        onRequestDeleteTask={handleRequestDeleteTaskSafe}
        onMoveTaskToColumn={onMoveTaskToColumn}
        onToggleComplete={handleToggleComplete}
        onHabitChange={handleHabitChange}
        onStartFocus={onStartFocus}
        taskToDelete={taskToDelete}
        deleteHistory={deleteHistory}
        onDeleteHistoryChange={onDeleteHistoryChange}
        onConfirmDeleteTask={onConfirmDeleteTask}
        onCancelDeleteTask={onCancelDeleteTask}
        deleteModalLabels={deleteModalLabels}
        pendingUncheckConfirmation={pendingUncheckConfirmation}
        isConfirmingUncheck={isConfirmingUncheck}
        onConfirmUncheck={onConfirmUncheck}
        onCancelUncheck={onCancelUncheck}
        onReopenTodo={onReopenTodo}
        onReopenPendingUncheck={onReopenPendingUncheck}
        isReopeningTodo={isReopeningTodo}
      />

      {/* Menu de Contexto da Coluna (3 pontos) */}
      <ContextMenu
        isOpen={columnContextMenu.isOpen}
        position={columnContextMenu.position}
        onClose={onCloseColumnContextMenu}
        items={columnContextMenuItems}
      />

      {/* Modal: Excluir Coluna */}
      {Boolean(columnToDelete) && (
        <ConfirmationModal
          isOpen={Boolean(columnToDelete)}
          title={t("deleteColumnModal.title")}
          description={t.rich("deleteColumnModal.description", {
            title: columnToDelete?.title ?? "",
            bold: (chunks) => (
              <span className="font-bold text-neutral-100">{chunks}</span>
            ),
          })}
          confirmText={t("deleteColumnModal.confirmText")}
          cancelText={t("deleteColumnModal.cancelText")}
          variant="danger"
          isLoading={isDeletingColumn}
          onClose={() => {
            if (!isDeletingColumn) setColumnToDelete(null);
          }}
          onConfirm={async () => {
            if (columnToDelete) {
              const success = await handleDeleteColumn(columnToDelete);
              if (success) {
                setColumnToDelete(null);
              }
            }
          }}
        />
      )}

      {/* Modal: Criar / Editar Coluna */}
      {columnModalState.isOpen && (
        <CreateBoardColumnModal
          isOpen={columnModalState.isOpen}
          workspaceId={workspaceId}
          columnToEdit={columnModalState.columnToEdit}
          insertTarget={columnModalState.insertTarget}
          focusActivities={focusActivities}
          onClose={closeColumnModal}
          onSuccess={handleColumnSaved}
        />
      )}

      {/* Gaveta Lateral: Gerenciar Colunas (carregada sob demanda) */}
      {isColumnsDrawerOpen && (
        <RoutineColumnsDrawer
          isOpen={isColumnsDrawerOpen}
          onClose={handleCloseColumnsDrawer}
          columns={columns}
          visibleColumnIds={visibleColumnIds}
          maxColumns={maxColumns}
          isPremium={isPremium}
          isReadOnly={isWorkspaceReadOnly}
          onToggleVisibility={toggleColumnVisibility}
          onShowAll={showAllColumns}
          onOpenCreateColumn={onOpenCreateColumn}
          onEditColumn={handleRequestEditColumn}
          onDeleteColumn={handleRequestDeleteColumn}
          onReorderColumn={onReorderColumn}
        />
      )}
    </>
  );
});
