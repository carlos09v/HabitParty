import {
  hasTodoMetOriginalDeadline,
  normalizeTaskType,
} from "@/constants/task";
import type { AppLocale } from "@/i18n/config";
import { getUtilityTranslator } from "@/i18n/utilityTranslator";
import type {
  DateFormat,
  DatePickerEventSchedulePatch,
  TimeFormat,
} from "@/types/ui";
import {
  formatShortMonthCalendarDate,
  formatTimeDisplay,
  getCapitalizedWeekDays,
  getTodayDateString,
  parseTimeToMinutes,
  resolveEffectiveDateFormat,
  resolveEffectiveTimeFormat,
} from "./date";
import { getDatePartsInTimeZone } from "./timezone";

export interface TaskDueDateInfo {
  label: string;
  isToday: boolean;
  isTomorrow: boolean;
  isOverdue: boolean;
  hasDueDate: boolean;
  diffDays: number | null;
  /** Evento em andamento: hoje, entre `dueTime` (início) e `dueEndTime` (fim). */
  isInProgress?: boolean;
  /** Horário de término formatado ("HH:mm"), quando a tarefa possui `dueEndTime`. */
  endTime?: string | null;
}

interface ResolvedTaskSchedule {
  isAllDay: boolean;
  rawDueTime: string | null;
  rawStartTime: string | null;
  rawEndTime: string | null;
  effectiveStartRaw: string | null;
  displayDueTime: string | null;
  displayStartTime: string | null;
  displayEndTime: string | null;
  formattedTimeRange: string | null;
}

function resolveTaskScheduleStrings(options: {
  dueTime?: string | null;
  startTime?: string | null;
  dueEndTime?: string | null;
  isAllDay?: boolean | null;
  locale: AppLocale;
  timeFormat?: TimeFormat;
}): ResolvedTaskSchedule {
  const isAllDay = Boolean(options.isAllDay);
  const rawDueTime =
    !isAllDay && options.dueTime ? options.dueTime.slice(0, 5) : null;
  const rawStartTime =
    !isAllDay && options.startTime ? options.startTime.slice(0, 5) : null;
  const rawEndTime =
    !isAllDay && options.dueEndTime ? options.dueEndTime.slice(0, 5) : null;
  const effectiveStartRaw = rawStartTime ?? (rawEndTime ? rawDueTime : null);
  const timeFormat = resolveEffectiveTimeFormat(
    options.timeFormat,
    options.locale,
  );
  const displayDueTime = rawDueTime
    ? formatTimeDisplay(rawDueTime, { timeFormat, locale: options.locale })
    : null;
  const displayStartTime = effectiveStartRaw
    ? formatTimeDisplay(effectiveStartRaw, {
        timeFormat,
        locale: options.locale,
      })
    : null;
  const displayEndTime = rawEndTime
    ? formatTimeDisplay(rawEndTime, { timeFormat, locale: options.locale })
    : null;
  const t = getUtilityTranslator(options.locale, "taskSchedule");
  const allDayLabel = t("allDay");
  const formattedTimeRange = isAllDay
    ? allDayLabel
    : displayStartTime && displayEndTime
      ? `${displayStartTime}–${displayEndTime}`
      : (displayStartTime ?? displayDueTime);

  return {
    isAllDay,
    rawDueTime,
    rawStartTime,
    rawEndTime,
    effectiveStartRaw,
    displayDueTime,
    displayStartTime,
    displayEndTime,
    formattedTimeRange,
  };
}

function computeTaskTimeStatus(
  schedule: ResolvedTaskSchedule,
  diffDays: number,
  now: Date,
  timeZone?: string | null,
): { isTodayTimeOverdue: boolean; isInProgress: boolean } {
  const dueMinutes = parseTimeToMinutes(schedule.rawDueTime);
  const startMinutes = parseTimeToMinutes(schedule.effectiveStartRaw);
  const endMinutes = parseTimeToMinutes(schedule.rawEndTime);
  const nowParts = getDatePartsInTimeZone(now, timeZone);
  const currentMinutes = nowParts.hour * 60 + nowParts.minute;
  // Com horário de término (ou evento de dia inteiro), a tarefa só fica atrasada após o fim do evento/dia.
  const deadlineMinutes = schedule.isAllDay
    ? null
    : (endMinutes ?? (schedule.rawStartTime ? null : dueMinutes));
  const isTodayTimeOverdue =
    !schedule.isAllDay &&
    diffDays === 0 &&
    deadlineMinutes !== null &&
    deadlineMinutes < currentMinutes;
  const isInProgress =
    diffDays === 0 &&
    (schedule.isAllDay ||
      (startMinutes !== null &&
        startMinutes <= currentMinutes &&
        (endMinutes === null || currentMinutes <= endMinutes)));

  return { isTodayTimeOverdue, isInProgress };
}

