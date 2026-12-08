"use client";

import {
  Calendar,
  CalendarDays,
  FolderKanban,
  Plus,
  Repeat,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { Select } from "@/components/ui/Select";
import { ALL_WEEK_DAYS, TASK_TITLE_MAX_LENGTH } from "@/constants/task";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useLatestRef } from "@/hooks/useLatestRef";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  CreateTaskDTO,
  TaskFilterType,
  TaskTypeOption,
} from "@/types/task";
import type { InitialTaskFormData } from "@/types/task-ui";
import { cn } from "@/utils";
import { formatShortDate, getTodayDateString } from "@/utils/date";
import { preloadCreateTaskModalChunk } from "@/utils/taskChunkPreload";

const QUICK_TYPES: ReadonlyArray<{
  id: TaskTypeOption;
  icon: typeof Target;
  labelKey: "typeTodo" | "typeDaily" | "typeHabit";
}> = [
  { id: "TODO", icon: Target, labelKey: "typeTodo" },
  { id: "DAILY", icon: Calendar, labelKey: "typeDaily" },
  { id: "HABIT", icon: Repeat, labelKey: "typeHabit" },
];

export interface DashboardQuickAddBarProps {
  columns: ReadonlyArray<{ id: string; title: string }>;
  defaultColumnId?: string;
  activeFilter: TaskFilterType;
  selectedDate: string | null;
  defaultTaskType?: TaskTypeOption;
  timeZone?: string | null;
  inputRef?: RefObject<HTMLInputElement | null>;
  onQuickCreate: (
    title: string,
    columnId: string,
    taskType: TaskTypeOption,
    extraPayload?: Partial<CreateTaskDTO>,
  ) => Promise<boolean>;
  onOpenDetailedModal: (params: {
    columnId: string;
    taskType: TaskTypeOption;
    initialTitle: string;
    initialValues: InitialTaskFormData;
  }) => void;
}

