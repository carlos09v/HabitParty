"use client";

import { Check, Pencil, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties, KeyboardEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import { MAX_TAG_PATH_LENGTH } from "@/constants/task";
import { cn } from "@/utils";
import {
  formatTagBreadcrumb,
  getTagDepth,
  getTagLeafLabel,
  getTagSegments,
} from "@/utils/tags";
import { parseTaskTags } from "@/utils/taskMapper";

export interface SelectedTagChipProps {
  tag: string;
  variant: "popover" | "modal";
  isEditing: boolean;
  editingValue: string;
  editInputRef: RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  canUpdate: boolean;
  onEditingValueChange: (val: string) => void;
  onStartEdit: (tag: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onRemoveTag: (tag: string) => void;
}

export function SelectedTagChip({
  tag,
  variant,
  isEditing,
  editingValue,
  editInputRef,
  disabled = false,
  canUpdate,
  onEditingValueChange,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onRemoveTag,
}: SelectedTagChipProps) {
  const t = useTranslations("tasks.tagSelector");
  const tPopover = useTranslations("tasks.detailsPopover.tags");

  if (isEditing) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-primary/60 dark:border-gold/70 bg-card dark:bg-surface/90 max-w-full">
        <input
          ref={editInputRef}
          type="text"
          value={editingValue}
          maxLength={MAX_TAG_PATH_LENGTH}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onEditingValueChange(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") {
              e.preventDefault();
              onCommitEdit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              onCancelEdit();
            }
          }}
          onBlur={onCommitEdit}
          placeholder={t("editTagPlaceholder")}
          aria-label={t("editTagTitle", { tag })}
          className="w-28 sm:w-32 bg-transparent text-base sm:text-label-g font-medium text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden min-w-0"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onCommitEdit();
          }}
          aria-label={t("saveTagAria")}
          className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded text-primary hover:text-primary-dark dark:text-gold dark:hover:text-gold-hover cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <Check size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onCancelEdit();
          }}
          aria-label={t("cancelEditTagAria")}
          className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded text-neutral-400 hover:text-danger-500 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <X size={12} aria-hidden="true" />
        </button>
      </span>
    );
  }

  const isPop = variant === "popover";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded text-tiny max-w-full group/tag",
        isPop
          ? "px-2 py-0.5 font-semibold bg-primary/12 border border-primary/30 text-primary dark:bg-primary/20 dark:border-primary-light/35 dark:text-neutral-100"
          : "px-1.5 py-0.5 font-medium bg-primary/12 border border-primary/30 text-primary dark:bg-primary/15 dark:text-neutral-100",
      )}
    >
      <span
        className={cn("truncate", isPop ? "max-w-[150px]" : "max-w-[120px]")}
        title={tag}
      >
        {formatTagBreadcrumb(tag)}
      </span>
      {canUpdate && !disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStartEdit(tag);
          }}
          className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded hover:text-neutral-50 dark:hover:text-gold cursor-pointer [@media(hover:hover)]:opacity-70 [@media(hover:hover)]:group-hover/tag:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring shrink-0 transition-opacity"
          title={t("editTagTitle", { tag })}
          aria-label={t("editTagTitle", { tag })}
        >
          <Pencil size={isPop ? 10 : 11} aria-hidden="true" />
        </button>
      )}
      {!disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveTag(tag);
          }}
          className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded hover:text-danger-500 cursor-pointer [@media(hover:hover)]:opacity-70 [@media(hover:hover)]:group-hover/tag:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring shrink-0 transition-opacity"
          title={
            isPop
              ? tPopover("removeTagTitle", { tag })
              : t("removeTagTitle", { tag })
          }
          aria-label={
            isPop
              ? tPopover("removeTagTitle", { tag })
              : t("removeTagTitle", { tag })
          }
        >
          <X size={isPop ? 10 : 11} />
        </button>
      )}
    </span>
  );
}

