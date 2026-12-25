"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { completeDailyYesterday } from "@/actions/taskActions";
import type { DescriptionSaveStatus } from "@/components/tasks/shared/RichTextDescriptionEditor";
import {
  CHECKLIST_ITEM_MAX_LENGTH,
  hasTodoIncrementalBaseline,
  MAX_TASK_TAGS,
  normalizeTaskType,
  TASK_DETAILS_POPOVER_OPTIONS,
  TASK_TITLE_MAX_LENGTH,
} from "@/constants/task";
import { useAnchoredPopoverPosition } from "@/hooks/useAnchoredPopoverPosition";
import { useChecklist } from "@/hooks/useChecklist";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useIsClient } from "@/hooks/useIsClient";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTaskOptimisticAutoSave } from "@/hooks/useTaskOptimisticAutoSave";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { ChecklistItem, Task, TaskPriorityOption } from "@/types/task";
import type { TaskDetailsPopoverProps } from "@/types/task-ui";
import type { DatePickerEventSchedulePatch } from "@/types/ui";
import { buildDailyScheduleSummary } from "@/utils/dailySchedule";
import {
  isTaskHardcoreLocked,
  normalizeEventSchedulePatch,
} from "@/utils/date";
import { formatCoins, getTaskRewardBreakdown } from "@/utils/economy";
import { awardUserRewards } from "@/utils/gamification";
import { soundEffects } from "@/utils/soundEffects";
import { mergeTaskTagsWithLimit, replaceTaskTag } from "@/utils/tags";
import {
  awaitTaskAutoSaves,
  hasPendingTaskAutoSaves,
} from "@/utils/taskAutoSaveQueue";
import { normalizeTaskEffortSuggestion } from "@/utils/taskEffortPolicy";
import {
  type EffortUpgradeLabels,
  executeTaskEffortUpgrade,
} from "@/utils/taskEffortToast";
import {
  computeOptimisticHabitDelta,
  mergeTaskWithResponseDTO,
  parseTaskTags,
  reconcileTaskWithServerDTO,
} from "@/utils/taskMapper";

const DESCRIPTION_AUTOSAVE_DEBOUNCE_MS = 2000;
const DESCRIPTION_SAVING_INDICATOR_DELAY_MS = 400;

