"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { HiddenColumnsSearchBanner } from "@/components/tasks/HiddenColumnsSearchBanner";
import { RoutineFilters } from "@/components/tasks/RoutineFilters";
import {
  type ActiveFilterChip,
  ActiveFilterChips,
} from "@/components/tasks/shared";
import { WorkspaceSearchHintBanner } from "@/components/tasks/WorkspaceSearchHintBanner";
import { DEFAULT_BOARD_FILTERS, toPriorityMessageKey } from "@/constants/task";
import type { HiddenColumnMatch } from "@/hooks/useBoardFilters";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { RoutineFiltersProps } from "@/types/task-ui";
import { getTagLeafLabel } from "@/utils/tags";

interface TasksBoardFilterBarProps {
  sharedFilterProps: Omit<
    RoutineFiltersProps,
    "isDraggingColumn" | "enableDroppable"
  >;
  searchQuery: string;
  localMatchCount: number;
  hiddenColumnMatches?: ReadonlyArray<HiddenColumnMatch>;
  onRevealColumn?: (columnId: string) => void;
  onManageColumns?: () => void;
  isDraggingColumn: boolean;
  enableDroppable: boolean;
  onClearAllFilters?: () => void;
}

export function TasksBoardFilterBar({
  sharedFilterProps,
  searchQuery,
  localMatchCount,
  hiddenColumnMatches = [],
  onRevealColumn,
  onManageColumns,
  isDraggingColumn,
  enableDroppable,
  onClearAllFilters,
}: TasksBoardFilterBarProps) {
  const t = useTranslations("tasks.filters");
  const tPopover = useTranslations("tasks.filters.popover");
  const { isGamified } = useExperienceMode();

  const filters = sharedFilterProps.filters;
  const onFilterChange = sharedFilterProps.onFilterChange;

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    if (!filters || !onFilterChange) return [];

    const chips: ActiveFilterChip[] = [];

    if (filters.schedule !== "all") {
      chips.push({
        key: `schedule-${filters.schedule}`,
        label: tPopover("scheduleLabel"),
        value: tPopover(`schedules.${filters.schedule}`),
        onRemove: () => onFilterChange({ ...filters, schedule: "all" }),
      });
    }

    if (filters.hardcoreOnly) {
      chips.push({
        key: "hardcoreOnly",
        label: isGamified
          ? tPopover("hardcoreChipLabel")
          : tPopover("hardcoreChipLabelProductivity"),
        value: tPopover("hardcoreChipValue"),
        onRemove: () => onFilterChange({ ...filters, hardcoreOnly: false }),
      });
    }

    if (filters.sortBy !== "manual") {
      chips.push({
        key: `sort-${filters.sortBy}`,
        label: tPopover("sortLabel"),
        value: tPopover(`sorts.${filters.sortBy}`),
        onRemove: () => onFilterChange({ ...filters, sortBy: "manual" }),
      });
    }

    if (filters.taskType !== "all") {
      chips.push({
        key: `type-${filters.taskType}`,
        label: tPopover("typeLabel"),
        value: tPopover(`types.${filters.taskType}`),
        onRemove: () => onFilterChange({ ...filters, taskType: "all" }),
      });
    }

    if (filters.status !== "all") {
      chips.push({
        key: `status-${filters.status}`,
        label: tPopover("statusLabel"),
        value: tPopover(`statuses.${filters.status}`),
        onRemove: () => onFilterChange({ ...filters, status: "all" }),
      });
    }

    if (filters.difficulty !== "all") {
      chips.push({
        key: `difficulty-${filters.difficulty}`,
        label: isGamified
          ? tPopover("difficultyLabel")
          : tPopover("effortLabel"),
        value: tPopover(`difficulties.${filters.difficulty}`),
        onRemove: () => onFilterChange({ ...filters, difficulty: "all" }),
      });
    }

    if (filters.priority !== "all") {
      chips.push({
        key: `priority-${filters.priority}`,
        label: tPopover("priorityLabel"),
        value: tPopover(`priorities.${toPriorityMessageKey(filters.priority)}`),
        onRemove: () => onFilterChange({ ...filters, priority: "all" }),
      });
    }

    if (filters.tag) {
      chips.push({
        key: `tag-${filters.tag}`,
        label: tPopover("tagsLabel"),
        value: `#${getTagLeafLabel(filters.tag)}`,
        onRemove: () => onFilterChange({ ...filters, tag: null }),
      });
    }

    return chips;
  }, [filters, isGamified, onFilterChange, tPopover]);

  return (
    <div className="shrink-0 flex flex-col gap-2">
      <RoutineFilters
        {...sharedFilterProps}
        isDraggingColumn={isDraggingColumn}
        enableDroppable={enableDroppable}
      />

      {onFilterChange && (
        <ActiveFilterChips
          variant="board"
          chips={activeChips}
          ariaLabel={t("activeFiltersAria")}
          getRemoveAriaLabel={(chip) =>
            t("removeFilterAria", {
              label: chip.label,
              value: chip.value,
            })
          }
          clearAllLabel={t("clearAllFilters")}
          showClearAll={
            activeChips.length >= 2 ||
            (activeChips.length >= 1 && searchQuery.trim() !== "")
          }
          onClearAll={() =>
            onClearAllFilters
              ? onClearAllFilters()
              : onFilterChange(DEFAULT_BOARD_FILTERS)
          }
        />
      )}

      <HiddenColumnsSearchBanner
        matches={hiddenColumnMatches}
        onRevealColumn={onRevealColumn}
        onManageColumns={onManageColumns}
      />

      <WorkspaceSearchHintBanner
        searchQuery={searchQuery}
        localMatchCount={localMatchCount}
      />
    </div>
  );
}