/**
 * Caminho rápido (zero alocação de strings/Intl): verifica se um Afazer previsto para hoje
 * já ultrapassou seu horário limite dado `currentMinutes` pré-calculado no fuso do usuário.
 */
export function isTodoTimeOverdueTodayFast(
  scheduleInput: {
    dueTime?: string | null;
    startTime?: string | null;
    dueEndTime?: string | null;
    isAllDay?: boolean | null;
  },
  currentMinutes: number,
): boolean {
  if (scheduleInput.isAllDay) return false;
  const endMinutes = parseTimeToMinutes(
    scheduleInput.dueEndTime ? scheduleInput.dueEndTime.slice(0, 5) : null,
  );
  const hasStartTime = Boolean(scheduleInput.startTime);
  const dueMinutes = parseTimeToMinutes(
    scheduleInput.dueTime ? scheduleInput.dueTime.slice(0, 5) : null,
  );
  // Com horário de término (ou evento de dia inteiro), a tarefa só fica atrasada após o fim do evento/dia.
  const deadlineMinutes = endMinutes ?? (hasStartTime ? null : dueMinutes);
  return deadlineMinutes !== null && deadlineMinutes < currentMinutes;
}

/** Verifica se um Afazer previsto para hoje já ultrapassou seu horário limite no fuso informado. */
export function isTodoTimeOverdueToday(
  scheduleInput: {
    dueTime?: string | null;
    startTime?: string | null;
    dueEndTime?: string | null;
    isAllDay?: boolean | null;
  },
  now: Date = new Date(),
  timeZone?: string | null,
): boolean {
  if (scheduleInput.isAllDay) return false;
  if (
    !scheduleInput.dueEndTime &&
    (scheduleInput.startTime || !scheduleInput.dueTime)
  ) {
    return false;
  }
  const nowParts = getDatePartsInTimeZone(now, timeZone);
  return isTodoTimeOverdueTodayFast(
    scheduleInput,
    nowParts.hour * 60 + nowParts.minute,
  );
}

/**
 * Verifica se existe algum Afazer pendente agendado para `dateIso` com horário definido
 * (`dueTime`, `startTime` ou `dueEndTime`), usado para ativar o ticker de minuto somente quando necessário.
 */
export function hasTimedTodoOnDate(
  tasks: ReadonlyArray<{
    type?: string;
    taskType?: string;
    completed?: boolean;
    dueDate?: string | null;
    dueTime?: string | null;
    startTime?: string | null;
    dueEndTime?: string | null;
  }>,
  dateIso: string,
): boolean {
  return tasks.some(
    (task) =>
      normalizeTaskType(task) === "todo" &&
      !task.completed &&
      task.dueDate?.split("T")[0] === dateIso &&
      Boolean(task.dueTime || task.startTime || task.dueEndTime),
  );
}

interface DueDateCoreEvaluation {
  diffDays: number;
  targetWeekday: number;
  shortDayMonth: string;
  schedule: ResolvedTaskSchedule;
  isTodayTimeOverdue: boolean;
  isInProgress: boolean;
}

/**
 * Núcleo compartilhado entre `getTaskDueDateInfo` e `getPopoverDueDateInfo`:
 * parseia `YYYY-MM-DD`, calcula `diffDays` no fuso do usuário, formata data curta
 * e resolve o status horário (atraso / evento em andamento).
 */
function evaluateDueDateCore(
  dueDate: string,
  options: {
    locale: AppLocale;
    dueTime?: string | null;
    startTime?: string | null;
    dueEndTime?: string | null;
    isAllDay?: boolean | null;
    dateFormat?: DateFormat;
    timeFormat?: TimeFormat;
    timeZone?: string | null;
    precomputedSchedule?: ResolvedTaskSchedule;
  },
): DueDateCoreEvaluation | null {
  const [y, m, d] = dueDate.split("T")[0].split("-").map(Number);
  if (!y || !m || !d) return null;

  const now = new Date();
  const nowParts = getDatePartsInTimeZone(now, options.timeZone);
  const targetUtcMs = Date.UTC(y, m - 1, d);
  const todayUtcMs = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  const diffDays = Math.round(
    (targetUtcMs - todayUtcMs) / (1000 * 60 * 60 * 24),
  );
  const targetWeekday = new Date(targetUtcMs).getUTCDay();

  const schedule =
    options.precomputedSchedule ??
    resolveTaskScheduleStrings({
      dueTime: options.dueTime,
      startTime: options.startTime,
      dueEndTime: options.dueEndTime,
      isAllDay: options.isAllDay,
      locale: options.locale,
      timeFormat: options.timeFormat,
    });
  const { isTodayTimeOverdue, isInProgress } = computeTaskTimeStatus(
    schedule,
    diffDays,
    now,
    options.timeZone,
  );

  const resolvedFormat = resolveEffectiveDateFormat(
    options.dateFormat,
    options.locale,
  );
  const shortDayMonth = formatShortMonthCalendarDate(
    y,
    m,
    d,
    resolvedFormat,
    options.locale,
    false,
  );

  return {
    diffDays,
    targetWeekday,
    shortDayMonth,
    schedule,
    isTodayTimeOverdue,
    isInProgress,
  };
}

