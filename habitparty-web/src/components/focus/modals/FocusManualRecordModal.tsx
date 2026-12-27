"use client";

import { CheckCircle2, History, Info, Lock, Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FocusManualScheduleFields } from "@/components/focus/modals/FocusManualScheduleFields";
import { FocusManualTargetFields } from "@/components/focus/modals/FocusManualTargetFields";
import { FocusModalFooter } from "@/components/focus/modals/FocusModalFooter";
import { BaseModal } from "@/components/ui/BaseModal";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import { PartialReversalWarningBox } from "@/components/ui/PartialReversalWarningBox";
import { RewardPreview } from "@/components/ui/reward/RewardPreview";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusManualRecordForm } from "@/hooks/useFocusManualRecordForm";
import type { AppLocale } from "@/i18n/config";
import type {
  FocusActivity,
  FocusableTaskItem,
  FocusRecord,
} from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { formatCoins } from "@/utils";

interface FocusManualRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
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
}

export function FocusManualRecordModal(props: FocusManualRecordModalProps) {
  if (!props.isOpen) return null;

  const formKey = props.editingRecord
    ? `edit-${props.editingRecord.id}`
    : `new-${props.initialActivityId ?? ""}-${props.initialItemId ?? ""}-${props.initialTaskId ?? ""}`;

  return <FocusManualRecordModalContent key={formKey} {...props} />;
}

