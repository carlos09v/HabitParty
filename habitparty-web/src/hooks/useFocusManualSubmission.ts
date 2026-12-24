"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createFocusRecord, updateFocusRecord } from "@/actions/focusActions";
import { MAX_MANUAL_RETROACTIVE_DAYS } from "@/constants/focusRules";
import type { AppLocale } from "@/i18n/config";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusRecord,
  FocusRecordType,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import type { PartialReversalConfirmationData } from "@/types/task";
import {
  getDatePartsInTimeZone,
  getTodayDateString,
  parseTimeToMinutes,
} from "@/utils/date";
import { mapFocusRecordDtoToRecord } from "@/utils/focusMapper";
import {
  applyCreatedFocusRecordSideEffects,
  applyUpdatedFocusRecordSideEffects,
} from "@/utils/focusRecordPostSave";
import {
  buildManualRecordTimestamps,
  type ParsedRecordDateParts,
  parseWallIsoToUtcMs,
} from "@/utils/focusRecordTimeWindow";
import { markOnboardingGuideStepIfPending } from "@/utils/onboardingGuideClient";

export interface ManualRecordFieldErrors {
  target?: string;
  duration?: string;
  sessionDate?: string;
  endTime?: string;
}

interface PendingEditSubmissionContext {
  editingRecord: FocusRecord;
  payload: Parameters<typeof updateFocusRecord>[1];
  submitTz?: string | null;
  targetType: "ACTIVITY" | "ITEM";
  selectedActivityId: string;
  selectedTaskId: string;
  selectedItemId: string;
  durationMinutes: number;
  resolvedCompletedPomos: number;
  editingEndParts: ParsedRecordDateParts | null;
  todayDateKey: string;
  isSessionToday: boolean;
}

interface UseFocusManualSubmissionParams {
  t: (key: string, values?: Record<string, string | number>) => string;
  locale: AppLocale;
  isGamified: boolean;
  userTimeZone?: string | null;
  targetType: "ACTIVITY" | "ITEM";
  isOrphanedFreeSession: boolean;
  hasFocusableTasks: boolean;
  selectedActivityId: string;
  selectedTaskId: string;
  selectedItemId: string;
  selectedItemMinutes: number;
  selectedItemEffectiveSeconds: number;
  willCompleteItem: boolean;
  selectableActivities: FocusActivity[];
  availableBackpackItems: InventoryItemResponseDTO[];
  recordType: FocusRecordType;
  durationMinutes: number;
  completedPomos: number;
  effectivePomoTargetMinutes?: number;
  sessionDate: string;
  startTimeStr: string;
  endTimeStr: string;
  notes: string;
  maxLimit: number;
  editingRecord: FocusRecord | null;
  editingStartParts: ParsedRecordDateParts | null;
  editingEndParts: ParsedRecordDateParts | null;
  editingInitialDurationMinutes: number;
  editingOldDurationSeconds: number;
  onSuccess?: () => void;
  onRecordUpdated?: (updatedRecord: FocusRecord) => void;
  onClose: () => void;
}

/**
 * Gerencia validação inline acessível, foco no primeiro campo inválido
 * e submissão (criação/edição) do registro manual de foco.
 */