export function getTaskDueDateInfo(
  dueDate?: string | null,
  options?: {
    activeFilter?: string;
    locale?: AppLocale;
    dueTime?: string | null;
    /** Horário de início ("HH:mm") quando configurado como Evento. */
    startTime?: string | null;
    /** Horário de término ("HH:mm") quando configurado como Evento. */
    dueEndTime?: string | null;
    /** Evento de dia inteiro: marca o card como "Em andamento" durante todo o dia de hoje. */
    isAllDay?: boolean | null;
    dateFormat?: DateFormat;
    timeFormat?: TimeFormat;
    timeZone?: string | null;
  },
): TaskDueDateInfo {
  const activeFilter = options?.activeFilter;
  const locale = options?.locale ?? "pt-BR";
  const schedule = resolveTaskScheduleStrings({
    dueTime: options?.dueTime,
    startTime: options?.startTime,
    dueEndTime: options?.dueEndTime,
    isAllDay: options?.isAllDay,
    locale,
    timeFormat: options?.timeFormat,
  });
  const { displayEndTime, formattedTimeRange } = schedule;
  const t = getUtilityTranslator(locale, "taskSchedule");
  const todayLabel = t("today");
  const tomorrowLabel = t("tomorrow");
  const noDueDateLabel = t("noDueDate");

  if (!dueDate) {
    if (activeFilter === "today") {
      return {
        label: formattedTimeRange || todayLabel,
        isToday: true,
        isTomorrow: false,
        isOverdue: false,
        hasDueDate: false,
        diffDays: 0,
        endTime: displayEndTime,
      };
    }
    return {
      label: noDueDateLabel,
      isToday: false,
      isTomorrow: false,
      isOverdue: false,
      hasDueDate: false,
      diffDays: null,
    };
  }

  try {
    const core = evaluateDueDateCore(dueDate, {
      locale,
      dateFormat: options?.dateFormat,
      timeFormat: options?.timeFormat,
      timeZone: options?.timeZone,
      precomputedSchedule: schedule,
    });
    if (!core) {
      return {
        label: dueDate,
        isToday: false,
        isTomorrow: false,
        isOverdue: false,
        hasDueDate: true,
        diffDays: null,
      };
    }

    const {
      diffDays,
      targetWeekday,
      shortDayMonth,
      isTodayTimeOverdue,
      isInProgress,
    } = core;
    const appendTime = (baseLabel: string) =>
      formattedTimeRange ? `${baseLabel}, ${formattedTimeRange}` : baseLabel;

    if (diffDays < 0) {
      return {
        label: appendTime(shortDayMonth),
        isToday: false,
        isTomorrow: false,
        isOverdue: true,
        hasDueDate: true,
        diffDays,
        isInProgress: false,
        endTime: displayEndTime,
      };
    }

    if (diffDays === 0) {
      return {
        label: formattedTimeRange || todayLabel,
        isToday: true,
        isTomorrow: false,
        isOverdue: isTodayTimeOverdue,
        hasDueDate: true,
        diffDays: 0,
        isInProgress,
        endTime: displayEndTime,
      };
    }

    if (diffDays === 1) {
      return {
        label: appendTime(tomorrowLabel),
        isToday: false,
        isTomorrow: true,
        isOverdue: false,
        hasDueDate: true,
        diffDays: 1,
      };
    }

    if (diffDays <= 7) {
      const weekDay = getCapitalizedWeekDays(locale)[targetWeekday];
      return {
        label: appendTime(weekDay),
        isToday: false,
        isTomorrow: false,
        isOverdue: false,
        hasDueDate: true,
        diffDays,
      };
    }

    return {
      label: appendTime(shortDayMonth),
      isToday: false,
      isTomorrow: false,
      isOverdue: false,
      hasDueDate: true,
      diffDays,
    };
  } catch {
    return {
      label: dueDate,
      isToday: false,
      isTomorrow: false,
      isOverdue: false,
      hasDueDate: true,
      diffDays: null,
    };
  }
}

