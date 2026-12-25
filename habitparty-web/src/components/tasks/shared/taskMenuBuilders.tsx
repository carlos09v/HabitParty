import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Check,
  Columns3,
  Copy,
  FolderInput,
  History,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Pencil,
  RotateCcw,
  Timer,
  TimerOff,
  Trash2,
} from "lucide-react";
import type { ContextMenuItem } from "@/components/ui/ContextMenu";
import { normalizeTaskType } from "@/constants/task";
import type { BoardColumn, Task } from "@/types/task";
import type { ColumnWidthPreset } from "@/types/task-ui";

/**
 * Constrói de forma padronizada os itens do ContextMenu de uma Tarefa (Focar, Editar, Duplicar, Excluir).
 */
export function buildTaskContextMenuItems(options: {
  task: Task | null;
  isReadOnly?: boolean;
  onEdit: (task: Task) => void;
  onDuplicate: (task: Task) => void;
  onDelete: (task: Task) => void;
  onReopenTodo?: (task: Task) => void;
  isReopeningTodo?: boolean;
  onStartFocus?: (task: Task) => void;
  onOpenFocusHistory?: (task: Task) => void;
  moveColumns?: ReadonlyArray<{
    id: string;
    title: string;
    isCurrent?: boolean;
  }>;
  onMoveToColumn?: (task: Task, targetColumnId: string) => void;
  isDuplicating?: boolean;
  labels?: {
    reopenTodo?: string;
    startFocus?: string;
    focusHistory?: string;
    edit?: string;
    duplicate?: string;
    moveToColumn?: string;
    delete?: string;
  };
}): ContextMenuItem[] {
  const {
    task,
    isReadOnly = false,
    onEdit,
    onDuplicate,
    onDelete,
    onReopenTodo,
    isReopeningTodo = false,
    onStartFocus,
    onOpenFocusHistory,
    moveColumns,
    onMoveToColumn,
    isDuplicating = false,
    labels,
  } = options;
  const resolvedType = task ? normalizeTaskType(task) : null;
  const isFocusableType = Boolean(task) && resolvedType !== "habit";
  const canFocus = isFocusableType && !task?.completed;
  const canReopenTodo = Boolean(
    task && resolvedType === "todo" && task.completed && onReopenTodo,
  );

  const targetMoveColumns =
    task && onMoveToColumn && moveColumns
      ? moveColumns.filter((col) => col.id && !col.isCurrent)
      : [];

  return [
    ...(canReopenTodo && task && onReopenTodo
      ? [
          {
            label: labels?.reopenTodo || "Reabrir e continuar",
            icon: isReopeningTodo ? (
              <Loader2
                size={14}
                className="motion-safe:animate-spin text-gold-ink dark:text-gold"
              />
            ) : (
              <RotateCcw size={14} className="text-primary dark:text-gold" />
            ),
            disabled: isReopeningTodo,
            onClick: () => onReopenTodo(task),
          },
        ]
      : []),
    ...(canFocus && task && onStartFocus
      ? [
          {
            label: labels?.startFocus || "Focar nesta tarefa",
            icon: isReadOnly ? (
              <Lock size={14} className="text-gold-ink dark:text-gold" />
            ) : (
              <Timer size={14} className="text-gold-ink dark:text-gold" />
            ),
            onClick: () => onStartFocus(task),
          },
        ]
      : []),
    ...(isFocusableType && task && onOpenFocusHistory
      ? [
          {
            label: labels?.focusHistory || "Histórico de foco",
            icon: (
              <History size={14} className="text-gold-ink dark:text-gold" />
            ),
            onClick: () => onOpenFocusHistory(task),
          },
        ]
      : []),
    {
      label: labels?.edit || "Editar",
      icon: isReadOnly ? (
        <Lock size={14} className="text-gold-ink dark:text-gold" />
      ) : (
        <Pencil size={14} />
      ),
      onClick: () => {
        if (task) onEdit(task);
      },
    },
    {
      label: labels?.duplicate || "Duplicar",
      icon: isDuplicating ? (
        <Loader2 size={14} className="motion-safe:animate-spin" />
      ) : isReadOnly ? (
        <Lock size={14} className="text-gold-ink dark:text-gold" />
      ) : (
        <Copy size={14} />
      ),
      disabled: isDuplicating,
      onClick: () => {
        if (task) onDuplicate(task);
      },
    },
    ...(task && onMoveToColumn && targetMoveColumns.length > 0
      ? [
          {
            label: labels?.moveToColumn || "Mover para coluna",
            icon: <FolderInput size={14} />,
            children: targetMoveColumns.map((col) => ({
              label: col.title,
              icon: (
                <Columns3 size={13} className="text-neutral-400 shrink-0" />
              ),
              onClick: () => onMoveToColumn(task, col.id),
            })),
          },
        ]
      : []),
    {
      label: labels?.delete || "Excluir",
      icon: isReadOnly ? (
        <Lock size={14} className="text-gold-ink dark:text-gold" />
      ) : (
        <Trash2 size={14} />
      ),
      variant: isReadOnly ? undefined : "destructive",
      onClick: () => {
        if (task) onDelete(task);
      },
    },
  ];
}

