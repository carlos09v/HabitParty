import type { Dispatch, SetStateAction } from "react";
import type { ColumnMoveWorkspaceOption } from "@/components/tasks/shared";
import type { PersistedBoardLayout } from "@/utils/boardPreferences";
import type { FocusActivity } from "./focus";
import type {
  BoardColumn,
  BoardFilterState,
  CreateTaskDTO,
  DailyDaysOfWeek,
  DailyRepeatTypeOption,
  HabitImportanceOption,
  HabitTypeOption,
  PendingTaskUncheckConfirmation,
  ResetCounterOption,
  Task,
  TaskDifficultyOption,
  TaskPriorityOption,
  TaskTypeOption,
} from "./task";
import type { ViewMode } from "./ui";
import type { WorkspaceResponseDTO } from "./workspace";

export interface BoardDndState {
  sensors: ReturnType<typeof import("@dnd-kit/core").useSensors>;
  activeColumn: BoardColumn | null;
  activeTask: Task | null;
  collisionDetection: import("@dnd-kit/core").CollisionDetection;
  handlers: {
    onDragStart: (event: import("@dnd-kit/core").DragStartEvent) => void;
    onDragOver: (event: import("@dnd-kit/core").DragOverEvent) => void;
    onDragEnd: (event: import("@dnd-kit/core").DragEndEvent) => void;
    onDragCancel: () => void;
  };
}

export type BoardAlignment = "left" | "center" | "right";
export type ColumnWidthPreset = "compact" | "normal" | "wide";
export type FormatSyntax =
  | "bold"
  | "italic"
  | "strike"
  | "highlight"
  | "bullet"
  | "orderedList"
  | "code";

export interface ColumnInsertTarget {
  referenceColumnId: string;
  position: "left" | "right";
  orderIndex: number;
}

export interface InitialTaskFormData {
  title?: string;
  taskType?: TaskTypeOption;
  difficulty?: TaskDifficultyOption;
  priority?: TaskPriorityOption;
  dueDate?: string;
  dueTime?: string;
  habitType?: HabitTypeOption;
  importanceType?: HabitImportanceOption;
  resetCounter?: ResetCounterOption;
  repeatType?: DailyRepeatTypeOption;
  repeatEvery?: number;
  daysOfWeek?: DailyDaysOfWeek[];
  startDate?: string;
}

export interface TaskRowProps {
  task: Task;
  as?: "li" | "div";
  className?: string;
  isSelected?: boolean;
  isReadOnly?: boolean;
  /** Desabilita o controle de conclusão/hábito sem marcar a tarefa como ambiente bloqueado (ex.: visualização de data passada). */
  isActionDisabled?: boolean;
  activeFilter?: string;
  columnId?: string;
  columnTitle?: string;
  workspaceName?: string;
  isSortable?: boolean;
  isOverlay?: boolean;
  isDeleteChecking?: boolean;
  onToggle?: (id: string, completed: boolean) => boolean | undefined;
  onToggleCompleted?: (id: string, completed: boolean) => boolean | undefined;
  onHabitChange?: (id: string, delta: number) => boolean | undefined;
  onContextMenu?: (e: React.MouseEvent, task: Task, columnId?: string) => void;
  onOpenDetails?: (task: Task, anchorRect?: DOMRect, columnId?: string) => void;
  onStartFocus?: (task: Task) => void;
}

export interface TaskDetailsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  columnTitle?: string;
  workspaceName?: string;
  columns?: { id: string; title: string }[];
  onMoveToColumn?: (task: Task, targetColumnId: string) => void;
  availableTags?: string[];
  anchorRect?: DOMRect | null;
  onTaskUpdate?: (updatedTask: Task) => void;
  onDelete?: (taskId: string) => void;
  onToggleComplete?: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  onReopenTodo?: (taskId: string) => Promise<boolean> | boolean;
  isReopeningTodo?: boolean;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onEdit?: (task: Task) => void;
  onDuplicate?: (task: Task) => void;
  isDuplicating?: boolean;
  isReadOnly?: boolean;
  isColumnExcludedFromFocus?: boolean;
  linkedFocusActivity?: FocusActivity;
  onOpenFocusHistory?: (task: Task) => void;
}

export interface TaskDetailsFooterProps {
  task?: Task;
  isReadOnly?: boolean;
  onDeleteTask: () => void;
  onDuplicateTask?: () => void;
  isDuplicating?: boolean;
}

export interface RoutineFilterPopoverProps {
  filters?: BoardFilterState;
  onFilterChange?: (filters: BoardFilterState) => void;
  availableTags?: string[];
  tagCounts?: Record<string, number>;
}

export interface BoardAlignmentSelectorProps {
  value: BoardAlignment;
  onChange: (align: BoardAlignment) => void;
  className?: string;
}

