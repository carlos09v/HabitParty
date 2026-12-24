"use client";

import { Bell, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { TODO_REMINDER_OPTIONS } from "@/constants/task";
import type { CreateTaskFormReturn } from "@/hooks/useCreateTaskForm";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useUserStore } from "@/store/userStore";
import type { ReminderTypeOption } from "@/types/task";
import { isTaskHardcoreLocked } from "@/utils/date";

interface TodoFieldsProps {
  form: CreateTaskFormReturn;
}

export function TodoFields({ form }: TodoFieldsProps) {
  const t = useTranslations("tasks.taskModal.todoFields");
  const { isGamified } = useExperienceMode();
  const user = useUserStore((s) => s.user);
  const isPremium = useUserStore((s) =>
    Boolean(s.user?.isPremium ?? s.is_Premium),
  );
  const isEmailUnverified = user?.emailVerified === false;
  const {
    dueDate,
    setDueDate,
    dueTime,
    startTime,
    dueEndTime,
    isAllDay,
    onEventScheduleChange,
    reminderType,
    setReminderType,
    sendEmailReminder,
    setSendEmailReminder,
    isPending,
    isHardcore,
    isEditing,
    taskToEdit,
  } = form;

  const isOverdueHardcoreLocked = Boolean(
    isEditing && isTaskHardcoreLocked(taskToEdit, new Date(), user?.timezone),
  );
  const isCompletedLocked = Boolean(isEditing && taskToEdit?.completed);
  const isDueDateLocked = isOverdueHardcoreLocked || isCompletedLocked;

  return (
    <div className="flex flex-col gap-3.5 animate-in fade-in duration-150">
      {/* Prazo de Entrega e Horário Integrado */}
      <DatePicker
        id="todoDue"
        label={
          isHardcore
            ? isGamified
              ? t("dueDateHardcoreLabel")
              : t("dueDateStrictLabel")
            : t("dueDateLabel")
        }
        value={dueDate}
        disabled={isPending || isDueDateLocked}
        onChange={setDueDate}
        placeholder={
          isHardcore
            ? isGamified
              ? t("dueDateHardcorePlaceholder")
              : t("dueDateStrictPlaceholder")
            : t("dueDatePlaceholder")
        }
        compact
        required={isHardcore}
        allowClear={!isDueDateLocked && !isHardcore}
        hint={
          isOverdueHardcoreLocked
            ? isGamified
              ? t("dueDateFrozenHint")
              : t("dueDateStrictFrozenHint")
            : isCompletedLocked
              ? t("dueDateCompletedHint")
              : undefined
        }
        enableTime
        timeValue={dueTime}
        startTimeValue={startTime}
        endTimeValue={dueEndTime}
        allDayValue={isAllDay}
        onEventScheduleChange={onEventScheduleChange}
      />

      {/* Lembrete */}
      <div className="flex flex-col gap-1">
        <Select
          label={t("reminderLabel")}
          options={TODO_REMINDER_OPTIONS.map((opt) => ({
            value: opt.id,
            label: t(`reminders.${opt.id}`),
          }))}
          value={dueDate ? reminderType : "NONE"}
          onChange={(val) => setReminderType(val as ReminderTypeOption)}
          disabled={isPending || !dueDate}
          compact
        />
        {!dueDate && (
          <p className="text-tiny text-neutral-400 px-0.5">
            {t("reminderRequiresDueDate")}
          </p>
        )}
      </div>

      {/* Alerta no App + Opção de Enviar Lembrete por E-mail (Exibidos quando há lembrete ativo) */}
      {Boolean(dueDate) && reminderType !== "NONE" && (
        <div className="flex flex-col gap-2 animate-in fade-in duration-150">
          <div className="flex items-start gap-2 px-2.5 py-2 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-800 dark:bg-info/10 dark:border-info/30 dark:text-info text-xs">
            <Bell size={14} className="shrink-0 mt-0.5" />
            <span className="leading-snug">
              {t("inAppReminderAlertInfo", {
                when: t(`reminders.${reminderType}`).toLowerCase(),
              })}
            </span>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface/65 dark:bg-white/[0.04] border border-neutral-700/75 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <Mail
                size={15}
                className="text-gold-ink dark:text-gold shrink-0"
                aria-hidden="true"
              />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-neutral-100">
                  {t("emailReminderTitle")}
                </span>
                <span className="text-label-g text-neutral-400">
                  {isEmailUnverified
                    ? t("emailUnverifiedDesc")
                    : isPremium
                      ? t("emailReminderQuotaVip")
                      : t("emailReminderQuotaFree")}
                </span>
              </div>
            </div>
            <Switch
              checked={sendEmailReminder && !isEmailUnverified}
              onCheckedChange={setSendEmailReminder}
              disabled={isPending || isEmailUnverified}
              size="sm"
              aria-label={t("emailSwitchAria")}
            />
          </div>
        </div>
      )}
    </div>
  );
}
