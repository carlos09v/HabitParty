import { Timer } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ContextualBackButton } from "@/components/ui/ContextualBackButton";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import { useResolvedDailyFocusGoalMinutes } from "@/hooks/useDailyFocusGoalMinutes";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusContextMenu } from "@/hooks/useFocusContextMenu";
import { useFocusMutations } from "@/hooks/useFocusMutations";
import { useFocusMainTimerSlice } from "@/hooks/useFocusTimer";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusColumnOption,
  FocusRecordType,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn, removeBrowserQueryParam } from "@/utils";
import {
  calculateFocusWelcomeStats,
  type FocusWelcomeStatsInput,
} from "@/utils/catalogMetrics";
import { formatBackpackItemRemainingTime } from "@/utils/focusFormatters";
import { FocusActivitiesSection } from "./FocusActivitiesSection";
import { FocusBackpackSection } from "./FocusBackpackSection";
import { FocusHeroStage } from "./FocusHeroStage";

const FocusActivityModal = dynamic(
  () =>
    import("./modals/FocusActivityModal").then((mod) => mod.FocusActivityModal),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then(
      (mod) => mod.ConfirmationModal,
    ),
  { ssr: false },
);

const DeleteFocusActivityModal = dynamic(
  () =>
    import("./modals/DeleteFocusActivityModal").then(
      (mod) => mod.DeleteFocusActivityModal,
    ),
  { ssr: false },
);

function preloadFocusMainModalChunks() {
  void import("./modals/FocusActivityModal");
}

interface FocusMainProps {
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  focusableTasks?: FocusableTaskItem[];
  columnOptions?: FocusColumnOption[];
  dailyFocusGoalMinutes?: number | null;
  globalStats?: FocusWelcomeStatsInput["globalStats"];
  todayRewardableMinutes?: number;
  todayDurationByActivityId?: Record<string, number>;
  isPremium?: boolean;
  selectedActivityId?: string | null;
  selectedBackpackItemId?: string | null;
  onSelectActivity?: (activityId: string | null) => void;
  onToggleActivityFilter?: (activityId: string | null) => void;
  onSelectBackpackItem?: (item: InventoryItemResponseDTO | null) => void;
  onStartFocusActivity: (act: FocusActivity) => void;
  onStartFocusItem: (item: InventoryItemResponseDTO) => void;
  onStartFocusTask?: (task: { id: string; title: string }) => void;
  onSwitchLinkedTask?: (task: { id: string; title: string }) => void;
  onNavigateToMetrics?: () => void;
  onOpenManualRecord?: (params: {
    activityId?: string;
    itemId?: string;
  }) => void;
  initialCreateActivity?: boolean;
  initialLinkActivity?: boolean;
  initialFromSource?: string | null;
  onChangeMode?: (mode: FocusRecordType) => void;
  onActivityDeleted?: (activityId: string, deleteHistory: boolean) => void;
}

