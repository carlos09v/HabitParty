"use client";

import {
  AlertTriangle,
  BellRing,
  Calendar,
  Flame,
  Lock,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Switch } from "@/components/ui/Switch";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  DailyDaysOfWeek,
  DailyRepeatMonthlyOption,
  DailyRepeatTypeOption,
} from "@/types/task";
import { cn } from "@/utils";
import { buildDailyScheduleSummary } from "@/utils/dailySchedule";
import {
  formatShortDate,
  formatTimeDisplay,
  getOffsetDateString,
  getTaskDueDateInfo,
} from "@/utils/date";

interface HardcoreModeToggleProps {
  isHardcore: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  taskType?: "HABIT" | "DAILY" | "TODO" | string;
  dueDate?: string;
  dueTime?: string;
  startTime?: string;
  dueEndTime?: string;
  isAllDay?: boolean;
  startDate?: string;
  repeatType?: DailyRepeatTypeOption;
  repeatEvery?: number;
  daysOfWeek?: DailyDaysOfWeek[];
  monthlyOption?: DailyRepeatMonthlyOption;
  hardcoreBonusEligibleFrom?: string;
  hardcoreBonusEligibleToday?: boolean;
  hardcoreBonusQuotaUsedToday?: number;
  hardcoreBonusQuotaLimit?: number;
}