export interface TasksBoardContainerProps {
  initialColumns: BoardColumn[];
  initialVisibleColumnIds?: string[];
  initialViewMode?: ViewMode;
  initialBoardLayout?: PersistedBoardLayout;
  initialOpenCreateColumn?: boolean;
  targetColumnId?: string;
  isPremium?: boolean;
  workspaceId?: string | null;
  initialWorkspaces?: WorkspaceResponseDTO[];
  initialFocusActivities?: FocusActivity[];
  initialHardcoreBonusQuotaUsedToday?: number;
  initialHardcoreBonusQuotaLimit?: number;
}

export interface TasksBoardModalsProps {
  columns: BoardColumn[];
  formColumns: { id: string; title: string }[];
  visibleColumnIds: string[];
  availableTags?: string[];
  maxColumns: number;
  isPremium: boolean;
  workspaceId?: string | null;
  columnModalState: {
    isOpen: boolean;
    columnToEdit?: BoardColumn | null;
    insertTarget?: ColumnInsertTarget | null;
  };
  closeColumnModal: () => void;
  setColumnModalState: Dispatch<
    SetStateAction<{
      isOpen: boolean;
      columnToEdit?: BoardColumn | null;
      insertTarget?: ColumnInsertTarget | null;
    }>
  >;
  handleColumnSaved: (
    col: BoardColumn,
    isEdit?: boolean,
    insertTarget?: ColumnInsertTarget | null,
  ) => void;
  taskModalState: {
    isOpen: boolean;
    columnId?: string;
    defaultTaskType?: TaskTypeOption;
    initialTitle?: string;
    initialValues?: InitialTaskFormData;
    taskToEdit?: Task | null;
  };
  setTaskModalState: Dispatch<
    SetStateAction<{
      isOpen: boolean;
      columnId?: string;
      defaultTaskType?: TaskTypeOption;
      initialTitle?: string;
      initialValues?: InitialTaskFormData;
      taskToEdit?: Task | null;
    }>
  >;
  handleTaskSaved: (task: Task, columnId: string) => void;
  selectedTaskDetails: {
    task: Task;
    columnId?: string;
    anchorRect?: DOMRect | null;
  } | null;
  setSelectedTaskDetails: Dispatch<
    SetStateAction<{
      task: Task;
      columnId?: string;
      anchorRect?: DOMRect | null;
    } | null>
  >;
  contextMenu: {
    isOpen: boolean;
    position: { x: number; y: number };
    task: Task | null;
    columnId: string | null;
  };
  setContextMenu: Dispatch<
    SetStateAction<{
      isOpen: boolean;
      position: { x: number; y: number };
      task: Task | null;
      columnId: string | null;
    }>
  >;
  columnContextMenu: {
    isOpen: boolean;
    position: { x: number; y: number };
    column: BoardColumn | null;
  };
  onCloseColumnContextMenu: () => void;
  columnToDelete: BoardColumn | null;
  setColumnToDelete: (col: BoardColumn | null) => void;
  isDeletingColumn: boolean;
  handleDeleteColumn: (col: BoardColumn) => Promise<boolean>;
  handleDuplicateTask: (task: Task, columnId: string) => void;
  duplicatingTaskIds?: Set<string>;
  taskToDelete: { task: Task; columnId?: string } | null;
  deleteHistory: boolean;
  onDeleteHistoryChange: (checked: boolean) => void;
  requestDeleteTask: (task: Task, columnId?: string) => void;
  onConfirmDeleteTask: () => void | Promise<void>;
  onCancelDeleteTask: () => void;
  pendingUncheckConfirmation?: PendingTaskUncheckConfirmation | null;
  isConfirmingUncheck?: boolean;
  onConfirmUncheck?: () => void | Promise<void>;
  onCancelUncheck?: () => void;
  onReopenTodo?: (taskId: string) => Promise<boolean> | boolean;
  onReopenPendingUncheck?: () => void | Promise<void>;
  isReopeningTodo?: boolean;
  onReorderColumn?: (columnId: string, direction: "up" | "down") => void;
  handleTaskDetailsUpdate: (task: Task) => void;
  handleToggleComplete: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  handleHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  quickFocus?: ReturnType<
    typeof import("@/hooks/useQuickFocusTask").useQuickFocusTask
  >;
  onOpenEditTask: (task: Task, columnId?: string) => void;
  onOpenCreateColumn: () => void;
  openUpgradeModal?: () => void;
  ensureWriteAccess?: (errorMessage: string) => boolean;
  isColumnsDrawerOpen: boolean;
  setIsColumnsDrawerOpen: (open: boolean) => void;
  toggleColumnVisibility: (id: string) => void;
  showAllColumns: () => void;
  columnWidths?: Record<string, ColumnWidthPreset>;
  onColumnWidthChange?: (columnId: string, width: ColumnWidthPreset) => void;
  availableTargetWorkspaces?: ColumnMoveWorkspaceOption[];
  isWorkspaceReadOnly?: boolean;
  onMoveColumnToWorkspace?: (
    column: BoardColumn,
    targetWorkspaceId: string,
    targetWorkspaceName: string,
  ) => Promise<boolean>;
  onMoveLockedWorkspace?: (reason: "source" | "target", name?: string) => void;
  onMoveTaskToColumn?: (task: Task, targetColumnId: string) => void;
  focusActivities?: FocusActivity[];
  onToggleColumnFocusVisibility?: (column: BoardColumn) => void;
  resolveLinkedFocusActivity?: (task: Task) => FocusActivity | undefined;
  defaultColumnId?: string;
  findLiveTask?: (taskId: string) => { task: Task; columnId?: string } | null;
}