export const FocusMain = memo(function FocusMain({
  activities,
  backpackItems,
  focusableTasks = [],
  columnOptions = [],
  dailyFocusGoalMinutes,
  globalStats,
  todayRewardableMinutes,
  todayDurationByActivityId,
  isPremium = false,
  selectedActivityId,
  selectedBackpackItemId,
  onSelectActivity,
  onToggleActivityFilter,
  onSelectBackpackItem,
  onStartFocusActivity,
  onStartFocusItem,
  onStartFocusTask,
  onSwitchLinkedTask,
  onNavigateToMetrics,
  onOpenManualRecord,
  initialCreateActivity = false,
  initialLinkActivity = false,
  initialFromSource = null,
  onChangeMode,
  onActivityDeleted,
}: FocusMainProps) {
  const t = useTranslations("focus.main");
  const { isGamified } = useExperienceMode();
  const controls = useFocusMainTimerSlice();
  const resolvedDailyGoalMinutes = useResolvedDailyFocusGoalMinutes(
    dailyFocusGoalMinutes,
  );
  const fromSource = initialFromSource;
  useIdlePreload(preloadFocusMainModalChunks);

  const { isActive, isRunning: isTimerRunning, target } = controls;

  // Modais de Criação/Edição de Atividade e Upgrade VIP centralizado
  const [activityModalOpen, setActivityModalOpen] = useState(
    Boolean(initialCreateActivity),
  );
  const [editingActivity, setEditingActivity] = useState<FocusActivity | null>(
    null,
  );
  const [openTasksPickerRequestId, setOpenTasksPickerRequestId] = useState(0);
  const prevInitialCreateRef = useRef(initialCreateActivity);
  const handleOpenUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  const handleOpenCreateModal = useCallback(() => {
    setEditingActivity(null);
    setActivityModalOpen(true);
  }, []);

  useEffect(() => {
    const transitionedToTrue =
      !prevInitialCreateRef.current && initialCreateActivity;
    prevInitialCreateRef.current = initialCreateActivity;
    if (!initialCreateActivity) return;
    if (transitionedToTrue) {
      setEditingActivity(null);
      setActivityModalOpen(true);
    }
    removeBrowserQueryParam("createActivity");
  }, [initialCreateActivity]);

  // Hook dedicado às mutações de atividades e itens da mochila
  const {
    returnModalItem,
    setReturnModalItem,
    isReturningToBackpack,
    handleConfirmReturnToBackpack,
    deleteModalActivity,
    setDeleteModalActivity,
    deleteActivityHistory,
    setDeleteActivityHistory,
    deleteActivityPartialReversal,
    isDeletingActivity,
    handleConfirmDeleteActivity,
    handleConsumeItem,
    consumingItemIds,
  } = useFocusMutations({
    activities,
    todayDurationByActivityId,
    selectedActivityId,
    activeTarget: target,
    onSelectActivity,
    onResetTarget: controls.resetTarget,
    onSelectActivityTarget: controls.selectActivityTarget,
    onActivityDeleted,
  });

  const handleEditActivityFromMenu = useCallback((act: FocusActivity) => {
    setEditingActivity(act);
    setActivityModalOpen(true);
  }, []);

  const handleAddManualRecordFromMenu = useCallback(
    (params: { activityId?: string; itemId?: string }) => {
      onOpenManualRecord?.(params);
    },
    [onOpenManualRecord],
  );

  const handleRequestReturnToBackpackFromMenu = useCallback(
    (item: InventoryItemResponseDTO) => {
      setReturnModalItem(item);
    },
    [setReturnModalItem],
  );

  const handleRequestDeleteActivityFromMenu = useCallback(
    (act: FocusActivity) => {
      setDeleteModalActivity(act);
    },
    [setDeleteModalActivity],
  );

  // Hook desacoplado de menu de contexto
  const { contextMenu, openActivityMenu, openItemMenu, closeMenu, menuItems } =
    useFocusContextMenu({
      onStartFocusActivity,
      onStartFocusItem,
      onEditActivity: handleEditActivityFromMenu,
      onAddManualRecord: handleAddManualRecordFromMenu,
      onConsumeItem: handleConsumeItem,
      onRequestReturnToBackpack: handleRequestReturnToBackpackFromMenu,
      onRequestDeleteActivity: handleRequestDeleteActivityFromMenu,
    });

  const locale = useLocale() as AppLocale;

  const focusWelcomeStats = useMemo(() => {
    const scrollToSection = (sectionId: string) => {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const stats = calculateFocusWelcomeStats({
      backpackItems,
      focusableTasks,
      locale,
      isGamified,
      dailyFocusGoalMinutes: resolvedDailyGoalMinutes,
      globalStats,
    });

    return stats.map((stat) => {
      if (stat.id === "goal_or_streak") {
        return {
          ...stat,
          onClick: () => {
            onNavigateToMetrics?.();
            if (
              typeof window !== "undefined" &&
              window.matchMedia("(min-width: 1280px)").matches
            ) {
              requestAnimationFrame(() => {
                const el = document.getElementById("focus-daily-goal-trigger");
                el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                el?.focus();
              });
            }
          },
        };
      }
      if (stat.id === "yield_or_pace") {
        return {
          ...stat,
          onClick: () => {
            onNavigateToMetrics?.();
          },
        };
      }
      if (stat.id === "stage_coupons") {
        return {
          ...stat,
          onClick: () => scrollToSection("focus-backpack-section"),
        };
      }
      if (stat.id === "tasks_for_focus") {
        return {
          ...stat,
          onClick: () => setOpenTasksPickerRequestId((prev) => prev + 1),
        };
      }
      return stat;
    });
  }, [
    backpackItems,
    focusableTasks,
    locale,
    isGamified,
    resolvedDailyGoalMinutes,
    globalStats,
    onNavigateToMetrics,
  ]);

  const backTarget =
    fromSource === "tasks"
      ? { href: "/tasks", label: t("back.tasks") }
      : fromSource === "dashboard"
        ? { href: "/dashboard", label: t("back.dashboard") }
        : fromSource === "inventory"
          ? {
              href: "/inventory",
              label: isGamified
                ? t("back.inventoryGamified")
                : t("back.inventoryProductivity"),
            }
          : null;

  return (
    <div className="relative flex-1 min-w-0 h-full flex flex-col overflow-hidden">
      {/* Área Rolável de Conteúdo */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable] custom-scrollbar flex flex-col p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4 pb-8">
        {backTarget && (
          <div className="flex items-center">
            <ContextualBackButton
              fallbackHref={backTarget.href}
              label={backTarget.label}
            />
          </div>
        )}

        <WelcomeCard storageKey="focus" stats={focusWelcomeStats} />

        {/* 2. Palco de Foco Heróico */}
        <FocusHeroStage
          activities={activities}
          backpackItems={backpackItems}
          focusableTasks={focusableTasks}
          todayRewardableMinutes={todayRewardableMinutes}
          initialIsPremium={isPremium}
          isPremium={isPremium}
          openTasksPickerRequestId={openTasksPickerRequestId}
          onSelectActivity={onSelectActivity}
          onSelectBackpackItem={onSelectBackpackItem}
          onStartFocusActivity={onStartFocusActivity}
          onStartFocusItem={onStartFocusItem}
          onStartFocusTask={onStartFocusTask}
          onSwitchLinkedTask={onSwitchLinkedTask}
          onConsumeBackpackItem={handleConsumeItem}
          onChangeMode={onChangeMode}
          onOpenUpgradeModal={handleOpenUpgradeModal}
          onCreateActivity={handleOpenCreateModal}
          initialLinkActivity={initialLinkActivity}
        />

        {/* 3. Seção de Atividades */}
        <FocusActivitiesSection
          activities={activities}
          columnOptions={columnOptions}
          todayDurationByActivityId={todayDurationByActivityId}
          isPremium={isPremium}
          activeTargetId={target?.id}
          isTimerActive={isActive}
          isTimerRunning={isTimerRunning}
          onToggleTimer={controls.toggleTimer}
          selectedActivityId={selectedActivityId}
          onSelectActivity={onSelectActivity}
          onToggleActivityFilter={onToggleActivityFilter}
          onStartFocus={onStartFocusActivity}
          onOpenCreateModal={handleOpenCreateModal}
          onOpenUpgradeModal={handleOpenUpgradeModal}
          onContextMenu={openActivityMenu}
        />

        {/* 4. Seção da Mochila */}
        <FocusBackpackSection
          items={backpackItems}
          activeTargetId={target?.id}
          selectedItemId={selectedBackpackItemId}
          onSelectItem={onSelectBackpackItem}
          isTimerActive={isActive}
          isTimerRunning={isTimerRunning}
          onToggleTimer={controls.toggleTimer}
          onStartFocus={onStartFocusItem}
          onContextMenu={openItemMenu}
          onConsume={handleConsumeItem}
          consumingItemIds={consumingItemIds}
        />
      </div>

      {/* 5. Context Menu Reutilizado */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeMenu}
        items={menuItems}
      />

      {/* 6. Modal de Atividade (Carregado sob demanda) */}
      {activityModalOpen && (
        <FocusActivityModal
          isOpen={activityModalOpen}
          onClose={() => setActivityModalOpen(false)}
          activityToEdit={editingActivity}
          allActivities={activities}
          columnOptions={columnOptions}
        />
      )}

      {/* 7. Modal de Devolver Item para a Mochila (Carregado sob demanda) */}
      {returnModalItem && (
        <ConfirmationModal
          isOpen={Boolean(returnModalItem)}
          onClose={() => setReturnModalItem(null)}
          onConfirm={handleConfirmReturnToBackpack}
          isLoading={isReturningToBackpack}
          title={
            isGamified
              ? t("returnModal.titleGamified")
              : t("returnModal.titleProductivity")
          }
          variant="warning"
          confirmText={
            isGamified
              ? t("returnModal.confirmGamified")
              : t("returnModal.confirmProductivity")
          }
          cancelText={t("returnModal.cancel")}
          description={
            <div className="flex flex-col gap-3">
              <p>
                {t.rich(
                  isGamified
                    ? "returnModal.questionGamified"
                    : "returnModal.questionProductivity",
                  {
                    name:
                      returnModalItem.rewardName ||
                      t("returnModal.fallbackName"),
                    strong: (chunks) => (
                      <strong className="text-neutral-100">{chunks}</strong>
                    ),
                  },
                )}
              </p>
              {returnModalItem.remainingSeconds !== undefined &&
                returnModalItem.remainingSeconds !== null && (
                  <div
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-label-g font-semibold tabular-nums w-fit",
                      isGamified
                        ? "bg-amber-500/12 border-amber-500/35 text-gold-ink dark:bg-gold/10 dark:border-gold/30 dark:text-gold"
                        : "bg-info/12 border-info/35 text-sky-700 dark:text-info",
                    )}
                  >
                    <Timer size={12} className="shrink-0" aria-hidden="true" />
                    <span>
                      {t("returnModal.remainingBalance", {
                        time: formatBackpackItemRemainingTime(
                          returnModalItem.remainingSeconds,
                          locale,
                        ),
                      })}
                    </span>
                  </div>
                )}
              <p className="text-xs text-amber-800 dark:text-amber-200/90 bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/20 p-2.5 rounded-lg leading-relaxed">
                {t.rich(
                  isGamified
                    ? "returnModal.warningGamified"
                    : "returnModal.warningProductivity",
                  {
                    strong: (chunks) => <strong>{chunks}</strong>,
                  },
                )}
              </p>
            </div>
          }
        />
      )}

      {/* 8. Modal de Excluir Atividade (Carregado sob demanda) */}
      {deleteModalActivity && (
        <DeleteFocusActivityModal
          activity={deleteModalActivity}
          isDeleting={isDeletingActivity}
          deleteHistory={deleteActivityHistory}
          onDeleteHistoryChange={setDeleteActivityHistory}
          onClose={() => setDeleteModalActivity(null)}
          onConfirm={handleConfirmDeleteActivity}
          serverPartialReversal={deleteActivityPartialReversal}
        />
      )}
    </div>
  );
});