export function useFocusManualSubmission({
  t,
  locale,
  isGamified,
  userTimeZone,
  targetType,
  isOrphanedFreeSession,
  hasFocusableTasks,
  selectedActivityId,
  selectedTaskId,
  selectedItemId,
  selectedItemMinutes,
  selectedItemEffectiveSeconds,
  willCompleteItem,
  selectableActivities,
  availableBackpackItems,
  recordType,
  durationMinutes,
  completedPomos,
  effectivePomoTargetMinutes,
  sessionDate,
  startTimeStr,
  endTimeStr,
  notes,
  maxLimit,
  editingRecord,
  editingStartParts,
  editingEndParts,
  editingInitialDurationMinutes,
  editingOldDurationSeconds,
  onSuccess,
  onRecordUpdated,
  onClose,
}: UseFocusManualSubmissionParams) {
  const [isPending, startTransition] = useTransition();
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [validationNow, setValidationNow] = useState<Date>(() => new Date());
  const isSubmittingRef = useRef(false);
  const [pendingPartialReversalEdit, setPendingPartialReversalEdit] =
    useState<PartialReversalConfirmationData | null>(null);
  const [isConfirmingPartialReversalEdit, setIsConfirmingPartialReversalEdit] =
    useState(false);
  const pendingEditContextRef = useRef<PendingEditSubmissionContext | null>(
    null,
  );

  const computeValidationErrors = (
    referenceNow: Date,
    activeTz?: string | null,
  ): ManualRecordFieldErrors => {
    const errors: ManualRecordFieldErrors = {};

    if (
      targetType === "ACTIVITY" &&
      !isOrphanedFreeSession &&
      !selectedActivityId &&
      !selectedTaskId
    ) {
      errors.target = t(
        hasFocusableTasks
          ? "toasts.selectActivityOrTaskRequired"
          : "toasts.selectActivityRequired",
      );
    }

    if (targetType === "ITEM" && !selectedItemId) {
      errors.target = t(
        isGamified ? "toasts.noBackpackItems" : "toasts.noInventoryItems",
      );
    }

    if (durationMinutes <= 0) {
      errors.duration = t("toasts.invalidDuration");
    } else if (
      targetType === "ITEM" &&
      selectedItemMinutes > 0 &&
      durationMinutes > selectedItemMinutes
    ) {
      errors.duration = t("toasts.exceedsItemBalance", {
        minutes: selectedItemMinutes,
      });
    }

    const todayStr = getTodayDateString(referenceNow, activeTz);
    const baseDateStr = sessionDate || todayStr;
    if (baseDateStr > todayStr) {
      errors.sessionDate = t("toasts.futureDateNotAllowed");
    } else if (baseDateStr === todayStr) {
      const endMins = parseTimeToMinutes(endTimeStr);
      const nowParts = getDatePartsInTimeZone(referenceNow, activeTz);
      const nowMins = nowParts.hour * 60 + nowParts.minute;
      if (endMins !== null && endMins > nowMins) {
        errors.endTime = t("toasts.futureEndTimeNotAllowed");
      }
    }

    if (
      targetType === "ACTIVITY" &&
      durationMinutes > 0 &&
      !errors.sessionDate
    ) {
      const candidateWindow = buildManualRecordTimestamps({
        now: referenceNow,
        activeTz,
        sessionDate,
        startTimeStr,
        endTimeStr,
        durationMinutes,
        maxLimit,
        editingRecord,
        editingStartParts,
        editingEndParts,
        editingInitialDurationMinutes,
        editingOldDurationSeconds,
      });
      const isStartUnchanged = Boolean(
        editingRecord &&
          editingStartParts &&
          candidateWindow.startTime === editingStartParts.wallIso,
      );
      if (!isStartUnchanged) {
        const startWallUtcMs = parseWallIsoToUtcMs(candidateWindow.startTime);
        const nowParts = getDatePartsInTimeZone(referenceNow, activeTz);
        const nowWallUtcMs = Date.UTC(
          nowParts.year,
          nowParts.month - 1,
          nowParts.day,
          nowParts.hour,
          nowParts.minute,
          nowParts.second,
        );
        const maxRetroactiveMs =
          MAX_MANUAL_RETROACTIVE_DAYS * 24 * 60 * 60 * 1000;
        if (
          startWallUtcMs !== null &&
          startWallUtcMs < nowWallUtcMs - maxRetroactiveMs
        ) {
          errors.sessionDate = t("toasts.retroactiveDateNotAllowed", {
            days: MAX_MANUAL_RETROACTIVE_DAYS,
          });
        }
      }
    }

    return errors;
  };

  const fieldErrors: ManualRecordFieldErrors = hasAttemptedSubmit
    ? computeValidationErrors(validationNow, userTimeZone)
    : {};

  const resetValidation = () => setHasAttemptedSubmit(false);

  const focusFirstInvalidField = (errors: ManualRecordFieldErrors) => {
    let targetId: string | null = null;
    if (errors.target) {
      targetId = targetType === "ITEM" ? "select-item" : "select-activity";
    } else if (errors.duration) {
      targetId = "duration-minutes";
    } else if (errors.sessionDate) {
      targetId = "session-date";
    } else if (errors.endTime) {
      targetId = "session-end-time";
    }

    if (targetId) {
      const idToFocus = targetId;
      window.requestAnimationFrame(() => {
        document.getElementById(idToFocus)?.focus();
      });
    }
  };

  const runEditSubmission = async (
    context: PendingEditSubmissionContext,
    confirmPartialReversal: boolean,
  ) => {
    const res = await updateFocusRecord(
      context.editingRecord.id,
      context.payload,
      confirmPartialReversal,
    );

    if (res.success && res.data) {
      const matchedActivity =
        context.targetType === "ACTIVITY" && context.selectedActivityId
          ? selectableActivities.find(
              (a) => a.id === context.selectedActivityId,
            )
          : undefined;
      const matchedItem =
        context.targetType === "ITEM" && context.selectedItemId
          ? availableBackpackItems.find(
              (b) => b.inventoryItemId === context.selectedItemId,
            )
          : undefined;
      const mappedUpdated = mapFocusRecordDtoToRecord(
        res.data,
        matchedActivity,
        context.submitTz,
        matchedItem,
      );

      applyUpdatedFocusRecordSideEffects({
        editingRecord: context.editingRecord,
        resData: res.data,
        targetType: context.targetType,
        selectedTaskId: context.selectedTaskId,
        selectedItemId: context.selectedItemId,
        durationMinutes: context.durationMinutes,
        resolvedCompletedPomos: context.resolvedCompletedPomos,
        editingEndParts: context.editingEndParts,
        todayDateKey: context.todayDateKey,
        isSessionToday: context.isSessionToday,
        isGamified,
        locale,
        t,
      });

      pendingEditContextRef.current = null;
      setPendingPartialReversalEdit(null);
      onRecordUpdated?.(mappedUpdated);
      onSuccess?.();
      onClose();
      return;
    }

    if (
      !res.success &&
      res.requiresPartialReversalConfirmation &&
      res.partialReversal
    ) {
      pendingEditContextRef.current = context;
      setPendingPartialReversalEdit(res.partialReversal);
      return;
    }

    toast.error(
      (!res.success ? res.error : undefined) || t("toasts.updateFailed"),
    );
  };

  const confirmPartialReversalEdit = async () => {
    const context = pendingEditContextRef.current;
    if (!context || isConfirmingPartialReversalEdit) return;
    setIsConfirmingPartialReversalEdit(true);
    try {
      await runEditSubmission(context, true);
    } catch {
      toast.error(t("toasts.unexpectedError"));
    } finally {
      setIsConfirmingPartialReversalEdit(false);
    }
  };

  const cancelPartialReversalEdit = () => {
    if (isConfirmingPartialReversalEdit) return;
    pendingEditContextRef.current = null;
    setPendingPartialReversalEdit(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      isSubmittingRef.current ||
      pendingPartialReversalEdit ||
      isConfirmingPartialReversalEdit
    ) {
      return;
    }

    const now = new Date();
    setValidationNow(now);
    const activeTz = useUserStore.getState().user?.timezone ?? userTimeZone;
    const errors = computeValidationErrors(now, activeTz);

    if (Object.keys(errors).length > 0) {
      setHasAttemptedSubmit(true);
      focusFirstInvalidField(errors);
      return;
    }

    if (targetType === "ITEM" && selectedItemId) {
      const timerState = useFocusTimerStore.getState();
      if (
        timerState.target?.type === "inventory" &&
        timerState.target.id === selectedItemId &&
        (timerState.isActive || timerState.elapsedSeconds > 0)
      ) {
        toast.info(t("toasts.itemTimerActiveConflict"));
        return;
      }
    }

    isSubmittingRef.current = true;
    startTransition(async () => {
      try {
        const submitNow = new Date();
        const submitTz = useUserStore.getState().user?.timezone ?? activeTz;
        const exactDurationSeconds =
          targetType === "ITEM" &&
          willCompleteItem &&
          selectedItemEffectiveSeconds > 0
            ? Math.min(durationMinutes * 60, selectedItemEffectiveSeconds)
            : undefined;

        const { startTime, endTime, todayDateKey, isSessionToday } =
          buildManualRecordTimestamps({
            now: submitNow,
            activeTz: submitTz,
            sessionDate,
            startTimeStr,
            endTimeStr,
            durationMinutes,
            maxLimit,
            exactDurationSeconds,
            editingRecord,
            editingStartParts,
            editingEndParts,
            editingInitialDurationMinutes,
            editingOldDurationSeconds,
          });

        const resolvedCompletedPomos =
          targetType !== "ITEM" && recordType === "POMO" ? completedPomos : 0;
        const resolvedPomoTargetMinutes =
          targetType !== "ITEM" && recordType === "POMO"
            ? effectivePomoTargetMinutes
            : undefined;

        const basePayload = {
          focusActivityId:
            targetType === "ACTIVITY" && selectedActivityId
              ? selectedActivityId
              : undefined,
          taskId:
            targetType === "ACTIVITY" && selectedTaskId
              ? selectedTaskId
              : undefined,
          inventoryItemId: targetType === "ITEM" ? selectedItemId : undefined,
          recordType:
            targetType === "ITEM" ? ("STOPWATCH" as const) : recordType,
          completedPomos: resolvedCompletedPomos,
          pomoTargetMinutes: resolvedPomoTargetMinutes,
          autoConsumeOnDepletion: willCompleteItem ? true : undefined,
          startTime,
          endTime,
        };

        if (editingRecord) {
          await runEditSubmission(
            {
              editingRecord,
              payload: {
                ...basePayload,
                notes: notes.trim(),
              },
              submitTz,
              targetType,
              selectedActivityId,
              selectedTaskId,
              selectedItemId,
              durationMinutes,
              resolvedCompletedPomos,
              editingEndParts,
              todayDateKey,
              isSessionToday,
            },
            false,
          );
          return;
        }

        const res = await createFocusRecord({
          ...basePayload,
          notes: notes.trim() || undefined,
        });

        if (res.success) {
          if (targetType === "ACTIVITY") {
            markOnboardingGuideStepIfPending("COMPLETE_FIRST_FOCUS");
          }
          applyCreatedFocusRecordSideEffects({
            resData: res.data,
            targetType,
            selectedTaskId,
            selectedItemId,
            durationMinutes,
            resolvedCompletedPomos,
            todayDateKey,
            isSessionToday,
            isGamified,
            locale,
            t,
          });
          onSuccess?.();
          onClose();
        } else {
          toast.error(res.error || t("toasts.saveFailed"));
        }
      } catch {
        toast.error(t("toasts.unexpectedError"));
      } finally {
        isSubmittingRef.current = false;
      }
    });
  };

  return {
    isSubmitting: isPending,
    fieldErrors,
    resetValidation,
    handleSubmit,
    pendingPartialReversalEdit,
    isConfirmingPartialReversalEdit,
    confirmPartialReversalEdit,
    cancelPartialReversalEdit,
  };
}
