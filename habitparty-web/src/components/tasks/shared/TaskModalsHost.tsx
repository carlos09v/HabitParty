"use client";

import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { buildTaskContextMenuItems } from "@/components/tasks/shared/taskMenuBuilders";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { normalizeTaskType } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import {
  applyFocusRecordedToTask,
  useFocusTaskSync,
} from "@/hooks/useFocusTaskSync";
import type { useQuickFocusTask } from "@/hooks/useQuickFocusTask";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import type { FocusActivity } from "@/types/focus";
import type {
  PendingTaskUncheckConfirmation,
  Task,
  TaskTypeOption,
} from "@/types/task";
import type { InitialTaskFormData } from "@/types/task-ui";
import { formatCoins } from "@/utils/economy";
import { resolveTaskColumnTitle } from "@/utils/taskMapper";

const CreateTaskModal = dynamic(
  () =>
    import("@/components/tasks/CreateTaskModal").then((mod) => ({
      default: mod.CreateTaskModal,
    })),
  { ssr: false },
);

const TaskDetailsPopover = dynamic(
  () =>
    import("@/components/tasks/TaskDetailsPopover").then((mod) => ({
      default: mod.TaskDetailsPopover,
    })),
  { ssr: false },
);

const TaskFocusHistoryModal = dynamic(
  () =>
    import("@/components/tasks/TaskFocusHistoryModal").then((mod) => ({
      default: mod.TaskFocusHistoryModal,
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

const SwitchFocusTargetModal = dynamic(
  () =>
    import("@/components/focus/modals/SwitchFocusTargetModal").then((mod) => ({
      default: mod.SwitchFocusTargetModal,
    })),
  { ssr: false },
);

export interface TaskModalsHostProps {
  columns: ReadonlyArray<{
    id?: string;
    name?: string;
    title?: string;
    workspaceName?: string;
    includeInFocus?: boolean;
  }>;
  formColumns: { id: string; title: string }[];
  availableTags?: string[];
  defaultColumnId?: string;
  defaultColumnTitle?: string;
  showWorkspaceName?: boolean;
  contextMenu: {
    isOpen: boolean;
    position: { x: number; y: number };
    task: Task | null;
    columnId?: string | null;
  };
  onCloseContextMenu: () => void;
  selectedTaskDetails: {
    task: Task;
    columnId?: string | null;
    anchorRect?: DOMRect | null;
  } | null;
  onCloseTaskDetails: () => void;
  taskModalState: {
    isOpen: boolean;
    taskToEdit?: Task | null;
    columnId?: string | null;
    defaultTaskType?: TaskTypeOption;
    initialTitle?: string;
    initialValues?: InitialTaskFormData;
  };
  onCloseTaskModal: () => void;
  onOpenEditTask: (task: Task, columnId?: string) => void;
  onTaskSaved: (savedTask: Task, targetColumnId: string) => void;
  onTaskDetailsUpdate: (updatedTask: Task) => void;
  onDuplicateTask: (task: Task, columnId?: string) => void;
  duplicatingTaskIds?: Set<string>;
  onRequestDeleteTask: (task: Task, columnId?: string) => void;
  onMoveTaskToColumn?: (task: Task, targetColumnId: string) => void;
  onToggleComplete: (taskId: string, completed: boolean) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  quickFocus?: ReturnType<typeof useQuickFocusTask>;
  focusActivities?: FocusActivity[];
  resolveLinkedFocusActivity?: (task: Task) => FocusActivity | undefined;
  isReadOnly?: boolean;
  isTaskReadOnly?: (task: Task) => boolean;
  taskToDelete: { task: Task; columnId?: string } | null;
  deleteHistory: boolean;
  onDeleteHistoryChange: (checked: boolean) => void;
  onConfirmDeleteTask: () => void;
  onCancelDeleteTask: () => void;
  deleteModalLabels: {
    title: string;
    description: ReactNode;
    confirmText: string;
    cancelText: string;
    deleteHistoryLabel: string;
    deleteHistoryHint: string;
  };
  pendingUncheckConfirmation?: PendingTaskUncheckConfirmation | null;
  isConfirmingUncheck?: boolean;
  onConfirmUncheck?: () => void | Promise<void>;
  onCancelUncheck?: () => void;
  onReopenTodo?: (taskId: string) => Promise<boolean> | boolean;
  onReopenPendingUncheck?: () => void | Promise<void>;
  isReopeningTodo?: boolean;
  findLiveTask?: (taskId: string) => { task: Task; columnId?: string } | null;
}

/**
 * Hospedeiro compartilhado de Modais, Popovers e Menu de Contexto de Tarefas
 * entre o Dashboard (`DashboardTasksPanel`) e o Quadro Kanban (`TasksBoardModals`).
 */
export function TaskModalsHost({
  columns,
  formColumns,
  availableTags = [],
  defaultColumnId,
  defaultColumnTitle = "Geral",
  showWorkspaceName = false,
  contextMenu,
  onCloseContextMenu,
  selectedTaskDetails,
  onCloseTaskDetails,
  taskModalState,
  onCloseTaskModal,
  onOpenEditTask,
  onTaskSaved,
  onTaskDetailsUpdate,
  onDuplicateTask,
  duplicatingTaskIds,
  onRequestDeleteTask,
  onMoveTaskToColumn,
  onToggleComplete,
  onHabitChange,
  onStartFocus,
  quickFocus,
  focusActivities,
  resolveLinkedFocusActivity,
  isReadOnly = false,
  isTaskReadOnly,
  taskToDelete,
  deleteHistory,
  onDeleteHistoryChange,
  onConfirmDeleteTask,
  onCancelDeleteTask,
  deleteModalLabels,
  pendingUncheckConfirmation,
  isConfirmingUncheck = false,
  onConfirmUncheck,
  onCancelUncheck,
  onReopenTodo,
  onReopenPendingUncheck,
  isReopeningTodo = false,
  findLiveTask,
}: TaskModalsHostProps) {
  const tMenus = useTranslations("dashboard.taskShared.contextMenu");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const [focusHistoryTask, setFocusHistoryTask] = useState<Task | null>(null);

  useEffect(() => {
    const handleOpenFocusHistory = (event: Event) => {
      const detail = (event as CustomEvent<{ task?: Task }>).detail;
      if (detail?.task) {
        setFocusHistoryTask(detail.task);
      }
    };
    window.addEventListener(
      "habitparty:open-task-focus-history",
      handleOpenFocusHistory,
    );
    return () => {
      window.removeEventListener(
        "habitparty:open-task-focus-history",
        handleOpenFocusHistory,
      );
    };
  }, []);

  // Mantém `focusHistoryTask` sincronizado com eventos externos de foco quando o pai não fornece `findLiveTask`
  useFocusTaskSync({
    enabled: !findLiveTask,
    onFocusRecorded: useCallback(
      (
        taskId: string,
        durationMinutes: number,
        cycles: number,
        todayDurationMinutes?: number,
      ) => {
        setFocusHistoryTask((prev) =>
          prev && prev.id === taskId
            ? applyFocusRecordedToTask(
                prev,
                durationMinutes,
                cycles,
                todayDurationMinutes,
              )
            : prev,
        );
      },
      [],
    ),
    onTaskCompleted: useCallback(
      (taskId: string, transformTask: (task: Task) => Task) => {
        setFocusHistoryTask((prev) =>
          prev && prev.id === taskId ? transformTask(prev) : prev,
        );
      },
      [],
    ),
  });

  // Quando o popover de detalhes ou a lista do pai contém a tarefa, deriva o objeto vivo
  const resolvedFocusHistoryTask = useMemo(() => {
    if (!focusHistoryTask) return null;
    if (selectedTaskDetails?.task.id === focusHistoryTask.id) {
      return selectedTaskDetails.task;
    }
    return findLiveTask?.(focusHistoryTask.id)?.task ?? focusHistoryTask;
  }, [focusHistoryTask, selectedTaskDetails, findLiveTask]);

  const selectedTaskColumn = useMemo(() => {
    if (!selectedTaskDetails) return undefined;
    const colId =
      selectedTaskDetails.columnId || selectedTaskDetails.task.columnId;
    if (!colId) return undefined;
    return columns.find((c) => c.id === colId);
  }, [selectedTaskDetails, columns]);

  const isSelectedTaskReadOnly = Boolean(
    selectedTaskDetails &&
      (isReadOnly || isTaskReadOnly?.(selectedTaskDetails.task)),
  );

  const isFocusHistoryTaskReadOnly = Boolean(
    resolvedFocusHistoryTask &&
      (isReadOnly || isTaskReadOnly?.(resolvedFocusHistoryTask)),
  );

  const handleGuardedStartFocus = useCallback(
    (task: Task) => {
      if (isReadOnly || isTaskReadOnly?.(task)) {
        useUIStore.getState().openUpgradeModal();
        return;
      }
      if (onStartFocus) {
        onStartFocus(task);
        return;
      }
      quickFocus?.handleStartFocusTask(task);
    },
    [onStartFocus, isReadOnly, isTaskReadOnly, quickFocus],
  );

  const taskContextMenuItems = useMemo(() => {
    if (!contextMenu.isOpen || !contextMenu.task) return [];
    const activeTaskColumnId =
      contextMenu.columnId || contextMenu.task.columnId || defaultColumnId;
    const activeTaskColumn = columns.find(
      (col) => col.id === activeTaskColumnId,
    );
    const isColumnIncludedInFocus = activeTaskColumn?.includeInFocus !== false;
    const isContextTaskReadOnly = Boolean(
      isReadOnly || isTaskReadOnly?.(contextMenu.task),
    );
    const moveColumns =
      onMoveTaskToColumn && !isContextTaskReadOnly
        ? formColumns.map((col) => ({
            id: col.id,
            title: col.title,
            isCurrent: col.id === activeTaskColumnId,
          }))
        : undefined;

    return buildTaskContextMenuItems({
      task: contextMenu.task,
      isReadOnly: isContextTaskReadOnly,
      onReopenTodo:
        onReopenTodo && !isContextTaskReadOnly
          ? (task) => {
              void onReopenTodo(task.id);
            }
          : undefined,
      isReopeningTodo,
      onEdit: (task) => {
        const colId = contextMenu.columnId || task.columnId || defaultColumnId;
        onOpenEditTask(task, colId);
      },
      onDuplicate: (task) => {
        const colId = contextMenu.columnId || task.columnId || defaultColumnId;
        onDuplicateTask(task, colId);
      },
      onDelete: (task) => {
        const colId = contextMenu.columnId || task.columnId || defaultColumnId;
        onRequestDeleteTask(task, colId);
      },
      onStartFocus: isColumnIncludedInFocus
        ? handleGuardedStartFocus
        : undefined,
      onOpenFocusHistory: (task) => setFocusHistoryTask(task),
      moveColumns,
      onMoveToColumn: onMoveTaskToColumn,
      isDuplicating: Boolean(duplicatingTaskIds?.has(contextMenu.task.id)),
      labels: {
        reopenTodo: tMenus("reopenTodo"),
        startFocus: tMenus("startFocus"),
        focusHistory: tMenus("focusHistory"),
        edit: tMenus("edit"),
        duplicate: tMenus("duplicate"),
        moveToColumn: tMenus("moveToColumn"),
        delete: tMenus("delete"),
      },
    });
  }, [
    contextMenu.isOpen,
    contextMenu.task,
    contextMenu.columnId,
    columns,
    defaultColumnId,
    duplicatingTaskIds,
    formColumns,
    isReadOnly,
    isTaskReadOnly,
    isReopeningTodo,
    onReopenTodo,
    onOpenEditTask,
    onDuplicateTask,
    onRequestDeleteTask,
    onMoveTaskToColumn,
    handleGuardedStartFocus,
    tMenus,
  ]);

  const uncheckModalContent = useMemo(() => {
    if (!pendingUncheckConfirmation) return null;
    const { task, details } = pendingUncheckConfirmation;
    const goldLabel = isGamified
      ? tMutations("goldLabel")
      : tMutations("goldLabelProductivity");
    const xpLabel = isGamified
      ? tMutations("xpLabel")
      : tMutations("xpLabelProductivity");

    const bothInsufficient =
      details.insufficientCoins && details.insufficientXp;
    const title = bothInsufficient
      ? tMutations("uncheckInsufficientModal.titleBoth", {
          goldLabel,
          xpLabel,
        })
      : details.insufficientCoins
        ? tMutations("uncheckInsufficientModal.titleCoins", { goldLabel })
        : tMutations("uncheckInsufficientModal.titleXp", { xpLabel });

    const introKey = bothInsufficient
      ? "uncheckInsufficientModal.introBoth"
      : details.insufficientCoins
        ? "uncheckInsufficientModal.introCoins"
        : "uncheckInsufficientModal.introXp";

    const intro = tMutations.rich(introKey, {
      title: task.title,
      goldLabel,
      xpLabel,
      bold: (chunks) => (
        <span className="font-bold text-neutral-100">{chunks}</span>
      ),
    });

    const formattedRequiredCoins = formatCoins(details.requiredCoins, {
      locale,
    });
    const formattedAvailableCoins = formatCoins(details.availableCoins, {
      locale,
    });
    const formattedMissingCoins = formatCoins(details.missingCoins, { locale });

    const isPendingTodo = normalizeTaskType(task) === "todo";

    return {
      title,
      confirmText: tMutations("uncheckInsufficientModal.confirmText"),
      cancelText: tMutations("uncheckInsufficientModal.cancelText"),
      description: (
        <div className="flex flex-col gap-3">
          <p>{intro}</p>

          <div className="flex flex-col gap-2.5 rounded-lg border border-amber-500/25 bg-surface/70 dark:bg-white/5 p-3 text-xs">
            {details.insufficientCoins && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-200">
                    {goldLabel}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-gold-ink dark:text-amber-300 font-mono font-semibold tabular-nums">
                    {tMutations("uncheckInsufficientModal.missingBadge", {
                      amount: formattedMissingCoins,
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-neutral-400 tabular-nums">
                  <span>
                    {tMutations("uncheckInsufficientModal.availableLabel")}:{" "}
                    <strong className="text-neutral-100 font-mono">
                      {formattedAvailableCoins}
                    </strong>
                  </span>
                  <span>
                    {tMutations("uncheckInsufficientModal.requiredLabel")}:{" "}
                    <strong className="text-neutral-200 font-mono">
                      {formattedRequiredCoins}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            {details.insufficientCoins && details.insufficientXp && (
              <div className="border-t border-neutral-700/60 dark:border-white/10" />
            )}

            {details.insufficientXp && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-200">
                    {xpLabel}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-gold-ink dark:text-amber-300 font-mono font-semibold tabular-nums">
                    {tMutations("uncheckInsufficientModal.missingBadge", {
                      amount: `${details.missingXp}`,
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-neutral-400 tabular-nums">
                  <span>
                    {tMutations("uncheckInsufficientModal.availableLabel")}:{" "}
                    <strong className="text-neutral-100 font-mono">
                      {details.availableXp}
                    </strong>
                  </span>
                  <span>
                    {tMutations("uncheckInsufficientModal.requiredLabel")}:{" "}
                    <strong className="text-neutral-200 font-mono">
                      {details.requiredXp}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {isPendingTodo && onReopenPendingUncheck && (
            <div className="flex flex-col gap-2 rounded-xl border border-emerald-500/40 dark:border-emerald-400/35 bg-emerald-500/10 p-3 text-xs">
              <div className="flex items-start gap-2">
                <RotateCcw
                  size={14}
                  aria-hidden="true"
                  className="text-success-300 dark:text-emerald-300 shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 leading-tight">
                    {tMutations("uncheckInsufficientModal.reopenOptionTitle")}
                  </span>
                  <span className="text-neutral-300 leading-snug">
                    {isGamified
                      ? tMutations(
                          "uncheckInsufficientModal.reopenOptionDescription",
                        )
                      : tMutations(
                          "uncheckInsufficientModal.reopenOptionDescriptionProductivity",
                        )}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isReopeningTodo || isConfirmingUncheck}
                aria-busy={isReopeningTodo}
                onClick={() => void onReopenPendingUncheck()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {isReopeningTodo ? (
                  <>
                    <Loader2
                      size={13}
                      aria-hidden="true"
                      className="motion-safe:animate-spin"
                    />
                    <span>
                      {tMutations(
                        "uncheckInsufficientModal.reopenOptionSubmitting",
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>
                      {tMutations(
                        "uncheckInsufficientModal.reopenOptionButton",
                      )}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          <p className="text-xs text-neutral-400 leading-relaxed">
            {tMutations("uncheckInsufficientModal.consequence")}
          </p>

          <p className="text-xs text-neutral-300 font-medium leading-relaxed">
            {tMutations("uncheckInsufficientModal.experienceNotice")}
          </p>
        </div>
      ),
    };
  }, [
    pendingUncheckConfirmation,
    isGamified,
    locale,
    tMutations,
    onReopenPendingUncheck,
    isReopeningTodo,
    isConfirmingUncheck,
  ]);

  return (
    <>
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={onCloseContextMenu}
        items={taskContextMenuItems}
      />

      {Boolean(taskToDelete) && (
        <ConfirmationModal
          isOpen={Boolean(taskToDelete)}
          title={deleteModalLabels.title}
          icon={<Trash2 size={18} aria-hidden="true" />}
          description={deleteModalLabels.description}
          confirmText={deleteModalLabels.confirmText}
          cancelText={deleteModalLabels.cancelText}
          variant="danger"
          checkboxLabel={deleteModalLabels.deleteHistoryLabel}
          checkboxHint={deleteModalLabels.deleteHistoryHint}
          checkboxChecked={deleteHistory}
          onCheckboxChange={onDeleteHistoryChange}
          onClose={onCancelDeleteTask}
          onConfirm={onConfirmDeleteTask}
        />
      )}

      {uncheckModalContent && onConfirmUncheck && onCancelUncheck && (
        <ConfirmationModal
          isOpen={true}
          title={uncheckModalContent.title}
          icon={<RotateCcw size={18} aria-hidden="true" />}
          description={uncheckModalContent.description}
          confirmText={uncheckModalContent.confirmText}
          cancelText={uncheckModalContent.cancelText}
          variant="warning"
          isLoading={isConfirmingUncheck}
          disableActions={isReopeningTodo}
          onClose={onCancelUncheck}
          onConfirm={onConfirmUncheck}
        />
      )}

      {taskModalState.isOpen && (
        <CreateTaskModal
          key={
            taskModalState.taskToEdit?.id ??
            `new-${taskModalState.columnId ?? defaultColumnId ?? ""}-${taskModalState.defaultTaskType ?? ""}-${taskModalState.initialValues?.dueDate ?? ""}-${taskModalState.initialTitle ?? ""}`
          }
          isOpen={taskModalState.isOpen}
          onClose={onCloseTaskModal}
          columns={formColumns}
          availableTags={availableTags}
          defaultColumnId={taskModalState.columnId || defaultColumnId}
          defaultTaskType={taskModalState.defaultTaskType}
          initialTitle={taskModalState.initialTitle}
          initialValues={taskModalState.initialValues}
          taskToEdit={taskModalState.taskToEdit}
          onSuccess={onTaskSaved}
        />
      )}

      {selectedTaskDetails && (
        <TaskDetailsPopover
          key={selectedTaskDetails.task.id}
          isOpen={true}
          onClose={onCloseTaskDetails}
          task={selectedTaskDetails.task}
          availableTags={availableTags}
          columns={formColumns}
          onMoveToColumn={onMoveTaskToColumn}
          columnTitle={resolveTaskColumnTitle(
            selectedTaskDetails.task,
            columns,
            defaultColumnTitle,
            selectedTaskDetails.columnId ?? undefined,
          )}
          workspaceName={
            showWorkspaceName
              ? selectedTaskDetails.task.workspaceName ||
                selectedTaskColumn?.workspaceName
              : undefined
          }
          isColumnExcludedFromFocus={
            selectedTaskColumn?.includeInFocus === false
          }
          anchorRect={selectedTaskDetails.anchorRect}
          onTaskUpdate={onTaskDetailsUpdate}
          onEdit={(task) => {
            onOpenEditTask(
              task,
              selectedTaskDetails.columnId || task.columnId || defaultColumnId,
            );
          }}
          onDuplicate={(task) => {
            onDuplicateTask(
              task,
              selectedTaskDetails.columnId || task.columnId || defaultColumnId,
            );
          }}
          isDuplicating={Boolean(
            duplicatingTaskIds?.has(selectedTaskDetails.task.id),
          )}
          isReadOnly={isSelectedTaskReadOnly}
          onDelete={(_taskId) => {
            onRequestDeleteTask(
              selectedTaskDetails.task,
              selectedTaskDetails.columnId ||
                selectedTaskDetails.task.columnId ||
                defaultColumnId,
            );
          }}
          onToggleComplete={onToggleComplete}
          onReopenTodo={onReopenTodo}
          isReopeningTodo={isReopeningTodo}
          onHabitChange={onHabitChange}
          linkedFocusActivity={resolveLinkedFocusActivity?.(
            selectedTaskDetails.task,
          )}
          onOpenFocusHistory={(task) => setFocusHistoryTask(task)}
        />
      )}

      {resolvedFocusHistoryTask && (
        <TaskFocusHistoryModal
          key={resolvedFocusHistoryTask.id}
          isOpen={Boolean(resolvedFocusHistoryTask)}
          onClose={() => setFocusHistoryTask(null)}
          task={resolvedFocusHistoryTask}
          isReadOnly={isFocusHistoryTaskReadOnly}
          initialFocusActivities={focusActivities}
          linkedFocusActivity={resolveLinkedFocusActivity?.(
            resolvedFocusHistoryTask,
          )}
        />
      )}

      {quickFocus?.pendingFocusTask && quickFocus.currentFocusTarget && (
        <SwitchFocusTargetModal
          isOpen={true}
          onClose={quickFocus.clearPendingFocusTask}
          currentName={quickFocus.currentFocusTarget.name}
          newTargetName={quickFocus.pendingFocusTask.title}
          isCurrentInventory={
            quickFocus.currentFocusTarget.type === "inventory"
          }
          isCurrentTask={quickFocus.currentFocusTarget.type === "task"}
          isNewTask={true}
          onTransfer={quickFocus.handleTransferFocusTask}
          onSaveAndStartNew={quickFocus.handleSaveAndStartFocusTask}
          onDiscardAndStartNew={quickFocus.handleDiscardAndStartFocusTask}
        />
      )}
    </>
  );
}
