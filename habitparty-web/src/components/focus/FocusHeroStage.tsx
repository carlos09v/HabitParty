import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { FocusCouponQueueBar } from "@/components/focus/stage/FocusCouponQueueBar";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { MAX_FOCUS_ACTIVITIES_FREE } from "@/constants/focusRules";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusKeyboardShortcuts } from "@/hooks/useFocusKeyboardShortcuts";
import { useFocusTaskContinuity } from "@/hooks/useFocusTaskContinuity";
import { useFocusTimerControls } from "@/hooks/useFocusTimer";
import { useIdlePreload } from "@/hooks/useIdlePreload";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusRecordType,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn, removeBrowserQueryParam } from "@/utils";
import { formatDurationMinSec, isBreakPhase } from "@/utils/focusFormatters";
import { resolveFocusTargetIcon } from "@/utils/focusIcons";
import { FocusDailyYieldBadge } from "./stage/FocusDailyYieldBadge";
import { FocusDurationPresets } from "./stage/FocusDurationPresets";
import { FocusSessionCapBadge } from "./stage/FocusSessionCapBadge";
import { FocusSessionNotesField } from "./stage/FocusSessionNotesField";
import { FocusStageHeaderBar } from "./stage/FocusStageHeaderBar";
import { FocusStageTaskSlot } from "./stage/FocusStageTaskSlot";
import { FocusStageTimerCircle } from "./stage/FocusStageTimerCircle";
import { FocusTimerActionButtons } from "./stage/FocusTimerActionButtons";

const FocusZenModeModal = dynamic(
  () => import("./hero/FocusZenModeModal").then((mod) => mod.FocusZenModeModal),
  { ssr: false },
);

const FocusStageTargetSelectorModal = dynamic(
  () =>
    import("./stage/FocusStageTargetSelectorModal").then(
      (mod) => mod.FocusStageTargetSelectorModal,
    ),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then(
      (mod) => mod.ConfirmationModal,
    ),
  { ssr: false },
);

function preloadFocusHeroModalChunks() {
  void import("./hero/FocusZenModeModal");
  void import("./stage/FocusStageTargetSelectorModal");
  void import("@/utils/focusPip");
}

interface FocusHeroStageProps {
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  focusableTasks?: FocusableTaskItem[];
  todayRewardableMinutes?: number;
  initialIsPremium?: boolean;
  isPremium?: boolean;
  openTasksPickerRequestId?: number;
  onSelectActivity?: (activityId: string | null) => void;
  onSelectBackpackItem?: (item: InventoryItemResponseDTO | null) => void;
  onStartFocusActivity?: (act: FocusActivity) => void;
  onStartFocusItem?: (item: InventoryItemResponseDTO) => void;
  onStartFocusTask?: (task: { id: string; title: string }) => void;
  onSwitchLinkedTask?: (task: { id: string; title: string }) => void;
  onConsumeBackpackItem?: (item: InventoryItemResponseDTO) => void;
  onChangeMode?: (mode: FocusRecordType) => void;
  onOpenUpgradeModal?: () => void;
  onCreateActivity?: () => void;
  initialLinkActivity?: boolean;
}

