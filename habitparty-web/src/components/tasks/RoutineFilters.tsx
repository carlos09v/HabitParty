"use client";

import { useDroppable } from "@dnd-kit/core";
import { ArchiveRestore, Columns3, Crown, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { FilterBar } from "@/components/ui/FilterBar";
import { PrimaryActionButton } from "@/components/ui/PrimaryActionButton";
import { DEFAULT_BOARD_FILTERS } from "@/constants/task";
import type { RoutineFiltersProps } from "@/types/task-ui";
import { cn } from "@/utils";
import { preloadCreateTaskModalChunk } from "@/utils/taskChunkPreload";
import { BoardAlignmentSelector } from "./filters/BoardAlignmentSelector";
import { RoutineFilterPopover } from "./filters/RoutineFilterPopover";

interface StoreColumnButtonUIProps {
  onOpenColumnsDrawer?: () => void;
  visibleCount: number;
  totalCount: number;
  maxColumns: number;
  isDraggingColumn?: boolean;
  isOver?: boolean;
  setNodeRef?: (element: HTMLElement | null) => void;
}

function StoreColumnButtonUI({
  onOpenColumnsDrawer,
  visibleCount,
  totalCount,
  maxColumns,
  isDraggingColumn = false,
  isOver = false,
  setNodeRef,
}: StoreColumnButtonUIProps) {
  const t = useTranslations("tasks.filters");
  // Apenas permite guardar arrastando se houver mais de 1 coluna visível (nunca zera o quadro)
  const canDropToStore = isDraggingColumn && visibleCount > 1;
  // Apenas considera "isOver" se o elemento arrastado for de fato uma Coluna e puder ser guardada
  const isOverValid = isOver && canDropToStore;
  const hasHiddenColumns = totalCount > visibleCount;
  const hasSurplusColumns = totalCount > maxColumns;

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpenColumnsDrawer}
      title={
        canDropToStore
          ? t("storeColumnDropTitle")
          : hasHiddenColumns
            ? t("storeColumnManageWithHiddenTitle", {
                total: totalCount,
                visible: visibleCount,
              })
            : t("storeColumnManageTitle")
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors duration-150 cursor-pointer select-none shrink-0 px-3 py-2.5 pointer-coarse:min-h-10 text-body-s focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        isOverValid
          ? "bg-primary/15 border-primary text-primary dark:bg-primary/25 dark:border-primary-light dark:text-neutral-50 ring-2 ring-primary/35 dark:ring-primary-light/40"
          : canDropToStore
            ? "border-dashed border-primary/70 bg-primary/8 text-primary dark:border-primary-light/70 dark:bg-primary/15 dark:text-primary-light"
            : "bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface border-neutral-600/80 dark:border-white/22 hover:border-neutral-500 dark:hover:border-white/35 text-neutral-100 hover:text-neutral-50",
      )}
    >
      {canDropToStore ? (
        <ArchiveRestore
          size={15}
          aria-hidden="true"
          className="text-primary dark:text-primary-light shrink-0"
        />
      ) : (
        <Columns3
          size={15}
          aria-hidden="true"
          className="text-neutral-300 shrink-0"
        />
      )}
      <span>
        {isOverValid
          ? t("dropHere")
          : canDropToStore
            ? t("storeDragging")
            : t("columnsLabel")}
      </span>
      <span
        className={cn(
          "font-mono text-xs font-semibold tabular-nums",
          canDropToStore ? "text-current" : "text-neutral-300",
        )}
      >
        {hasSurplusColumns
          ? `${visibleCount}/${maxColumns}`
          : hasHiddenColumns
            ? `${visibleCount}/${totalCount}`
            : `${totalCount}/${maxColumns}`}
      </span>
      {!canDropToStore && hasSurplusColumns && (
        <span className="font-mono text-label-g font-medium tabular-nums text-neutral-400">
          · {totalCount}
        </span>
      )}
    </button>
  );
}