export interface RoutineBoardProps {
  columns: BoardColumn[];
  visibleColumnIds: string[];
  focusActivitiesById?: ReadonlyMap<string, FocusActivity>;
  selectedTaskId?: string;
  deletingTaskIds?: ReadonlySet<string>;
  selectedColumnId?: string | null;
  alignment?: BoardAlignment;
  columnWidths?: Record<string, ColumnWidthPreset>;
  getColumnWidthClass?: (columnId: string) => string;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onManageColumns?: () => void;
  onAddColumn?: () => void;
  onAddTaskToColumn?: (
    columnId: string,
    initialType?: TaskTypeOption,
    initialTitle?: string,
    initialValues?: InitialTaskFormData,
  ) => void;
  onOpenDetails?: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onContextMenu?: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onOpenColumnMenu?: (e: React.MouseEvent, column: BoardColumn) => void;
  onToggleComplete?: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  loadingArchivedColumnIds?: ReadonlySet<string>;
  onLoadArchivedCompleted?: (columnId: string) => Promise<void>;
  forceExpandCompleted?: boolean;
  activeDraggedTaskId?: string | null;
  isReadOnly?: boolean;
  isTaskDragDisabled?: boolean;
  onQuickCreateTask?: (
    title: string,
    columnId: string,
    taskType?: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void>;
}

export interface RoutineColumnProps {
  column: BoardColumn;
  linkedFocusActivity?: FocusActivity;
  isSelected?: boolean;
  isReadOnly?: boolean;
  isTaskDragDisabled?: boolean;
  selectedTaskId?: string;
  deletingTaskIds?: ReadonlySet<string>;
  widthPreset?: ColumnWidthPreset;
  onAddTaskToColumn?: (
    columnId: string,
    initialType?: TaskTypeOption,
    initialTitle?: string,
    initialValues?: InitialTaskFormData,
  ) => void;
  onQuickCreateTask?: (
    title: string,
    columnId: string,
    taskType?: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void>;
  onOpenDetails?: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onContextMenu?: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onOpenColumnMenu?: (e: React.MouseEvent, column: BoardColumn) => void;
  onToggleComplete?: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  isLoadingArchived?: boolean;
  onLoadArchivedCompleted?: (columnId: string) => Promise<void>;
  forceExpandCompleted?: boolean;
  activeDraggedTaskId?: string | null;
  isOverlay?: boolean;
}

export interface RoutineTaskListProps {
  columns: BoardColumn[];
  visibleColumnIds: string[];
  focusActivitiesById?: ReadonlyMap<string, FocusActivity>;
  selectedColumnId?: string | null;
  selectedTaskId?: string;
  deletingTaskIds?: ReadonlySet<string>;
  isReadOnly?: boolean;
  isTaskDragDisabled?: boolean;
  forceExpandCompleted?: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onManageColumns?: () => void;
  onAddColumn?: () => void;
  onAddTaskToColumn: (
    columnId: string,
    initialType?: TaskTypeOption,
    initialTitle?: string,
    initialValues?: InitialTaskFormData,
  ) => void;
  onQuickCreateTask?: (
    title: string,
    columnId: string,
    taskType?: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void>;
  onOpenDetails: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onContextMenu: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onOpenColumnMenu?: (e: React.MouseEvent, column: BoardColumn) => void;
  onToggleComplete: (taskId: string, completed: boolean) => boolean | undefined;
  onHabitChange: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  loadingArchivedColumnIds?: ReadonlySet<string>;
  onLoadArchivedCompleted?: (columnId: string) => Promise<void>;
  activeDraggedTaskId?: string | null;
}

export interface RoutineTaskListSectionProps {
  column: BoardColumn;
  linkedFocusActivity?: FocusActivity;
  selectedColumnId?: string | null;
  selectedTaskId?: string;
  deletingTaskIds?: ReadonlySet<string>;
  isReadOnly?: boolean;
  isTaskDragDisabled?: boolean;
  forceExpandCompleted?: boolean;
  onAddTaskToColumn: (
    columnId: string,
    initialType?: TaskTypeOption,
    initialTitle?: string,
    initialValues?: InitialTaskFormData,
  ) => void;
  onQuickCreateTask?: (
    title: string,
    columnId: string,
    taskType?: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void>;
  onOpenDetails: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onContextMenu: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onOpenColumnMenu?: (e: React.MouseEvent, column: BoardColumn) => void;
  onToggleComplete: (taskId: string, completed: boolean) => boolean | undefined;
  onHabitChange: (taskId: string, delta: number) => boolean | undefined;
  onStartFocus?: (task: Task) => void;
  isLoadingArchived?: boolean;
  onLoadArchivedCompleted?: (columnId: string) => Promise<void>;
}

export interface RoutineQuickAddFormProps {
  columnId: string;
  isColumnCompact?: boolean;
  onClose: () => void;
  onQuickCreateTask?: (
    title: string,
    columnId: string,
    type: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean | undefined> | Promise<void> | void;
  onOpenDetailedForm?: (
    columnId: string,
    type: TaskTypeOption,
    title: string,
    initialValues?: InitialTaskFormData,
  ) => void;
}

export interface RoutineColumnsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  columns: BoardColumn[];
  visibleColumnIds: string[];
  maxColumns: number;
  isPremium: boolean;
  isReadOnly?: boolean;
  onToggleVisibility: (columnId: string) => void;
  onShowAll: () => void;
  onOpenCreateColumn: () => void;
  onEditColumn: (column: BoardColumn) => void;
  onDeleteColumn: (column: BoardColumn) => void;
  onReorderColumn?: (columnId: string, direction: "up" | "down") => void;
}

export interface CreateBoardColumnModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string | null;
  columnToEdit?: BoardColumn | null;
  insertTarget?: ColumnInsertTarget | null;
  focusActivities?: FocusActivity[];
  onSuccess?: (
    column: BoardColumn,
    isEdit?: boolean,
    insertTarget?: ColumnInsertTarget | null,
  ) => void;
}

export interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  columns: { id: string; title: string }[];
  availableTags?: string[];
  defaultColumnId?: string;
  defaultTaskType?: TaskTypeOption;
  initialTitle?: string;
  initialValues?: InitialTaskFormData;
  taskToEdit?: Task | null;
  onSuccess?: (task: Task, columnId: string) => void;
}

export interface UseCreateTaskFormOptions {
  columns: { id: string; title: string }[];
  defaultColumnId?: string;
  defaultTaskType?: TaskTypeOption;
  initialTitle?: string;
  initialValues?: InitialTaskFormData;
  taskToEdit?: Task | null;
  onSuccess?: (task: Task, columnId: string) => void;
  onClose: () => void;
}

export interface RoutineFiltersProps {
  search?: string;
  onSearch?: (query: string) => void;
  viewMode?: {
    value: ViewMode;
    onChange: (mode: ViewMode) => void;
  };
  filters?: BoardFilterState;
  onFilterChange?: (filters: BoardFilterState) => void;
  alignment?: BoardAlignment;
  onAlignmentChange?: (alignment: BoardAlignment) => void;
  availableTags?: string[];
  tagCounts?: Record<string, number>;
  onOpenCreateColumn?: () => void;
  onOpenCreateTask?: () => void;
  maxColumns?: number;
  isPremium?: boolean;
  isReadOnly?: boolean;
  canCreateColumn?: boolean;
  canCreateTask?: boolean;
  visibleColumnIds?: string[];
  totalColumnsCount?: number;
  onOpenColumnsDrawer?: () => void;
  isDraggingColumn?: boolean;
  enableDroppable?: boolean;
}

export interface RoutineTaskCardProps {
  task: Task;
  columnId: string;
  isSelected?: boolean;
  isReadOnly?: boolean;
  isDragDisabled?: boolean;
  isDeleteChecking?: boolean;
  isCompact?: boolean;
  onOpenDetails?: (task: Task, columnId: string, anchorRect?: DOMRect) => void;
  onToggleCompleted?: (
    taskId: string,
    completed: boolean,
  ) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
  onContextMenu?: (e: React.MouseEvent, task: Task, columnId: string) => void;
  onStartFocus?: (task: Task) => void;
  isOverlay?: boolean;
  /** Adia layout/paint via `content-visibility: auto` em cards estritamente abaixo da dobra. */
  deferRendering?: boolean;
}

export interface UseTaskProgressOptions {
  onToggle?: (taskId: string, completed: boolean) => boolean | undefined;
  onHabitChange?: (taskId: string, delta: number) => boolean | undefined;
}
