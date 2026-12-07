import { WEEK_DAYS } from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import type { DailyDaysOfWeek, Task } from "@/types/task";
import type { DateFormat } from "@/types/ui";
import { isTaskScheduledForDate } from "./dashboardMetrics";
import {
  formatDateParts,
  formatShortMonthCalendarDate,
  getDateKeyInTimeZone,
  getDatePartsInTimeZone,
  getShortWeekDays,
  parseDateParts,
  parseServerDate,
  resolveEffectiveDateFormat,
} from "./date";

export type DailyWeekDayStatus =
  | "past_done"
  | "past_missed"
  | "today_done"
  | "today_pending"
  | "today_off"
  | "future_scheduled"
  | "off"
  | "before_start";

export type DailyYesterdayStatus = "completed" | "missed" | "off";

export interface DailyWeekDayEntry {
  enumValue: DailyDaysOfWeek;
  weekdayIndex: number; // 0 = Domingo .. 6 = Sábado
  dateIso: string;
  isToday: boolean;
  isScheduled: boolean;
  isCompleted: boolean;
  status: DailyWeekDayStatus;
}

export interface DailyScheduleSummary {
  todayIso: string;
  todayWeekday: number;
  usesWeeklyStrip: boolean;
  isScheduledToday: boolean;
  isRestDayToday: boolean;
  weekDays: DailyWeekDayEntry[];
  completedInWeek: number;
  scheduledInWeek: number;
  yesterdayIso: string;
  yesterdayWeekday: number;
  isYesterdayInCurrentWeek: boolean;
  yesterdayStatus: DailyYesterdayStatus;
  nextOccurrenceIso: string | null;
  nextOccurrenceDiffDays: number | null;
}

const DAY_MS = 86_400_000;