export interface ColumnMoveWorkspaceOption {
  id: string;
  name: string;
  isLocked?: boolean;
}

export interface ColumnContextMenuLabels {
  edit?: string;
  delete?: string;
  insertLeft?: string;
  insertRight?: string;
  layout?: string;
  compact?: string;
  normal?: string;
  wide?: string;
  moveTo?: string;
  noTargetWorkspaces?: string;
  vipBadge?: string;
  readOnlyHint?: string;
  showInFocus?: string;
  hideFromFocus?: string;
}

type ColumnContextMenuTranslator = (
  key:
    | "edit"
    | "delete"
    | "insertLeft"
    | "insertRight"
    | "layout"
    | "compact"
    | "normal"
    | "wide"
    | "moveTo"
    | "noTargetWorkspaces"
    | "vipBadge"
    | "readOnlyWorkspaceHint"
    | "showInFocus"
    | "hideFromFocus",
) => string;

/**
 * Monta o mapa padrão de labels do menu de contexto de coluna a partir de `dashboard.taskShared.contextMenu`.
 */
export function buildColumnContextMenuLabels(
  tMenus: ColumnContextMenuTranslator,
  options?: { includeInsert?: boolean },
): ColumnContextMenuLabels {
  return {
    edit: tMenus("edit"),
    delete: tMenus("delete"),
    ...(options?.includeInsert
      ? {
          insertLeft: tMenus("insertLeft"),
          insertRight: tMenus("insertRight"),
        }
      : {}),
    layout: tMenus("layout"),
    compact: tMenus("compact"),
    normal: tMenus("normal"),
    wide: tMenus("wide"),
    moveTo: tMenus("moveTo"),
    noTargetWorkspaces: tMenus("noTargetWorkspaces"),
    vipBadge: tMenus("vipBadge"),
    readOnlyHint: tMenus("readOnlyWorkspaceHint"),
    showInFocus: tMenus("showInFocus"),
    hideFromFocus: tMenus("hideFromFocus"),
  };
}

/**
 * Constrói de forma padronizada os itens do ContextMenu de uma Coluna do Kanban
 * (Editar, Inserir à esquerda/direita, Layout, Mover para, Excluir).
 */