function FocusManualRecordModalContent({
  isOpen,
  onClose,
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
}: FocusManualRecordModalProps) {
  const t = useTranslations("focus.manualRecord");
  const tPartialReversal = useTranslations(
    "ui.confirmationModal.partialReversal",
  );
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const effectiveFocusableTasks: FocusableTaskItem[] =
    editingRecord?.taskId &&
    !focusableTasks.some((task) => task.id === editingRecord.taskId)
      ? [
          {
            id: editingRecord.taskId,
            title: editingRecord.taskNameSnapshot || t("taskTypeTodoLabel"),
            type: "todo" as const,
            completed: true,
          },
          ...focusableTasks,
        ]
      : focusableTasks;

  const form = useFocusManualRecordForm({
    isOpen,
    activities,
    backpackItems,
    allInventoryItems,
    focusableTasks: effectiveFocusableTasks,
    records,
    editingRecord,
    initialActivityId,
    initialItemId,
    initialTaskId,
    onSuccess,
    onRecordUpdated,
    onClose,
  });

  const isItemMode = form.targetType === "ITEM";
  const pendingPartialReversal = form.pendingPartialReversalEdit;

  const partialReversalTitle = (() => {
    if (!pendingPartialReversal) return "";
    const goldLabel = isGamified
      ? tPartialReversal("goldLabel")
      : tPartialReversal("goldLabelProductivity");
    const xpLabel = isGamified
      ? tPartialReversal("xpLabel")
      : tPartialReversal("xpLabelProductivity");
    if (
      pendingPartialReversal.insufficientCoins &&
      pendingPartialReversal.insufficientXp
    ) {
      return tPartialReversal("editModalTitleBoth", { goldLabel, xpLabel });
    }
    if (pendingPartialReversal.insufficientCoins) {
      return tPartialReversal("editModalTitleCoins");
    }
    return tPartialReversal("editModalTitleXp", { xpLabel });
  })();

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        size="lg"
        preventClose={
          form.isSubmitting ||
          Boolean(pendingPartialReversal) ||
          form.isConfirmingPartialReversalEdit
        }
        headerIconVariant="plain"
        headerIconClassName="text-neutral-300"
        headerIcon={
          form.isEditMode ? (
            <Pencil size={20} aria-hidden="true" />
          ) : (
            <History size={20} aria-hidden="true" />
          )
        }
        title={form.isEditMode ? t("editTitle") : t("title")}
        headerBadge={
          <span className="text-tiny font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30 dark:bg-primary/18 dark:text-primary-light dark:border-primary/35">
            {form.isEditMode ? t("editBadge") : t("manualBadge")}
          </span>
        }
        description={form.isEditMode ? t("editDescription") : t("description")}
      >
        <form
          noValidate
          onSubmit={form.handleSubmit}
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            <FocusManualTargetFields
              isGamified={isGamified}
              isEditMode={form.isEditMode}
              isTaskLinkLocked={form.isTaskLinkLocked}
              isPremium={form.isPremium}
              totalActivitiesCount={activities.length}
              targetType={form.targetType}
              onTargetTypeChange={form.handleTargetTypeChange}
              selectableActivities={form.selectableActivities}
              selectedActivityId={form.selectedActivityId}
              selectedActivity={form.selectedActivity}
              onSelectActivity={form.handleSelectActivity}
              effectiveFocusableTasks={effectiveFocusableTasks}
              selectedTaskId={form.selectedTaskId}
              onSelectTask={form.setSelectedTaskId}
              availableBackpackItems={form.availableBackpackItems}
              selectedItemId={form.selectedItemId}
              selectedItem={form.selectedItem}
              selectedItemMinutes={form.selectedItemMinutes}
              resolveItemEffectiveMinutes={form.resolveItemEffectiveMinutes}
              onSelectBackpackItem={form.handleSelectBackpackItem}
              recordType={form.recordType}
              onRecordTypeChange={form.setRecordType}
              notes={form.notes}
              onNotesChange={form.setNotes}
              targetError={form.fieldErrors.target}
            />

            <FocusManualScheduleFields
              isEditMode={form.isEditMode}
              isItemMode={isItemMode}
              willCompleteItem={form.willCompleteItem}
              recordType={form.recordType}
              selectedItemMinutes={form.selectedItemMinutes}
              durationMinutes={form.durationMinutes}
              durationInput={form.durationInput}
              onDurationInputChange={form.handleDurationInputChange}
              onDurationStep={form.handleDurationStep}
              onPresetSelect={form.handlePresetSelect}
              completedPomos={form.completedPomos}
              onCompletedPomosStep={form.handleCompletedPomosStep}
              sessionDate={form.sessionDate}
              maxDate={form.maxDate}
              maxActivityMinutes={form.maxActivityDurationMinutes}
              onSessionDateChange={form.setSessionDate}
              startTimeStr={form.startTimeStr}
              endTimeStr={form.endTimeStr}
              crossesMidnight={form.crossesMidnight}
              onStartTimeChange={form.handleStartTimeChange}
              onEndTimeChange={form.handleEndTimeChange}
              fieldErrors={form.fieldErrors}
            />
          </div>

          {!isItemMode && form.isRewardLocked && (
            <output className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs">
              <Lock
                size={15}
                className="shrink-0 mt-0.5 text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-bold">
                  {isGamified
                    ? t("rewardLockedTitle")
                    : t("rewardLockedTitleProductivity")}
                </span>
                <span className="text-label-g opacity-90 leading-snug">
                  {t(
                    isGamified
                      ? "rewardLockedDescription"
                      : "rewardLockedDescriptionProductivity",
                    {
                      xp: editingRecord?.xpEarned ?? 0,
                      coins: formatCoins(editingRecord?.coinsEarned ?? 0, {
                        locale,
                      }),
                    },
                  )}
                </span>
              </div>
            </output>
          )}

          {!isItemMode &&
            form.linkedTaskEffortNotice &&
            (form.linkedTaskEffortNotice.zone === "soft_cap" ||
              form.linkedTaskEffortNotice.zone === "max_cap") && (
              <output
                className={
                  form.linkedTaskEffortNotice.zone === "max_cap"
                    ? "flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs"
                    : "flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs"
                }
              >
                {form.linkedTaskEffortNotice.zone === "max_cap" ? (
                  <CheckCircle2
                    size={15}
                    className="shrink-0 mt-0.5 text-success-300 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    size={15}
                    className="shrink-0 mt-0.5 text-gold-ink dark:text-amber-400"
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-bold">
                    {form.linkedTaskEffortNotice.title}
                  </span>
                  <span className="text-label-g opacity-90 leading-snug">
                    {form.linkedTaskEffortNotice.message}
                  </span>
                </div>
              </output>
            )}

          <FocusModalFooter
            leftSlot={
              !isItemMode && !form.isRewardLocked ? (
                <RewardPreview
                  variant="popover"
                  estimate={form.rewardEstimate}
                  label={t("rewardEstimateLabel")}
                />
              ) : undefined
            }
            cancelLabel={t("cancelButton")}
            submitVariant={form.willCompleteItem ? "success" : "gold"}
            submitLabel={
              form.willCompleteItem
                ? t("completeItemButton")
                : form.isEditMode
                  ? t("updateSubmitButton")
                  : t("submitButton")
            }
            submittingLabel={
              form.willCompleteItem
                ? t("completingItemButton")
                : form.isEditMode
                  ? t("updatingButton")
                  : t("submittingButton")
            }
            isSubmitting={form.isSubmitting}
            onCancel={onClose}
          />
        </form>
      </BaseModal>

      {pendingPartialReversal && (
        <ConfirmationModal
          isOpen={true}
          onClose={form.cancelPartialReversalEdit}
          onConfirm={form.confirmPartialReversalEdit}
          isLoading={form.isConfirmingPartialReversalEdit}
          variant="warning"
          title={partialReversalTitle}
          confirmText={tPartialReversal("saveAnyway")}
          description={
            <div className="flex flex-col gap-3">
              <p>{tPartialReversal("editModalIntro")}</p>
              <PartialReversalWarningBox
                details={pendingPartialReversal}
                consequence={tPartialReversal(
                  isGamified
                    ? "focusEditConsequence"
                    : "focusEditConsequenceProductivity",
                )}
              />
            </div>
          }
        />
      )}
    </>
  );
}
