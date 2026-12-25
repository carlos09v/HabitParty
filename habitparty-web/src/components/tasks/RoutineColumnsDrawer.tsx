"use client";

import {
  ChevronDown,
  ChevronUp,
  Columns3,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  APP_ACTION_GHOST,
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { Switch } from "@/components/ui/Switch";
import { getColumnIcon } from "@/constants/routine";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useUIStore } from "@/store/uiStore";
import type { RoutineColumnsDrawerProps } from "@/types/task-ui";
import { cn } from "@/utils";

export function RoutineColumnsDrawer({
  isOpen,
  onClose,
  columns,
  visibleColumnIds,
  maxColumns,
  isPremium,
  isReadOnly = false,
  onToggleVisibility,
  onShowAll,
  onOpenCreateColumn,
  onEditColumn,
  onDeleteColumn,
  onReorderColumn,
}: RoutineColumnsDrawerProps) {
  const t = useTranslations("tasks.columnsDrawer");
  const { isGamified } = useExperienceMode();
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  if (!isOpen) return null;

  const handleOpenUpgrade = () => {
    onClose();
    openUpgradeModal();
  };

  const canCreateMore = !isReadOnly && columns.length < maxColumns;
  const hasArchivedSurplus = !isPremium && columns.length > maxColumns;
  const allVisible =
    columns.length > 0 &&
    visibleColumnIds.length >= Math.min(columns.length, maxColumns);

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      responsiveBottomSheet={true}
      ariaLabel={t("dialogAria")}
      panelClassName="w-full md:w-[420px]"
    >
      {/* Header */}
      <header className="p-5 border-b border-neutral-700/75 dark:border-white/9 flex items-start justify-between gap-3 bg-surface/60 dark:bg-surface/40">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <Columns3
              size={18}
              aria-hidden="true"
              className="text-neutral-300 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-body-m font-bold text-neutral-50 leading-tight">
                {t("title")}
              </h2>
              <div className="flex items-center gap-2 mt-0.5 font-mono text-label-g tabular-nums">
                <span className="font-semibold text-neutral-200">
                  {t("activeCount", {
                    visible: visibleColumnIds.length,
                    max: maxColumns,
                  })}
                </span>
                <span className="text-neutral-400">•</span>
                <span className="text-neutral-400">
                  {t("createdCount", { total: columns.length })}
                </span>
              </div>
            </div>
          </div>
          <p className="editorial-prose text-xs text-neutral-400 mt-1 leading-relaxed">
            {t("description", {
              plan: isPremium ? "Premium" : "Free",
              max: maxColumns,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeAria")}
          className="p-1.5 pointer-coarse:min-w-11 pointer-coarse:min-h-11 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      {/* Toolbar de Ações Rápidas */}
      <div className="px-5 py-3 border-b border-neutral-700/75 dark:border-white/8 bg-surface/50 dark:bg-surface/30 flex items-center justify-between gap-2">
        {!allVisible && columns.length > 0 && (
          <button
            type="button"
            onClick={onShowAll}
            className={APP_ACTION_GHOST}
          >
            <Eye size={13} aria-hidden="true" />
            <span>
              {t("showAllCountButton", {
                count: Math.min(columns.length, maxColumns),
              })}
            </span>
          </button>
        )}

        <div className="ml-auto">
          {isReadOnly ? (
            <button
              type="button"
              onClick={handleOpenUpgrade}
              className={APP_ACTION_VIP}
            >
              <Lock size={13} className="shrink-0" aria-hidden="true" />
              <span>{t("readOnlyUnlockButton")}</span>
            </button>
          ) : !canCreateMore && !isPremium ? (
            <button
              type="button"
              onClick={handleOpenUpgrade}
              title={t("maxColumnsReachedTitle", { max: maxColumns })}
              className={APP_ACTION_SECONDARY}
            >
              <Crown
                size={14}
                className="shrink-0 text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
              <span>{t("unlockMoreColumnsButton")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenCreateColumn();
                onClose();
              }}
              disabled={!canCreateMore}
              title={
                canCreateMore
                  ? t("createNewListTitle")
                  : t("maxColumnsReachedTitle", { max: maxColumns })
              }
              className={APP_ACTION_PRIMARY}
            >
              <Plus size={14} className="stroke-3" aria-hidden="true" />
              <span>{t("newColumnButton")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Lista de Colunas */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 flex flex-col gap-2.5">
        {columns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-neutral-400 gap-2">
            <Columns3
              size={28}
              className="opacity-50 text-neutral-400"
              aria-hidden="true"
            />
            <p className="text-body-s font-medium">{t("emptyState")}</p>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => {
                  onOpenCreateColumn();
                  onClose();
                }}
                className={cn(APP_ACTION_PRIMARY, "mt-2")}
              >
                {t("createFirstColumnButton")}
              </button>
            )}
          </div>
        ) : (
          columns.map((col, index) => {
            const isVisible = visibleColumnIds.includes(col.id);
            const isOnlyVisible = isVisible && visibleColumnIds.length === 1;
            const canMoveUp = index > 0;
            const canMoveDown = index < columns.length - 1;
            const ColumnIconComponent = getColumnIcon(col.icon);
            const taskCount = col.tasks.length + (col.archivedTotalCount ?? 0);

            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: Card clicavel para alternar visibilidade da coluna
              // biome-ignore lint/a11y/noStaticElementInteractions: Card clicavel com botoes internos de acao
              <div
                key={col.id}
                onClick={() => {
                  if (!isOnlyVisible) {
                    onToggleVisibility(col.id);
                  }
                }}
                className={cn(
                  "p-3 rounded-xl border transition-colors duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 select-none",
                  isOnlyVisible ? "cursor-not-allowed" : "cursor-pointer",
                  isVisible
                    ? "app-card hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/22"
                    : "bg-surface/45 dark:bg-surface/25 border-neutral-700/60 dark:border-white/6 hover:border-neutral-600/80 dark:hover:border-white/15",
                )}
              >
                {/* Ícone e Título da Coluna */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <ColumnIconComponent
                    size={17}
                    aria-hidden="true"
                    className={cn(
                      "shrink-0 transition-colors",
                      isVisible ? "text-neutral-200" : "text-neutral-400",
                    )}
                  />

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-body-s font-bold text-neutral-50 truncate">
                        {col.title}
                      </span>
                    </div>
                    <span className="text-label-g text-neutral-400 flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono tabular-nums">
                        {taskCount}{" "}
                        {taskCount === 1 ? t("taskSingular") : t("taskPlural")}
                      </span>
                      <span>•</span>
                      <span
                        className={
                          isVisible
                            ? "text-success-300 dark:text-emerald-400 font-semibold"
                            : "text-neutral-400"
                        }
                      >
                        {isVisible ? t("visibleOnBoard") : t("hiddenFromBoard")}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Switch e Ações */}
                <div className="flex items-center justify-end gap-1 shrink-0">
                  {!isReadOnly && onReorderColumn && columns.length > 1 && (
                    <div className="flex items-center gap-0.5 mr-0.5">
                      <button
                        type="button"
                        disabled={!canMoveUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          onReorderColumn(col.id, "up");
                        }}
                        aria-label={t("moveColumnUpAria", { title: col.title })}
                        title={t("moveColumnUpTitle")}
                        className="inline-flex items-center justify-center min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 p-1 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <ChevronUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={!canMoveDown}
                        onClick={(e) => {
                          e.stopPropagation();
                          onReorderColumn(col.id, "down");
                        }}
                        aria-label={t("moveColumnDownAria", {
                          title: col.title,
                        })}
                        title={t("moveColumnDownTitle")}
                        className="inline-flex items-center justify-center min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 p-1 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <ChevronDown size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {!isReadOnly && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditColumn(col);
                        }}
                        aria-label={t("editColumnAria", { title: col.title })}
                        title={t("editColumnTitle")}
                        className="p-1.5 min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteColumn(col);
                        }}
                        aria-label={t("deleteColumnAria", { title: col.title })}
                        title={t("deleteColumnTitle")}
                        className="p-1.5 min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-danger-400 dark:hover:text-danger-300 hover:bg-danger-500/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}

                  <div
                    title={
                      isOnlyVisible
                        ? t("onlyVisibleTitle")
                        : isVisible
                          ? t("toggleHideTitle")
                          : t("toggleShowTitle")
                    }
                  >
                    <Switch
                      size="sm"
                      checked={isVisible}
                      disabled={isOnlyVisible}
                      onCheckedChange={() => onToggleVisibility(col.id)}
                      thumbContent={
                        isVisible ? <Eye size={10} /> : <EyeOff size={10} />
                      }
                      aria-label={t("toggleSwitchAria", { title: col.title })}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Rodapé Informativo */}
      <footer className="p-4 border-t border-neutral-700/75 dark:border-white/9 bg-surface/50 dark:bg-surface/30 flex flex-col gap-3">
        {hasArchivedSurplus ? (
          <div className="app-card rounded-xl p-3 flex flex-col gap-2.5">
            <div className="flex items-start gap-2">
              <Crown
                size={15}
                aria-hidden="true"
                className="text-gold-ink dark:text-gold shrink-0 mt-0.5"
              />
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-bold text-neutral-50">
                  {columns.length - maxColumns === 1
                    ? isGamified
                      ? t("storedInBackpackSingular", {
                          count: columns.length - maxColumns,
                        })
                      : t("storedInBackpackSingularProductivity", {
                          count: columns.length - maxColumns,
                        })
                    : isGamified
                      ? t("storedInBackpackPlural", {
                          count: columns.length - maxColumns,
                        })
                      : t("storedInBackpackPluralProductivity", {
                          count: columns.length - maxColumns,
                        })}
                </span>
                <p className="editorial-prose text-neutral-300 text-label-g leading-relaxed">
                  {isGamified
                    ? t("storedInBackpackDesc", { max: maxColumns })
                    : t("storedInBackpackDescProductivity", {
                        max: maxColumns,
                      })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenUpgrade}
              className={cn(
                isReadOnly ? APP_ACTION_VIP : APP_ACTION_PRIMARY,
                "w-full justify-center py-2",
              )}
            >
              <Crown size={13} className="shrink-0" aria-hidden="true" />
              <span>{t("showAllWithPremium")}</span>
            </button>
          </div>
        ) : (
          <div className="app-card rounded-xl p-3 flex items-start gap-2.5">
            <Compass
              size={15}
              aria-hidden="true"
              className="text-neutral-300 shrink-0 mt-0.5"
            />
            <div className="flex flex-col gap-0.5 text-neutral-300">
              <span className="text-xs font-bold text-neutral-50">
                {isPremium ? t("premiumBenefitTitle") : t("routineBoardTitle")}
              </span>
              <p className="editorial-prose text-neutral-400 text-label-g leading-relaxed">
                {isPremium ? t("premiumBenefitDesc") : t("freeBenefitDesc")}
              </p>
            </div>
          </div>
        )}
      </footer>
    </SlideOverDrawer>
  );
}
