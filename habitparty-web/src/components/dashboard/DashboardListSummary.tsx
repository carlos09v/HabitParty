"use client";

import { ArrowRight, Crown, Lock, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { memo, useMemo } from "react";
import { DashboardColumnCard } from "@/components/dashboard/DashboardColumnCard";
import {
  buildColumnContextMenuItems,
  buildColumnContextMenuLabels,
  TaskWorkspaceBadge,
} from "@/components/tasks/shared";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_META_TEXT,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ListCard } from "@/components/ui/ListCard";
import { useDashboardListSummary } from "@/hooks/useDashboardListSummary";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { DashboardListSummaryProps } from "@/types/dashboard";
import {
  buildUnlockedFocusActivityMap,
  resolveColumnLinkedFocusActivity,
} from "@/utils/focusMapper";

const CreateBoardColumnModal = dynamic(
  () =>
    import("@/components/tasks/CreateBoardColumnModal").then((mod) => ({
      default: mod.CreateBoardColumnModal,
    })),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

export const DashboardListSummary = memo(function DashboardListSummary({
  initialVisibleColumnIds,
  columns: controlledColumns,
  onColumnsChange,
  onColumnDeleted,
  workspaces,
  onColumnMoved,
  onFilterByColumn,
  activeFilteredColumnId,
  createColumnTrigger,
  maxColumns,
  activeWorkspaceId,
  activeWorkspaceName,
  isReadOnly = false,
  isPremium = false,
  tasks,
  focusActivities,
}: DashboardListSummaryProps) {
  const t = useTranslations("dashboard.listSummary");
  const tMenu = useTranslations("dashboard.taskShared.contextMenu");
  const tUpgrade = useTranslations("upgradeColumnLimitCard");
  const { isGamified } = useExperienceMode();

  const {
    columns,
    activeColumns,
    surplusCount,
    isLimitReached,
    columnCountsMap,
    availableTargetWorkspaces,
    contextMenu,
    closeContextMenu,
    columnToEdit,
    isColumnModalOpen,
    setIsColumnModalOpen,
    setColumnToEdit,
    openUpgradeModal,
    columnToDelete,
    setColumnToDelete,
    isDeleting,
    handleOpenCreateModal,
    handleContextMenu,
    handleMenuButtonClick,
    handleDeleteConfirm,
    handleColumnSaved,
    handleRequestEditColumn,
    handleRequestDeleteColumn,
    handleMoveColumnToWorkspace,
    handleMoveLockedWorkspace,
    handleToggleColumnFocusVisibility,
  } = useDashboardListSummary({
    initialVisibleColumnIds,
    columns: controlledColumns,
    onColumnsChange,
    onColumnDeleted,
    workspaces,
    onColumnMoved,
    createColumnTrigger,
    maxColumns,
    activeWorkspaceId,
    isReadOnly,
    isPremium,
    tasks,
  });

  const unlockedFocusActivitiesById = useMemo(
    () => buildUnlockedFocusActivityMap(focusActivities, isPremium),
    [focusActivities, isPremium],
  );

  const columnMenuItems = useMemo(() => {
    if (!contextMenu.isOpen || !contextMenu.column) return [];
    return buildColumnContextMenuItems({
      column: contextMenu.column,
      availableWorkspaces: availableTargetWorkspaces,
      isSourceWorkspaceReadOnly: isReadOnly,
      onMoveToWorkspace: (col, targetWorkspaceId, targetWorkspaceName) => {
        void handleMoveColumnToWorkspace(
          col,
          targetWorkspaceId,
          targetWorkspaceName,
        );
      },
      onMoveLockedWorkspace: handleMoveLockedWorkspace,
      onToggleFocusVisibility: (col) => {
        void handleToggleColumnFocusVisibility(col);
      },
      onEdit: handleRequestEditColumn,
      onDelete: handleRequestDeleteColumn,
      labels: buildColumnContextMenuLabels(tMenu),
    });
  }, [
    contextMenu.isOpen,
    contextMenu.column,
    availableTargetWorkspaces,
    isReadOnly,
    handleMoveColumnToWorkspace,
    handleMoveLockedWorkspace,
    handleToggleColumnFocusVisibility,
    handleRequestEditColumn,
    handleRequestDeleteColumn,
    tMenu,
  ]);

  return (
    <section className="flex flex-col shrink-0 gap-2">
      <AppSectionHeader
        title={t("title")}
        actions={
          <>
            {surplusCount > 0 && (
              <span
                title={
                  isGamified
                    ? t("storedInBackpackTitleGamified", {
                        count: surplusCount,
                      })
                    : t("storedInBackpackTitleProductivity", {
                        count: surplusCount,
                      })
                }
                className={APP_META_TEXT}
              >
                <Crown size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate font-mono tabular-nums">
                  {isGamified
                    ? t("storedInBackpackBadgeGamified", {
                        count: surplusCount,
                      })
                    : t("storedInBackpackBadgeProductivity", {
                        count: surplusCount,
                      })}
                </span>
              </span>
            )}

            <Link
              href={
                activeWorkspaceId
                  ? `/tasks?workspaceId=${encodeURIComponent(activeWorkspaceId)}`
                  : "/tasks"
              }
              title={t("viewBoardTitle")}
              className={APP_ACTION_GHOST}
            >
              <span>{t("viewBoard")}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>

            {isReadOnly ? (
              <button
                type="button"
                onClick={openUpgradeModal}
                title={t("readOnlyHint")}
                className={APP_ACTION_SECONDARY}
              >
                <Lock size={12} className="shrink-0" aria-hidden="true" />
                <span>{t("readOnlyBadge")}</span>
              </button>
            ) : !isLimitReached ? (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className={APP_ACTION_SECONDARY}
              >
                <Plus size={14} strokeWidth={2.25} aria-hidden="true" />
                <span>{t("addCardSubtitle")}</span>
              </button>
            ) : !isPremium ? (
              <button
                type="button"
                onClick={openUpgradeModal}
                title={tUpgrade("upgradeSubtitle")}
                className={APP_ACTION_SECONDARY}
              >
                <Crown
                  size={13}
                  className="shrink-0 text-gold-ink dark:text-gold"
                  aria-hidden="true"
                />
                <span>{t("addCardSubtitle")}</span>
              </button>
            ) : (
              <span
                title={tUpgrade("maxSubtitle", {
                  current: columns.length,
                  max: maxColumns,
                })}
                className={APP_META_TEXT}
              >
                <Lock size={12} aria-hidden="true" />
                <span>{tUpgrade("title")}</span>
              </span>
            )}
          </>
        }
      >
        {activeWorkspaceName && (
          <TaskWorkspaceBadge
            workspaceName={activeWorkspaceName}
            size="header"
            isReadOnly={isReadOnly}
          />
        )}
        <span className={APP_SECTION_COUNT} title={t("counterAriaLabel")}>
          <span className="sr-only">{t("counterAriaLabel")}: </span>
          {activeColumns.length}/{maxColumns}
        </span>
      </AppSectionHeader>

      <ul className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4 @4xl:grid-cols-6 m-0 p-0 list-none w-full gap-2.5">
        {activeColumns.map((column) => (
          <DashboardColumnCard
            key={column.id}
            column={column}
            linkedFocusActivity={resolveColumnLinkedFocusActivity(
              column,
              unlockedFocusActivitiesById,
            )}
            activeWorkspaceId={activeWorkspaceId}
            dynamicCounts={
              columnCountsMap && column.id
                ? (columnCountsMap.get(column.id) ?? null)
                : null
            }
            hasTaskCountsMap={Boolean(columnCountsMap)}
            isFiltered={Boolean(
              activeFilteredColumnId && column.id === activeFilteredColumnId,
            )}
            onFilterByColumn={onFilterByColumn}
            isContextMenuOpen={
              contextMenu.isOpen && contextMenu.column?.id === (column.id || "")
            }
            onContextMenu={handleContextMenu}
            onMenuButtonClick={handleMenuButtonClick}
          />
        ))}

        {activeColumns.length === 0 && !isLimitReached && !isReadOnly && (
          <li className="list-none min-w-0 col-span-1 @sm:col-span-2 @lg:col-span-1">
            <ListCard
              title={t("addFirstCard")}
              subtitle={t("addFirstCardSubtitle")}
              isAdd={true}
              onClick={handleOpenCreateModal}
              icon={<Plus size={17} aria-hidden="true" />}
              className="min-h-16 p-2 sm:px-3 sm:py-2 gap-1"
            />
          </li>
        )}
      </ul>

      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeContextMenu}
        items={columnMenuItems}
      />

      {isColumnModalOpen && (
        <CreateBoardColumnModal
          isOpen={isColumnModalOpen}
          workspaceId={activeWorkspaceId}
          columnToEdit={columnToEdit}
          focusActivities={focusActivities}
          onClose={() => {
            setIsColumnModalOpen(false);
            setColumnToEdit(null);
          }}
          onSuccess={handleColumnSaved}
        />
      )}

      {Boolean(columnToDelete) && (
        <ConfirmationModal
          isOpen={Boolean(columnToDelete)}
          title={t("deleteModalTitle")}
          description={
            <>
              {t("deleteModalDescPrefix")}{" "}
              <span className="font-bold text-neutral-100">
                &quot;{columnToDelete?.title}&quot;
              </span>
              {t("deleteModalDescSuffix")}
            </>
          }
          confirmText={t("deleteModalConfirm")}
          cancelText={t("deleteModalCancel")}
          variant="danger"
          isLoading={isDeleting}
          onClose={() => {
            if (!isDeleting) setColumnToDelete(null);
          }}
          onConfirm={handleDeleteConfirm}
        />
      )}
    </section>
  );
});