export function buildColumnContextMenuItems(options: {
  column: BoardColumn | null;
  columnWidths?: Record<string, ColumnWidthPreset>;
  availableWorkspaces?: ColumnMoveWorkspaceOption[];
  isSourceWorkspaceReadOnly?: boolean;
  onEdit: (column: BoardColumn) => void;
  onDelete: (column: BoardColumn) => void;
  onInsertLeft?: (column: BoardColumn) => void;
  onInsertRight?: (column: BoardColumn) => void;
  onColumnWidthChange?: (columnId: string, width: ColumnWidthPreset) => void;
  onMoveToWorkspace?: (
    column: BoardColumn,
    targetWorkspaceId: string,
    targetWorkspaceName: string,
  ) => void;
  onMoveLockedWorkspace?: (reason: "source" | "target", name?: string) => void;
  onToggleFocusVisibility?: (column: BoardColumn) => void;
  labels?: ColumnContextMenuLabels;
}): ContextMenuItem[] {
  const {
    column,
    columnWidths,
    availableWorkspaces,
    isSourceWorkspaceReadOnly = false,
    onEdit,
    onDelete,
    onInsertLeft,
    onInsertRight,
    onColumnWidthChange,
    onMoveToWorkspace,
    onMoveLockedWorkspace,
    onToggleFocusVisibility,
    labels,
  } = options;
  const currentWidth = (column && columnWidths?.[column.id]) || "normal";
  const isIncludedInFocus = column?.includeInFocus !== false;

  const moveWorkspaceChildren: ContextMenuItem[] =
    availableWorkspaces && availableWorkspaces.length > 0 && column
      ? availableWorkspaces.map((ws) => {
          const isBlocked = isSourceWorkspaceReadOnly || Boolean(ws.isLocked);
          const lockReason = isSourceWorkspaceReadOnly ? "source" : "target";
          return {
            label: ws.name,
            title: isBlocked ? labels?.readOnlyHint : ws.name,
            icon: isBlocked ? (
              <Lock
                size={13}
                className="text-gold-ink dark:text-gold shrink-0"
              />
            ) : (
              <Layers size={13} className="text-neutral-400 shrink-0" />
            ),
            badge: isBlocked ? (
              <span className="px-1.5 py-0.5 rounded font-mono text-label-m font-semibold leading-none bg-amber-500/15 text-gold-ink border border-amber-500/35 dark:bg-gold/15 dark:text-gold dark:border-gold/30">
                {labels?.vipBadge || "VIP"}
              </span>
            ) : undefined,
            onClick: () => {
              if (isBlocked) {
                onMoveLockedWorkspace?.(lockReason, ws.name);
                return;
              }
              onMoveToWorkspace?.(column, ws.id, ws.name);
            },
          };
        })
      : [
          {
            label:
              labels?.noTargetWorkspaces || "Nenhum outro ambiente disponível",
            disabled: true,
          },
        ];

  return [
    {
      label: labels?.edit || "Editar",
      icon: <Pencil size={14} />,
      onClick: () => {
        if (column) onEdit(column);
      },
    },
    ...(onToggleFocusVisibility && column
      ? [
          {
            label: isIncludedInFocus
              ? labels?.hideFromFocus || "Ocultar no Foco"
              : labels?.showInFocus || "Exibir no Foco",
            icon: isIncludedInFocus ? (
              <TimerOff size={14} className="text-neutral-400" />
            ) : (
              <Timer size={14} className="text-gold-ink dark:text-gold" />
            ),
            onClick: () => onToggleFocusVisibility(column),
          },
        ]
      : []),
    ...(onInsertLeft && column
      ? [
          {
            label: labels?.insertLeft || "Inserir coluna à esquerda",
            icon: <ArrowLeftToLine size={14} />,
            onClick: () => onInsertLeft(column),
          },
        ]
      : []),
    ...(onInsertRight && column
      ? [
          {
            label: labels?.insertRight || "Inserir coluna à direita",
            icon: <ArrowRightToLine size={14} />,
            onClick: () => onInsertRight(column),
          },
        ]
      : []),
    ...(onColumnWidthChange && column
      ? [
          {
            label: labels?.layout || "Layout",
            icon: <LayoutGrid size={14} />,
            children: [
              {
                label: labels?.compact || "Compacto",
                icon:
                  currentWidth === "compact" ? (
                    <Check
                      size={14}
                      className="text-primary dark:text-primary-light shrink-0"
                    />
                  ) : (
                    <Minimize2
                      size={14}
                      className="text-neutral-400 shrink-0"
                    />
                  ),
                active: currentWidth === "compact",
                onClick: () => onColumnWidthChange(column.id, "compact"),
              },
              {
                label: labels?.normal || "Padrão",
                icon:
                  currentWidth === "normal" ? (
                    <Check
                      size={14}
                      className="text-primary dark:text-primary-light shrink-0"
                    />
                  ) : (
                    <Columns3 size={14} className="text-neutral-400 shrink-0" />
                  ),
                active: currentWidth === "normal",
                onClick: () => onColumnWidthChange(column.id, "normal"),
              },
              {
                label: labels?.wide || "Largo",
                icon:
                  currentWidth === "wide" ? (
                    <Check
                      size={14}
                      className="text-primary dark:text-primary-light shrink-0"
                    />
                  ) : (
                    <Maximize2
                      size={14}
                      className="text-neutral-400 shrink-0"
                    />
                  ),
                active: currentWidth === "wide",
                onClick: () => onColumnWidthChange(column.id, "wide"),
              },
            ],
          },
        ]
      : []),
    ...(onMoveToWorkspace && column
      ? [
          {
            label: labels?.moveTo || "Mover para",
            icon: <FolderInput size={14} />,
            children: moveWorkspaceChildren,
          },
        ]
      : []),
    {
      label: labels?.delete || "Excluir",
      icon: <Trash2 size={14} />,
      variant: "destructive",
      onClick: () => {
        if (column) onDelete(column);
      },
    },
  ];
}
