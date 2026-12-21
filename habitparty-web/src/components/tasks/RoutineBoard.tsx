"use client";

import {
  horizontalListSortingStrategy,
  SortableContext,
} from "@dnd-kit/sortable";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoardEmptyState } from "@/components/tasks/shared";
import { COLUMN_WIDTH_CLASSES, getColumnIcon } from "@/constants/routine";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { RoutineBoardProps } from "@/types/task-ui";
import { cn } from "@/utils";
import {
  escapeCssAttributeValue,
  scrollColumnIntoKanbanView,
} from "@/utils/dom";
import { RoutineColumn } from "./RoutineColumn";

export function RoutineBoard({
  columns,
  visibleColumnIds,
  focusActivitiesById,
  selectedColumnId,
  selectedTaskId,
  deletingTaskIds,
  isReadOnly = false,
  isTaskDragDisabled = false,
  alignment = "left",
  columnWidths = {},
  getColumnWidthClass: customGetColumnWidthClass,
  hasActiveFilters = false,
  onClearFilters,
  onManageColumns,
  onAddColumn,
  onAddTaskToColumn,
  onOpenDetails,
  onContextMenu,
  onOpenColumnMenu,
  onToggleComplete,
  onHabitChange,
  onStartFocus,
  loadingArchivedColumnIds,
  onLoadArchivedCompleted,
  forceExpandCompleted = false,
  activeDraggedTaskId = null,
  onQuickCreateTask,
}: RoutineBoardProps) {
  const t = useTranslations("tasks.board");
  const isMobile = useMediaQuery("(max-width: 639px)", false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const mobilePillRefs = useRef<Map<string, HTMLButtonElement | null>>(
    new Map(),
  );
  const [activeVisibleColumnId, setActiveVisibleColumnId] = useState<
    string | null
  >(null);
  const [scrollOverflow, setScrollOverflow] = useState({
    canLeft: false,
    canRight: false,
  });

  const resolveColumnWidthClass = useCallback(
    (colId: string) => {
      if (customGetColumnWidthClass) {
        return customGetColumnWidthClass(colId);
      }
      const preset = columnWidths[colId] || "normal";
      return COLUMN_WIDTH_CLASSES[preset] || COLUMN_WIDTH_CLASSES.normal;
    },
    [customGetColumnWidthClass, columnWidths],
  );

  // Filtra as colunas que estão visíveis no quadro
  const visibleColumns = useMemo(
    () => columns.filter((col) => visibleColumnIds.includes(col.id)),
    [columns, visibleColumnIds],
  );

  // Garante que a ordem dos IDs no SortableContext seja rigorosamente a mesma dos nós renderizados
  const visibleColumnIdsOrdered = useMemo(
    () => visibleColumns.map((col) => col.id),
    [visibleColumns],
  );

  const totalVisibleTasksCount = useMemo(
    () =>
      visibleColumns.reduce(
        (acc, col) => acc + col.tasks.length + (col.archivedTotalCount ?? 0),
        0,
      ),
    [visibleColumns],
  );

  const handleJumpToColumn = useCallback((columnId: string) => {
    setActiveVisibleColumnId(columnId);
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const escapedId = escapeCssAttributeValue(columnId);
    const target = scroller.querySelector<HTMLElement>(
      `[data-column-id="${escapedId}"]`,
    );
    if (target) {
      scrollColumnIntoKanbanView(target);
    }
  }, []);

  const handleScrollHorizontal = useCallback((direction: "left" | "right") => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = Math.max(320, Math.round(scroller.clientWidth * 0.72));
    scroller.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, []);

  const visibleColumnsKey = visibleColumnIdsOrdered.join(",");
  const hasMultipleVisibleColumns = visibleColumns.length > 1;

  // Observa overflow horizontal (setas/fades no desktop) e qual coluna está em foco no scroll mobile
  useEffect(() => {
    void visibleColumnsKey;
    const scroller = scrollContainerRef.current;
    if (!scroller || !hasMultipleVisibleColumns) {
      setScrollOverflow({ canLeft: false, canRight: false });
      return;
    }

    const updateOverflow = () => {
      const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      const canLeft = scroller.scrollLeft > 8;
      const canRight = maxScrollLeft - scroller.scrollLeft > 8;
      setScrollOverflow((prev) =>
        prev.canLeft === canLeft && prev.canRight === canRight
          ? prev
          : { canLeft, canRight },
      );
    };

    updateOverflow();
    scroller.addEventListener("scroll", updateOverflow, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateOverflow);
      resizeObserver.observe(scroller);
      if (scroller.firstElementChild) {
        resizeObserver.observe(scroller.firstElementChild);
      }
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (isMobile && typeof IntersectionObserver !== "undefined") {
      const ratios = new Map<string, number>();
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const colId = (entry.target as HTMLElement).dataset.columnId;
            if (colId) {
              ratios.set(colId, entry.intersectionRatio);
            }
          }
          let bestId: string | null = null;
          let bestRatio = 0;
          for (const [colId, ratio] of ratios) {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestId = colId;
            }
          }
          if (bestId && bestRatio >= 0.4) {
            setActiveVisibleColumnId(bestId);
          }
        },
        { root: scroller, threshold: [0.4, 0.65, 0.9] },
      );

      const columnNodes =
        scroller.querySelectorAll<HTMLElement>("[data-column-id]");
      for (const node of columnNodes) {
        intersectionObserver.observe(node);
      }
    }

    return () => {
      scroller.removeEventListener("scroll", updateOverflow);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [visibleColumnsKey, hasMultipleVisibleColumns, isMobile]);

  const highlightedMobileColumnId =
    (activeVisibleColumnId &&
    visibleColumnIdsOrdered.includes(activeVisibleColumnId)
      ? activeVisibleColumnId
      : null) ??
    (selectedColumnId && visibleColumnIdsOrdered.includes(selectedColumnId)
      ? selectedColumnId
      : null) ??
    visibleColumns[0]?.id ??
    null;

  // Mantém a pílula ativa visível no strip mobile quando o usuário desliza as colunas
  useEffect(() => {
    if (!isMobile || !highlightedMobileColumnId) return;
    const pillEl = mobilePillRefs.current.get(highlightedMobileColumnId);
    if (!pillEl) return;
    pillEl.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "auto",
    });
  }, [isMobile, highlightedMobileColumnId]);

  // 1. ESTADO VAZIO: WORKSPACE SEM COLUNAS
  if (columns.length === 0) {
    return (
      <BoardEmptyState
        variant="no_columns"
        isReadOnly={isReadOnly}
        onAddColumn={onAddColumn}
      />
    );
  }

  // 2. ESTADO VAZIO: TODAS AS COLUNAS ESTÃO OCULTAS
  if (visibleColumns.length === 0) {
    return (
      <BoardEmptyState variant="all_hidden" onManageColumns={onManageColumns} />
    );
  }

  // 3. ESTADO VAZIO: NENHUMA TAREFA CORRESPONDE AOS FILTROS ATIVOS
  if (totalVisibleTasksCount === 0 && hasActiveFilters) {
    return (
      <BoardEmptyState
        variant="no_filter_matches"
        onClearFilters={onClearFilters}
      />
    );
  }

  return (
    <div className="w-full lg:h-full lg:min-h-0 flex-1 flex flex-col min-w-0">
      {/* Navegação rápida por colunas em telas mobile (< sm) com highlight dinâmico da coluna visível */}
      {visibleColumns.length > 1 && (
        <nav
          aria-label={t("mobileColumnsNavAria")}
          className="sm:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar horizontal-scroll-fade pb-2 px-1 shrink-0"
        >
          {visibleColumns.map((column) => {
            const ColumnIcon = getColumnIcon(column.icon);
            const count =
              column.tasks.length + (column.archivedTotalCount ?? 0);
            const isActiveCol = highlightedMobileColumnId === column.id;
            return (
              <button
                key={column.id}
                ref={(el) => {
                  if (el) {
                    mobilePillRefs.current.set(column.id, el);
                  } else {
                    mobilePillRefs.current.delete(column.id);
                  }
                }}
                type="button"
                aria-current={isActiveCol ? "true" : undefined}
                onClick={() => handleJumpToColumn(column.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 pointer-coarse:min-h-10 rounded-lg border text-xs font-semibold shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isActiveCol
                    ? "bg-primary border-transparent text-on-primary font-semibold"
                    : "bg-card dark:bg-surface/55 border-neutral-700/75 dark:border-white/9 text-neutral-300 hover:text-neutral-50",
                )}
              >
                <ColumnIcon size={13} className="shrink-0" aria-hidden="true" />
                <span className="max-w-30 truncate">{column.title}</span>
                <span className="font-mono text-label-g font-semibold opacity-80 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Wrapper relativo para fades e setas de rolagem horizontal no desktop (5-6 colunas Premium) */}
      <div className="relative w-full lg:h-full lg:min-h-0 flex-1 flex flex-col min-w-0">
        {scrollOverflow.canLeft && (
          <>
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-10 z-20 bg-linear-to-r from-background/90 via-background/40 to-transparent"
            />
            <button
              type="button"
              onClick={() => handleScrollHorizontal("left")}
              aria-label={t("scrollLeftAria")}
              title={t("scrollLeftAria")}
              className="hidden sm:flex items-center justify-center absolute left-2 top-1/2 -translate-y-1/2 z-30 size-9 rounded-lg border border-neutral-600/80 dark:border-white/20 bg-card dark:bg-surface text-neutral-200 hover:text-neutral-50 hover:bg-card-hover dark:hover:bg-surface-hover hover:border-neutral-500 dark:hover:border-white/35 shadow-md transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          </>
        )}

        {scrollOverflow.canRight && (
          <>
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 w-10 z-20 bg-linear-to-l from-background/90 via-background/40 to-transparent"
            />
            <button
              type="button"
              onClick={() => handleScrollHorizontal("right")}
              aria-label={t("scrollRightAria")}
              title={t("scrollRightAria")}
              className="hidden sm:flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 z-30 size-9 rounded-lg border border-neutral-600/80 dark:border-white/20 bg-card dark:bg-surface text-neutral-200 hover:text-neutral-50 hover:bg-card-hover dark:hover:bg-surface-hover hover:border-neutral-500 dark:hover:border-white/35 shadow-md transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </>
        )}

        {/* Quadro Kanban: Colunas fluidas com rolagem horizontal suave quando necessário */}
        <div
          ref={scrollContainerRef}
          className="w-full lg:h-full lg:min-h-0 flex-1 overflow-x-auto custom-scrollbar min-w-0 snap-x snap-proximity sm:snap-none pb-4 pt-2 px-1.5"
        >
          <div
            className={cn(
              "min-w-full w-max lg:h-full flex items-stretch gap-4",
              alignment === "center" && "justify-center",
              alignment === "right" && "justify-end",
              alignment === "left" && "justify-start",
            )}
          >
            <SortableContext
              items={visibleColumnIdsOrdered}
              strategy={horizontalListSortingStrategy}
            >
              {visibleColumns.map((column) => {
                const colHasSelected = Boolean(
                  selectedTaskId &&
                    column.tasks.some((task) => task.id === selectedTaskId),
                );
                const colHasDragged = Boolean(
                  activeDraggedTaskId &&
                    column.tasks.some(
                      (task) => task.id === activeDraggedTaskId,
                    ),
                );
                const colHasDeleting = Boolean(
                  deletingTaskIds &&
                    deletingTaskIds.size > 0 &&
                    column.tasks.some((task) => deletingTaskIds.has(task.id)),
                );

                return (
                  <div
                    key={column.id}
                    className={cn(
                      "lg:h-full shrink-0 flex flex-col snap-center sm:snap-align-none",
                      resolveColumnWidthClass(column.id),
                    )}
                  >
                    <RoutineColumn
                      column={column}
                      linkedFocusActivity={
                        column.linkedFocusActivityId
                          ? focusActivitiesById?.get(
                              column.linkedFocusActivityId,
                            )
                          : undefined
                      }
                      isSelected={selectedColumnId === column.id}
                      isReadOnly={isReadOnly}
                      isTaskDragDisabled={isTaskDragDisabled}
                      selectedTaskId={
                        colHasSelected ? selectedTaskId : undefined
                      }
                      deletingTaskIds={
                        colHasDeleting ? deletingTaskIds : undefined
                      }
                      widthPreset={columnWidths[column.id] || "normal"}
                      onAddTaskToColumn={onAddTaskToColumn}
                      onQuickCreateTask={onQuickCreateTask}
                      onOpenDetails={onOpenDetails}
                      onContextMenu={onContextMenu}
                      onOpenColumnMenu={onOpenColumnMenu}
                      onToggleComplete={onToggleComplete}
                      onHabitChange={onHabitChange}
                      onStartFocus={onStartFocus}
                      isLoadingArchived={Boolean(
                        loadingArchivedColumnIds?.has(column.id),
                      )}
                      onLoadArchivedCompleted={onLoadArchivedCompleted}
                      forceExpandCompleted={forceExpandCompleted}
                      activeDraggedTaskId={
                        colHasDragged ? activeDraggedTaskId : null
                      }
                    />
                  </div>
                );
              })}
            </SortableContext>
          </div>
        </div>
      </div>
    </div>
  );
}