export function HardcoreModeToggle({
  isHardcore,
  onChange,
  disabled = false,
  taskType,
  dueDate,
  dueTime,
  startTime,
  dueEndTime,
  isAllDay = false,
  startDate,
  repeatType,
  repeatEvery,
  daysOfWeek,
  monthlyOption,
  hardcoreBonusEligibleFrom,
  hardcoreBonusEligibleToday,
  hardcoreBonusQuotaUsedToday,
  hardcoreBonusQuotaLimit = 3,
}: HardcoreModeToggleProps) {
  const t = useTranslations("tasks.taskModal.hardcore");
  const locale = useLocale() as AppLocale;
  const dateFormat = useUIStore((s) => s.dateFormat);
  const timeFormat = useUIStore((s) => s.timeFormat);
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const { isGamified } = useExperienceMode();
  const normalizedType = (taskType || "").toUpperCase();
  const isTodo = normalizedType === "TODO";
  const isDaily = normalizedType === "DAILY";
  const isHabit = normalizedType === "HABIT";
  const isTodoEvent = Boolean(isTodo && (isAllDay || startTime || dueEndTime));

  const todoDueInfo = isTodo
    ? getTaskDueDateInfo(dueDate, {
        locale,
        dueTime,
        startTime,
        dueEndTime,
        isAllDay,
        timeFormat,
        timeZone: userTimeZone,
      })
    : null;
  const isTodoOverdue = Boolean(todoDueInfo?.isOverdue);
  const deadlineTimeDisplay =
    todoDueInfo?.endTime ??
    (!isAllDay && !startTime && dueTime
      ? formatTimeDisplay(dueTime.slice(0, 5), { timeFormat, locale })
      : null);

  const todoPenaltyDescription = isTodoOverdue
    ? isTodoEvent
      ? t("todoPenaltyEventOverdueDesc")
      : t("todoPenaltyOverdueDesc")
    : deadlineTimeDisplay
      ? t("todoPenaltyWithTimeDesc", { time: deadlineTimeDisplay })
      : isTodoEvent
        ? t("todoPenaltyEventDesc")
        : t("todoPenaltyDesc");

  const estimatedEligibleFrom =
    !hardcoreBonusEligibleFrom && isHardcore && !isHabit && !isTodoOverdue
      ? isTodo
        ? getOffsetDateString(1, new Date(), userTimeZone)
        : isDaily
          ? (buildDailyScheduleSummary(
              {
                id: "draft-daily",
                type: "daily",
                taskType: "DAILY",
                startDate,
                repeatType,
                repeatEvery,
                daysOfWeek,
                monthlyOption,
              },
              { timeZone: userTimeZone },
            ).nextOccurrenceIso ??
            getOffsetDateString(1, new Date(), userTimeZone))
          : undefined
      : undefined;

  const effectiveEligibleFrom =
    hardcoreBonusEligibleFrom ?? estimatedEligibleFrom;
  const formattedEligibleFrom = effectiveEligibleFrom
    ? formatShortDate(effectiveEligibleFrom, {
        isLocal: true,
        locale,
        dateFormat,
        timeZone: userTimeZone,
      })
    : null;

  const showQuotaBadge =
    isHardcore && !isHabit && typeof hardcoreBonusQuotaUsedToday === "number";
  const isQuotaFull =
    showQuotaBadge &&
    (hardcoreBonusQuotaUsedToday ?? 0) >= hardcoreBonusQuotaLimit;
  const showGraceNotice =
    isHardcore &&
    !isHabit &&
    !isTodoOverdue &&
    Boolean(formattedEligibleFrom) &&
    (hardcoreBonusEligibleToday === false || !hardcoreBonusEligibleFrom);

  const todoActiveAlertText = isTodoOverdue
    ? t("todoActiveOverdueAlert")
    : t("todoActiveAlert");

  const title = isGamified
    ? t("title")
    : isTodo
      ? t("todoTitleProductivity")
      : isHabit
        ? t("habitTitleProductivity")
        : t("routineTitleProductivity");
  const tooltipTitle = isTodo
    ? isGamified
      ? t("todoTooltipTitle")
      : t("todoTooltipTitleProductivity")
    : isHabit
      ? isGamified
        ? t("habitTooltipTitle")
        : t("habitTooltipTitleProductivity")
      : isGamified
        ? t("routineTooltipTitle")
        : t("routineTooltipTitleProductivity");
  const subtitle = isTodo
    ? isGamified
      ? t("todoSubtitle")
      : t("todoSubtitleProductivity")
    : isHabit
      ? isGamified
        ? t("habitSubtitle")
        : t("habitSubtitleProductivity")
      : isGamified
        ? t("routineSubtitle")
        : t("routineSubtitleProductivity");

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-neutral-700/75 dark:border-white/10 mt-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-body-s font-semibold text-neutral-100">
              {title}
            </span>

            <InfoTooltip
              title={tooltipTitle}
              icon={
                <Zap
                  size={14}
                  className="text-gold-ink dark:text-gold shrink-0"
                />
              }
              ariaLabel={
                isGamified ? t("tooltipAria") : t("tooltipAriaProductivity")
              }
            >
              {isTodo ? (
                <>
                  <p className="text-neutral-300 leading-relaxed text-label-g">
                    {t.rich("todoIntro", {
                      bold: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </p>

                  <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                    <li className="leading-relaxed">
                      <strong className="text-gold-ink dark:text-gold font-bold">
                        <Lock
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("todoNoSelfSabotageTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("todoNoSelfSabotageDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-amber-700 dark:text-amber-400 font-bold">
                        <BellRing
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("todoCriticalAlertTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("todoCriticalAlertDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-danger-500 dark:text-rose-400 font-bold">
                        {isGamified
                          ? t("todoPenaltyTitle")
                          : t("todoPenaltyTitleProductivity")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {todoPenaltyDescription}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {isGamified
                          ? t("todoBonusTitle")
                          : t("todoBonusTitleProductivity")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("todoBonusDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-neutral-300 font-bold">
                        <Calendar
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("todoLateDeliveryTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("todoLateDeliveryDesc")}
                      </span>
                    </li>
                  </ul>

                  <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/[0.04] rounded-md p-2 border border-neutral-700/75 dark:border-white/10">
                    <strong className="text-gold-ink dark:text-gold block mb-0.5">
                      {t("whenToActivateTitle")}
                    </strong>
                    {t("todoWhenToActivateDesc")}
                  </div>
                </>
              ) : isHabit ? (
                <>
                  <p className="text-neutral-300 leading-relaxed text-label-g">
                    {t.rich("habitIntro", {
                      bold: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </p>

                  <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                    <li className="leading-relaxed">
                      <strong className="text-danger-500 dark:text-rose-400 font-bold">
                        {isGamified
                          ? t("routinePenaltyTitle")
                          : t("routinePenaltyTitleProductivity")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("habitPenaltyDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-neutral-300 font-bold">
                        {t("habitNoBonusTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("habitNoBonusDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-warning-400 font-bold">
                        <Flame
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("routineZeroStreakTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("routineZeroStreakDesc")}
                      </span>
                    </li>
                  </ul>

                  <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/4 rounded-md p-2 border border-neutral-700/75 dark:border-white/10">
                    <strong className="text-gold-ink dark:text-gold block mb-0.5">
                      {t("whenToActivateTitle")}
                    </strong>
                    {t("habitWhenToActivateDesc")}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-neutral-300 leading-relaxed text-label-g">
                    {t.rich("routineIntro", {
                      bold: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </p>

                  <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                    <li className="leading-relaxed">
                      <strong className="text-gold-ink dark:text-gold font-bold">
                        <ShieldAlert
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("routinePriorityFocusTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("routinePriorityFocusDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-danger-500 dark:text-rose-400 font-bold">
                        {isGamified
                          ? t("routinePenaltyTitle")
                          : t("routinePenaltyTitleProductivity")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("routinePenaltyDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {isGamified
                          ? t("routineBonusTitle")
                          : t("routineBonusTitleProductivity")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("routineBonusDesc")}
                      </span>
                    </li>
                    <li className="leading-relaxed">
                      <strong className="text-warning-400 font-bold">
                        <Flame
                          size={12}
                          className="inline -mt-0.5 mr-1"
                          aria-hidden="true"
                        />
                        {t("routineZeroStreakTitle")}
                      </strong>{" "}
                      <span className="text-neutral-300">
                        {t("routineZeroStreakDesc")}
                      </span>
                    </li>
                  </ul>

                  <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/[0.04] rounded-md p-2 border border-neutral-700/75 dark:border-white/10">
                    <strong className="text-gold-ink dark:text-gold block mb-0.5">
                      {t("whenToActivateTitle")}
                    </strong>
                    {t("routineWhenToActivateDesc")}
                  </div>
                </>
              )}
            </InfoTooltip>
          </div>
          <span className="text-tiny text-neutral-400">{subtitle}</span>
        </div>

        <Switch
          checked={isHardcore}
          variant="danger"
          onCheckedChange={onChange}
          disabled={disabled}
          aria-label={
            isGamified ? t("switchAria") : t("switchAriaProductivity")
          }
        />
      </div>

      {/* Alerta Contextual quando Hardcore está ativo */}
      {isHardcore && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-danger-500/10 border border-danger-500/30 text-danger-400 text-tiny font-medium animate-in fade-in duration-200">
            <AlertTriangle size={13} className="shrink-0 text-danger-400" />
            <span>
              {isTodo
                ? todoActiveAlertText
                : isHabit
                  ? isGamified
                    ? t("habitActiveAlert")
                    : t("habitActiveAlertProductivity")
                  : isGamified
                    ? t("routineActiveAlert")
                    : t("routineActiveAlertProductivity")}
            </span>
          </div>
          {(showGraceNotice || showQuotaBadge) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-surface/80 dark:bg-white/4 border border-neutral-700/60 dark:border-white/10 text-tiny text-neutral-300 tabular-nums">
              {showGraceNotice && formattedEligibleFrom && (
                <span>{t("graceNotice", { date: formattedEligibleFrom })}</span>
              )}
              {showQuotaBadge && (
                <span
                  className={cn(
                    "font-mono",
                    isQuotaFull
                      ? "text-warning-400 font-semibold"
                      : "text-gold-ink dark:text-gold",
                  )}
                >
                  {isQuotaFull
                    ? t("quotaFullBadge", {
                        used: hardcoreBonusQuotaUsedToday ?? 0,
                        limit: hardcoreBonusQuotaLimit,
                      })
                    : t("quotaBadge", {
                        used: hardcoreBonusQuotaUsedToday ?? 0,
                        limit: hardcoreBonusQuotaLimit,
                      })}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
