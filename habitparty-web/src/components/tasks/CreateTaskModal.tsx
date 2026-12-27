"use client";

import {
  Calendar,
  Check,
  FileText,
  Loader2,
  Repeat,
  SlidersHorizontal,
  Target,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  DailyFields,
  HabitFields,
  HardcoreModeToggle,
  TaskBasicFields,
  TaskChecklistSection,
  TaskTypeTabs,
  TodoFields,
} from "@/components/tasks/task-form";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { RewardPreview } from "@/components/ui/reward/RewardPreview";
import { TASK_TYPE_META } from "@/constants/task";
import { useCreateTaskForm } from "@/hooks/useCreateTaskForm";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { CreateTaskModalProps } from "@/types/task-ui";
import { cn } from "@/utils";
import { getTodayDateString, isTaskHardcoreLocked } from "@/utils/date";
import { computeTaskRewardEstimate } from "@/utils/taskEffortPolicy";

export function CreateTaskModal({
  isOpen,
  onClose,
  columns,
  availableTags = [],
  defaultColumnId,
  defaultTaskType,
  initialTitle,
  initialValues,
  taskToEdit,
  onSuccess,
}: CreateTaskModalProps) {
  const t = useTranslations("tasks.taskModal");
  const tOptions = useTranslations("tasks.options.types");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const form = useCreateTaskForm({
    columns,
    defaultColumnId,
    defaultTaskType,
    initialTitle,
    initialValues,
    taskToEdit,
    onSuccess,
    onClose,
  });

  const isEditing = form.isEditing;
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const storeQuotaUsed = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaUsedToday,
  );
  const storeQuotaLimit = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaLimit,
  );
  const storeQuotaDateKey = useOptimisticDashboardStore(
    (s) => s.hardcoreBonusQuotaDateKey,
  );
  const todayIso = getTodayDateString(new Date(), userTimeZone);
  const effectiveQuotaUsedToday =
    storeQuotaDateKey === todayIso && typeof storeQuotaUsed === "number"
      ? storeQuotaUsed
      : taskToEdit?.hardcoreBonusQuotaUsedToday;
  const effectiveQuotaLimit =
    (storeQuotaDateKey === todayIso ? storeQuotaLimit : undefined) ??
    taskToEdit?.hardcoreBonusQuotaLimit;

  const isOverdueHardcoreLocked = Boolean(
    isEditing && isTaskHardcoreLocked(taskToEdit, new Date(), userTimeZone),
  );

  const rewardEstimate = useMemo(
    () =>
      computeTaskRewardEstimate({
        taskType: form.taskType,
        difficulty: form.difficulty,
        importanceType: form.importanceType,
        resetCounter: form.resetCounter,
        repeatType: form.repeatType,
        currentStreak:
          taskToEdit?.currentStreak ??
          taskToEdit?.streak ??
          taskToEdit?.positiveCount ??
          0,
        positiveCount: taskToEdit?.positiveCount,
        todayRewardedCount: taskToEdit?.todayRewardedCount,
        lastCompletedAt: taskToEdit?.lastCompletedAt,
        isHardcoreModeEnabled: form.isHardcore,
        hardcoreBonusEligibleFrom: taskToEdit?.hardcoreBonusEligibleFrom,
        hardcoreBonusEligibleToday: taskToEdit?.hardcoreBonusEligibleToday,
        hardcoreBonusQuotaUsedToday: effectiveQuotaUsedToday,
        hardcoreBonusQuotaLimit: effectiveQuotaLimit,
        dueDate: form.dueDate,
        isPenaltyApplied: taskToEdit?.isPenaltyApplied,
        claimedXp: taskToEdit?.claimedXp,
        claimedCoins: taskToEdit?.claimedCoins,
        claimedEffortUnits: taskToEdit?.claimedEffortUnits,
        claimedDifficulty: taskToEdit?.claimedDifficulty,
        checklist: form.checklist,
        baselineTask: isEditing ? taskToEdit : null,
        includeIncrementalBaseline: isEditing,
        locale,
        timeZone: userTimeZone,
        isGamified,
      }),
    [
      isEditing,
      form.taskType,
      form.difficulty,
      form.importanceType,
      form.resetCounter,
      form.repeatType,
      form.isHardcore,
      form.dueDate,
      form.checklist,
      taskToEdit,
      effectiveQuotaUsedToday,
      effectiveQuotaLimit,
      locale,
      userTimeZone,
      isGamified,
    ],
  );

  const TypeHeaderIcon =
    form.taskType === "HABIT"
      ? Repeat
      : form.taskType === "DAILY"
        ? Calendar
        : Target;

  const typeMeta = TASK_TYPE_META[form.taskType] || TASK_TYPE_META.TODO;
  const headerIconClassName =
    form.taskType === "HABIT"
      ? "text-sky-700 dark:text-info"
      : form.taskType === "DAILY"
        ? "text-magenta dark:text-fuchsia-300"
        : "text-gold-ink dark:text-gold";

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      onOpenAnimationEnd={form.handleModalAnimationEnd}
      title={isEditing ? t("editTitle") : t("createTitle")}
      headerIcon={<TypeHeaderIcon size={18} />}
      headerIconClassName={headerIconClassName}
      headerIconVariant="plain"
      headerBadge={
        <span
          className={cn(
            "text-label-g font-semibold px-2 py-0.5 rounded-md border leading-none",
            typeMeta.color,
          )}
        >
          {tOptions(form.taskType)}
        </span>
      }
      description={isEditing ? t("editDescription") : t("createDescription")}
      size="lg"
      preventClose={form.isPending}
    >
      <form onSubmit={form.handleSubmit} className="flex flex-col gap-4">
        {/* ABAS SUPERIORES DE TIPO DE TAREFA (Exibidas apenas na criação) */}
        {!isEditing && (
          <div>
            <TaskTypeTabs
              taskType={form.taskType}
              onChange={form.setTaskType}
              disabled={form.isPending}
            />
          </div>
        )}

        {/* CORPO DO FORMULÁRIO EM 2 COLUNAS PADRONIZADO */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* COLUNA 1 (ESQUERDA): DADOS BÁSICOS */}
          <div className="flex flex-col gap-3.5">
            <div className="metric-label flex items-center gap-1.5 pb-1.5 border-b border-neutral-700/75 dark:border-white/[0.09]">
              <FileText
                size={13}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span>{t("section1Title")}</span>
            </div>

            <TaskBasicFields
              form={form}
              columns={columns}
              availableTags={availableTags}
            />
          </div>

          {/* COLUNA 2 (DIREITA): CONFIGURAÇÕES ESPECÍFICAS DO TIPO & RECOMPENSA */}
          <div className="flex flex-col gap-3.5">
            <div className="metric-label flex items-center gap-1.5 pb-1.5 border-b border-neutral-700/75 dark:border-white/[0.09]">
              <SlidersHorizontal
                size={13}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span>{t("section2Title")}</span>
            </div>

            <div className="app-card flex flex-col justify-between gap-3.5 rounded-xl p-3.5">
              <div className="flex flex-col gap-3.5">
                <div>
                  {form.taskType === "HABIT" && <HabitFields form={form} />}
                  {form.taskType === "DAILY" && <DailyFields form={form} />}
                  {form.taskType === "TODO" && <TodoFields form={form} />}
                </div>

                {/* CHECKLIST / SUBTAREFAS (Para ToDo e Daily) */}
                {(form.taskType === "TODO" || form.taskType === "DAILY") && (
                  <TaskChecklistSection form={form} />
                )}
              </div>

              {/* MODO HARDCORE */}
              {(form.taskType === "DAILY" ||
                (form.taskType === "TODO" &&
                  (Boolean(form.dueDate) || form.isHardcore)) ||
                (form.taskType === "HABIT" &&
                  (form.habitType !== "NEGATIVE" || form.isHardcore))) && (
                <HardcoreModeToggle
                  isHardcore={form.isHardcore}
                  onChange={form.setIsHardcore}
                  disabled={form.isPending || isOverdueHardcoreLocked}
                  taskType={form.taskType}
                  dueDate={form.dueDate}
                  dueTime={form.dueTime}
                  startTime={form.startTime}
                  dueEndTime={form.dueEndTime}
                  isAllDay={form.isAllDay}
                  startDate={form.startDate}
                  repeatType={form.repeatType}
                  repeatEvery={form.repeatEvery}
                  daysOfWeek={form.selectedDays}
                  monthlyOption={form.monthlyOption}
                  hardcoreBonusEligibleFrom={
                    isEditing
                      ? taskToEdit?.hardcoreBonusEligibleFrom
                      : undefined
                  }
                  hardcoreBonusEligibleToday={
                    isEditing
                      ? taskToEdit?.hardcoreBonusEligibleToday
                      : undefined
                  }
                  hardcoreBonusQuotaUsedToday={effectiveQuotaUsedToday}
                  hardcoreBonusQuotaLimit={effectiveQuotaLimit}
                />
              )}
            </div>
          </div>
        </div>

        {/* RODAPÉ DE AÇÕES PADRONIZADO */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3.5 border-t border-neutral-700/75 dark:border-white/9 mt-1">
          <div className="flex items-center">
            <RewardPreview
              variant="popover"
              estimate={rewardEstimate}
              label={
                isGamified
                  ? t("rewardPreviewLabel")
                  : t("rewardPreviewLabelProductivity")
              }
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={form.isPending}
              className={cn(
                APP_ACTION_SECONDARY,
                "w-full sm:w-auto px-4 py-2 justify-center",
              )}
            >
              <X size={14} aria-hidden="true" />
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={form.isPending || !form.name.trim() || !form.columnId}
              className={cn(
                APP_ACTION_PRIMARY,
                "w-full sm:w-auto px-5 py-2.5 justify-center",
              )}
            >
              {form.isPending ? (
                <>
                  <Loader2
                    size={15}
                    className="motion-safe:animate-spin text-on-gold"
                    aria-hidden="true"
                  />
                  <span>{t("saving")}</span>
                </>
              ) : (
                <>
                  <Check size={15} aria-hidden="true" />
                  <span>
                    {isEditing ? t("saveChanges") : t("createButton")}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </BaseModal>
  );
}
