"use client";

import {
  CheckCircle2,
  ChevronUp,
  FileText,
  ListTodo,
  Loader2,
  Minimize2,
  Moon,
  PictureInPicture2,
  Plus,
  Sun,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusKeyboardShortcuts } from "@/hooks/useFocusKeyboardShortcuts";
import { useFocusPipAction } from "@/hooks/useFocusPipAction";
import { useFocusTimerControls } from "@/hooks/useFocusTimer";
import { useIsClient } from "@/hooks/useIsClient";
import { useNativeModalDialog } from "@/hooks/useNativeModalDialog";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { FocusableTaskItem } from "@/types/focus";
import { cn } from "@/utils";
import { isBreakPhase, resolveLinkedTask } from "@/utils/focusFormatters";
import { resolveFocusTargetIcon } from "@/utils/focusIcons";
import { syncDocumentPipTheme } from "@/utils/focusPip";
import { FocusDailyYieldBadge } from "../stage/FocusDailyYieldBadge";
import { FocusSessionCapBadge } from "../stage/FocusSessionCapBadge";
import { FocusSessionNotesField } from "../stage/FocusSessionNotesField";
import { FocusStageAudioControls } from "../stage/FocusStageAudioControls";
import { FocusStageTimerCircle } from "../stage/FocusStageTimerCircle";
import { FocusTimerActionButtons } from "../stage/FocusTimerActionButtons";

interface FocusZenModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  todayRewardableMinutes?: number;
  isTargetLocked?: boolean;
  initialIsPremium?: boolean;
  continuityNextTask?: {
    task: FocusableTaskItem;
    completedTitle?: string;
  } | null;
  onQuickSelectTask?: (task: { id: string; title: string }) => void;
  onDismissContinuity?: () => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onStartBreak: () => void;
  onComplete: () => void;
  onOpenUpgradeModal?: () => void;
  onDimmedChange?: (dimmed: boolean) => void;
}

/**
 * Modo Zen em tela cheia para foco imersivo sem distrações.
 * Lê controles diretamente do timer store (eliminando 20+ props), usa `<dialog>` nativo
 * com `open:flex`, suporta recolher anotações e mantém contraste seguro em telas touch.
 */