export function FocusHeroStage({
  activities,
  backpackItems,
  focusableTasks = [],
  todayRewardableMinutes,
  initialIsPremium = false,
  isPremium: resolvedIsPremiumProp,
  openTasksPickerRequestId = 0,
  onSelectActivity,
  onSelectBackpackItem,
  onStartFocusActivity,
  onStartFocusItem,
  onStartFocusTask,
  onSwitchLinkedTask,
  onConsumeBackpackItem,
  onChangeMode: propOnChangeMode,
  onOpenUpgradeModal,
  onCreateActivity,
  initialLinkActivity = false,
}: FocusHeroStageProps) {
  const t = useTranslations("focus.hero");
  const { isGamified } = useExperienceMode();
  const controls = useFocusTimerControls();
  const fallbackIsPremium = useResolvedIsPremium(initialIsPremium);
  const isPremium = resolvedIsPremiumProp ?? fallbackIsPremium;
  const hasHandledInitialLinkRef = useRef(false);
  const prevOpenTasksPickerRef = useRef(openTasksPickerRequestId);
  useIdlePreload(preloadFocusHeroModalChunks);

  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
  const [targetModalInitialTab, setTargetModalInitialTab] = useState<
    "ACTIVITIES" | "TASKS" | "BACKPACK"
  >("ACTIVITIES");
  const [isLinkActivityOnlyModal, setIsLinkActivityOnlyModal] = useState(false);
  const [isLinkTaskOnlyModal, setIsLinkTaskOnlyModal] = useState(false);
  const [isZenModeOpen, setIsZenModeOpen] = useState(false);
  const [isZenDimmed, setIsZenDimmed] = useState(false);
  const [resetConfirmSeconds, setResetConfirmSeconds] = useState<number | null>(
    null,
  );

  const {
    isActive,
    isPaused,
    isRunning,
    mode,
    phase = "WORK",
    target,
    totalDurationSeconds,
    canComplete,
    isPartialPomo,
    isOvertime,
    isSavingSession = false,
    isCompletingLinkedTask = false,
    isSessionRewardCapped = false,
    nextBreakMinutes,
    toggleTimer,
    resetTimer,
    skipBreak,
    startBreak,
    startManualBreak,
    completeSession,
    changeDuration,
  } = controls;

  const handleChangeMode = propOnChangeMode ?? controls.changeMode;
  const isBreak = isBreakPhase(phase);
  const isInventoryItem = target?.type === "inventory";
  const TargetIcon = resolveFocusTargetIcon(target);
  const {
    linkedFocusableTask,
    suggestedTaskForSlot,
    continuityNextTask,
    clearContinuity,
  } = useFocusTaskContinuity({
    isInventoryItem,
    target,
    focusableTasks,
  });
  const showTaskSlot =
    !isInventoryItem && (Boolean(target) || Boolean(continuityNextTask));

  const targetActivityIndex =
    target?.type === "activity"
      ? activities.findIndex((a) => a.id === target.id)
      : -1;
  const isTargetLocked =
    !isPremium && targetActivityIndex >= MAX_FOCUS_ACTIVITIES_FREE;

  const handleRequestResetTimer = useCallback(() => {
    const elapsed = useFocusTimerStore.getState().elapsedSeconds;
    if (!isBreak && elapsed >= 60) {
      setResetConfirmSeconds(elapsed);
      return;
    }
    resetTimer();
  }, [isBreak, resetTimer]);

  const handleConfirmResetTimer = useCallback(() => {
    setResetConfirmSeconds(null);
    resetTimer();
  }, [resetTimer]);

  const handleOpenTargetModal = useCallback(() => {
    setIsLinkActivityOnlyModal(false);
    setIsLinkTaskOnlyModal(false);
    setTargetModalInitialTab(
      target?.type === "task"
        ? "TASKS"
        : target?.type === "inventory"
          ? "BACKPACK"
          : "ACTIVITIES",
    );
    setIsTargetModalOpen(true);
  }, [target?.type]);

  const handleOpenZenMode = useCallback(() => {
    setIsZenModeOpen(true);
  }, []);

  const handleCloseZenMode = useCallback(() => {
    setIsZenModeOpen(false);
  }, []);

  const handleSelectActivity = useCallback(
    (act: FocusActivity) => {
      clearContinuity();
      if (onStartFocusActivity) {
        onStartFocusActivity(act);
      } else {
        onSelectActivity?.(act.id);
        controls.startFocusActivity(act);
      }
    },
    [
      clearContinuity,
      onSelectActivity,
      onStartFocusActivity,
      controls.startFocusActivity,
    ],
  );

  const handleLinkActivityToTask = useCallback(
    (act: FocusActivity) => {
      controls.linkActivityToTask(act);
      onSelectActivity?.(act.id);
    },
    [controls.linkActivityToTask, onSelectActivity],
  );

  const handleOpenLinkActivityModal = useCallback(() => {
    setIsLinkActivityOnlyModal(true);
    setIsLinkTaskOnlyModal(false);
    setTargetModalInitialTab("ACTIVITIES");
    setIsTargetModalOpen(true);
  }, []);

  const handleOpenLinkTaskModal = useCallback(() => {
    setIsLinkActivityOnlyModal(false);
    setIsLinkTaskOnlyModal(true);
    setTargetModalInitialTab("TASKS");
    setIsTargetModalOpen(true);
  }, []);

  useEffect(() => {
    if (prevOpenTasksPickerRef.current === openTasksPickerRequestId) return;
    prevOpenTasksPickerRef.current = openTasksPickerRequestId;
    if (openTasksPickerRequestId <= 0) return;
    setIsLinkActivityOnlyModal(false);
    setIsLinkTaskOnlyModal(false);
    setTargetModalInitialTab("TASKS");
    setIsTargetModalOpen(true);
  }, [openTasksPickerRequestId]);

  useEffect(() => {
    if (!initialLinkActivity || hasHandledInitialLinkRef.current) return;
    hasHandledInitialLinkRef.current = true;
    const currentTargetType =
      useFocusTimerStore.getState().target?.type ?? target?.type;
    if (currentTargetType === "task") {
      handleOpenLinkActivityModal();
    }
    removeBrowserQueryParam("linkActivity");
  }, [initialLinkActivity, target?.type, handleOpenLinkActivityModal]);

  const handleSelectBackpackItem = useCallback(
    (item: InventoryItemResponseDTO) => {
      if (onStartFocusItem) {
        onStartFocusItem(item);
      } else {
        onSelectActivity?.(null);
        controls.startFocusItem(item);
      }
    },
    [onSelectActivity, onStartFocusItem, controls.startFocusItem],
  );

  const isTimerIdle = !isActive && !controls.hasElapsedSeconds;

  const handlePickActivityFromModal = useCallback(
    (act: FocusActivity) => {
      clearContinuity();
      if (isTimerIdle) {
        if (onSelectActivity) {
          onSelectActivity(act.id);
        } else {
          controls.selectActivityTarget(act);
        }
        return;
      }
      handleSelectActivity(act);
    },
    [
      clearContinuity,
      isTimerIdle,
      onSelectActivity,
      controls.selectActivityTarget,
      handleSelectActivity,
    ],
  );

  const handlePickBackpackItemFromModal = useCallback(
    (item: InventoryItemResponseDTO) => {
      if (isTimerIdle) {
        if (onSelectBackpackItem) {
          onSelectBackpackItem(item);
        } else {
          onSelectActivity?.(null);
          controls.selectItemTarget(item);
        }
        return;
      }
      handleSelectBackpackItem(item);
    },
    [
      isTimerIdle,
      onSelectBackpackItem,
      onSelectActivity,
      controls.selectItemTarget,
      handleSelectBackpackItem,
    ],
  );

  const handleSelectTask = useCallback(
    (task: { id: string; title: string }) => {
      clearContinuity();
      if (onStartFocusTask) {
        onStartFocusTask(task);
      } else {
        controls.selectTaskTarget(task);
      }
    },
    [clearContinuity, onStartFocusTask, controls.selectTaskTarget],
  );

  const handleSwitchLinkedTaskFromModal = useCallback(
    (task: { id: string; title: string }) => {
      clearContinuity();
      if (onSwitchLinkedTask) {
        onSwitchLinkedTask(task);
      } else if (target?.type === "activity") {
        controls.selectTaskTarget(task);
      } else {
        handleSelectTask(task);
      }
    },
    [
      clearContinuity,
      onSwitchLinkedTask,
      target?.type,
      controls.selectTaskTarget,
      handleSelectTask,
    ],
  );

  const handleQuickSelectTask = useCallback(
    (task: { id: string; title: string }) => {
      clearContinuity();
      if (target?.type === "activity") {
        controls.selectTaskTarget(task);
        return;
      }
      handleSelectTask(task);
    },
    [
      clearContinuity,
      target?.type,
      controls.selectTaskTarget,
      handleSelectTask,
    ],
  );

  const handleUnlinkTask = useCallback(() => {
    clearContinuity();
    controls.unlinkTaskFromTarget();
  }, [clearContinuity, controls.unlinkTaskFromTarget]);

  const handleToggleTimer = useCallback(() => {
    if (isTargetLocked && !isRunning) {
      onOpenUpgradeModal?.();
      return;
    }
    if (!target && !isActive) {
      if (activities.length > 0) {
        handleSelectActivity(activities[0]);
        return;
      }
      setIsTargetModalOpen(true);
      return;
    }
    toggleTimer();
  }, [
    isTargetLocked,
    isRunning,
    onOpenUpgradeModal,
    target,
    isActive,
    activities,
    handleSelectActivity,
    toggleTimer,
  ]);

  const handleComplete = useCallback(async () => {
    if (!target) {
      setIsTargetModalOpen(true);
      return;
    }
    await completeSession();
  }, [target, completeSession]);

  const handleStartBreak = useCallback(async () => {
    if (!target) {
      setIsTargetModalOpen(true);
      return;
    }
    await startBreak();
  }, [target, startBreak]);

  const handleStartManualBreak = useCallback(async () => {
    await startManualBreak();
  }, [startManualBreak]);

  // Atalhos globais do palco (desligados enquanto Modo Zen gerencia os seus próprios)
  useFocusKeyboardShortcuts({
    enabled: !isZenModeOpen,
    onToggleTimer: handleToggleTimer,
    onToggleZenMode: handleOpenZenMode,
  });

  return (
    <>
      <section
        aria-label={t("sectionAria")}
        className={cn(
          "app-card relative w-full shrink-0 min-h-fit rounded-2xl transition-colors duration-200 select-none z-20 p-4 sm:p-5",
          isBreak
            ? "border-emerald-500/45 bg-emerald-500/5 dark:bg-emerald-500/6 colorful:bg-emerald-500/10 colorful:shadow-md"
            : isOvertime
              ? "border-cyan-500/50 dark:border-cyan-400/50 bg-cyan-500/4 dark:bg-cyan-500/6 colorful:bg-cyan-500/10 colorful:shadow-md"
              : isRunning
                ? isGamified
                  ? "border-amber-500/60 dark:border-gold/55 bg-amber-500/4 dark:bg-gold/4 colorful:bg-amber-500/8 colorful:dark:bg-gold/9 colorful:shadow-md"
                  : "border-sky-600/55 dark:border-info/55 bg-sky-500/4 dark:bg-info/5 colorful:bg-sky-500/9 colorful:dark:bg-info/10 colorful:shadow-md"
                : undefined,
        )}
      >
        {/* 1. Header do Palco: Alvo Ativo + Switcher + Áudio Unificado + Configs + PiP + Zen */}
        <FocusStageHeaderBar
          target={target}
          TargetIcon={TargetIcon}
          phase={phase}
          mode={mode}
          totalDurationSeconds={totalDurationSeconds}
          isBreak={isBreak}
          isOvertime={isOvertime}
          isRunning={isRunning}
          isActive={isActive}
          isInventoryItem={isInventoryItem}
          isTargetLocked={isTargetLocked}
          initialIsPremium={isPremium}
          hideAudioControls={isZenModeOpen}
          onOpenTargetModal={handleOpenTargetModal}
          onChangeMode={handleChangeMode}
          onOpenZenMode={handleOpenZenMode}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />

        {/* 2. Corpo do Palco: Círculo Protagonista + Controles */}
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-8 my-1 sm:my-2">
          <div className="shrink-0 flex flex-col items-center justify-center gap-1.5">
            {/* Evita manter um 2º anel SVG 1Hz renderizando por baixo do Modo Zen em tela cheia */}
            {isZenModeOpen ? (
              <div
                aria-hidden="true"
                className="w-48 h-48 sm:w-52 sm:h-52 shrink-0"
              />
            ) : (
              <FocusStageTimerCircle size="md" onToggle={handleToggleTimer} />
            )}
            <FocusSessionCapBadge visible={isSessionRewardCapped} size="sm" />
            {typeof todayRewardableMinutes === "number" && !isInventoryItem && (
              <FocusDailyYieldBadge
                todayRewardableMinutes={todayRewardableMinutes}
              />
            )}
          </div>

          <div className="flex flex-col items-stretch justify-center gap-2.5 flex-1 min-w-0 w-full max-w-md lg:max-w-xl">
            <FocusTimerActionButtons
              variant="stage"
              isActive={isActive}
              isPaused={isPaused}
              isRunning={isRunning}
              isBreak={isBreak}
              isOvertime={isOvertime}
              canComplete={canComplete}
              isPartialPomo={isPartialPomo}
              isSavingSession={isSavingSession}
              isTargetLocked={isTargetLocked}
              canStartManualBreak={
                !isBreak && !isInventoryItem && !isRunning && !isTargetLocked
              }
              nextBreakMinutes={nextBreakMinutes}
              onToggleTimer={handleToggleTimer}
              onStartBreak={handleStartBreak}
              onStartManualBreak={handleStartManualBreak}
              onComplete={handleComplete}
              onSkipBreak={skipBreak}
              onResetTimer={handleRequestResetTimer}
              onOpenUpgradeModal={onOpenUpgradeModal}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 items-center w-full">
              {showTaskSlot && (
                <FocusStageTaskSlot
                  target={target}
                  linkedTask={linkedFocusableTask}
                  suggestedTask={suggestedTaskForSlot}
                  continuityNextTask={continuityNextTask}
                  isSessionIdle={!isActive && !controls.hasElapsedSeconds}
                  isCompletingLinkedTask={isCompletingLinkedTask}
                  onOpenLinkTask={handleOpenLinkTaskModal}
                  onOpenLinkActivity={handleOpenLinkActivityModal}
                  onQuickSelectTask={handleQuickSelectTask}
                  onDismissContinuity={clearContinuity}
                  onCompleteLinkedTask={controls.completeLinkedTask}
                  onUnlinkTask={handleUnlinkTask}
                />
              )}

              {isInventoryItem && (
                <FocusCouponQueueBar
                  targetId={target?.id}
                  targetName={target?.name}
                  backpackItems={backpackItems}
                />
              )}

              <div
                className={
                  !showTaskSlot || isInventoryItem ? "lg:col-span-2" : undefined
                }
              >
                <FocusSessionNotesField variant="stage" />
              </div>
            </div>

            {mode === "POMO" && !isInventoryItem && !isActive && (
              <div className="w-full flex items-center justify-center sm:justify-start pt-0.5">
                <FocusDurationPresets
                  totalDurationSeconds={totalDurationSeconds}
                  onChangeDuration={changeDuration}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Modo Zen (Carregado sob demanda) */}
      {isZenModeOpen && (
        <FocusZenModeModal
          isOpen={isZenModeOpen}
          onClose={handleCloseZenMode}
          todayRewardableMinutes={todayRewardableMinutes}
          isTargetLocked={isTargetLocked}
          initialIsPremium={isPremium}
          continuityNextTask={continuityNextTask}
          onQuickSelectTask={handleQuickSelectTask}
          onDismissContinuity={clearContinuity}
          onToggleTimer={handleToggleTimer}
          onResetTimer={handleRequestResetTimer}
          onStartBreak={handleStartBreak}
          onComplete={handleComplete}
          onOpenUpgradeModal={onOpenUpgradeModal}
          onDimmedChange={setIsZenDimmed}
        />
      )}

      {/* Modal para Trocar ou Selecionar Alvo */}
      {isTargetModalOpen && (
        <FocusStageTargetSelectorModal
          isOpen={isTargetModalOpen}
          onClose={() => {
            setIsTargetModalOpen(false);
            setIsLinkActivityOnlyModal(false);
            setIsLinkTaskOnlyModal(false);
          }}
          activities={activities}
          backpackItems={backpackItems}
          focusableTasks={focusableTasks}
          currentTargetId={target?.id}
          currentTarget={target}
          initialTab={targetModalInitialTab}
          initialIsPremium={isPremium}
          isPremium={isPremium}
          isTimerIdle={isTimerIdle}
          onlyActivities={isLinkActivityOnlyModal}
          onlyTasks={isLinkTaskOnlyModal}
          onSelectActivity={handlePickActivityFromModal}
          onLinkActivityToTask={handleLinkActivityToTask}
          onSelectBackpackItem={handlePickBackpackItemFromModal}
          onConsumeBackpackItem={onConsumeBackpackItem}
          onSelectTask={
            isLinkTaskOnlyModal
              ? handleSwitchLinkedTaskFromModal
              : handleSelectTask
          }
          onUnlinkTask={handleUnlinkTask}
          onOpenUpgradeModal={onOpenUpgradeModal}
          onCreateActivity={onCreateActivity}
        />
      )}

      {resetConfirmSeconds !== null && (
        <ConfirmationModal
          isOpen={resetConfirmSeconds !== null}
          onClose={() => setResetConfirmSeconds(null)}
          onConfirm={handleConfirmResetTimer}
          variant="warning"
          containerClassName={
            isZenModeOpen && isZenDimmed ? "zen-dimmed-dark" : undefined
          }
          title={t("resetConfirm.title")}
          description={t("resetConfirm.description", {
            elapsed: formatDurationMinSec(resetConfirmSeconds),
          })}
          confirmText={t("resetConfirm.confirm")}
          cancelText={t("resetConfirm.cancel")}
        />
      )}
    </>
  );
}
