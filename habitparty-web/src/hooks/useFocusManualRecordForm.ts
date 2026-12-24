"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import {
  MAX_FOCUS_ACTIVITIES_FREE,
  MAX_MANUAL_FOCUS_MINUTES,
} from "@/constants/focusRules";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusManualSubmission } from "@/hooks/useFocusManualSubmission";
import { useFocusManualTimeWindow } from "@/hooks/useFocusManualTimeWindow";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusRecord,
  FocusRecordType,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { calculateRewardableMinutesForDate } from "@/utils/focusDailyYield";
import {
  formatFocusMinutes,
  getItemRemainingMinutes,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";
import {
  formatSignedCoins,
  formatSignedInt,
} from "@/utils/focusRecordPostSave";
import {
  estimatePomosFromMinutes,
  parseRecordDateParts,
  resolveItemEffectiveMinutesHelper,
  resolveItemEffectiveSecondsHelper,
  resolveRecordDurationSeconds,
} from "@/utils/focusRecordTimeWindow";
import {
  calculateFocusRewardEstimate,
  toFocusRewardEstimate,
} from "@/utils/focusRewards";
import { evaluateClientPartialReversal } from "@/utils/partialReversal";
import {
  getTaskFocusEffortProgress,
  resolveFocusableTaskBaselineTier,
  resolveRelevantTaskFocusMinutes,
} from "@/utils/taskEffortPolicy";

interface UseFocusManualRecordFormParams {
  isOpen: boolean;
  activities: FocusActivity[];
  backpackItems: InventoryItemResponseDTO[];
  allInventoryItems?: InventoryItemResponseDTO[];
  focusableTasks?: FocusableTaskItem[];
  records?: FocusRecord[];
  editingRecord?: FocusRecord | null;
  initialActivityId?: string;
  initialItemId?: string;
  initialTaskId?: string;
  onSuccess?: () => void;
  onRecordUpdated?: (updatedRecord: FocusRecord) => void;
  onClose: () => void;
}

/**
 * Orquestrador do formulário de inserção e edição manual de foco.
 * Compõe `useFocusManualTimeWindow` (duração/janela/meia-noite) e `useFocusManualSubmission`
 * (validação inline acessível + persistência).
 */
export function useFocusManualRecordForm({
  activities,
  backpackItems,
  allInventoryItems = [],
  focusableTasks = [],
  records = [],
  editingRecord = null,
  initialActivityId,
  initialItemId,
  initialTaskId,
  onSuccess,
  onRecordUpdated,
  onClose,
}: UseFocusManualRecordFormParams) {
  const t = useTranslations("focus.manualRecord");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const isPremium = useUserStore((s) => s.is_Premium);
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const userTotalXp = useUserStore((s) => s.user?.totalXp);
  const userCurrentCoins = useUserStore((s) => s.user?.currentCoins);

  const isEditMode = Boolean(editingRecord);
  const isTaskLinkLocked = Boolean(editingRecord?.taskLinkLocked);
  const isRewardLocked = Boolean(editingRecord?.rewardLocked);
  const isOrphanedFreeSession = Boolean(
    editingRecord &&
      !editingRecord.inventoryItemId &&
      !editingRecord.focusActivityId &&
      !editingRecord.taskId,
  );

  const editingStartParts = useMemo(
    () =>
      editingRecord
        ? parseRecordDateParts(editingRecord.startTime, userTimeZone)
        : null,
    [editingRecord, userTimeZone],
  );
  const editingEndParts = useMemo(
    () =>
      editingRecord
        ? parseRecordDateParts(editingRecord.endTime, userTimeZone)
        : null,
    [editingRecord, userTimeZone],
  );
  const editingOldDurationSeconds = useMemo(
    () => (editingRecord ? resolveRecordDurationSeconds(editingRecord) : 0),
    [editingRecord],
  );
  const editingInitialDurationMinutes = editingRecord
    ? Math.max(
        1,
        editingRecord.durationMinutes ||
          Math.round(editingOldDurationSeconds / 60) ||
          1,
      )
    : 0;

  const selectableActivities = useMemo(() => {
    const base = isPremium
      ? activities
      : activities.slice(0, MAX_FOCUS_ACTIVITIES_FREE);
    if (
      editingRecord?.focusActivityId &&
      !base.some((a) => a.id === editingRecord.focusActivityId)
    ) {
      const existingAct = activities.find(
        (a) => a.id === editingRecord.focusActivityId,
      );
      if (existingAct) {
        return [...base, existingAct];
      }
    }
    return base;
  }, [activities, editingRecord?.focusActivityId, isPremium]);

  const availableBackpackItems = useMemo(() => {
    const editingItemId = editingRecord?.inventoryItemId;
    const base = backpackItems.filter(
      (item) =>
        !isBackpackItemTimeDepleted(item.remainingSeconds) ||
        (editingItemId && item.inventoryItemId === editingItemId),
    );
    if (
      editingItemId &&
      !base.some((b) => b.inventoryItemId === editingItemId)
    ) {
      const fromAll = allInventoryItems.find(
        (item) => item.inventoryItemId === editingItemId,
      );
      if (fromAll) {
        return [...base, fromAll];
      }
      return [
        ...base,
        {
          inventoryItemId: editingItemId,
          rewardName: editingRecord?.itemName || t("defaultFocusItemName"),
          rewardIcon: editingRecord?.itemIcon,
          status: editingRecord?.itemStatus,
          remainingSeconds: 0,
        } as InventoryItemResponseDTO,
      ];
    }
    return base;
  }, [
    allInventoryItems,
    backpackItems,
    editingRecord?.inventoryItemId,
    editingRecord?.itemIcon,
    editingRecord?.itemName,
    editingRecord?.itemStatus,
    t,
  ]);

  const defaultInitActivity = !editingRecord
    ? (selectableActivities.find((a) => a.id === initialActivityId) ??
      selectableActivities[0])
    : undefined;

  const [targetType, setTargetType] = useState<"ACTIVITY" | "ITEM">(() => {
    if (editingRecord) {
      return editingRecord.inventoryItemId ? "ITEM" : "ACTIVITY";
    }
    return initialItemId ? "ITEM" : "ACTIVITY";
  });

  const [selectedActivityId, setSelectedActivityId] = useState<string>(() => {
    if (editingRecord) {
      return editingRecord.focusActivityId ?? "";
    }
    if (initialTaskId && !initialActivityId) {
      return "";
    }
    return defaultInitActivity?.id ?? "";
  });

  const [selectedItemId, setSelectedItemId] = useState<string>(() => {
    if (editingRecord) {
      return editingRecord.inventoryItemId ?? "";
    }
    if (
      initialItemId &&
      availableBackpackItems.some((b) => b.inventoryItemId === initialItemId)
    ) {
      return initialItemId;
    }
    return availableBackpackItems[0]?.inventoryItemId ?? "";
  });

  const [selectedTaskId, setSelectedTaskIdState] = useState<string>(() =>
    editingRecord ? (editingRecord.taskId ?? "") : (initialTaskId ?? ""),
  );

  const setSelectedTaskId = useCallback(
    (nextTaskId: string) => {
      if (isTaskLinkLocked) return;
      setSelectedTaskIdState(nextTaskId);
    },
    [isTaskLinkLocked],
  );

  const [recordType, setRecordType] = useState<FocusRecordType>(() =>
    editingRecord
      ? editingRecord.recordType || "POMO"
      : defaultInitActivity?.recordType || "POMO",
  );

  const [notes, setNotes] = useState(() => editingRecord?.notes ?? "");

  const resolveItemEffectiveMinutes = useCallback(
    (
      itemId: string,
      itemsList: InventoryItemResponseDTO[] = availableBackpackItems,
    ): number =>
      resolveItemEffectiveMinutesHelper({
        itemId,
        itemsList,
        isEditMode,
        editingRecord,
        editingOldDurationSeconds,
      }),
    [
      availableBackpackItems,
      editingOldDurationSeconds,
      editingRecord,
      isEditMode,
    ],
  );

  const selectedItem = availableBackpackItems.find(
    (b) => b.inventoryItemId === selectedItemId,
  );
  const selectedItemMinutes = resolveItemEffectiveMinutes(selectedItemId);
  const selectedItemEffectiveSeconds = resolveItemEffectiveSecondsHelper({
    itemId: selectedItemId,
    itemsList: availableBackpackItems,
    isEditMode,
    editingRecord,
    editingOldDurationSeconds,
  });
  const selectedActivity = selectableActivities.find(
    (a) => a.id === selectedActivityId,
  );

  const initialDurationMinutes = (() => {
    if (editingRecord) {
      return editingInitialDurationMinutes;
    }
    if (initialItemId) {
      const item = availableBackpackItems.find(
        (b) => b.inventoryItemId === initialItemId,
      );
      const mins = getItemRemainingMinutes(item?.remainingSeconds);
      if (mins > 0) return mins;
    }
    return defaultInitActivity?.targetTimeMinutes || 35;
  })();

  const initialCompletedPomos = (() => {
    if (editingRecord) {
      if (editingRecord.recordType === "POMO") {
        return editingRecord.completedPomos ?? 0;
      }
      return estimatePomosFromMinutes(editingInitialDurationMinutes);
    }
    if (
      defaultInitActivity?.targetTimeMinutes &&
      defaultInitActivity.targetTimeMinutes > 45
    ) {
      return estimatePomosFromMinutes(defaultInitActivity.targetTimeMinutes);
    }
    return 1;
  })();

  const timeWindow = useFocusManualTimeWindow({
    userTimeZone,
    targetType,
    recordType,
    selectedItemMinutes,
    isEditMode,
    editingRecord,
    editingStartParts,
    editingEndParts,
    initialDurationMinutes,
    initialCompletedPomos,
  });

  const priorFocusMinutesForDate = useMemo(() => {
    if (targetType !== "ACTIVITY") return 0;
    const filteredRecordsForYield = editingRecord
      ? records.filter((r) => r.id !== editingRecord.id)
      : records;
    return calculateRewardableMinutesForDate(
      filteredRecordsForYield,
      timeWindow.sessionDate,
      userTimeZone,
      "endTime",
    );
  }, [
    editingRecord,
    records,
    targetType,
    timeWindow.sessionDate,
    userTimeZone,
  ]);

  const effectivePomoTargetMinutes = (() => {
    if (recordType !== "POMO") return undefined;
    if (
      editingRecord &&
      (editingRecord.focusActivityId ?? "") === selectedActivityId &&
      editingRecord.pomoTargetMinutes
    ) {
      return editingRecord.pomoTargetMinutes;
    }
    return selectedActivity?.targetTimeMinutes;
  })();

  const linkedTaskEffortNotice = useMemo(() => {
    if (
      targetType !== "ACTIVITY" ||
      !selectedTaskId ||
      timeWindow.durationMinutes <= 0
    ) {
      return null;
    }
    const linkedTask = focusableTasks.find(
      (task) => task.id === selectedTaskId && !task.completed,
    );
    if (!linkedTask) return null;

    const isDailyTask = linkedTask.type === "daily";
    const isSessionToday = timeWindow.sessionDate === timeWindow.maxDate;
    if (isDailyTask && !isSessionToday) {
      return null;
    }

    const baseMinutes = resolveRelevantTaskFocusMinutes(
      linkedTask.type,
      linkedTask.todayFocusMinutes,
      linkedTask.totalFocusMinutes,
    );
    const isEditingSameTask = editingRecord?.taskId === linkedTask.id;
    const oldContribution = (() => {
      if (!isEditingSameTask || !editingRecord) return 0;
      const oldDuration = Math.max(0, editingRecord.durationMinutes);
      if (!isDailyTask) return oldDuration;
      return editingEndParts?.dateKey === timeWindow.maxDate ? oldDuration : 0;
    })();

    const projectedMinutes = Math.max(
      0,
      baseMinutes - oldContribution + timeWindow.durationMinutes,
    );
    const projectedProgress = getTaskFocusEffortProgress(
      projectedMinutes,
      linkedTask.type,
      resolveFocusableTaskBaselineTier(linkedTask),
    );
    if (!projectedProgress?.hasReachedLimitZone) {
      return null;
    }

    const formattedTime = formatFocusMinutes(projectedProgress.focusedMinutes);
    const title = isGamified
      ? t("taskEffortCapTitle")
      : t("taskEffortCapTitleProductivity");

    if (projectedProgress.zone === "max_cap") {
      const message = isDailyTask
        ? t(
            isGamified
              ? "taskEffortMaxCapNoticeDaily"
              : "taskEffortMaxCapNoticeDailyProductivity",
            { task: linkedTask.title },
          )
        : t(
            isGamified
              ? "taskEffortMaxCapNoticeTodo"
              : "taskEffortMaxCapNoticeTodoProductivity",
            { task: linkedTask.title },
          );
      return {
        tone: "info" as const,
        zone: projectedProgress.zone,
        title,
        message,
      };
    }

    if (projectedProgress.zone === "soft_cap") {
      return {
        tone: "warning" as const,
        zone: projectedProgress.zone,
        title,
        message: t(
          isGamified
            ? "taskEffortSoftCapNotice"
            : "taskEffortSoftCapNoticeProductivity",
          { task: linkedTask.title, time: formattedTime },
        ),
      };
    }

    return {
      tone: "info" as const,
      zone: projectedProgress.zone,
      title,
      message: t(
        isGamified
          ? "taskEffortFullCapNotice"
          : "taskEffortFullCapNoticeProductivity",
        { task: linkedTask.title, time: formattedTime },
      ),
    };
  }, [
    editingEndParts?.dateKey,
    editingRecord,
    focusableTasks,
    isGamified,
    selectedTaskId,
    t,
    targetType,
    timeWindow.durationMinutes,
    timeWindow.maxDate,
    timeWindow.sessionDate,
  ]);

  const rewardEstimate = useMemo(() => {
    if (targetType === "ITEM") {
      return toFocusRewardEstimate(
        calculateFocusRewardEstimate(
          "ITEM",
          recordType,
          timeWindow.durationMinutes,
          0,
          0,
          locale,
          undefined,
          isGamified,
        ),
        {
          durationMinutes: timeWindow.durationMinutes,
          completedPomos: 0,
          recordType,
          locale,
        },
        locale,
      );
    }

    const estimatedRewards = calculateFocusRewardEstimate(
      targetType,
      recordType,
      timeWindow.durationMinutes,
      timeWindow.completedPomos,
      priorFocusMinutesForDate,
      locale,
      effectivePomoTargetMinutes,
      isGamified,
    );

    const baseEstimate = toFocusRewardEstimate(
      estimatedRewards,
      {
        durationMinutes: timeWindow.durationMinutes,
        completedPomos: timeWindow.completedPomos,
        recordType,
        locale,
      },
      locale,
    );

    if (!editingRecord) {
      if (!linkedTaskEffortNotice) {
        return baseEstimate;
      }
      return {
        ...baseEstimate,
        notices: [
          ...(baseEstimate.notices ?? []),
          {
            tone: linkedTaskEffortNotice.tone,
            title: linkedTaskEffortNotice.title,
            message: linkedTaskEffortNotice.message,
          },
        ],
      };
    }

    const oldXp = editingRecord.xpEarned ?? 0;
    const oldCoins = Number(editingRecord.coinsEarned ?? 0);
    const xpDelta = estimatedRewards.xp - oldXp;
    const coinsDelta =
      Math.round((estimatedRewards.coins - oldCoins) * 100) / 100;

    const deltaValue =
      xpDelta === 0 && coinsDelta === 0
        ? t("editDeltaNoChange")
        : isGamified
          ? `${formatSignedInt(xpDelta)} XP • ${formatSignedCoins(coinsDelta, locale)} ${t("coinsUnitShort")}`
          : `${formatSignedInt(xpDelta)} pts • ${formatSignedCoins(coinsDelta, locale)}`;

    const nextBreakdown = [
      ...(baseEstimate.breakdown ?? []),
      {
        label: t("editDeltaLabel"),
        value: deltaValue,
      },
    ];

    const nextNotices = [...(baseEstimate.notices ?? [])];
    if (xpDelta < 0 || coinsDelta < 0) {
      const hasInsufficientReversal = Boolean(
        evaluateClientPartialReversal(
          xpDelta < 0 ? -xpDelta : 0,
          coinsDelta < 0 ? -coinsDelta : 0,
          userTotalXp !== undefined || userCurrentCoins !== undefined
            ? { totalXp: userTotalXp, currentCoins: userCurrentCoins }
            : null,
        ),
      );
      nextNotices.push({
        tone: hasInsufficientReversal ? "warning" : "info",
        title: t("editNegativeAdjustmentTitle"),
        message: t(
          isGamified
            ? "editNegativeAdjustmentMessage"
            : "editNegativeAdjustmentMessageProductivity",
        ),
      });
    }

    if (linkedTaskEffortNotice) {
      nextNotices.push({
        tone: linkedTaskEffortNotice.tone,
        title: linkedTaskEffortNotice.title,
        message: linkedTaskEffortNotice.message,
      });
    }

    return {
      ...baseEstimate,
      breakdown: nextBreakdown,
      notices: nextNotices,
    };
  }, [
    editingRecord,
    effectivePomoTargetMinutes,
    isGamified,
    linkedTaskEffortNotice,
    locale,
    priorFocusMinutesForDate,
    recordType,
    t,
    targetType,
    timeWindow.completedPomos,
    timeWindow.durationMinutes,
    userCurrentCoins,
    userTotalXp,
  ]);

  const translator = (key: string, values?: Record<string, string | number>) =>
    t(key as never, values as never);

  const willCompleteItem = Boolean(
    targetType === "ITEM" &&
      selectedItem &&
      selectedItemMinutes > 0 &&
      timeWindow.durationMinutes >= selectedItemMinutes &&
      (!isEditMode || selectedItem.status !== "CONSUMED"),
  );

  const submission = useFocusManualSubmission({
    t: translator,
    locale,
    isGamified,
    userTimeZone,
    targetType,
    isOrphanedFreeSession,
    hasFocusableTasks: focusableTasks.length > 0,
    selectedActivityId,
    selectedTaskId,
    selectedItemId,
    selectedItemMinutes,
    selectedItemEffectiveSeconds,
    willCompleteItem,
    selectableActivities,
    availableBackpackItems,
    recordType,
    durationMinutes: timeWindow.durationMinutes,
    completedPomos: timeWindow.completedPomos,
    effectivePomoTargetMinutes,
    sessionDate: timeWindow.sessionDate,
    startTimeStr: timeWindow.startTimeStr,
    endTimeStr: timeWindow.endTimeStr,
    notes,
    maxLimit: timeWindow.resolveMaxDurationLimit(),
    editingRecord,
    editingStartParts,
    editingEndParts,
    editingInitialDurationMinutes,
    editingOldDurationSeconds,
    onSuccess,
    onRecordUpdated,
    onClose,
  });

  const handleTargetTypeChange = (type: "ACTIVITY" | "ITEM") => {
    if (isEditMode) return;
    submission.resetValidation();
    setTargetType(type);
    if (type === "ITEM") {
      const item =
        availableBackpackItems.find(
          (b) => b.inventoryItemId === selectedItemId,
        ) ?? availableBackpackItems[0];
      if (item) {
        setSelectedItemId(item.inventoryItemId || "");
        const mins = getItemRemainingMinutes(item.remainingSeconds);
        if (mins > 0) {
          timeWindow.syncDurationWithWindow(mins, recordType, mins, "ITEM");
        }
      }
    } else if (timeWindow.durationMinutes > MAX_MANUAL_FOCUS_MINUTES) {
      timeWindow.syncDurationWithWindow(
        MAX_MANUAL_FOCUS_MINUTES,
        recordType,
        MAX_MANUAL_FOCUS_MINUTES,
        "ACTIVITY",
      );
    }
  };

  const handleSelectActivity = (actId: string) => {
    setSelectedActivityId(actId);
    if (isEditMode) return;
    const act = selectableActivities.find((a) => a.id === actId);
    if (act?.recordType) {
      setRecordType(act.recordType);
    }
    if (act?.targetTimeMinutes) {
      timeWindow.syncDurationWithWindow(
        act.targetTimeMinutes,
        act.recordType ?? recordType,
        MAX_MANUAL_FOCUS_MINUTES,
        "ACTIVITY",
      );
    }
  };

  const handleSelectBackpackItem = (itemId: string) => {
    setSelectedItemId(itemId);
    const itemMins = resolveItemEffectiveMinutes(itemId);
    if (isEditMode) {
      if (itemMins > 0 && timeWindow.durationMinutes > itemMins) {
        timeWindow.syncDurationWithWindow(
          itemMins,
          recordType,
          itemMins,
          "ITEM",
        );
      }
      return;
    }
    if (itemMins > 0) {
      timeWindow.syncDurationWithWindow(itemMins, recordType, itemMins, "ITEM");
    }
  };

  const handleRecordTypeChange = (nextType: FocusRecordType) => {
    setRecordType(nextType);
    if (
      nextType === "POMO" &&
      timeWindow.completedPomos <= 0 &&
      timeWindow.durationMinutes > 0
    ) {
      timeWindow.syncPomosFromMinutes(timeWindow.durationMinutes, "POMO");
    }
  };

  return {
    isEditMode,
    isTaskLinkLocked,
    isRewardLocked,
    isOrphanedFreeSession,
    isPremium,
    selectableActivities,
    availableBackpackItems,
    targetType,
    handleTargetTypeChange,
    selectedActivityId,
    handleSelectActivity,
    selectedTaskId,
    setSelectedTaskId,
    selectedItemId,
    handleSelectBackpackItem,
    recordType,
    setRecordType: handleRecordTypeChange,
    durationMinutes: timeWindow.durationMinutes,
    durationInput: timeWindow.durationInput,
    handleDurationInputChange: timeWindow.handleDurationInputChange,
    handleDurationStep: timeWindow.handleDurationStep,
    setDurationMinutes: timeWindow.handleDurationChange,
    startTimeStr: timeWindow.startTimeStr,
    endTimeStr: timeWindow.endTimeStr,
    crossesMidnight: timeWindow.crossesMidnight,
    handleStartTimeChange: timeWindow.handleStartTimeChange,
    handleEndTimeChange: timeWindow.handleEndTimeChange,
    completedPomos: timeWindow.completedPomos,
    setCompletedPomos: timeWindow.setCompletedPomos,
    maxDate: timeWindow.maxDate,
    maxActivityDurationMinutes: timeWindow.maxManualActivityMinutes,
    sessionDate: timeWindow.sessionDate,
    setSessionDate: timeWindow.setSessionDate,
    notes,
    setNotes,
    isSubmitting: submission.isSubmitting,
    fieldErrors: submission.fieldErrors,
    selectedItem,
    selectedItemMinutes,
    willCompleteItem,
    resolveItemEffectiveMinutes,
    selectedActivity,
    linkedTaskEffortNotice,
    rewardEstimate,
    handlePresetSelect: timeWindow.handlePresetSelect,
    handleCompletedPomosStep: timeWindow.handleCompletedPomosStep,
    handleSubmit: submission.handleSubmit,
    pendingPartialReversalEdit: submission.pendingPartialReversalEdit,
    isConfirmingPartialReversalEdit: submission.isConfirmingPartialReversalEdit,
    confirmPartialReversalEdit: submission.confirmPartialReversalEdit,
    cancelPartialReversalEdit: submission.cancelPartialReversalEdit,
  };
}
