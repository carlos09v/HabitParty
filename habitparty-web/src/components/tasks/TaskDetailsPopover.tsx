"use client";

import {
  ChevronsUp,
  Crown,
  History,
  Loader2,
  Lock,
  Repeat,
  RotateCcw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { createPortal } from "react-dom";
import {
  TaskActionControl,
  TaskTagSelector,
  WeekDaysIndicator,
} from "@/components/tasks/shared";
import { DynamicRichTextDescriptionEditor as RichTextDescriptionEditor } from "@/components/tasks/shared/DynamicRichTextDescriptionEditor";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { DescriptionCharCounter } from "@/components/ui/DescriptionCharCounter";
import { MAX_TASK_TAGS, TASK_TITLE_MAX_LENGTH } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useTaskDetailsPopover } from "@/hooks/useTaskDetailsPopover";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import type { TaskDetailsPopoverProps } from "@/types/task-ui";
import { cn, formatCoins } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { formatSuggestedTierLabel } from "@/utils/taskEffortToast";
import {
  TaskDetailsChecklist,
  TaskDetailsFocusSection,
  TaskDetailsFooter,
  TaskDetailsHeader,
} from "./task-details";

export function TaskDetailsPopover({
  isOpen,
  onClose,
  task,
  columnTitle,
  workspaceName,
  columns = [],
  onMoveToColumn,
  availableTags = [],
  anchorRect,
  onTaskUpdate,
  onDelete,
  onToggleComplete,
  onReopenTodo,
  isReopeningTodo: propIsReopeningTodo = false,
  onHabitChange,
  onEdit,
  onDuplicate,
  isDuplicating = false,
  isReadOnly = false,
  isColumnExcludedFromFocus = false,
  linkedFocusActivity,
  onOpenFocusHistory,
}: TaskDetailsPopoverProps) {
  const t = useTranslations("tasks.detailsPopover");
  const tHeader = useTranslations("tasks.detailsPopover.header");
  const tOptions = useTranslations("tasks.options");
  const tDailyUnits = useTranslations("tasks.taskModal.dailyFields.units");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const {
    mounted,
    popoverRef,
    titleInputRef,
    isMobileScreen,
    popoverPosition,
    completed,
    title,
    setTitle,
    description,
    descriptionSyncRevision,
    setDescription,
    descriptionFlushRef,
    descriptionSaveStatus,
    handleRetryDescriptionSave,
    canCompleteYesterday,
    isCompletingYesterday,
    handleCompleteYesterday,
    activeEffortSuggestion,
    isUpgradingEffort,
    handleUpgradeEffort,
    canReopenTodo,
    hasIncrementalClaimBaseline,
    isReopeningTodo,
    handleReopenTodo,
    dueDate,
    dueTime,
    startTime,
    dueEndTime,
    isAllDay,
    priority,
    tags,
    isAddingTag,
    setIsAddingTag,
    newTagText,
    setNewTagText,
    cancelAddTag,
    checklist,
    isAddingItem,
    setIsAddingItem,
    newItemText,
    setNewItemText,
    cancelAddItem,
    isHabit,
    isDaily,
    isTodo,
    handleCloseWithSave,
    handleToggleTask,
    handleHabitDelta,
    handleTitleBlur,
    handleTitleKeyDown,
    handleDescriptionBlur,
    handleDateChange,
    handleEventScheduleChange,
    handlePrioritySelect,
    handleMoveToColumn,
    handleAddTag,
    handleRemoveTag,
    handleUpdateTag,
    handleAddCheckItem,
    handleToggleCheckItem,
    handleUpdateCheckItem,
    handleDeleteCheckItem,
    handleDeleteTask,
    handleDuplicateTask,
    handleOpenFullModal,
    handleOpenFocusHistory,
  } = useTaskDetailsPopover({
    isOpen,
    onClose,
    task,
    anchorRect,
    onTaskUpdate,
    onDelete,
    onToggleComplete,
    onReopenTodo,
    isReopeningTodo: propIsReopeningTodo,
    onHabitChange,
    onEdit,
    onDuplicate,
    onMoveToColumn,
    isReadOnly,
    onOpenFocusHistory,
  });

  const dailyRecurrenceSummary = useMemo(() => {
    if (!isDaily || !task) return null;
    const repeatType = (task.repeatType || "DAILY") as
      | "DAILY"
      | "WEEKLY"
      | "MONTHLY"
      | "YEARLY";
    const repeatEvery = Math.max(1, task.repeatEvery ?? 1);
    if (repeatEvery > 1) {
      return tHeader("repeatEvery", {
        count: repeatEvery,
        unit: tDailyUnits(repeatType),
      });
    }
    return tOptions(`repeats.${repeatType}`);
  }, [isDaily, task, tHeader, tDailyUnits, tOptions]);

  const liveTaskForFooter = useMemo(() => {
    if (!task) return undefined;
    return {
      ...task,
      completed,
      dueDate: dueDate || undefined,
      checklist,
    };
  }, [task, completed, dueDate, checklist]);

  if (!isOpen || !mounted || !task) return null;

  return createPortal(
    <>
      {/* Backdrop para mobile (< sm) — fechamento já gerenciado por useClickOutside (evita duplo disparo) */}
      <div
        className="fixed inset-0 bg-neutral-950/80 z-[119] sm:hidden animate-in fade-in duration-200"
        aria-hidden="true"
      />

      <div
        ref={popoverRef}
        tabIndex={-1}
        style={
          isMobileScreen
            ? undefined
            : {
                top: `${popoverPosition.top}px`,
                left: `${popoverPosition.left}px`,
              }
        }
        className={cn(
          "fixed z-[120] select-none flex flex-col gap-3 shadow-2xl focus:outline-hidden",
          // Mobile (< sm): Bottom Sheet fixado na base com scroll único interno
          "max-sm:inset-x-0 max-sm:bottom-0 max-sm:w-full max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:border-t max-sm:border-x-0 max-sm:border-b-0 max-sm:border-neutral-700/75 dark:max-sm:border-white/14 max-sm:bg-popover max-sm:p-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:max-h-[85dvh] max-sm:overflow-hidden max-sm:overscroll-contain max-sm:animate-in max-sm:slide-in-from-bottom max-sm:duration-200",
          // Desktop (sm+): Popover flutuante ancorado ao card
          "sm:w-[410px] sm:max-w-[calc(100vw-24px)] sm:max-h-[calc(100dvh-24px)] sm:rounded-2xl sm:border sm:border-neutral-700/75 dark:sm:border-white/14 sm:bg-popover sm:p-4 sm:animate-in sm:zoom-in-95 sm:duration-150",
        )}
        role="dialog"
        aria-modal={isMobileScreen ? true : undefined}
        aria-label={t("dialogAria")}
      >
        {/* Pílula visual de puxar para mobile */}
        <div className="sm:hidden w-12 h-1.5 rounded-full bg-neutral-500/50 dark:bg-white/25 mx-auto -mt-1 mb-1 shrink-0" />

        {/* 1. TOPO: Coluna (com troca rápida) + Tipo / Prazo + Hora + Prioridade + Editar + Fechar */}
        <TaskDetailsHeader
          task={task}
          columnTitle={columnTitle}
          workspaceName={workspaceName}
          columns={columns}
          completed={completed}
          isHabit={isHabit}
          isDaily={isDaily}
          isTodo={isTodo}
          dueDate={dueDate}
          dueTime={dueTime}
          startTime={startTime}
          dueEndTime={dueEndTime}
          isAllDay={isAllDay}
          priority={priority}
          isReadOnly={isReadOnly}
          onDateChange={handleDateChange}
          onEventScheduleChange={handleEventScheduleChange}
          onPrioritySelect={handlePrioritySelect}
          onMoveToColumn={onMoveToColumn ? handleMoveToColumn : undefined}
          onEdit={isReadOnly ? undefined : handleOpenFullModal}
          onClose={handleCloseWithSave}
        />

        {isReadOnly && (
          <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 dark:bg-gold/10 border border-amber-500/35 dark:border-gold/30 text-label-g text-amber-800 dark:text-gold">
            <span className="flex items-center gap-1.5 min-w-0 font-semibold">
              <Lock size={12} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{t("readOnlyNotice")}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                openUpgradeModal();
              }}
              className="inline-flex items-center gap-1 min-h-6 px-2 py-0.5 pointer-coarse:min-h-9 rounded-md border border-amber-500/45 dark:border-gold/45 bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold font-bold hover:bg-amber-500/25 dark:hover:bg-gold/25 transition-colors shrink-0 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Crown size={11} aria-hidden="true" />
              <span>{t("readOnlyUpgradeCta")}</span>
            </button>
          </div>
        )}

        {/* 2. ÁREA CENTRAL ROLÁVEL COM CABEÇALHO E RODAPÉ FIXOS */}
        <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 sm:max-h-[min(600px,calc(100dvh-140px))]">
          {/* HERO: AÇÃO + TÍTULO EDITÁVEL + TAGS */}
          <div className="shrink-0 flex flex-col gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <TaskActionControl
                task={task}
                isHabit={isHabit}
                isDaily={isDaily}
                completed={completed}
                disabled={isReadOnly}
                onToggle={handleToggleTask}
                onDelta={handleHabitDelta}
              />

              <input
                ref={titleInputRef}
                type="text"
                aria-label={t("titleInputAria")}
                value={title}
                disabled={isReadOnly}
                maxLength={TASK_TITLE_MAX_LENGTH}
                onChange={(e) =>
                  setTitle(e.target.value.slice(0, TASK_TITLE_MAX_LENGTH))
                }
                onBlur={handleTitleBlur}
                onKeyDown={handleTitleKeyDown}
                placeholder={t("titlePlaceholder")}
                className={cn(
                  "flex-1 min-w-0 select-text bg-transparent border-b border-transparent px-1 py-0.5 outline-hidden transition-colors",
                  !isReadOnly &&
                    "hover:border-neutral-600/80 dark:hover:border-white/15 focus:border-focus-ring",
                  isReadOnly && "cursor-default",
                  "text-base font-bold text-neutral-50 placeholder:text-neutral-400",
                  completed && !isHabit && "line-through text-neutral-400",
                )}
              />
              {!isReadOnly && (
                <DescriptionCharCounter
                  length={title.length}
                  max={TASK_TITLE_MAX_LENGTH}
                  className="shrink-0 self-center"
                />
              )}
            </div>

            {/* TAGS */}
            <TaskTagSelector
              variant="popover"
              disabled={isReadOnly}
              selectedTags={tags}
              availableTags={availableTags}
              isOpen={isAddingTag}
              onOpenChange={(open) =>
                open && !isReadOnly ? setIsAddingTag(true) : cancelAddTag()
              }
              inputValue={newTagText}
              onInputValueChange={setNewTagText}
              onAddTag={handleAddTag}
              onRemoveTag={handleRemoveTag}
              onUpdateTag={handleUpdateTag}
              maxTags={MAX_TASK_TAGS}
            />
          </div>

          {/* DIÁRIA: FAIXA COMPACTA DE LEITURA (RECORRÊNCIA + HISTÓRICO SEMANAL) */}
          {isDaily && dailyRecurrenceSummary && (
            <div className="shrink-0 flex items-center justify-between gap-2 flex-wrap px-2.5 py-1.5 rounded-xl border border-neutral-700/60 dark:border-white/8 bg-surface/50 dark:bg-white/[0.025]">
              <span className="inline-flex items-center gap-1.5 text-tiny font-semibold text-neutral-300">
                <Repeat
                  size={11}
                  className="text-magenta dark:text-fuchsia-300 shrink-0"
                  aria-hidden="true"
                />
                <span>{dailyRecurrenceSummary}</span>
              </span>
              <WeekDaysIndicator
                task={task}
                completed={completed}
                variant="row"
                isCompact
              />
            </div>
          )}

          {/* ELEVAÇÃO DE ESFORÇO POR FOCO (fallback permanente do toast inteligente) */}
          {activeEffortSuggestion && (
            <div
              className={cn(
                "shrink-0 flex flex-col gap-2 px-2.5 py-2 rounded-xl border",
                isGamified
                  ? "border-amber-500/40 dark:border-gold/35 bg-amber-500/[0.08] dark:bg-gold/[0.08]"
                  : "border-info/35 bg-info/10",
              )}
            >
              <div className="flex items-start gap-2 min-w-0">
                <ChevronsUp
                  size={15}
                  aria-hidden="true"
                  className={cn(
                    "shrink-0 mt-0.5",
                    isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                  )}
                />
                <div className="flex flex-col min-w-0">
                  <span
                    className={cn(
                      "text-xs font-bold leading-tight",
                      isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                    )}
                  >
                    {t(
                      isDaily
                        ? "effortUpgrade.titleDaily"
                        : "effortUpgrade.titleTodo",
                      {
                        time: formatFocusMinutes(
                          activeEffortSuggestion.focusedMinutes,
                        ),
                      },
                    )}
                  </span>
                  <span className="text-tiny text-neutral-300 leading-snug mt-0.5">
                    {t(
                      isDaily
                        ? "effortUpgrade.descriptionDaily"
                        : isGamified
                          ? "effortUpgrade.descriptionTodo"
                          : "effortUpgrade.descriptionTodoProductivity",
                      {
                        time: formatFocusMinutes(
                          activeEffortSuggestion.focusedMinutes,
                        ),
                        tier: formatSuggestedTierLabel(
                          activeEffortSuggestion.suggestedDifficulty,
                          activeEffortSuggestion.suggestedEffortUnits,
                          (diff) => tOptions(`difficulties.${diff}`),
                        ),
                        xp: activeEffortSuggestion.deltaXp,
                        coins: formatCoins(activeEffortSuggestion.deltaCoins, {
                          locale,
                        }),
                        xpUnit: isGamified
                          ? tMutations("xpLabel")
                          : tMutations("xpLabelProductivity"),
                        coinsUnit: isGamified
                          ? tMutations("goldLabel")
                          : tMutations("goldLabelProductivity"),
                      },
                    )}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpgradingEffort}
                aria-busy={isUpgradingEffort}
                onClick={() => void handleUpgradeEffort()}
                className="self-end inline-flex items-center justify-center gap-1.5 min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-dark text-on-primary text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {isUpgradingEffort && (
                  <Loader2
                    size={11}
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                )}
                <span>
                  {isUpgradingEffort
                    ? t("effortUpgrade.submitting")
                    : t("effortUpgrade.actionButton", {
                        xp: activeEffortSuggestion.deltaXp,
                        xpUnit: isGamified
                          ? tMutations("xpLabel")
                          : tMutations("xpLabelProductivity"),
                      })}
                </span>
              </button>
            </div>
          )}

          {/* REABRIR AFAZER CONCLUÍDO MANTENDO O JÁ PAGO (CENÁRIO B) */}
          {canReopenTodo && (
            <div className="app-card shrink-0 flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl">
              <div className="flex items-start gap-2 min-w-0">
                <RotateCcw
                  size={14}
                  aria-hidden="true"
                  className={cn(
                    "shrink-0 mt-0.5",
                    isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                  )}
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-neutral-100 leading-tight">
                    {t("reopenTodo.title")}
                  </span>
                  <span className="text-label-g text-neutral-400 leading-snug">
                    {isGamified
                      ? t("reopenTodo.description")
                      : t("reopenTodo.descriptionProductivity")}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isReopeningTodo}
                aria-busy={isReopeningTodo}
                onClick={() => void handleReopenTodo()}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "min-h-7 px-2.5 py-1 text-label-g shrink-0",
                )}
              >
                {isReopeningTodo && (
                  <Loader2
                    size={11}
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                )}
                <span>
                  {isReopeningTodo
                    ? t("reopenTodo.submitting")
                    : t("reopenTodo.actionButton")}
                </span>
              </button>
            </div>
          )}

          {/* AVISO DISCRETO PARA AFAZER REABERTO (PAGAMENTO INCREMENTAL) */}
          {hasIncrementalClaimBaseline && (
            <div className="app-card shrink-0 flex items-start gap-2 px-2.5 py-1.5 rounded-lg text-label-g text-neutral-300 leading-snug">
              <RotateCcw
                size={12}
                aria-hidden="true"
                className={cn(
                  "shrink-0 mt-0.5",
                  isGamified
                    ? "text-primary dark:text-primary-light"
                    : "text-info",
                )}
              />
              <span>
                {t(
                  isGamified
                    ? "reopenTodo.reopenedBanner"
                    : "reopenTodo.reopenedBannerProductivity",
                  {
                    xp: task.claimedXp ?? 0,
                    coins: formatCoins(task.claimedCoins ?? 0, { locale }),
                    xpUnit: isGamified
                      ? tMutations("xpLabel")
                      : tMutations("xpLabelProductivity"),
                    coinsUnit: isGamified
                      ? tMutations("goldLabel")
                      : tMutations("goldLabelProductivity"),
                  },
                )}
              </span>
            </div>
          )}

          {/* CHECK-IN RETROATIVO DE ONTEM (D-1) PARA DIÁRIAS NÃO-HARDCORE */}
          {canCompleteYesterday && (
            <div className="app-card shrink-0 flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border-amber-500/35 dark:border-gold/30">
              <div className="flex items-start gap-2 min-w-0">
                <History
                  size={14}
                  aria-hidden="true"
                  className="text-gold-ink dark:text-gold shrink-0 mt-0.5"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-gold-ink dark:text-gold leading-tight">
                    {t("yesterdayCheckIn.title")}
                  </span>
                  <span className="text-label-g text-neutral-300 leading-snug">
                    {isGamified
                      ? t("yesterdayCheckIn.description")
                      : t("yesterdayCheckIn.descriptionProductivity")}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isCompletingYesterday}
                onClick={handleCompleteYesterday}
                className="inline-flex items-center justify-center gap-1.5 min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-dark text-on-primary text-label-g font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {isCompletingYesterday && (
                  <Loader2
                    size={11}
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                )}
                <span>
                  {isCompletingYesterday
                    ? t("yesterdayCheckIn.submitting")
                    : t("yesterdayCheckIn.actionButton")}
                </span>
              </button>
            </div>
          )}

          {/* DESCRIÇÃO WYSIWYG COM TIPTAP (AUTO-SAVE SILENCIOSO + FLUSH NO BLUR/CLOSE) */}
          <RichTextDescriptionEditor
            variant="popover"
            disabled={isReadOnly}
            value={description}
            syncRevision={descriptionSyncRevision}
            onChange={setDescription}
            flushRef={descriptionFlushRef}
            onBlur={handleDescriptionBlur}
            placeholder={t("descriptionPlaceholder")}
            headerLabel={t("descriptionLabel")}
            saveStatus={descriptionSaveStatus}
            onRetrySave={handleRetryDescriptionSave}
          />

          {/* CHECKLIST / SUBTAREFAS */}
          {!isHabit && (
            <TaskDetailsChecklist
              checklist={checklist}
              disabled={isReadOnly}
              isAddingItem={isAddingItem}
              newItemText={newItemText}
              onNewItemTextChange={setNewItemText}
              onStartAddItem={() => {
                if (!isReadOnly) setIsAddingItem(true);
              }}
              onCancelAddItem={cancelAddItem}
              onAddItem={handleAddCheckItem}
              onToggleItem={handleToggleCheckItem}
              onUpdateItem={handleUpdateCheckItem}
              onDeleteItem={handleDeleteCheckItem}
            />
          )}

          {/* SESSÃO DE FOCO & HISTÓRICO DE ESFORÇO DA TAREFA */}
          {!isHabit && (
            <TaskDetailsFocusSection
              task={liveTaskForFooter ?? task}
              currentTitle={title}
              completed={completed}
              isReadOnly={isReadOnly}
              isColumnExcludedFromFocus={isColumnExcludedFromFocus}
              linkedFocusActivity={linkedFocusActivity}
              onOpenFocusHistory={
                onOpenFocusHistory ? handleOpenFocusHistory : undefined
              }
            />
          )}
        </div>

        {/* 3. RODAPÉ */}
        <TaskDetailsFooter
          task={liveTaskForFooter}
          isReadOnly={isReadOnly}
          onDeleteTask={handleDeleteTask}
          onDuplicateTask={
            onDuplicate && !isReadOnly ? handleDuplicateTask : undefined
          }
          isDuplicating={isDuplicating}
        />
      </div>
    </>,
    document.body,
  );
}