export function useTaskDetailsPopover({
  isOpen,
  onClose,
  task,
  anchorRect,
  onTaskUpdate,
  onDelete,
  onToggleComplete,
  onReopenTodo,
  isReopeningTodo: propIsReopeningTodo = false,
  onHabitChange,
  onEdit,
  onDuplicate,
  onMoveToColumn,
  isReadOnly = false,
  onOpenFocusHistory,
}: Omit<TaskDetailsPopoverProps, "columnTitle" | "columns">) {
  const t = useTranslations("tasks.hooks");
  const tYesterday = useTranslations("tasks.detailsPopover.yesterdayCheckIn");
  const tEffortUpgrade = useTranslations("tasks.detailsPopover.effortUpgrade");
  const tOptions = useTranslations("tasks.options");
  const tMutations = useTranslations("dashboard.taskShared.mutations");
  const tLevelUp = useTranslations("dashboard.taskShared.levelUp");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const popoverRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const descSavingDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const descAutoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Refs de sincronização imediata para flush ao fechar sem closures defasadas
  const titleRef = useRef(task?.title || "");
  const descRef = useRef(task?.description || "");
  const descriptionFlushRef = useRef<
    ((options?: { emit?: boolean }) => string) | null
  >(null);
  const newTagTextRef = useRef("");
  const tagsRef = useRef<string[]>(task?.tags || []);
  const newItemRef = useRef("");
  const checklistRef = useRef<ChecklistItem[]>(task?.checklist || []);
  const syncChecklistRef = useRef<(nextList: ChecklistItem[]) => void>(
    () => {},
  );
  const flushPendingChangesRef = useRef<() => void>(() => {});

  const mounted = useIsClient();
  const [completed, setCompleted] = useState(Boolean(task?.completed));
  const [title, setTitle] = useState(task?.title || "");
  // Mantém a descrição em ref durante a digitação para evitar re-render do popover inteiro;
  // `descriptionSync` só muda em sincronização externa, troca de tarefa ou rollback.
  const [descriptionSync, setDescriptionSync] = useState(() => ({
    value: task?.description || "",
    rev: 0,
  }));
  const [dueDate, setDueDate] = useState(task?.dueDate || "");
  const [dueTime, setDueTime] = useState(
    task?.dueTime ? task.dueTime.slice(0, 5) : "",
  );
  const [startTime, setStartTime] = useState(
    task?.startTime ? task.startTime.slice(0, 5) : "",
  );
  const [dueEndTime, setDueEndTime] = useState(
    task?.dueEndTime ? task.dueEndTime.slice(0, 5) : "",
  );
  const [isAllDay, setIsAllDay] = useState(Boolean(task?.isAllDay));
  const [priority, setPriority] = useState<string>(task?.priority || "NONE");
  const [tags, setTags] = useState<string[]>(task?.tags || []);

  const handleChecklistChanged = useCallback((nextList: ChecklistItem[]) => {
    syncChecklistRef.current(nextList);
  }, []);

  const {
    checklist,
    resetChecklist,
    addItem: addChecklistItem,
    toggleItem: toggleChecklistItem,
    updateItem: updateChecklistItem,
    deleteItem: deleteChecklistItem,
  } = useChecklist({
    initialItems: task?.checklist,
    taskId: task?.id,
    onChecklistChanged: handleChecklistChanged,
  });

  // Estados de controle da interface
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState("");
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItemText, setNewItemText] = useState("");
  const [descriptionSaveStatus, setDescriptionSaveStatus] =
    useState<DescriptionSaveStatus>("idle");
  const [isCompletingYesterday, setIsCompletingYesterday] = useState(false);
  const [isReopeningTodo, setIsReopeningTodo] = useState(false);
  const isMobileScreen = useMediaQuery("(max-width: 639px)", false);

  const clearDescriptionSavingDelayTimer = useCallback(() => {
    if (descSavingDelayTimerRef.current) {
      clearTimeout(descSavingDelayTimerRef.current);
      descSavingDelayTimerRef.current = null;
    }
  }, []);

  const clearDescriptionAutoSaveTimer = useCallback(() => {
    if (descAutoSaveTimerRef.current) {
      clearTimeout(descAutoSaveTimerRef.current);
      descAutoSaveTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearDescriptionAutoSaveTimer();
      flushPendingChangesRef.current();
      clearDescriptionSavingDelayTimer();
    },
    [clearDescriptionAutoSaveTimer, clearDescriptionSavingDelayTimer],
  );

  const handleDescriptionSaveStatusChange = useCallback(
    (status: DescriptionSaveStatus) => {
      clearDescriptionSavingDelayTimer();
      if (status === "saving") {
        // Evita flash do spinner em saves rápidos (< 400ms)
        descSavingDelayTimerRef.current = setTimeout(() => {
          descSavingDelayTimerRef.current = null;
          setDescriptionSaveStatus("saving");
        }, DESCRIPTION_SAVING_INDICATOR_DELAY_MS);
        return;
      }
      setDescriptionSaveStatus(status);
    },
    [clearDescriptionSavingDelayTimer],
  );

  const popoverPosition = useAnchoredPopoverPosition(
    isOpen,
    anchorRect,
    popoverRef,
    TASK_DETAILS_POPOVER_OPTIONS,
    mounted,
  );

  const applyFieldsToLocalState = useCallback(
    (sourceTask: Task, fieldsToSync?: Partial<Task>) => {
      const checkField = (key: keyof Task) =>
        !fieldsToSync || key in fieldsToSync;

      if (checkField("completed")) {
        setCompleted(Boolean(sourceTask.completed));
      }
      if (checkField("description")) {
        const nextDesc = sourceTask.description || "";
        descRef.current = nextDesc;
        setDescriptionSync((prev) => ({ value: nextDesc, rev: prev.rev + 1 }));
      }
      if (checkField("title")) {
        setTitle(sourceTask.title || "");
        titleRef.current = sourceTask.title || "";
      }
      if (checkField("dueDate")) {
        setDueDate(sourceTask.dueDate || "");
      }
      if (checkField("dueTime")) {
        setDueTime(sourceTask.dueTime ? sourceTask.dueTime.slice(0, 5) : "");
      }
      if (checkField("startTime")) {
        setStartTime(
          sourceTask.startTime ? sourceTask.startTime.slice(0, 5) : "",
        );
      }
      if (checkField("dueEndTime")) {
        setDueEndTime(
          sourceTask.dueEndTime ? sourceTask.dueEndTime.slice(0, 5) : "",
        );
      }
      if (checkField("isAllDay")) {
        setIsAllDay(Boolean(sourceTask.isAllDay));
      }
      if (checkField("priority")) {
        setPriority(sourceTask.priority || "NONE");
      }
      if (checkField("tags")) {
        const nextTags = sourceTask.tags || [];
        setTags(nextTags);
        tagsRef.current = nextTags;
      }
      if (checkField("checklist") && fieldsToSync && sourceTask.checklist) {
        resetChecklist(sourceTask.checklist, { preservePendingTempOps: true });
        checklistRef.current = sourceTask.checklist;
      }
    },
    [resetChecklist],
  );

  const handleNewTaskSelected = useCallback(
    (newTask: Task) => {
      const initialChecklist = newTask.checklist || [];
      resetChecklist(initialChecklist);
      checklistRef.current = initialChecklist;
      setIsAddingTag(false);
      setNewTagText("");
      newTagTextRef.current = "";
      tagsRef.current = newTask.tags || [];
      setIsAddingItem(false);
      setNewItemText("");
      newItemRef.current = "";
      clearDescriptionAutoSaveTimer();
      clearDescriptionSavingDelayTimer();
      setDescriptionSaveStatus("idle");
      setIsCompletingYesterday(false);
      setIsReopeningTodo(false);
    },
    [
      resetChecklist,
      clearDescriptionAutoSaveTimer,
      clearDescriptionSavingDelayTimer,
    ],
  );

  const handleBeforeTaskSwitch = useCallback(() => {
    flushPendingChangesRef.current();
  }, []);

  const {
    getCurrentTask,
    setLatestTaskDraft,
    saveTaskField,
    flushPendingSavesNow,
    syncChecklistIntoTask,
    hasPendingSaves,
  } = useTaskOptimisticAutoSave({
    task,
    checklistRef,
    onTaskUpdate,
    applyFieldsToLocalState,
    onNewTaskSelected: handleNewTaskSelected,
    onBeforeTaskSwitch: handleBeforeTaskSwitch,
    onDescriptionSaveStatusChange: handleDescriptionSaveStatusChange,
  });

  useEffect(() => {
    syncChecklistRef.current = syncChecklistIntoTask;
  }, [syncChecklistIntoTask]);

  useEffect(() => {
    checklistRef.current = checklist;
  }, [checklist]);

  const taskType = task ? normalizeTaskType(task) : "todo";
  const isHabit = taskType === "habit";
  const isDaily = taskType === "daily";
  const isTodo = taskType === "todo";

  const canCompleteYesterday = useMemo(() => {
    if (!isDaily || !task || isReadOnly || task.isHardcoreModeEnabled) {
      return false;
    }
    const schedule = buildDailyScheduleSummary(task, {
      timeZone: userTimeZone,
    });
    return schedule.yesterdayStatus === "missed";
  }, [isDaily, task, isReadOnly, userTimeZone]);

  const readPendingTextChanges = useCallback(
    (options?: { emit?: boolean }) => {
      const currentTask = getCurrentTask();
      if (!currentTask) return null;

      const emit = options?.emit !== false;
      const latestDesc = descriptionFlushRef.current?.({ emit });
      if (emit && latestDesc !== undefined) {
        descRef.current = latestDesc;
      }

      const trimmedTitle = titleRef.current
        .trim()
        .slice(0, TASK_TITLE_MAX_LENGTH);
      const effectiveDesc = latestDesc ?? descRef.current;
      const trimmedDesc = effectiveDesc.trim();
      const originalDesc = (currentTask.description || "").trim();

      return {
        trimmedTitle,
        trimmedDesc,
        titleChanged: trimmedTitle !== "" && trimmedTitle !== currentTask.title,
        descChanged: trimmedDesc !== originalDesc,
      };
    },
    [getCurrentTask],
  );

  const flushUnsavedTextChanges = useCallback(() => {
    if (isReadOnly) return;
    clearDescriptionAutoSaveTimer();
    const diff = readPendingTextChanges({ emit: true });
    if (!diff) return;

    if (diff.titleChanged || diff.descChanged) {
      saveTaskField(
        {
          ...(diff.titleChanged ? { title: diff.trimmedTitle } : {}),
          ...(diff.descChanged
            ? { description: diff.trimmedDesc || undefined }
            : {}),
        },
        { immediate: true },
      );
    } else {
      flushPendingSavesNow();
    }
  }, [
    isReadOnly,
    clearDescriptionAutoSaveTimer,
    readPendingTextChanges,
    saveTaskField,
    flushPendingSavesNow,
  ]);

  const hasUnsavedChanges = useCallback(() => {
    if (isReadOnly) return false;
    if (hasPendingSaves()) return true;
    const diff = readPendingTextChanges({ emit: false });
    if (!diff) return false;

    const hasPendingTag = Boolean(newTagTextRef.current.trim());
    const hasPendingChecklistItem = Boolean(newItemRef.current.trim());

    return (
      diff.titleChanged ||
      diff.descChanged ||
      hasPendingTag ||
      hasPendingChecklistItem
    );
  }, [isReadOnly, hasPendingSaves, readPendingTextChanges]);

  const flushPendingChanges = useCallback(() => {
    if (isReadOnly) return;
    clearDescriptionAutoSaveTimer();
    const diff = readPendingTextChanges({ emit: true });
    if (!diff) return;

    let flushedTags: string[] | undefined;
    const pendingTagInput = newTagTextRef.current.trim();
    if (pendingTagInput) {
      newTagTextRef.current = "";
      const { nextTags, addedAny } = mergeTaskTagsWithLimit(
        tagsRef.current,
        parseTaskTags(pendingTagInput),
        MAX_TASK_TAGS,
      );
      if (addedAny) {
        flushedTags = nextTags;
        tagsRef.current = nextTags;
        setTags(nextTags);
      }
    }

    if (diff.titleChanged || diff.descChanged || flushedTags) {
      saveTaskField(
        {
          ...(diff.titleChanged ? { title: diff.trimmedTitle } : {}),
          ...(diff.descChanged
            ? { description: diff.trimmedDesc || undefined }
            : {}),
          ...(flushedTags ? { tags: flushedTags } : {}),
        },
        { immediate: true },
      );
    } else {
      flushPendingSavesNow();
    }

    const pendingItem = newItemRef.current
      .trim()
      .slice(0, CHECKLIST_ITEM_MAX_LENGTH);
    if (pendingItem) {
      newItemRef.current = "";
      addChecklistItem(pendingItem);
    }
  }, [
    isReadOnly,
    clearDescriptionAutoSaveTimer,
    readPendingTextChanges,
    saveTaskField,
    flushPendingSavesNow,
    addChecklistItem,
  ]);

  useEffect(() => {
    flushPendingChangesRef.current = flushPendingChanges;
  }, [flushPendingChanges]);

  // Persiste texto pendente ao ocultar a aba (ex.: alternância em mobile/desktop)
  // e bloqueia saída/recarregamento acidental enquanto houver edições não salvas ou em voo.
  useEffect(() => {
    if (!isOpen || isReadOnly) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushUnsavedTextChanges();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges()) return;
      e.preventDefault();
      e.returnValue = "";
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isOpen, isReadOnly, flushUnsavedTextChanges, hasUnsavedChanges]);

  const handleCloseWithSave = useCallback(() => {
    flushPendingChanges();
    onClose();
  }, [flushPendingChanges, onClose]);

  useClickOutside(popoverRef, handleCloseWithSave, {
    enabled: isOpen,
    onEscape: handleCloseWithSave,
  });

  // Foco ao abrir + restauração de foco ao fechar (WCAG 2.4.3 / 2.1.2)
  useEffect(() => {
    if (!isOpen || !mounted) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const frameId = window.requestAnimationFrame(() => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(document.activeElement)
      ) {
        popoverRef.current.focus({ preventScroll: true });
      }
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      if (
        previousFocus?.isConnected &&
        (!document.activeElement ||
          document.activeElement === document.body ||
          popoverRef.current?.contains(document.activeElement))
      ) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen, mounted]);

  // Em mobile (< sm), trava rolagem do body e contém o foco via Tab dentro do bottom sheet modal
  useEffect(() => {
    if (!isOpen || !mounted || !isMobileScreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleTrapTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !popoverRef.current) return;
      const focusables = popoverRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          document.activeElement === popoverRef.current
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleTrapTab);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleTrapTab);
    };
  }, [isOpen, mounted, isMobileScreen]);

  const handleToggleTask = () => {
    if (isReadOnly) return;
    const currentTask = getCurrentTask();
    if (!currentTask) return;
    const next = !completed;
    if (onToggleComplete) {
      if (onToggleComplete(currentTask.id, next) === false) return;
    }
    setCompleted(next);
    const nextChecklist =
      next && !isHabit && checklistRef.current.length > 0
        ? checklistRef.current.map((item) => ({ ...item, isCompleted: true }))
        : checklistRef.current;
    if (next && !isHabit && checklistRef.current.length > 0) {
      resetChecklist(nextChecklist);
      checklistRef.current = nextChecklist;
    }
    const updatedTask = {
      ...currentTask,
      completed: next,
      hasClaimedReward: next ? true : currentTask.hasClaimedReward,
      lastCompletedAt: next
        ? new Date().toISOString()
        : currentTask.lastCompletedAt,
      checklist: nextChecklist,
    };
    setLatestTaskDraft(updatedTask);
    if (!onToggleComplete) {
      onTaskUpdate?.(updatedTask);
    }
  };

  const handleHabitDelta = (delta: number) => {
    if (isReadOnly) return;
    const currentTask = getCurrentTask();
    if (!currentTask) return;
    if (onHabitChange) {
      if (onHabitChange(currentTask.id, delta) === false) return;
    }
    const nextFields = computeOptimisticHabitDelta(
      currentTask,
      delta,
      useUserStore.getState().user?.timezone,
    );
    const updatedTask = { ...currentTask, ...nextFields };
    setLatestTaskDraft(updatedTask);
    if (!onHabitChange) {
      onTaskUpdate?.(updatedTask);
    }
  };

  const handleTitleBlur = () => {
    if (isReadOnly) return;
    const currentTask = getCurrentTask();
    if (!currentTask) return;
    const currentTitleValue = titleRef.current;
    const trimmed = currentTitleValue.trim().slice(0, TASK_TITLE_MAX_LENGTH);
    if (!trimmed) {
      setTitle(currentTask.title);
      titleRef.current = currentTask.title;
      return;
    }
    if (trimmed !== currentTitleValue) {
      setTitle(trimmed);
      titleRef.current = trimmed;
    }
    if (trimmed !== currentTask.title) {
      saveTaskField({ title: trimmed });
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    }
  };

  const handleDescriptionBlur = () => {
    if (isReadOnly) return;
    clearDescriptionAutoSaveTimer();
    const currentTask = getCurrentTask();
    if (!currentTask) return;
    const trimmed = descRef.current.trim();
    if (trimmed !== (currentTask.description || "").trim()) {
      saveTaskField({ description: trimmed || undefined });
    }
  };

  const handleDescriptionChange = (val: string) => {
    descRef.current = val;
    if (isReadOnly) return;
    clearDescriptionAutoSaveTimer();
    descAutoSaveTimerRef.current = setTimeout(() => {
      descAutoSaveTimerRef.current = null;
      const currentTask = getCurrentTask();
      if (!currentTask) return;
      const trimmed = descRef.current.trim();
      if (trimmed !== (currentTask.description || "").trim()) {
        saveTaskField({ description: trimmed || undefined });
      }
    }, DESCRIPTION_AUTOSAVE_DEBOUNCE_MS);
  };

  const handleRetryDescriptionSave = () => {
    if (isReadOnly) return;
    clearDescriptionAutoSaveTimer();
    const flushed = descriptionFlushRef.current?.({ emit: true });
    if (flushed !== undefined) {
      descRef.current = flushed;
    }
    const trimmed = descRef.current.trim();
    saveTaskField({ description: trimmed || undefined }, { immediate: true });
  };

  const handleCompleteYesterday = async () => {
    if (!canCompleteYesterday || isCompletingYesterday) return;
    const currentTask = getCurrentTask() ?? task;
    if (!currentTask) return;
    const targetTaskId = currentTask.id;
    const capturedChecklist = checklistRef.current;

    setIsCompletingYesterday(true);
    try {
      const res = await completeDailyYesterday(targetTaskId);
      if (!res.success || !res.data) {
        toast.error(
          (!res.success ? res.error : undefined) || tYesterday("errorToast"),
        );
        return;
      }

      const responseTimeZone = useUserStore.getState().user?.timezone;
      const stillSameTask = getCurrentTask()?.id === targetTaskId;
      const finalChecklist = stillSameTask
        ? checklistRef.current
        : (res.data.checklist ?? capturedChecklist);
      const syncedTask = reconcileTaskWithServerDTO(currentTask, res.data, {
        columnId: currentTask.columnId || "",
        checklist: finalChecklist,
        timeZone: responseTimeZone,
      });

      if (stillSameTask) {
        setLatestTaskDraft(syncedTask, { markConfirmed: true });
      }
      onTaskUpdate?.(syncedTask);
      useOptimisticDashboardStore.getState().upsertTask(syncedTask);

      // Prioriza os valores exatos creditados pelo backend; fallback para cálculo local se ausentes
      let xp: number;
      let gold: number;
      if (
        typeof res.data.earnedXp === "number" &&
        typeof res.data.earnedCoins === "number"
      ) {
        xp = res.data.earnedXp;
        gold = Number(res.data.earnedCoins);
      } else {
        const streakAfter = syncedTask.streak ?? 1;
        const effectiveYesterdayStreak = Math.max(
          0,
          streakAfter - (syncedTask.completed ? 2 : 1),
        );
        const breakdown = getTaskRewardBreakdown({
          taskType: syncedTask.type,
          difficulty: syncedTask.difficulty,
          repeatType: syncedTask.repeatType,
          currentStreak: effectiveYesterdayStreak,
          isHardcoreModeEnabled: syncedTask.isHardcoreModeEnabled,
          dueDate: syncedTask.dueDate,
          checklist: finalChecklist,
          locale,
          timeZone: responseTimeZone,
          isGamified,
        });
        xp = breakdown.finalReward.xp;
        gold = breakdown.finalReward.gold;
      }

      soundEffects.playTaskCompleteSound();
      // Conclusão retroativa (D-1) credita XP/moedas sem incrementar a ofensiva global de hoje
      const rewardResult = awardUserRewards(xp, gold, {
        locale,
        levelUpTitle: tLevelUp("title"),
        congratsPrefix: tLevelUp("congratsPrefix"),
        congratsSuffix: tLevelUp("congratsSuffix"),
      });

      if (!rewardResult.didLevelUp) {
        const xpUnit = isGamified ? "XP" : "pts";
        const goldLabel = isGamified ? "🪙" : "⚡";
        toast.success(
          `${tYesterday("successToast")} (+${xp} ${xpUnit} • +${formatCoins(gold, { locale })} ${goldLabel})`,
        );
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("habitparty:tasks-changed"));
      }
    } catch {
      toast.error(tYesterday("errorToast"));
    } finally {
      setIsCompletingYesterday(false);
    }
  };

  const handleDateChange = (newDate: string) => {
    if (isReadOnly) return;
    const currentTask = getCurrentTask();
    if (
      !currentTask ||
      currentTask.completed ||
      isTaskHardcoreLocked(
        currentTask,
        new Date(),
        useUserStore.getState().user?.timezone,
      )
    ) {
      return;
    }
    if (!newDate) {
      if (currentTask.isHardcoreModeEnabled) {
        return;
      }
      setDueDate(newDate);
      setDueTime("");
      setStartTime("");
      setDueEndTime("");
      setIsAllDay(false);
      saveTaskField({
        dueDate: undefined,
        dueTime: undefined,
        startTime: undefined,
        dueEndTime: undefined,
        isAllDay: false,
        reminderType: "NONE",
        reminderAt: undefined,
        sendEmailReminder: false,
      });
    } else {
      setDueDate(newDate);
      saveTaskField({ dueDate: newDate });
    }
  };

  const handleEventScheduleChange = (patch: DatePickerEventSchedulePatch) => {
    if (isReadOnly) return;
    const currentTask = getCurrentTask();
    const userTimeZone = useUserStore.getState().user?.timezone;
    if (
      !currentTask ||
      currentTask.completed ||
      isTaskHardcoreLocked(currentTask, new Date(), userTimeZone)
    ) {
      return;
    }

    const normalized = normalizeEventSchedulePatch(
      currentTask,
      patch,
      userTimeZone,
    );

    const nextIsAllDay =
      normalized.isAllDay !== undefined
        ? normalized.isAllDay
        : Boolean(currentTask.isAllDay);
    const nextStart =
      (normalized.startTime !== undefined
        ? normalized.startTime
        : currentTask.startTime) ||
      (normalized.dueTime !== undefined
        ? normalized.dueTime
        : currentTask.dueTime) ||
      "";
    const nextEnd =
      normalized.dueEndTime !== undefined
        ? normalized.dueEndTime
        : currentTask.dueEndTime || "";

    if (!nextIsAllDay && nextEnd && (!nextStart || nextEnd <= nextStart)) {
      toast.error(t("dueEndTimeAfterStartError"));
      return;
    }

    if (normalized.dueDate !== undefined) setDueDate(normalized.dueDate);
    if (normalized.dueTime !== undefined) setDueTime(normalized.dueTime);
    if (normalized.startTime !== undefined) setStartTime(normalized.startTime);
    if (normalized.dueEndTime !== undefined) {
      setDueEndTime(normalized.dueEndTime);
    }
    if (normalized.isAllDay !== undefined) setIsAllDay(normalized.isAllDay);

    saveTaskField(normalized.taskPatch);
  };

  const handlePrioritySelect = (p: TaskPriorityOption) => {
    if (isReadOnly) return;
    setPriority(p);
    saveTaskField({ priority: p });
  };

  const handleMoveToColumn = (targetColumnId: string) => {
    if (isReadOnly || !targetColumnId || !onMoveToColumn) return;
    const currentTask = getCurrentTask() ?? task;
    if (!currentTask || currentTask.columnId === targetColumnId) return;
    flushPendingChanges();
    const snapshot = buildCurrentTaskSnapshot() ?? currentTask;
    setLatestTaskDraft({ ...snapshot, columnId: targetColumnId });
    onMoveToColumn(snapshot, targetColumnId);
  };

  const handleAddTag = (explicitTagInput?: string) => {
    if (isReadOnly) return;
    const rawInput =
      typeof explicitTagInput === "string"
        ? explicitTagInput
        : newTagTextRef.current;
    const { nextTags, addedAny, errorKey } = mergeTaskTagsWithLimit(
      tagsRef.current,
      parseTaskTags(rawInput),
      MAX_TASK_TAGS,
    );

    if (errorKey === "maxTagsError") {
      toast.error(t("maxTagsError", { max: MAX_TASK_TAGS }));
    } else if (errorKey === "tagAlreadyAdded") {
      toast.error(t("tagAlreadyAdded"));
    }

    if (addedAny) {
      tagsRef.current = nextTags;
      setTags(nextTags);
      saveTaskField({ tags: nextTags });
    }
    newTagTextRef.current = "";
    setNewTagText("");
    setIsAddingTag(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (isReadOnly) return;
    const nextTags = tagsRef.current.filter((item) => item !== tagToRemove);
    tagsRef.current = nextTags;
    setTags(nextTags);
    saveTaskField({ tags: nextTags });
  };

  const handleUpdateTag = (oldTag: string, newTag: string) => {
    if (isReadOnly) return;
    const { nextTags, updated, errorKey } = replaceTaskTag(
      tagsRef.current,
      oldTag,
      newTag,
    );
    if (errorKey === "tagAlreadyAdded") {
      toast.error(t("tagAlreadyAdded"));
      return;
    }
    if (updated) {
      tagsRef.current = nextTags;
      setTags(nextTags);
      saveTaskField({ tags: nextTags });
    }
  };

  const handleAddCheckItem = async () => {
    if (isReadOnly) return;
    const trimmed = newItemText.trim().slice(0, CHECKLIST_ITEM_MAX_LENGTH);
    if (!trimmed) return;
    setNewItemText("");
    newItemRef.current = "";
    await addChecklistItem(trimmed);
  };

  const handleToggleCheckItem = useCallback(
    (itemId?: string) => {
      if (isReadOnly) return;
      void toggleChecklistItem(itemId);
    },
    [isReadOnly, toggleChecklistItem],
  );

  const handleUpdateCheckItem = useCallback(
    (itemId?: string, newName?: string) => {
      if (isReadOnly) return;
      void updateChecklistItem(itemId, newName);
    },
    [isReadOnly, updateChecklistItem],
  );

  const handleDeleteCheckItem = useCallback(
    (itemId?: string) => {
      if (isReadOnly) return;
      void deleteChecklistItem(itemId);
    },
    [isReadOnly, deleteChecklistItem],
  );

  const buildCurrentTaskSnapshot = useCallback((): Task | null => {
    const baseTask = getCurrentTask() ?? task;
    if (!baseTask) return null;

    const flushedDesc = descriptionFlushRef.current?.();
    if (flushedDesc !== undefined) {
      descRef.current = flushedDesc;
    }

    const trimmedTitle = titleRef.current
      .trim()
      .slice(0, TASK_TITLE_MAX_LENGTH);
    const trimmedDesc = descRef.current.trim();

    return {
      ...baseTask,
      title: trimmedTitle || baseTask.title,
      description: trimmedDesc || undefined,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      startTime: startTime || undefined,
      dueEndTime: dueEndTime || undefined,
      isAllDay,
      priority: priority as TaskPriorityOption,
      tags: tagsRef.current,
      checklist: checklistRef.current,
    };
  }, [
    dueDate,
    dueEndTime,
    dueTime,
    getCurrentTask,
    isAllDay,
    priority,
    startTime,
    task,
  ]);

  const [isUpgradingEffort, setIsUpgradingEffort] = useState(false);

  const activeEffortSuggestion = useMemo(() => {
    if (isReadOnly || isHabit || !completed || !task) return null;
    return normalizeTaskEffortSuggestion(task.effortSuggestion);
  }, [isReadOnly, isHabit, completed, task]);

  const canReopenTodo = Boolean(
    onReopenTodo &&
      isTodo &&
      completed &&
      !isReadOnly &&
      task &&
      !task.id.startsWith("temp-"),
  );
  const hasIncrementalClaimBaseline = Boolean(
    isTodo && !completed && hasTodoIncrementalBaseline(task),
  );
  const effectiveIsReopeningTodo = isReopeningTodo || propIsReopeningTodo;

  const handleReopenTodo = async () => {
    if (!canReopenTodo || !onReopenTodo || effectiveIsReopeningTodo || !task) {
      return;
    }
    flushPendingChanges();
    const currentTask = getCurrentTask() ?? task;
    const targetTaskId = currentTask.id;
    if (targetTaskId.startsWith("temp-")) return;

    // Caminho unificado via `useTaskMutations` (compartilha locks de concorrência, toast e optimisticStore).
    // Aguarda eventuais PUTs em voo desta tarefa para evitar conflito de `@Version` no backend.
    setIsReopeningTodo(true);
    try {
      if (hasPendingTaskAutoSaves(targetTaskId)) {
        await awaitTaskAutoSaves(targetTaskId);
      }
      const reopened = await onReopenTodo(targetTaskId);
      if (reopened !== false && getCurrentTask()?.id === targetTaskId) {
        setCompleted(false);
      }
    } finally {
      setIsReopeningTodo(false);
    }
  };

  const handleUpgradeEffort = async () => {
    if (!task || !activeEffortSuggestion || isUpgradingEffort || isReadOnly) {
      return;
    }
    const currentTask = getCurrentTask() ?? task;
    const targetTaskId = currentTask.id;
    setIsUpgradingEffort(true);
    try {
      const xpUnit = isGamified
        ? tMutations("xpLabel")
        : tMutations("xpLabelProductivity");
      const coinsUnit = isGamified
        ? tMutations("goldLabel")
        : tMutations("goldLabelProductivity");
      const labels: EffortUpgradeLabels = {
        getDifficultyLabel: (diff) => tOptions(`difficulties.${diff}`),
        actionLabel: (deltaXp, unit) =>
          tEffortUpgrade("actionButton", { xp: deltaXp, xpUnit: unit }),
        successToast: (params) => tEffortUpgrade("successToast", params),
        errorToast: tEffortUpgrade("errorToast"),
        xpUnit,
        coinsUnit,
        levelUpTitle: tLevelUp("title"),
        congratsPrefix: tLevelUp("congratsPrefix"),
        congratsSuffix: tLevelUp("congratsSuffix"),
      };
      await executeTaskEffortUpgrade({
        taskId: targetTaskId,
        suggestion: activeEffortSuggestion,
        locale,
        labels,
        onUpgraded: (updatedDto) => {
          // A reconciliação do board/lista e do optimisticStore já ocorre em `executeTaskEffortUpgrade`
          // via evento global `habitparty:task-effort-upgraded`; aqui sincronizamos apenas o draft local.
          if (getCurrentTask()?.id === targetTaskId) {
            const reconciled = {
              ...mergeTaskWithResponseDTO(
                currentTask,
                updatedDto,
                userTimeZone,
              ),
              effortSuggestion: null,
            };
            setLatestTaskDraft(reconciled, { markConfirmed: true });
          }
        },
      });
    } finally {
      setIsUpgradingEffort(false);
    }
  };

  const handleDeleteTask = () => {
    if (isReadOnly || !task) return;
    onDelete?.(task.id);
  };

  const handleDuplicateTask = () => {
    if (isReadOnly || !task) return;
    flushPendingChanges();
    const currentTask = buildCurrentTaskSnapshot();
    if (!currentTask) return;
    onDuplicate?.(currentTask);
    onClose();
  };

  const handleOpenFullModal = () => {
    if (isReadOnly || !task) return;
    flushPendingChanges();
    const snapshot = buildCurrentTaskSnapshot();
    if (!snapshot) return;
    onEdit?.(snapshot);
    onClose();
  };

  const handleOpenFocusHistory = () => {
    if (!task) return;
    flushPendingChanges();
    const snapshot = buildCurrentTaskSnapshot();
    onOpenFocusHistory?.(snapshot ?? task);
    onClose();
  };

  return {
    mounted,
    popoverRef,
    titleInputRef,
    isMobileScreen,
    popoverPosition,
    completed,
    title,
    setTitle: (val: string) => {
      const clamped = val.slice(0, TASK_TITLE_MAX_LENGTH);
      setTitle(clamped);
      titleRef.current = clamped;
    },
    description: descriptionSync.value,
    descriptionSyncRevision: descriptionSync.rev,
    setDescription: handleDescriptionChange,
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
    isReopeningTodo: effectiveIsReopeningTodo,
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
    setNewTagText: (val: string) => {
      setNewTagText(val);
      newTagTextRef.current = val;
    },
    cancelAddTag: () => {
      setIsAddingTag(false);
      setNewTagText("");
      newTagTextRef.current = "";
    },
    checklist,
    isAddingItem,
    setIsAddingItem,
    newItemText,
    setNewItemText: (val: string) => {
      const clamped = val.slice(0, CHECKLIST_ITEM_MAX_LENGTH);
      setNewItemText(clamped);
      newItemRef.current = clamped;
    },
    cancelAddItem: () => {
      setIsAddingItem(false);
      newItemRef.current = "";
    },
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
  };
}
