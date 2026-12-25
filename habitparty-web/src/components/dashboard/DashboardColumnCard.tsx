import { Filter, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { ColumnFocusBadge } from "@/components/tasks/shared";
import { ListCard } from "@/components/ui/ListCard";
import { getColumnIcon } from "@/constants/routine";
import type { DashboardColumnOption } from "@/types/dashboard";
import type { FocusActivity } from "@/types/focus";
import { cn } from "@/utils";

interface DashboardColumnCardProps {
  column: DashboardColumnOption;
  linkedFocusActivity?: FocusActivity;
  activeWorkspaceId?: string;
  dynamicCounts: { completed: number; total: number } | null;
  hasTaskCountsMap: boolean;
  isFiltered?: boolean;
  onFilterByColumn?: (columnId: string, workspaceId?: string) => void;
  isContextMenuOpen: boolean;
  onContextMenu: (e: React.MouseEvent, column: DashboardColumnOption) => void;
  onMenuButtonClick: (
    e: React.MouseEvent<HTMLButtonElement>,
    column: DashboardColumnOption,
  ) => void;
}

export const DashboardColumnCard = memo(function DashboardColumnCard({
  column,
  linkedFocusActivity,
  activeWorkspaceId,
  dynamicCounts,
  hasTaskCountsMap,
  isFiltered = false,
  onFilterByColumn,
  isContextMenuOpen,
  onContextMenu,
  onMenuButtonClick,
}: DashboardColumnCardProps) {
  const t = useTranslations("dashboard.listSummary");
  const ColumnIcon = getColumnIcon(column.icon);
  const archivedCompleted = column.archivedCompletedCount ?? 0;
  const archivedTotal = column.archivedTotalCount ?? 0;
  const totalCount = hasTaskCountsMap
    ? (dynamicCounts?.total ?? 0) + archivedTotal
    : (column.totalTasks ?? 0);
  const rawCompletedCount = hasTaskCountsMap
    ? (dynamicCounts?.completed ?? 0) + archivedCompleted
    : (column.completedTasks ?? 0);
  const completedCount = Math.min(totalCount, Math.max(0, rawCompletedCount));
  const colName = column.name || t("defaultList");

  const href = activeWorkspaceId
    ? `/tasks?workspaceId=${encodeURIComponent(activeWorkspaceId)}&columnId=${encodeURIComponent(column.id || "")}`
    : `/tasks?columnId=${encodeURIComponent(column.id || "")}`;

  return (
    <li
      className="list-none min-w-0 relative group/listcard"
      onContextMenu={(e) => onContextMenu(e, column)}
    >
      <Link
        href={href}
        className={cn(
          "focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-xl block w-full",
          isFiltered && "ring-1 ring-primary dark:ring-primary-light",
        )}
        title={t("openListTitle", { name: colName })}
      >
        <ListCard
          as="div"
          reserveMenuSpace={true}
          reserveFilterSpace={Boolean(onFilterByColumn && column.id)}
          title={column.name || t("untitled")}
          titleExtra={
            column.includeInFocus === false || linkedFocusActivity ? (
              <ColumnFocusBadge
                includeInFocus={column.includeInFocus}
                linkedFocusActivity={linkedFocusActivity}
                variant="compact"
              />
            ) : undefined
          }
          count={`${completedCount}/${totalCount}`}
          icon={<ColumnIcon size={15} aria-hidden="true" />}
          className="min-h-16 pointer-coarse:min-h-20 p-2 sm:px-3 sm:py-2 gap-1 pointer-coarse:gap-2.5 pointer-coarse:pr-24"
        />
      </Link>

      <div className="absolute top-1.5 right-1 z-10 flex items-center gap-0.5">
        {onFilterByColumn && column.id && (
          <button
            type="button"
            aria-label={t("filterListAria", { name: colName })}
            aria-pressed={isFiltered}
            title={
              isFiltered
                ? t("clearFilterListTitle", { name: colName })
                : t("filterListTitle", { name: colName })
            }
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onFilterByColumn(column.id as string, column.workspaceId);
            }}
            className={cn(
              "flex items-center justify-center size-6 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md transition-[opacity,background-color,color] cursor-pointer focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isFiltered
                ? "opacity-100 bg-primary/15 text-primary dark:bg-primary/25 dark:text-primary-light"
                : "text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 [@media(hover:hover)]:opacity-80 [@media(hover:hover)]:group-hover/listcard:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100",
            )}
          >
            <Filter size={12} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          aria-label={t("optionsAria", { name: colName })}
          aria-haspopup="menu"
          aria-expanded={isContextMenuOpen}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => onMenuButtonClick(e, column)}
          className={cn(
            "flex items-center justify-center size-6 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md transition-[opacity,background-color,color] cursor-pointer",
            "text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6",
            "[@media(hover:hover)]:opacity-85 group-hover/listcard:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          )}
        >
          <MoreVertical size={13} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
});
