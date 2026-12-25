"use client";

import { CheckSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ChecklistItemRow,
  useChecklistInlineEdit,
} from "@/components/tasks/shared/ChecklistEditor";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { DescriptionCharCounter } from "@/components/ui/DescriptionCharCounter";
import {
  CHECKLIST_ITEM_MAX_LENGTH,
  TASK_DESCRIPTION_COUNTER_THRESHOLD,
} from "@/constants/task";
import type { CreateTaskFormReturn } from "@/hooks/useCreateTaskForm";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { cn } from "@/utils";

interface TaskChecklistSectionProps {
  form: CreateTaskFormReturn;
}

export function TaskChecklistSection({ form }: TaskChecklistSectionProps) {
  const t = useTranslations("tasks.taskModal.checklistSection");
  const { isGamified } = useExperienceMode();
  const {
    checklist,
    newChecklistText,
    setNewChecklistText,
    handleAddChecklistItem,
    handleRemoveChecklistItem,
    handleToggleChecklistItem,
    handleUpdateChecklistItem,
    isPending,
  } = form;

  const {
    editingKey: editingItemId,
    editingText,
    setEditingText,
    editInputRef,
    startEdit,
    confirmEdit,
    cancelEdit,
  } = useChecklistInlineEdit<string>(handleUpdateChecklistItem, isPending);

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-neutral-700/70 dark:border-white/10">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="text-body-s text-neutral-300 font-medium flex items-center gap-1.5">
          <CheckSquare
            size={15}
            className={cn(
              "shrink-0",
              isGamified ? "text-gold-ink dark:text-gold" : "text-info",
            )}
            aria-hidden="true"
          />
          <span>{t("title")}</span>
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-tiny tabular-nums text-neutral-400">
            {checklist.length}{" "}
            {checklist.length === 1 ? t("itemSingular") : t("itemPlural")}
          </span>
        </div>
      </div>

      {/* Input para adicionar item */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={newChecklistText}
            maxLength={CHECKLIST_ITEM_MAX_LENGTH}
            onChange={(e) =>
              setNewChecklistText(
                e.target.value.slice(0, CHECKLIST_ITEM_MAX_LENGTH),
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddChecklistItem();
              }
            }}
            placeholder={t("inputPlaceholder")}
            aria-label={t("inputPlaceholder")}
            className={cn(
              "w-full min-w-0 bg-card border border-neutral-600/85 hover:border-neutral-500 rounded-lg px-3 py-1.5 text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/25 dark:bg-surface/55 dark:border-white/18 dark:hover:border-white/30 dark:focus:border-gold dark:focus:ring-2 dark:focus:ring-gold/35 transition-colors text-base sm:text-body-s",
              newChecklistText.length >=
                CHECKLIST_ITEM_MAX_LENGTH *
                  TASK_DESCRIPTION_COUNTER_THRESHOLD && "pr-12",
            )}
            disabled={isPending}
          />
          <DescriptionCharCounter
            length={newChecklistText.length}
            max={CHECKLIST_ITEM_MAX_LENGTH}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
        <button
          type="button"
          onClick={handleAddChecklistItem}
          disabled={!newChecklistText.trim() || isPending}
          className={cn(APP_ACTION_SECONDARY, "py-1.5 text-body-s shrink-0")}
        >
          {t("addButton")}
        </button>
      </div>

      {/* Lista de itens do checklist */}
      {checklist.length > 0 && (
        <ul className="flex flex-col gap-1.5 max-h-40 overflow-y-auto custom-scrollbar mt-1 pr-1">
          {checklist.map((item, idx) => (
            <ChecklistItemRow
              key={item.id || `item-${idx}-${item.name}`}
              item={item}
              variant="modal"
              isEditing={Boolean(item.id && editingItemId === item.id)}
              editingText={editingText}
              editInputRef={editInputRef}
              disabled={isPending}
              onEditingTextChange={setEditingText}
              onConfirmEdit={confirmEdit}
              onCancelEdit={cancelEdit}
              onStartEdit={() => {
                if (item.id) startEdit(item.id, item.name);
              }}
              onToggle={() => handleToggleChecklistItem(item.id)}
              onDelete={() => handleRemoveChecklistItem(item.id)}
              labels={{
                toggleAria: item.isCompleted
                  ? t("markPendingAria")
                  : t("markCompletedAria"),
                editAria: t("editItemAria", { name: item.name ?? "" }),
                deleteAria: t("removeItemAria", { name: item.name ?? "" }),
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