export function FocusZenModeModal({
  isOpen,
  onClose,
  todayRewardableMinutes,
  isTargetLocked = false,
  initialIsPremium = false,
  continuityNextTask = null,
  onQuickSelectTask,
  onDismissContinuity,
  onToggleTimer,
  onResetTimer,
  onStartBreak,
  onComplete,
  onOpenUpgradeModal,
  onDimmedChange,
}: FocusZenModeModalProps) {
  const t = useTranslations("focus.zenMode");
  const tHero = useTranslations("focus.hero");
  const { isGamified } = useExperienceMode();
  const { isLight } = useThemeMode();
  const mounted = useIsClient();
  const { isPipOpen, isPipSupported, togglePip } = useFocusPipAction();
  const controls = useFocusTimerControls();
  const hasSessionNotes = useFocusTimerStore(
    (s) => s.sessionNotes.trim().length > 0,
  );

  const [isLightsOff, setIsLightsOff] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const {
    isActive,
    isPaused,
    isRunning,
    mode,
    phase = "WORK",
    target,
    canComplete,
    isPartialPomo,
    isOvertime,
    isSavingSession = false,
    isCompletingLinkedTask = false,
    isSessionRewardCapped = false,
    nextBreakMinutes,
    skipBreak,
    completeLinkedTask,
  } = controls;

  const isBreak = isBreakPhase(phase);
  const isInventoryTarget = target?.type === "inventory";
  const TargetIcon = resolveFocusTargetIcon(target);
  const { taskId: linkedTaskId, taskName: linkedTaskTitle } =
    resolveLinkedTask(target);

  const isDimmed = isLight && isLightsOff;

  useEffect(() => {
    const activeDimmed = isOpen && isDimmed;
    onDimmedChange?.(activeDimmed);
    syncDocumentPipTheme(undefined, activeDimmed);
    return () => {
      onDimmedChange?.(false);
      syncDocumentPipTheme(undefined, false);
    };
  }, [isOpen, isDimmed, onDimmedChange]);

  const { dialogRef, dialogEventHandlers } = useNativeModalDialog({
    isOpen: isOpen && mounted,
    onClose,
  });

  useFocusKeyboardShortcuts({
    enabled: isOpen && mounted,
    ownDialogRef: dialogRef,
    onToggleTimer,
    onToggleZenMode: onClose,
  });

  if (!isOpen || !mounted) return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={t("dialogAria")}
      onCancel={dialogEventHandlers.onCancel}
      onKeyDown={dialogEventHandlers.onKeyDown}
      className={cn(
        "hp-dialog-modal fixed inset-0 w-screen h-dvh open:flex flex-col justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-10 md:p-12 overflow-y-auto overscroll-contain custom-scrollbar select-none animate-in fade-in duration-200 transition-colors",
        isDimmed
          ? "zen-dimmed-dark bg-background"
          : "bg-surface dark:bg-background",
      )}
    >
      {/* Fundo Cósmico / Santuário discreto com cor do modo */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-1000",
          isBreak
            ? "bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-success-500,#10b981)_8%,transparent)_0%,transparent_68%)]"
            : isOvertime
              ? "bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-info)_8%,transparent)_0%,transparent_68%)]"
              : isGamified
                ? "bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-gold)_7%,transparent)_0%,transparent_68%)]"
                : "bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-info)_7%,transparent)_0%,transparent_68%)]",
        )}
      />

      {/* Top Bar Zen (opacidade 100% em touch/tablet, discreta mantendo contraste WCAG AA em ponteiro fino) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 w-full max-w-4xl mx-auto opacity-100 pointer-fine:opacity-90 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "size-9 sm:size-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors",
              isBreak
                ? "bg-emerald-500/12 border-emerald-500/40 text-success-300 dark:text-emerald-400"
                : isOvertime
                  ? "bg-cyan-500/12 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-300"
                  : isGamified
                    ? "bg-amber-500/12 border-amber-500/40 dark:border-gold/45 text-gold-ink dark:text-gold"
                    : "bg-sky-500/12 border-sky-600/40 dark:border-info/45 text-sky-700 dark:text-info",
            )}
          >
            <TargetIcon size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <h1 className="font-bold text-neutral-100 text-body-m truncate">
              {target?.name || t("defaultTitle")}
            </h1>
            <span className="text-tiny text-neutral-400 truncate">
              {isBreak
                ? t("restorativeBreak")
                : isInventoryTarget
                  ? isGamified
                    ? t("backpackCouponGamified")
                    : t("backpackCouponProductivity")
                  : mode === "POMO"
                    ? t("pomodoroCycle")
                    : t("stopwatch")}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 shrink-0 ml-auto">
          <span className="text-tiny text-neutral-400 hidden md:inline">
            {t.rich("pressEscHint", {
              kbd: (chunks) => (
                <kbd className="px-1.5 py-0.5 rounded bg-card dark:bg-white/6 border border-neutral-700/75 dark:border-white/15 font-mono text-neutral-300">
                  {chunks}
                </kbd>
              ),
            })}
          </span>

          {isLight && (
            <button
              type="button"
              onClick={() => setIsLightsOff((prev) => !prev)}
              aria-pressed={isLightsOff}
              aria-label={
                isLightsOff ? t("lightsOnButton") : t("lightsOffButton")
              }
              title={isLightsOff ? t("lightsOnTitle") : t("lightsOffTitle")}
              className={cn(
                APP_ACTION_SECONDARY,
                "px-2.5 sm:px-3 min-h-9 rounded-xl",
                isLightsOff &&
                  "bg-primary/12 border-primary/45 text-primary dark:text-primary-light hover:bg-primary/18 hover:border-primary/60",
              )}
            >
              {isLightsOff ? (
                <Sun size={15} aria-hidden="true" />
              ) : (
                <Moon size={15} aria-hidden="true" />
              )}
              <span className="hidden min-[380px]:inline">
                {isLightsOff ? t("lightsOnButton") : t("lightsOffButton")}
              </span>
            </button>
          )}

          {isPipSupported && (
            <button
              type="button"
              onClick={() => void togglePip()}
              aria-pressed={isPipOpen}
              aria-label={t("pipButton")}
              title={isPipOpen ? t("pipCloseTitle") : t("pipOpenTitle")}
              className={cn(
                APP_ACTION_SECONDARY,
                "px-2.5 sm:px-3 min-h-9 rounded-xl",
                isPipOpen &&
                  "bg-primary/12 border-primary/45 text-primary dark:text-primary-light hover:bg-primary/18 hover:border-primary/60",
              )}
            >
              <PictureInPicture2 size={15} aria-hidden="true" />
              <span className="hidden min-[380px]:inline">
                {t("pipButton")}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={cn(
              APP_ACTION_SECONDARY,
              "px-2.5 sm:px-3 min-h-9 rounded-xl",
            )}
            title={t("exitTitle")}
            aria-label={t("exitTitle")}
          >
            <Minimize2 size={15} aria-hidden="true" />
            <span>{t("exitButton")}</span>
          </button>
        </div>
      </div>

      {/* Centro Zen: Timer Gigante + Tarefa Vinculada + Controles */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto py-4 w-full">
        <FocusStageTimerCircle size="zen" onToggle={onToggleTimer} />

        {/* Pill da tarefa vinculada (Macro + Micro) no Modo Zen */}
        {linkedTaskId && linkedTaskTitle && (
          <div className="mt-4 flex items-center gap-2 max-w-md px-3 py-1.5 rounded-xl bg-card dark:bg-surface/85 border border-neutral-700/75 dark:border-white/12">
            <ListTodo
              size={13}
              aria-hidden="true"
              className={cn(
                "shrink-0",
                isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-sky-700 dark:text-info",
              )}
            />
            <span className="text-xs font-semibold text-neutral-100 truncate">
              {linkedTaskTitle}
            </span>
            <button
              type="button"
              disabled={isCompletingLinkedTask}
              aria-busy={isCompletingLinkedTask}
              onClick={() =>
                void completeLinkedTask(linkedTaskId, linkedTaskTitle)
              }
              className="inline-flex items-center gap-1 min-h-7 px-1.5 rounded-md text-xs font-semibold text-success-300 dark:text-emerald-300 hover:bg-emerald-500/12 hover:underline shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {isCompletingLinkedTask ? (
                <Loader2
                  size={12}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              ) : (
                <CheckCircle2 size={12} aria-hidden="true" />
              )}
              <span>{t("completeLinkedTaskButton")}</span>
            </button>
          </div>
        )}

        {/* Pill de continuidade pós-conclusão no Modo Zen */}
        {!linkedTaskId &&
          !isInventoryTarget &&
          continuityNextTask &&
          onQuickSelectTask && (
            <div className="mt-4 flex items-center gap-1.5 max-w-md pl-2.5 pr-1 py-1 rounded-xl bg-card dark:bg-surface/85 border border-emerald-500/35">
              <button
                type="button"
                onClick={() =>
                  onQuickSelectTask({
                    id: continuityNextTask.task.id,
                    title: continuityNextTask.task.title,
                  })
                }
                title={tHero("quickLinkSuggestionTooltip", {
                  title: continuityNextTask.task.title,
                })}
                className="flex-1 min-w-0 min-h-7 px-1 rounded-lg flex items-center gap-2 text-left text-xs hover:bg-emerald-500/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <CheckCircle2
                  size={13}
                  className="shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span className="truncate">
                  <span className="text-neutral-400 font-medium">
                    {tHero("nextSuggestedPrefix")}{" "}
                  </span>
                  <span className="text-neutral-100 font-semibold">
                    {continuityNextTask.task.title}
                  </span>
                </span>
                <span className="shrink-0 inline-flex items-center gap-0.5 text-tiny font-semibold text-primary dark:text-primary-light">
                  <span>{tHero("focusNextTask")}</span>
                  <Plus size={11} aria-hidden="true" />
                </span>
              </button>
              {onDismissContinuity && (
                <button
                  type="button"
                  onClick={onDismissContinuity}
                  title={tHero("dismissContinuity")}
                  aria-label={tHero("dismissContinuity")}
                  className="size-7 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-surface/80 dark:hover:bg-white/8 cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

        <FocusSessionCapBadge
          visible={isSessionRewardCapped}
          size="md"
          className="mt-4"
        />

        {typeof todayRewardableMinutes === "number" && !isInventoryTarget && (
          <FocusDailyYieldBadge
            todayRewardableMinutes={todayRewardableMinutes}
            size="md"
            className="mt-2"
          />
        )}

        <FocusTimerActionButtons
          variant="zen"
          isActive={isActive}
          isPaused={isPaused}
          isRunning={isRunning}
          isBreak={isBreak}
          isOvertime={isOvertime}
          canComplete={canComplete}
          isPartialPomo={isPartialPomo}
          isSavingSession={isSavingSession}
          isTargetLocked={isTargetLocked}
          nextBreakMinutes={nextBreakMinutes}
          onToggleTimer={onToggleTimer}
          onStartBreak={onStartBreak}
          onComplete={onComplete}
          onSkipBreak={skipBreak}
          onResetTimer={onResetTimer}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />
      </div>

      {/* Rodapé Zen: Notas Retráteis (expandir + recolher + indicador) + Áudio Unificado */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-3 w-full max-w-md mx-auto pt-4 opacity-100 pointer-fine:opacity-90 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300">
        {showNotes ? (
          <div className="w-full flex items-center gap-1.5">
            <FocusSessionNotesField variant="zen" className="flex-1 min-w-0" />
            <button
              type="button"
              onClick={() => setShowNotes(false)}
              title={t("hideNotesButton")}
              aria-label={t("hideNotesButton")}
              className="size-9 rounded-xl border border-neutral-700/75 dark:border-white/14 bg-card dark:bg-surface/80 text-neutral-400 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ChevronUp size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            aria-expanded={false}
            className={cn(
              APP_ACTION_SECONDARY,
              "min-h-8 pointer-coarse:min-h-9 px-3 py-1 rounded-full",
            )}
          >
            <FileText
              size={13}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
            <span>{t("toggleNotesButton")}</span>
            {hasSessionNotes && (
              <>
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-primary dark:bg-primary-light shrink-0"
                  title={t("hasNotesIndicatorAria")}
                />
                <span className="sr-only"> ({t("hasNotesIndicatorAria")})</span>
              </>
            )}
          </button>
        )}

        <FocusStageAudioControls
          initialIsPremium={initialIsPremium}
          restoreAmbientOnMount={false}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />
      </div>
    </dialog>,
    document.body,
  );
}
