"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";
import {
  ChecklistItemRow,
  useChecklistInlineEdit,
} from "@/components/tasks/shared/ChecklistEditor";
import { DescriptionCharCounter } from "@/components/ui/DescriptionCharCounter";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  CHECKLIST_ITEM_MAX_LENGTH,
  TASK_DESCRIPTION_COUNTER_THRESHOLD,
} from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { ChecklistItem } from "@/types/task";
import { cn } from "@/utils";

interface TaskDetailsChecklistProps {
  checklist: ChecklistItem[];
  disabled?: boolean;
  isAddingItem: boolean;
  newItemText: string;
  onNewItemTextChange: (val: string) => void;
  onStartAddItem: () => void;
  onCancelAddItem: () => void;
  onAddItem: () => void;
  onToggleItem: (itemId?: string) => void;
  onUpdateItem?: (itemId?: string, newName?: string) => void;
  onDeleteItem: (itemId?: string) => void;
}

export function TaskDetailsChecklist({
  checklist,
  disabled = false,
  isAddingItem,
  newItemText,
  onNewItemTextChange,
  onStartAddItem,
  onCancelAddItem,
  onAddItem,
  onToggleItem,
  onUpdateItem,
  onDeleteItem,
}: TaskDetailsChecklistProps) {
  const t = useTranslations("tasks.detailsPopover.checklist");
  const { isGamified } = useExperienceMode();
  const newItemInputRef = useRef<HTMLInputElement>(null);

  const handleConfirmUpdate = useCallback(
    (itemId: string, trimmedName: string) => {
      onUpdateItem?.(itemId, trimmedName);
    },
    [onUpdateItem],
  );

  const {
    editingKey: editingItemId,
    editingText,
    setEditingText,
    editInputRef,
    startEdit,
    confirmEdit,
    cancelEdit,
  } = useChecklistInlineEdit<string>(handleConfirmUpdate);

  useEffect(() => {
    if (isAddingItem) {
      newItemInputRef.current?.focus();
    }
  }, [isAddingItem]);

  const completedCount = checklist.filter((i) => i.isCompleted).length;
  const totalCount = checklist.length;
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const isAllDone = totalCount > 0 && completedCount === totalCount;

  return (
    <div className="shrink-0 flex flex-col gap-2 pt-1.5 border-t border-neutral-700/60 dark:border-white/8">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 metric-label">
          <div className="flex items-center gap-1.5">
            <span>{t("title")}</span>
          </div>
          <div className="flex items-center gap-2">
            {totalCount > 0 && (
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  isAllDone
                    ? "text-success-300 dark:text-emerald-400"
                    : isGamified
                      ? "text-gold-ink dark:text-gold"
                      : "text-info",
                )}
              >
                {completedCount}/{totalCount}
              </span>
            )}
          </div>
        </div>

        {totalCount > 0 && (
          <ProgressBar
            decorative
            percent={progressPercent}
            className="h-1.5 bg-neutral-700/75 dark:bg-white/18"
            fillClassName={cn(
              "rounded-full transition-[transform,background-color] duration-300",
              isAllDone
                ? "bg-emerald-500 dark:bg-emerald-400"
                : isGamified
                  ? "bg-amber-500 dark:bg-gold"
                  : "bg-info",
            )}
          />
        )}
      </div>
      <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-0.5">
        {checklist.map((item) => (
          <ChecklistItemRow
            key={item.id}
            item={item}
            variant="popover"
            disabled={disabled}
            isEditing={!disabled && editingItemId === item.id}
            editingText={editingText}
            editInputRef={editInputRef}
            onEditingTextChange={setEditingText}
            onConfirmEdit={confirmEdit}
            onCancelEdit={cancelEdit}
            onStartEdit={() => {
              if (item.id) startEdit(item.id, item.name);
            }}
            onToggle={() => onToggleItem(item.id)}
            onDelete={() => onDeleteItem(item.id)}
            labels={{
              editAria: t("editItemAria", { name: item.name ?? "" }),
              deleteAria: t("deleteItemAria", { name: item.name ?? "" }),
            }}
          />
        ))}

        {disabled ? null : isAddingItem ? (
          <div className="flex items-center gap-1.5 mt-1">
            <div className="relative flex-1 min-w-0">
              <input
                ref={newItemInputRef}
                type="text"
                aria-label={t("newItemPlaceholder")}
                value={newItemText}
                maxLength={CHECKLIST_ITEM_MAX_LENGTH}
                onChange={(e) =>
                  onNewItemTextChange(
                    e.target.value.slice(0, CHECKLIST_ITEM_MAX_LENGTH),
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddItem();
                    window.requestAnimationFrame(() => {
                      newItemInputRef.current?.focus();
                    });
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    onCancelAddItem();
                  }
                }}
                placeholder={t("newItemPlaceholder")}
                className={cn(
                  "w-full min-w-0 bg-card border border-neutral-600/85 rounded-md px-2 py-1 text-base sm:text-xs text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/25 dark:bg-surface/55 dark:border-white/18 dark:focus:border-gold dark:focus:ring-2 dark:focus:ring-gold/35",
                  newItemText.length >=
                    CHECKLIST_ITEM_MAX_LENGTH *
                      TASK_DESCRIPTION_COUNTER_THRESHOLD && "pr-11",
                )}
              />
              <DescriptionCharCounter
                length={newItemText.length}
                max={CHECKLIST_ITEM_MAX_LENGTH}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onAddItem();
                window.requestAnimationFrame(() => {
                  newItemInputRef.current?.focus();
                });
              }}
              className="min-h-6 pointer-coarse:min-h-9 px-2.5 py-1 rounded-md bg-primary text-on-primary font-semibold text-label-g hover:bg-primary-dark transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {t("okButton")}
            </button>
            <button
              type="button"
              onClick={onCancelAddItem}
              aria-label={t("cancelButtonAria")}
              className="inline-flex items-center justify-center min-h-6 min-w-6 pointer-coarse:min-h-9 pointer-coarse:min-w-9 p-1 text-neutral-400 hover:text-neutral-50 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartAddItem}
            className="flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 text-label-g text-neutral-300 hover:text-neutral-50 transition-colors font-medium cursor-pointer py-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
          >
            <Plus size={12} aria-hidden="true" />
            <span>{t("addItemButton")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