export interface TaskTagDropdownPortalProps {
  popoverRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  listScrollRef: RefObject<HTMLDivElement | null>;
  listboxId: string;
  triggerId: string;
  floatingStyle: CSSProperties;
  shouldRenderPortal: boolean;
  portalContainer?: HTMLElement | null;
  placement?: "top" | "bottom";
  isPopoverVariant: boolean;
  query: string;
  normalizedSearchQuery: string;
  searchLower: string;
  hasIncompleteHierarchy: boolean;
  hasMultiTagDelimiter: boolean;
  canShowCreateRow: boolean;
  isLimitReached: boolean;
  maxTags: number;
  highlightedIndex: number;
  activeDescendantId?: string;
  allHierarchyOptionsCount: number;
  filteredOptions: string[];
  selectedLowerSet: ReadonlySet<string>;
  onQueryChange: (value: string) => void;
  onHighlightIndexChange: (index: number) => void;
  onCompositionEndTime: (timeStamp: number) => void;
  onInputKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  onCloseSelector: () => void;
  onCommitTypedInput: () => void;
  onOptionClick: (tag: string) => void;
}

export function TaskTagDropdownPortal({
  popoverRef,
  inputRef,
  listScrollRef,
  listboxId,
  triggerId,
  floatingStyle,
  shouldRenderPortal,
  portalContainer,
  placement,
  isPopoverVariant,
  query,
  normalizedSearchQuery,
  searchLower,
  hasIncompleteHierarchy,
  hasMultiTagDelimiter,
  canShowCreateRow,
  isLimitReached,
  maxTags,
  highlightedIndex,
  activeDescendantId,
  allHierarchyOptionsCount,
  filteredOptions,
  selectedLowerSet,
  onQueryChange,
  onHighlightIndexChange,
  onCompositionEndTime,
  onInputKeyDown,
  onCloseSelector,
  onCommitTypedInput,
  onOptionClick,
}: TaskTagDropdownPortalProps) {
  const t = useTranslations("tasks.tagSelector");

  const panel = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={t("searchOrCreatePlaceholder")}
      data-select-for={triggerId}
      style={floatingStyle}
      className={cn(
        shouldRenderPortal
          ? "fixed z-[160]"
          : "absolute z-50 top-[105%] left-0 w-full",
        "bg-card dark:bg-popover border border-neutral-700/75 dark:border-white/14 rounded-xl shadow-2xl overflow-hidden flex flex-col",
        placement === "top"
          ? "origin-bottom animate-in fade-in zoom-in-95 duration-100"
          : "origin-top animate-in fade-in zoom-in-95 duration-100",
      )}
    >
      {/* Barra fixa de busca / criação */}
      <div className="p-2 border-b border-neutral-700 dark:border-white/10 flex flex-col gap-1 shrink-0 bg-card/80 dark:bg-popover/90">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface/70 dark:bg-surface/60 border border-neutral-600/80 dark:border-white/16 focus-within:border-primary dark:focus-within:border-gold">
          <Search
            size={12}
            className="text-neutral-400 shrink-0"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-autocomplete="list"
            aria-controls={listboxId}
            value={query}
            maxLength={MAX_TAG_PATH_LENGTH}
            onChange={(e) => {
              onQueryChange(e.target.value);
              onHighlightIndexChange(-1);
            }}
            onCompositionEnd={(e) => {
              onCompositionEndTime(e.timeStamp);
            }}
            onKeyDown={onInputKeyDown}
            placeholder={t("searchOrCreatePlaceholder")}
            aria-label={t("searchOrCreatePlaceholder")}
            aria-activedescendant={activeDescendantId}
            className="w-full bg-transparent text-base sm:text-xs text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                onHighlightIndexChange(-1);
              }}
              className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded text-neutral-400 hover:text-neutral-200 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              aria-label={t("clearSearchAria")}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
          {isPopoverVariant && (
            <button
              type="button"
              onClick={onCloseSelector}
              className="inline-flex items-center justify-center min-w-6 min-h-6 pointer-coarse:min-w-8 pointer-coarse:min-h-8 rounded text-neutral-400 hover:text-neutral-50 dark:hover:text-gold cursor-pointer shrink-0 pl-1 border-l border-neutral-700/75 dark:border-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              aria-label={t("closeSelectorAria")}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>
        {hasIncompleteHierarchy ? (
          <span className="text-label-g text-gold-ink dark:text-amber-400 px-0.5">
            {t("incompleteHierarchyWarning")}
          </span>
        ) : (
          <span className="text-label-g text-neutral-400 px-0.5">
            {t("nestingHint")}
          </span>
        )}
      </div>

      {/* Lista rolável de tags existentes + criação */}
      <div
        ref={listScrollRef}
        id={listboxId}
        role="listbox"
        aria-label={t("searchOrCreatePlaceholder")}
        className="max-h-44 overflow-y-auto custom-scrollbar p-1 flex flex-col gap-0.5"
      >
        {canShowCreateRow && (
          <button
            id={
              isLimitReached
                ? `${listboxId}-create-disabled`
                : `${listboxId}-opt-0`
            }
            data-option-index={isLimitReached ? undefined : 0}
            type="button"
            role="option"
            aria-selected={false}
            onClick={onCommitTypedInput}
            onMouseEnter={() => {
              if (!isLimitReached) onHighlightIndexChange(0);
            }}
            disabled={isLimitReached}
            className={cn(
              "w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer",
              isLimitReached
                ? "opacity-50 cursor-not-allowed text-neutral-400"
                : highlightedIndex === 0
                  ? "text-gold-ink dark:text-gold bg-amber-500/18 dark:bg-gold/20 ring-1 ring-amber-500/45 dark:ring-gold/45 font-medium"
                  : "text-gold-ink dark:text-gold bg-amber-500/10 hover:bg-amber-500/18 dark:bg-gold/10 dark:hover:bg-gold/18 font-medium",
            )}
          >
            <Plus size={13} className="shrink-0" />
            <span className="truncate">
              {t("createTagOption", {
                tag: hasMultiTagDelimiter
                  ? parseTaskTags(query).join(", ")
                  : normalizedSearchQuery,
              })}
            </span>
          </button>
        )}

        {filteredOptions.length === 0
          ? !canShowCreateRow && (
              <div className="px-2.5 py-2 text-xs text-neutral-400 italic select-none">
                {allHierarchyOptionsCount === 0
                  ? t("emptyNoTags")
                  : t("emptyNoMatches")}
              </div>
            )
          : filteredOptions.map((tagItem, idx) => {
              const optionIndex =
                canShowCreateRow && !isLimitReached ? idx + 1 : idx;
              const isHighlighted = highlightedIndex === optionIndex;
              const isSelected = selectedLowerSet.has(tagItem.toLowerCase());
              const depth = getTagDepth(tagItem);
              const segments = getTagSegments(tagItem);
              const leafLabel = getTagLeafLabel(tagItem);
              const parentBreadcrumb =
                searchLower && segments.length > 1
                  ? `${segments.slice(0, -1).join(" › ")} › `
                  : null;
              const optionDisabled = !isSelected && isLimitReached;

              return (
                <button
                  key={tagItem}
                  id={`${listboxId}-opt-${optionIndex}`}
                  data-option-index={optionIndex}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={optionDisabled}
                  title={
                    optionDisabled
                      ? t("maxTagsReached", { max: maxTags })
                      : tagItem
                  }
                  onClick={() => onOptionClick(tagItem)}
                  onMouseEnter={() => onHighlightIndexChange(optionIndex)}
                  style={{
                    paddingLeft: `${10 + (searchLower ? 0 : depth * 14)}px`,
                  }}
                  className={cn(
                    "w-full text-left pr-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors",
                    optionDisabled
                      ? "opacity-45 cursor-not-allowed text-neutral-400"
                      : "cursor-pointer",
                    isHighlighted
                      ? "bg-primary/15 text-primary dark:bg-gold/15 dark:text-gold ring-1 ring-primary/35 dark:ring-gold/40 font-semibold"
                      : isSelected
                        ? "bg-primary/10 text-primary dark:bg-gold/10 dark:text-gold font-semibold"
                        : !optionDisabled &&
                          "text-neutral-200 hover:bg-surface-hover hover:text-neutral-50 dark:text-neutral-100 dark:hover:bg-white/[0.06]",
                  )}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "shrink-0",
                        isSelected || isHighlighted
                          ? "text-primary dark:text-gold"
                          : "text-neutral-400",
                      )}
                    >
                      {!searchLower && depth > 0 ? "↳" : "#"}
                    </span>
                    <span className="truncate">
                      {parentBreadcrumb && (
                        <span className="text-neutral-400 font-normal">
                          {parentBreadcrumb}
                        </span>
                      )}
                      {leafLabel}
                    </span>
                  </span>
                  {isSelected && (
                    <Check
                      size={13}
                      className="shrink-0 text-primary dark:text-gold"
                    />
                  )}
                </button>
              );
            })}
      </div>
    </div>
  );

  const targetContainer =
    portalContainer ?? (typeof document !== "undefined" ? document.body : null);

  return shouldRenderPortal && targetContainer
    ? createPortal(panel, targetContainer)
    : panel;
}