function DroppableStoreColumnButton(
  props: Omit<StoreColumnButtonUIProps, "isOver" | "setNodeRef">,
) {
  const { setNodeRef, isOver } = useDroppable({
    id: "store-column-button",
    data: { type: "ColumnStoreButton" },
    disabled: !props.isDraggingColumn || props.visibleCount <= 1,
  });

  return (
    <StoreColumnButtonUI {...props} setNodeRef={setNodeRef} isOver={isOver} />
  );
}

export function RoutineFilters({
  search = "",
  onSearch,
  viewMode,
  filters = DEFAULT_BOARD_FILTERS,
  onFilterChange,
  alignment = "left",
  onAlignmentChange,
  availableTags = [],
  tagCounts,
  onOpenCreateColumn,
  onOpenCreateTask,
  maxColumns = 4,
  isPremium = false,
  isReadOnly = false,
  canCreateColumn = true,
  canCreateTask = true,
  visibleColumnIds = [],
  totalColumnsCount,
  onOpenColumnsDrawer,
  isDraggingColumn = false,
  enableDroppable = false,
}: RoutineFiltersProps) {
  const t = useTranslations("tasks.filters");
  const resolvedTotalCount = totalColumnsCount ?? visibleColumnIds.length;
  const resolvedVisibleCount = Math.min(
    visibleColumnIds.length,
    resolvedTotalCount,
  );

  const leftActions = (
    <RoutineFilterPopover
      filters={filters}
      onFilterChange={onFilterChange}
      availableTags={availableTags}
      tagCounts={tagCounts}
    />
  );

  const rightActions = (
    <>
      {onAlignmentChange && viewMode?.value === "card" && (
        <BoardAlignmentSelector
          value={alignment}
          onChange={onAlignmentChange}
        />
      )}

      {enableDroppable ? (
        <DroppableStoreColumnButton
          onOpenColumnsDrawer={onOpenColumnsDrawer}
          visibleCount={resolvedVisibleCount}
          totalCount={resolvedTotalCount}
          maxColumns={maxColumns}
          isDraggingColumn={isDraggingColumn}
        />
      ) : (
        <StoreColumnButtonUI
          onOpenColumnsDrawer={onOpenColumnsDrawer}
          visibleCount={resolvedVisibleCount}
          totalCount={resolvedTotalCount}
          maxColumns={maxColumns}
          isDraggingColumn={isDraggingColumn}
        />
      )}

      {(() => {
        const isFreeLimitUpgrade =
          !canCreateColumn && !isPremium && !isReadOnly;
        const newColumnLabel = isReadOnly
          ? t("newColumnReadOnlyTitle")
          : !canCreateColumn
            ? !isPremium
              ? t("newColumnFreeLimitTitle", { max: maxColumns })
              : t("newColumnMaxReachedTitle", { max: maxColumns })
            : t("newColumnCreateTitle");
        return (
          <button
            type="button"
            onClick={onOpenCreateColumn}
            disabled={!canCreateColumn && !isFreeLimitUpgrade}
            aria-label={newColumnLabel}
            title={newColumnLabel}
            className={cn(
              APP_ACTION_SECONDARY,
              "shrink-0 px-3 py-2.5 pointer-coarse:min-h-10 pointer-coarse:min-w-10 justify-center text-body-s",
            )}
          >
            {isFreeLimitUpgrade ? (
              <Crown
                size={15}
                className="shrink-0 text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
            ) : (
              <SquarePlus size={16} className="shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{t("newColumnButton")}</span>
          </button>
        );
      })()}

      <PrimaryActionButton
        label={t("newTaskButton")}
        onClick={onOpenCreateTask}
        onPointerEnter={canCreateTask ? preloadCreateTaskModalChunk : undefined}
        onFocus={canCreateTask ? preloadCreateTaskModalChunk : undefined}
        disabled={!canCreateTask}
        title={
          isReadOnly
            ? t("newTaskReadOnlyTitle")
            : !canCreateTask
              ? t("newTaskNoColumnsTitle")
              : t("newTaskCreateTitle")
        }
      />
    </>
  );

  return (
    <FilterBar
      search={{
        value: search,
        onChange: (val) => onSearch?.(val),
      }}
      viewMode={viewMode}
      leftActions={leftActions}
      rightActions={rightActions}
    />
  );
}