export interface PopoverDueDateInfo {
  label: string;
  isOverdue: boolean;
  isToday: boolean;
  hasDueDate: boolean;
}

export function getPopoverDueDateInfo(
  dueDate?: string | null,
  locale: AppLocale = "pt-BR",
  dueTime?: string | null,
  dateFormat?: DateFormat,
  dueEndTime?: string | null,
  startTime?: string | null,
  isAllDay?: boolean | null,
  timeFormat?: TimeFormat,
  timeZone?: string | null,
): PopoverDueDateInfo {
  const t = getUtilityTranslator(locale, "taskSchedule");
  if (!dueDate) {
    return {
      label: t("noDueDate"),
      isOverdue: false,
      isToday: false,
      hasDueDate: false,
    };
  }

  try {
    const core = evaluateDueDateCore(dueDate, {
      locale,
      dueTime,
      startTime,
      dueEndTime,
      isAllDay,
      dateFormat,
      timeFormat,
      timeZone,
    });
    if (!core) {
      return {
        label: dueDate,
        isOverdue: false,
        isToday: false,
        hasDueDate: true,
      };
    }

    const {
      diffDays,
      targetWeekday,
      shortDayMonth,
      schedule,
      isTodayTimeOverdue,
    } = core;
    const timeSuffix = schedule.formattedTimeRange
      ? ` · ${schedule.formattedTimeRange}`
      : "";
    const capitalizedWeekDay = getCapitalizedWeekDays(locale)[targetWeekday];

    if (diffDays < 0) {
      const overdueDays = Math.abs(diffDays);
      return {
        label: t("popoverOverdue", {
          shortDayMonth,
          timeSuffix,
          count: overdueDays,
        }),
        isOverdue: true,
        isToday: false,
        hasDueDate: true,
      };
    }

    if (diffDays === 0) {
      return {
        label: t("popoverToday", { shortDayMonth, timeSuffix }),
        isOverdue: isTodayTimeOverdue,
        isToday: true,
        hasDueDate: true,
      };
    }

    if (diffDays === 1) {
      return {
        label: t("popoverTomorrow", { shortDayMonth, timeSuffix }),
        isOverdue: false,
        isToday: false,
        hasDueDate: true,
      };
    }

    if (diffDays <= 7) {
      return {
        label: `${capitalizedWeekDay}, ${shortDayMonth}${timeSuffix}`,
        isOverdue: false,
        isToday: false,
        hasDueDate: true,
      };
    }

    return {
      label: t("popoverInDays", {
        shortDayMonth,
        timeSuffix,
        count: diffDays,
      }),
      isOverdue: false,
      isToday: false,
      hasDueDate: true,
    };
  } catch {
    return {
      label: dueDate,
      isOverdue: false,
      isToday: false,
      hasDueDate: true,
    };
  }
}

/**
 * Fonte única de verdade para a regra de bloqueio e penalidade do Modo Hardcore (alinhada ao backend `Task.isOverdue`):
 * um Afazer Hardcore fica bloqueado (impedindo alterar o prazo ou desativar Hardcore) e sujeito à entrega tardia (50%)
 * quando o dia de vencimento (`dueDate`) é anterior ao dia atual no fuso do usuário (`dueDate < today`).
 */
export function isTaskHardcoreLocked(
  task?: {
    type?: string;
    taskType?: string;
    isHardcoreModeEnabled?: boolean;
    isPenaltyApplied?: boolean;
    claimedXp?: number | null;
    claimedCoins?: number | null;
    claimedEffortUnits?: number | null;
    dueDate?: string | null;
  } | null,
  now: Date = new Date(),
  timeZone?: string | null,
): boolean {
  if (!task?.isHardcoreModeEnabled || !task?.dueDate) return false;
  if ((task.type || task.taskType) && normalizeTaskType(task) !== "todo") {
    return false;
  }
  if (hasTodoMetOriginalDeadline(task)) {
    return false;
  }
  const datePart = task.dueDate.split("T")[0];
  return datePart < getTodayDateString(now, timeZone);
}

/**
 * Fonte única de verdade para detectar se um To-Do Hardcore está vencido (e ainda pendente),
 * considerando fuso horário, `startTime`, `dueTime`, `dueEndTime` e `isAllDay`.
 */