export function DashboardQuickAddBar({
  columns,
  defaultColumnId,
  activeFilter,
  selectedDate,
  defaultTaskType,
  timeZone,
  inputRef: externalInputRef,
  onQuickCreate,
  onOpenDetailedModal,
}: DashboardQuickAddBarProps) {
  const t = useTranslations("dashboard.quickAdd");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const effectiveTimeZone = storeTimeZone ?? timeZone;

  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalInputRef ?? internalInputRef;

  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState<TaskTypeOption>(
    defaultTaskType ?? "TODO",
  );
  const [selectedColumnId, setSelectedColumnId] = useState<string>(
    defaultColumnId || columns[0]?.id || "",
  );
  const [scheduleForContext, setScheduleForContext] = useState<boolean>(
    Boolean(selectedDate) || activeFilter !== "nodate",
  );
  const [hasManualScheduleChoice, setHasManualScheduleChoice] = useState(false);

  const isMountedRef = useRef(true);
  const titleRef = useLatestRef(title);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Sincroniza coluna padrão quando filtro de coluna/workspace muda ou coluna selecionada some
  const prevDefaultColRef = useRef(defaultColumnId);
  useEffect(() => {
    const columnStillExists = columns.some((c) => c.id === selectedColumnId);
    if (
      defaultColumnId &&
      (prevDefaultColRef.current !== defaultColumnId || !columnStillExists)
    ) {
      prevDefaultColRef.current = defaultColumnId;
      setSelectedColumnId(defaultColumnId);
    } else if (!columnStillExists && columns[0]?.id) {
      setSelectedColumnId(columns[0].id);
    }
  }, [defaultColumnId, columns, selectedColumnId]);

  // Adapta o tipo padrão quando o usuário filtra explicitamente por tipo
  const prevDefaultTypeRef = useRef(defaultTaskType);
  useEffect(() => {
    if (defaultTaskType && prevDefaultTypeRef.current !== defaultTaskType) {
      prevDefaultTypeRef.current = defaultTaskType;
      setTaskType(defaultTaskType);
    }
  }, [defaultTaskType]);

  // Adapta o agendamento contextual (Hoje / data selecionada vs sem prazo) ao trocar aba
  useEffect(() => {
    if (hasManualScheduleChoice) return;
    setScheduleForContext(Boolean(selectedDate) || activeFilter !== "nodate");
  }, [activeFilter, selectedDate, hasManualScheduleChoice]);

  const resolvedColumnId = useMemo(() => {
    if (columns.some((c) => c.id === selectedColumnId)) {
      return selectedColumnId;
    }
    return defaultColumnId || columns[0]?.id || "";
  }, [columns, selectedColumnId, defaultColumnId]);

  const columnOptions = useMemo(
    () => columns.map((c) => ({ value: c.id, label: c.title })),
    [columns],
  );

  const contextDateLabel = useMemo(() => {
    if (!selectedDate) return t("dueTodayChip");
    return formatShortDate(selectedDate, {
      monthFormat: "short",
      locale,
      dateFormat,
      timeZone: effectiveTimeZone,
    });
  }, [selectedDate, t, locale, dateFormat, effectiveTimeZone]);

  const buildPayloadAndInitialValues = (
    trimmedTitle: string,
  ): {
    extraPayload: Partial<CreateTaskDTO>;
    initialValues: InitialTaskFormData;
  } => {
    const todayIso = getTodayDateString(new Date(), effectiveTimeZone);
    if (taskType === "HABIT") {
      return {
        extraPayload: {
          habitType: "POSITIVE",
          resetCounter: "DAILY",
          importanceType: "NORMAL",
          difficulty: "EASY",
        },
        initialValues: {
          title: trimmedTitle,
          taskType: "HABIT",
          habitType: "POSITIVE",
          importanceType: "NORMAL",
          resetCounter: "DAILY",
        },
      };
    }

    if (taskType === "DAILY") {
      return {
        extraPayload: {
          startDate: todayIso,
          repeatType: "DAILY",
          repeatEvery: 1,
          daysOfWeek: [...ALL_WEEK_DAYS],
          difficulty: "MEDIUM",
        },
        initialValues: {
          title: trimmedTitle,
          taskType: "DAILY",
          difficulty: "MEDIUM",
          repeatType: "DAILY",
          repeatEvery: 1,
          daysOfWeek: [...ALL_WEEK_DAYS],
          startDate: todayIso,
        },
      };
    }

    const resolvedDueDate = scheduleForContext
      ? selectedDate || todayIso
      : undefined;
    return {
      extraPayload: {
        difficulty: "MEDIUM",
        ...(resolvedDueDate ? { dueDate: resolvedDueDate } : {}),
      },
      initialValues: {
        title: trimmedTitle,
        taskType: "TODO",
        difficulty: "MEDIUM",
        dueDate: resolvedDueDate,
      },
    };
  };

  const handleSubmit = () => {
    const trimmedTitle = title.trim().slice(0, TASK_TITLE_MAX_LENGTH);
    if (!trimmedTitle || !resolvedColumnId) return;

    const { extraPayload } = buildPayloadAndInitialValues(trimmedTitle);
    setTitle("");
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    void onQuickCreate(
      trimmedTitle,
      resolvedColumnId,
      taskType,
      extraPayload,
    ).then((created) => {
      if (!created && isMountedRef.current && titleRef.current.trim() === "") {
        setTitle(trimmedTitle);
        inputRef.current?.focus();
      }
    });
  };

  const handleOpenDetailed = () => {
    if (!resolvedColumnId) return;
    const trimmedTitle = title.trim().slice(0, TASK_TITLE_MAX_LENGTH);
    const { initialValues } = buildPayloadAndInitialValues(trimmedTitle);
    setTitle("");
    onOpenDetailedModal({
      columnId: resolvedColumnId,
      taskType,
      initialTitle: trimmedTitle,
      initialValues,
    });
  };

  const placeholder =
    taskType === "HABIT"
      ? t("placeholderHabit")
      : taskType === "DAILY"
        ? t("placeholderDaily")
        : t("placeholderTodo");

  if (columns.length === 0) return null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
      aria-label={t("formAria")}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-700/80 dark:border-primary/30 bg-card/85 dark:bg-surface/65 px-2.5 py-2 shadow-2xs transition-colors focus-within:border-primary/60 dark:focus-within:border-gold/60"
    >
      {/* Input de captura rápida */}
      <div className="flex items-center gap-2 flex-1 min-w-[200px]">
        <Plus
          size={15}
          strokeWidth={2.5}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
        <input
          id="dashboard-quick-add-input"
          ref={inputRef}
          type="text"
          value={title}
          maxLength={TASK_TITLE_MAX_LENGTH}
          onChange={(e) =>
            setTitle(e.target.value.slice(0, TASK_TITLE_MAX_LENGTH))
          }
          onKeyDown={(e) => {
            if (e.key === "Escape" && title) {
              e.stopPropagation();
              setTitle("");
            }
          }}
          placeholder={placeholder}
          aria-label={t("inputAria")}
          className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-medium text-neutral-100 placeholder:text-neutral-400 outline-none"
        />
        {title.length === 0 && (
          <kbd
            title={t("shortcutHintTitle")}
            className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-bold text-neutral-400 bg-surface dark:bg-white/8 border border-neutral-700/80 dark:border-white/10 rounded shrink-0 select-none"
          >
            N
          </kbd>
        )}
      </div>

      {/* Controles compactos: Tipo + Prazo Hoje (To-Do) + Lista + Ações */}
      <div className="flex items-center gap-1.5 flex-wrap ml-auto">
        <fieldset
          aria-label={t("typeGroupAria")}
          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface dark:bg-white/5 border border-neutral-700/80 dark:border-white/10 m-0"
        >
          {QUICK_TYPES.map(({ id, icon: Icon, labelKey }) => {
            const isActive = taskType === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setTaskType(id);
                  inputRef.current?.focus();
                }}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-1 rounded-md text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isActive
                    ? "bg-gold text-on-gold shadow-2xs"
                    : "text-neutral-300 hover:text-neutral-100 hover:bg-card/80 dark:hover:bg-white/8",
                )}
              >
                <Icon size={11} aria-hidden="true" className="shrink-0" />
                <span>{t(labelKey)}</span>
              </button>
            );
          })}
        </fieldset>

        {taskType === "TODO" && (
          <button
            type="button"
            aria-pressed={scheduleForContext}
            onClick={() => {
              setHasManualScheduleChoice(true);
              setScheduleForContext((prev) => !prev);
            }}
            title={
              scheduleForContext
                ? t("dueDateActiveTitle", { date: contextDateLabel })
                : t("dueDateInactiveTitle")
            }
            className={cn(
              "inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              scheduleForContext
                ? "bg-primary/12 border-primary/40 text-primary dark:bg-gold/15 dark:border-gold/45 dark:text-gold"
                : "bg-surface border-neutral-700/80 text-neutral-400 hover:text-neutral-200 dark:bg-white/5 dark:border-white/10",
            )}
          >
            <CalendarDays size={11} aria-hidden="true" className="shrink-0" />
            <span>
              {scheduleForContext ? contextDateLabel : t("noDateChip")}
            </span>
          </button>
        )}

        {columns.length > 1 && (
          <Select
            variant="filter"
            compact
            usePortal
            align="right"
            icon={<FolderKanban size={12} aria-hidden="true" />}
            aria-label={t("columnSelectAria")}
            value={resolvedColumnId}
            options={columnOptions}
            onChange={(val) => {
              if (val) setSelectedColumnId(val);
            }}
            className="max-w-[155px]"
            dropdownClassName="w-52"
            triggerClassName="px-2! py-1! text-tiny! font-semibold bg-surface! dark:bg-white/5! border-neutral-700/80! dark:border-white/10! text-neutral-200!"
          />
        )}

        <button
          type="button"
          onClick={handleOpenDetailed}
          onPointerEnter={preloadCreateTaskModalChunk}
          onFocus={preloadCreateTaskModalChunk}
          title={t("moreOptionsTitle")}
          aria-label={t("moreOptionsTitle")}
          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-neutral-700/80 dark:border-white/10 bg-surface dark:bg-white/5 text-neutral-300 hover:text-primary dark:hover:text-gold hover:border-primary/40 dark:hover:border-gold/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
        </button>

        <button
          type="submit"
          disabled={!title.trim()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold hover:bg-gold-hover text-on-gold font-bold text-xs shadow-2xs transition-[background-color,transform] active:scale-95 cursor-pointer disabled:bg-neutral-700 disabled:text-neutral-300 disabled:opacity-100 dark:disabled:bg-white/10 dark:disabled:text-neutral-400 dark:disabled:opacity-80 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <span>{t("addButton")}</span>
        </button>
      </div>
    </form>
  );
}
