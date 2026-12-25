"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DescriptionCharCounter } from "@/components/ui/DescriptionCharCounter";
import {
  CHECKLIST_ITEM_MAX_LENGTH,
  TASK_DESCRIPTION_COUNTER_THRESHOLD,
} from "@/constants/task";
import type { ChecklistItem } from "@/types/task";
import { cn } from "@/utils";

export function useChecklistInlineEdit<K extends string | number>(
  onConfirm: (key: K, newName: string) => void,
  disabled = false,
) {
  const [editingKey, setEditingKey] = useState<K | null>(null);
  const [editingText, setEditingTextState] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  const setEditingText = useCallback((value: string) => {
    setEditingTextState(value.slice(0, CHECKLIST_ITEM_MAX_LENGTH));
  }, []);

  useEffect(() => {
    if (editingKey !== null) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editingKey]);

  const startEdit = useCallback(
    (key: K, currentName?: string) => {
      if (disabled) return;
      setEditingKey(key);
      setEditingTextState(
        (currentName || "").slice(0, CHECKLIST_ITEM_MAX_LENGTH),
      );
    },
    [disabled],
  );

  const confirmEdit = useCallback(() => {
    if (editingKey !== null) {
      const trimmed = editingText.trim().slice(0, CHECKLIST_ITEM_MAX_LENGTH);
      if (trimmed) {
        onConfirm(editingKey, trimmed);
      }
      setEditingKey(null);
      setEditingTextState("");
    }
  }, [editingKey, editingText, onConfirm]);

  const cancelEdit = useCallback(() => {
    setEditingKey(null);
    setEditingTextState("");
  }, []);

  return {
    editingKey,
    editingText,
    setEditingText,
    editInputRef,
    startEdit,
    confirmEdit,
    cancelEdit,
  };
}

export interface ChecklistItemRowProps {
  item: ChecklistItem;
  variant?: "popover" | "modal";
  isEditing: boolean;
  editingText: string;
  editInputRef: React.RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  onEditingTextChange: (value: string) => void;
  onConfirmEdit: () => void;
  onCancelEdit: () => void;
  onStartEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  labels: {
    editAria: string;
    deleteAria: string;
    toggleAria?: string;
  };
}

/**
 * Linha compartilhada de item de checklist com suporte a edição inline,
 * conclusão rápida e botões de ação acessíveis por teclado e toque.
 */
export function ChecklistItemRow({
  item,
  variant = "popover",
  isEditing,
  editingText,
  editInputRef,
  disabled = false,
  onEditingTextChange,
  onConfirmEdit,
  onCancelEdit,
  onStartEdit,
  onToggle,
  onDelete,
  labels,
}: ChecklistItemRowProps) {
  const isModal = variant === "modal";
  const Tag = isModal ? "li" : "div";

  return (
    <Tag
      className={cn(
        "flex items-center justify-between gap-1.5 group/item transition-colors",
        isModal
          ? "px-2.5 py-1.5 rounded-lg border text-body-s text-neutral-200 bg-surface/70 border-neutral-700/75 dark:bg-surface/40 dark:border-white/[0.09]"
          : "py-1 px-1.5 rounded-md hover:bg-surface/70 dark:hover:bg-white/[0.04]",
      )}
    >
      {isEditing ? (
        <div className="relative flex items-center flex-1 min-w-0">
          <input
            ref={editInputRef}
            type="text"
            value={editingText}
            maxLength={CHECKLIST_ITEM_MAX_LENGTH}
            onChange={(e) =>
              onEditingTextChange(
                e.target.value.slice(0, CHECKLIST_ITEM_MAX_LENGTH),
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onConfirmEdit();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                onCancelEdit();
              }
            }}
            onBlur={onConfirmEdit}
            className={cn(
              "w-full bg-card border border-primary/60 rounded text-neutral-50 focus:outline-hidden focus:border-primary focus:ring-1 focus:ring-primary/25 dark:bg-surface/80 dark:border-gold/60 dark:focus:border-gold dark:focus:ring-gold/30 min-w-0",
              isModal
                ? "px-2 py-0.5 text-base sm:text-body-s"
                : "px-1.5 py-0.5 text-base sm:text-xs",
              editingText.length >=
                CHECKLIST_ITEM_MAX_LENGTH *
                  TASK_DESCRIPTION_COUNTER_THRESHOLD && "pr-11",
            )}
          />
          <DescriptionCharCounter
            length={editingText.length}
            max={CHECKLIST_ITEM_MAX_LENGTH}
            className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
      ) : isModal ? (
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggle}
            disabled={disabled}
            className={cn(
              "relative w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring after:absolute after:-inset-1.5 pointer-coarse:after:-inset-2.5 after:content-['']",
              item.isCompleted
                ? "bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-neutral-950"
                : "border-neutral-500/75 bg-card hover:border-primary dark:border-white/28 dark:bg-surface/60 dark:hover:border-primary-light",
            )}
            aria-label={labels.toggleAria}
          >
            {item.isCompleted && (
              <Check
                size={11}
                className="stroke-3 text-current"
                aria-hidden="true"
              />
            )}
          </button>
          <span
            className={cn(
              "truncate",
              item.isCompleted && "line-through text-neutral-400",
            )}
          >
            {item.name}
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          className="flex items-center gap-2 min-h-6 pointer-coarse:min-h-9 min-w-0 flex-1 text-left cursor-pointer group/toggle rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <span
            className={cn(
              "w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors shrink-0",
              item.isCompleted
                ? "bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-neutral-950"
                : "border-neutral-500/75 bg-card group-hover/toggle:border-primary dark:border-white/28 dark:bg-surface/60 dark:group-hover/toggle:border-primary-light",
            )}
          >
            {item.isCompleted && (
              <Check size={9} className="stroke-3" aria-hidden="true" />
            )}
          </span>
          <span
            className={cn(
              "text-xs text-neutral-200 truncate transition-colors group-hover/toggle:text-neutral-50",
              item.isCompleted &&
                "line-through text-neutral-400 group-hover/toggle:text-neutral-300",
            )}
          >
            {item.name}
          </span>
        </button>
      )}

      {!isEditing && (
        <div className="flex items-center gap-0.5 shrink-0">
          <div
            className={cn(
              "flex items-center gap-0.5 shrink-0",
              !isModal &&
                "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/item:opacity-100 focus-within:opacity-100 transition-opacity",
            )}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartEdit();
              }}
              disabled={disabled}
              className={cn(
                "inline-flex items-center justify-center min-h-6 min-w-6 pointer-coarse:min-h-9 pointer-coarse:min-w-9 rounded text-neutral-400 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isModal ? "p-1" : "p-0.5",
              )}
              aria-label={labels.editAria}
              title={labels.editAria}
            >
              <Pencil size={isModal ? 13 : 11} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              disabled={disabled}
              className={cn(
                "inline-flex items-center justify-center min-h-6 min-w-6 pointer-coarse:min-h-9 pointer-coarse:min-w-9 rounded text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isModal ? "p-1" : "p-0.5",
              )}
              aria-label={labels.deleteAria}
              title={labels.deleteAria}
            >
              <Trash2 size={isModal ? 14 : 12} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </Tag>
  );
}