function utcMsToIso(utcMs: number): string {
  const d = new Date(utcMs);
  return formatDateParts(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Calcula de forma determinística o estado semanal fixo (Dom–Sáb), o status de hoje
 * ("hoje é dia?" vs folga), o status de ontem (inclusive na virada do Domingo) e
 * a próxima ocorrência de uma tarefa Diária no fuso do usuário.
 */
export function buildDailyScheduleSummary(
  task: Pick<
    Task,
    | "id"
    | "type"
    | "taskType"
    | "completed"
    | "dueDate"
    | "startDate"
    | "repeatType"
    | "repeatEvery"
    | "daysOfWeek"
    | "monthlyOption"
    | "lastCompletedAt"
    | "recentCompletedDates"
  >,
  options?: {
    now?: Date;
    timeZone?: string | null;
    todayKey?: string;
  },
): DailyScheduleSummary {
  const timeZone = options?.timeZone;
  const parsedTodayKey = options?.todayKey
    ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(options.todayKey)
    : null;
  const nowParts = parsedTodayKey
    ? (() => {
        const year = Number(parsedTodayKey[1]);
        const month = Number(parsedTodayKey[2]);
        const day = Number(parsedTodayKey[3]);
        const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
        return { year, month, day, weekday };
      })()
    : getDatePartsInTimeZone(options?.now ?? new Date(), timeZone);
  const todayUtcMs = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  const todayIso = utcMsToIso(todayUtcMs);
  const todayWeekday = nowParts.weekday; // 0 = Domingo .. 6 = Sábado
  const startIso = task.startDate ? task.startDate.split("T")[0] : undefined;

  const repeatType = (task.repeatType || "DAILY").toUpperCase();
  const usesWeeklyStrip = repeatType === "DAILY" || repeatType === "WEEKLY";

  const completedDates = new Set<string>();
  if (Array.isArray(task.recentCompletedDates)) {
    for (const rawDate of task.recentCompletedDates) {
      if (rawDate) {
        completedDates.add(rawDate.split("T")[0]);
      }
    }
  }
  if (task.lastCompletedAt) {
    const parsedLast = parseServerDate(task.lastCompletedAt);
    if (parsedLast) {
      const lastIso = getDateKeyInTimeZone(parsedLast, timeZone);
      if (lastIso < todayIso) {
        completedDates.add(lastIso);
      }
    }
  }
  if (task.completed) {
    completedDates.add(todayIso);
  } else {
    completedDates.delete(todayIso);
  }

  const normalizedTaskForSchedule = {
    ...task,
    type: "daily" as const,
  };

  let completedInWeek = 0;
  let scheduledInWeek = 0;

  const weekDays: DailyWeekDayEntry[] = WEEK_DAYS.map((day, index) => {
    const dateIso = utcMsToIso(todayUtcMs + (index - todayWeekday) * DAY_MS);
    const isToday = index === todayWeekday;
    const isPast = index < todayWeekday;
    const isBeforeStart = Boolean(startIso && dateIso < startIso);
    const isScheduled =
      !isBeforeStart &&
      isTaskScheduledForDate(normalizedTaskForSchedule, dateIso, {
        includeHabits: false,
      });
    const isCompleted = completedDates.has(dateIso);

    if (isScheduled) {
      scheduledInWeek += 1;
    }
    if (isCompleted) {
      completedInWeek += 1;
    }

    let status: DailyWeekDayStatus;
    if (isToday) {
      if (isCompleted) {
        status = "today_done";
      } else if (isBeforeStart) {
        status = "before_start";
      } else if (isScheduled) {
        status = "today_pending";
      } else {
        status = "today_off";
      }
    } else if (isBeforeStart) {
      status = isCompleted ? "past_done" : "before_start";
    } else if (isPast) {
      if (isCompleted) {
        status = "past_done";
      } else if (isScheduled) {
        status = "past_missed";
      } else {
        status = "off";
      }
    } else {
      status = isScheduled ? "future_scheduled" : "off";
    }

    return {
      enumValue: day.enumValue,
      weekdayIndex: index,
      dateIso,
      isToday,
      isScheduled,
      isCompleted,
      status,
    };
  });

  const isScheduledToday =
    !(startIso && todayIso < startIso) &&
    isTaskScheduledForDate(normalizedTaskForSchedule, todayIso, {
      includeHabits: false,
    });
  const isRestDayToday = !isScheduledToday && !task.completed;

  const yesterdayUtcMs = todayUtcMs - DAY_MS;
  const yesterdayIso = utcMsToIso(yesterdayUtcMs);
  const yesterdayWeekday = new Date(yesterdayUtcMs).getUTCDay();
  const isYesterdayInCurrentWeek = todayWeekday > 0;
  const isYesterdayBeforeStart = Boolean(startIso && yesterdayIso < startIso);
  const isYesterdayScheduled =
    !isYesterdayBeforeStart &&
    isTaskScheduledForDate(normalizedTaskForSchedule, yesterdayIso, {
      includeHabits: false,
    });
  const isYesterdayCompleted = completedDates.has(yesterdayIso);

  const yesterdayStatus: DailyYesterdayStatus = isYesterdayCompleted
    ? "completed"
    : isYesterdayScheduled
      ? "missed"
      : "off";

  let nextOccurrenceIso: string | null = null;
  let nextOccurrenceDiffDays: number | null = null;

  if (isRestDayToday) {
    const dueIso = task.dueDate ? task.dueDate.split("T")[0] : undefined;
    if (dueIso && dueIso > todayIso) {
      nextOccurrenceIso = dueIso;
    } else {
      let scanStartUtcMs = todayUtcMs + DAY_MS;
      if (startIso && startIso > todayIso) {
        const startParts = parseDateParts(startIso);
        if (startParts) {
          const startUtcMs = Date.UTC(
            startParts.year,
            startParts.month,
            startParts.day,
          );
          if (startUtcMs > scanStartUtcMs) {
            scanStartUtcMs = startUtcMs;
          }
        }
      }
      for (let offset = 0; offset < 366; offset++) {
        const candidateIso = utcMsToIso(scanStartUtcMs + offset * DAY_MS);
        if (
          !(startIso && candidateIso < startIso) &&
          isTaskScheduledForDate(normalizedTaskForSchedule, candidateIso, {
            includeHabits: false,
          })
        ) {
          nextOccurrenceIso = candidateIso;
          break;
        }
      }
    }

    if (nextOccurrenceIso) {
      const nextParts = parseDateParts(nextOccurrenceIso);
      if (nextParts) {
        const nextUtcMs = Date.UTC(
          nextParts.year,
          nextParts.month,
          nextParts.day,
        );
        nextOccurrenceDiffDays = Math.round((nextUtcMs - todayUtcMs) / DAY_MS);
      }
    }
  }

  return {
    todayIso,
    todayWeekday,
    usesWeeklyStrip,
    isScheduledToday,
    isRestDayToday,
    weekDays,
    completedInWeek,
    scheduledInWeek,
    yesterdayIso,
    yesterdayWeekday,
    isYesterdayInCurrentWeek,
    yesterdayStatus,
    nextOccurrenceIso,
    nextOccurrenceDiffDays,
  };
}

/**
 * Formata o rótulo curto da próxima ocorrência de uma Diária em dia de folga
 * (ex.: "Amanhã", "Qua", "15 dez").
 */
export function formatDailyNextOccurrenceShort(
  nextOccurrenceIso: string | null,
  diffDays: number | null,
  options: {
    locale: AppLocale;
    tomorrowLabel: string;
    dateFormat?: DateFormat;
  },
): string | null {
  if (!nextOccurrenceIso || diffDays === null || diffDays <= 0) {
    return null;
  }
  if (diffDays === 1) {
    return options.tomorrowLabel;
  }
  const parts = parseDateParts(nextOccurrenceIso);
  if (!parts) return null;

  if (diffDays <= 6) {
    const weekday = new Date(
      Date.UTC(parts.year, parts.month, parts.day),
    ).getUTCDay();
    const shortDays = getShortWeekDays(options.locale);
    const label = shortDays[weekday];
    return label ? label.charAt(0).toUpperCase() + label.slice(1) : null;
  }

  const resolvedFormat = resolveEffectiveDateFormat(
    options.dateFormat,
    options.locale,
  );
  return formatShortMonthCalendarDate(
    parts.year,
    parts.month + 1,
    parts.day,
    resolvedFormat,
    options.locale,
    false,
  );
}