export function isTaskHardcoreOverdue(
  task?: {
    type?: string;
    taskType?: string;
    completed?: boolean;
    isHardcoreModeEnabled?: boolean;
    isPenaltyApplied?: boolean;
    claimedXp?: number | null;
    claimedCoins?: number | null;
    claimedEffortUnits?: number | null;
    dueDate?: string;
    dueTime?: string;
    startTime?: string;
    dueEndTime?: string;
    isAllDay?: boolean;
  } | null,
  timeZone?: string | null,
  options?: {
    isDone?: boolean;
    dueDateInfo?: Pick<TaskDueDateInfo, "isOverdue">;
  },
): boolean {
  if (!task?.isHardcoreModeEnabled) return false;
  const isDone = options?.isDone ?? Boolean(task.completed);
  if (isDone) return false;
  if (normalizeTaskType(task) !== "todo") return false;
  if (hasTodoMetOriginalDeadline(task)) return false;
  if (options?.dueDateInfo) {
    return Boolean(options.dueDateInfo.isOverdue);
  }
  const dueDateInfo = getTaskDueDateInfo(task.dueDate, {
    dueTime: task.dueTime,
    startTime: task.startTime,
    dueEndTime: task.dueEndTime,
    isAllDay: task.isAllDay,
    timeZone,
  });
  return Boolean(dueDateInfo.isOverdue);
}

/**
 * Determina se a ofensiva da tarefa é contabilizada em ciclos agendados (`x`)
 * em vez de dias consecutivos (`d`).
 */
export function isTaskCycleBasedStreak(task?: {
  type?: string;
  taskType?: string;
  resetCounter?: string | null;
  repeatType?: string | null;
  repeatEvery?: number | null;
}): boolean {
  if (!task) return false;
  const taskType = normalizeTaskType({
    type: task.type,
    taskType: task.taskType,
    resetCounter: task.resetCounter ?? undefined,
    repeatType: task.repeatType ?? undefined,
  });
  if (taskType === "habit") {
    return (
      task.resetCounter != null && task.resetCounter.toUpperCase() !== "DAILY"
    );
  }
  if (taskType === "daily") {
    return (
      (task.repeatType != null && task.repeatType.toUpperCase() !== "DAILY") ||
      (task.repeatEvery ?? 1) > 1
    );
  }
  return false;
}

export interface EventScheduleState {
  dueDate?: string;
  dueTime?: string;
  startTime?: string;
  dueEndTime?: string;
  isAllDay?: boolean;
}

export interface NormalizedEventScheduleResult {
  dueDate?: string;
  dueTime?: string;
  startTime?: string;
  dueEndTime?: string;
  isAllDay?: boolean;
  taskPatch: {
    dueDate?: string;
    dueTime?: string;
    startTime?: string;
    dueEndTime?: string;
    isAllDay?: boolean;
  };
}

export function normalizeEventSchedulePatch(
  current: EventScheduleState,
  patch: DatePickerEventSchedulePatch,
  timeZone?: string | null,
): NormalizedEventScheduleResult {
  const cleanHm = (value?: string) => (value ? value.slice(0, 5) : "");
  const result: NormalizedEventScheduleResult = { taskPatch: {} };

  let effectiveDueTime = cleanHm(current.dueTime);
  let effectiveStartTime = cleanHm(current.startTime);
  let effectiveIsAllDay = Boolean(current.isAllDay);

  if (patch.dueTime !== undefined) {
    const nextDueTime = cleanHm(patch.dueTime);
    effectiveDueTime = nextDueTime;
    result.dueTime = nextDueTime;
    result.taskPatch.dueTime = nextDueTime || undefined;
  }

  if (patch.startTime !== undefined) {
    const nextStartTime = cleanHm(patch.startTime);
    effectiveStartTime = nextStartTime;
    result.startTime = nextStartTime;
    result.taskPatch.startTime = nextStartTime || undefined;
    if (!nextStartTime && patch.endTime === undefined) {
      result.dueEndTime = "";
      result.taskPatch.dueEndTime = undefined;
    }
  }

  if (patch.endTime !== undefined) {
    const nextEndTime = cleanHm(patch.endTime);
    result.dueEndTime = nextEndTime;
    result.taskPatch.dueEndTime = nextEndTime || undefined;
  }

  if (patch.isAllDay !== undefined) {
    effectiveIsAllDay = patch.isAllDay;
    result.isAllDay = patch.isAllDay;
    result.taskPatch.isAllDay = patch.isAllDay;
  }

  if (
    (effectiveDueTime || effectiveStartTime || effectiveIsAllDay) &&
    !current.dueDate
  ) {
    const todayIso = getTodayDateString(new Date(), timeZone);
    result.dueDate = todayIso;
    result.taskPatch.dueDate = todayIso;
  }

  return result;
}
