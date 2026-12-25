"use client";

import { ChevronDown, Plus, Tag } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SelectedTagChip,
  TaskTagDropdownPortal,
} from "@/components/tasks/shared/TaskTagDropdownPortal";
import { MAX_TASK_TAGS } from "@/constants/task";
import { useTaskTagSelector } from "@/hooks/useTaskTagSelector";
import { cn } from "@/utils";

export interface TaskTagSelectorProps {
  selectedTags: string[];
  availableTags?: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onUpdateTag?: (oldTag: string, newTag: string) => void;
  onToggleTag?: (tag: string) => void;
  variant: "popover" | "modal";
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  inputValue?: string;
  onInputValueChange?: (value: string) => void;
  maxTags?: number;
  disabled?: boolean;
  id?: string;
}

/**
 * Seletor compartilhado de tags com dropdown flutuante pesquisável, edição inline,
 * navegação por teclado (↑/↓, →/← hierárquico) e suporte a hierarquia estilo TickTick (`Pai > Filho`).
 * Utilizado no popover rápido (TaskDetailsPopover) e no modal completo (TaskBasicFields).
 */
export function TaskTagSelector({
  selectedTags,
  availableTags = [],
  onAddTag,
  onRemoveTag,
  onUpdateTag,
  onToggleTag,
  variant,
  isOpen: controlledOpen,
  onOpenChange,
  inputValue: controlledInputValue,
  onInputValueChange,
  maxTags = MAX_TASK_TAGS,
  disabled = false,
  id,
}: TaskTagSelectorProps) {
  const t = useTranslations("tasks.tagSelector");
  const tPopover = useTranslations("tasks.detailsPopover.tags");

  const {
    triggerId,
    listboxId,
    floating,
    inputRef,
    editInputRef,
    listScrollRef,
    isOpen,
    isPopoverVariant,
    isLimitReached,
    query,
    setQuery,
    highlightedIndex,
    setHighlightedIndex,
    editingTag,
    editingValue,
    setEditingValue,
    allHierarchyOptions,
    filteredOptions,
    selectedLowerSet,
    normalizedSearchQuery,
    searchLower,
    hasIncompleteHierarchy,
    hasMultiTagDelimiter,
    canShowCreateRow,
    activeDescendantId,
    toggleSelector,
    closeSelector,
    handleOptionClick,
    handleCommitTypedInput,
    handleStartEditTag,
    handleCancelEditTag,
    handleCommitEditTag,
    handleInputKeyDown,
    handleTriggerKeyDown,
    handleCompositionEndTime,
  } = useTaskTagSelector({
    selectedTags,
    availableTags,
    onAddTag,
    onRemoveTag,
    onUpdateTag,
    onToggleTag,
    variant,
    isOpen: controlledOpen,
    onOpenChange,
    inputValue: controlledInputValue,
    onInputValueChange,
    maxTags,
    disabled,
    id,
  });

  const dropdownPortal = (
    <TaskTagDropdownPortal
      popoverRef={floating.popoverRef}
      inputRef={inputRef}
      listScrollRef={listScrollRef}
      listboxId={listboxId}
      triggerId={triggerId}
      floatingStyle={floating.floatingStyle ?? {}}
      shouldRenderPortal={floating.shouldRenderPortal}
      portalContainer={floating.portalContainer}
      placement={floating.coords?.placement}
      isPopoverVariant={isPopoverVariant}
      query={query}
      normalizedSearchQuery={normalizedSearchQuery}
      searchLower={searchLower}
      hasIncompleteHierarchy={hasIncompleteHierarchy}
      hasMultiTagDelimiter={hasMultiTagDelimiter}
      canShowCreateRow={canShowCreateRow}
      isLimitReached={isLimitReached}
      maxTags={maxTags}
      highlightedIndex={highlightedIndex}
      activeDescendantId={activeDescendantId}
      allHierarchyOptionsCount={allHierarchyOptions.length}
      filteredOptions={filteredOptions}
      selectedLowerSet={selectedLowerSet}
      onQueryChange={setQuery}
      onHighlightIndexChange={setHighlightedIndex}
      onCompositionEndTime={handleCompositionEndTime}
      onInputKeyDown={handleInputKeyDown}
      onCloseSelector={closeSelector}
      onCommitTypedInput={handleCommitTypedInput}
      onOptionClick={handleOptionClick}
    />
  );

  if (isPopoverVariant) {
    return (
      <div
        ref={floating.containerRef}
        className="relative flex flex-col gap-1 w-full min-w-0"
      >
        <div
          ref={floating.triggerRef}
          id={triggerId}
          className="flex items-center gap-1.5 flex-wrap min-h-6"
        >
          {selectedTags.map((tag) => (
            <SelectedTagChip
              key={tag}
              tag={tag}
              variant="popover"
              isEditing={editingTag === tag}
              editingValue={editingValue}
              editInputRef={editInputRef}
              disabled={disabled}
              canUpdate={Boolean(onUpdateTag)}
              onEditingValueChange={setEditingValue}
              onStartEdit={handleStartEditTag}
              onCommitEdit={handleCommitEditTag}
              onCancelEdit={handleCancelEditTag}
              onRemoveTag={onRemoveTag}
            />
          ))}

          {disabled ? null : isLimitReached ? (
            <span
              title={tPopover("maxTagsTitle", { max: maxTags })}
              className="text-tiny text-neutral-400 italic px-1 select-none"
            >
              {tPopover("maxTagsLabel", { max: maxTags })}
            </span>
          ) : (
            <button
              type="button"
              onClick={toggleSelector}
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              title={tPopover("addTagTitle", {
                current: selectedTags.length,
                max: maxTags,
              })}
              className={cn(
                "flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 px-1.5 py-0.5 rounded border text-label-g transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isOpen
                  ? "bg-primary/12 border-primary/45 text-primary dark:bg-primary/25 dark:border-primary-light/45 dark:text-primary-light"
                  : "bg-surface/70 border-neutral-700/75 text-neutral-400 hover:text-neutral-50 hover:border-neutral-600 dark:bg-white/[0.04] dark:border-white/12 dark:hover:text-neutral-100 dark:hover:border-white/25",
              )}
            >
              <Plus size={11} aria-hidden="true" />
              <span>{tPopover("addTagButton")}</span>
            </button>
          )}
        </div>

        {!disabled && isOpen && !isLimitReached && dropdownPortal}
      </div>
    );
  }

  return (
    <div ref={floating.containerRef} className="relative w-full">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Pointer convenience click on field whitespace; keyboard trigger lives on sibling button */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Avoids nested interactive buttons inside role=combobox */}
      <div
        ref={floating.triggerRef}
        onClick={() => {
          if (!disabled) toggleSelector();
        }}
        className={cn(
          "w-full rounded-lg text-left transition-colors py-1.5 pl-8 pr-8 min-h-[38px] relative flex items-center flex-wrap gap-1",
          "bg-card border border-neutral-700/75 hover:border-neutral-600 text-neutral-50",
          "dark:bg-surface/55 dark:border-white/14 dark:hover:border-white/24",
          isOpen &&
            "border-primary ring-2 ring-primary/25 dark:border-gold dark:ring-2 dark:ring-gold/35",
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <Tag
          size={15}
          aria-hidden="true"
          className="absolute left-2.5 top-2.5 text-neutral-400 pointer-events-none shrink-0"
        />

        {selectedTags.map((tag) => (
          <SelectedTagChip
            key={tag}
            tag={tag}
            variant="modal"
            isEditing={editingTag === tag}
            editingValue={editingValue}
            editInputRef={editInputRef}
            disabled={disabled}
            canUpdate={Boolean(onUpdateTag)}
            onEditingValueChange={setEditingValue}
            onStartEdit={handleStartEditTag}
            onCommitEdit={handleCommitEditTag}
            onCancelEdit={handleCancelEditTag}
            onRemoveTag={onRemoveTag}
          />
        ))}

        <button
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-controls={isOpen ? listboxId : undefined}
          aria-label={t("selectOrCreatePlaceholder")}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) toggleSelector();
          }}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            "flex-1 min-w-[24px] text-left text-body-s text-neutral-400 truncate select-none bg-transparent border-0 p-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded",
            disabled ? "cursor-not-allowed" : "cursor-pointer",
          )}
        >
          {selectedTags.length === 0 ? (
            t("selectOrCreatePlaceholder")
          ) : (
            <span className="sr-only">{t("selectOrCreatePlaceholder")}</span>
          )}
        </button>

        <ChevronDown
          size={15}
          aria-hidden="true"
          className={cn(
            "absolute right-2.5 top-2.5 text-neutral-400 pointer-events-none transition-transform duration-150",
            isOpen && "rotate-180 text-primary dark:text-gold",
          )}
        />
      </div>

      {!disabled && isOpen && dropdownPortal}
    </div>
  );
}
