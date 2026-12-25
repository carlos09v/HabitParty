"use client";

import {
  Clock,
  Columns3,
  Hourglass,
  Info,
  Loader2,
  Lock,
  RotateCcw,
  Target,
  Timer,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { listUserBoardColumnOptions } from "@/actions/boardColumnActions";
import {
  createFocusActivity,
  updateFocusActivity,
} from "@/actions/focusActions";
import { FocusModalFooter } from "@/components/focus/modals/FocusModalFooter";
import { BaseModal } from "@/components/ui/BaseModal";
import { DurationHoursBadge } from "@/components/ui/DurationHoursBadge";
import { IconPickerPopover } from "@/components/ui/IconPickerPopover";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Input } from "@/components/ui/Input";
import { NumberStepperInput } from "@/components/ui/NumberStepperInput";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { FOCUS_ICONS } from "@/constants/focusIcons";
import { DEFAULT_POMO_MINUTES } from "@/constants/focusRules";
import { getColumnIcon } from "@/constants/routine";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusColumnOption,
  FocusRecordType,
} from "@/types/focus";
import { cn } from "@/utils";
import { suggestFocusIconFromName } from "@/utils/iconSuggestion";
import { soundEffects } from "@/utils/soundEffects";

interface FocusActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  activityToEdit?: FocusActivity | null;
  allActivities?: FocusActivity[];
  columnOptions?: FocusColumnOption[];
  onSuccess?: (savedActivity?: FocusActivity, isEditing?: boolean) => void;
}

const MAX_FOCUS_ACTIVITY_NAME_LENGTH = 30;

export function FocusActivityModal({
  isOpen,
  onClose,
  activityToEdit,
  allActivities,
  columnOptions: propColumnOptions,
  onSuccess,
}: FocusActivityModalProps) {
  const t = useTranslations("focus.activityModal");
  const isPremium = useUserStore((s) => s.is_Premium);
  const isEditing = Boolean(activityToEdit);
  const durationHoursHintId = useId();
  const linkedColumnsHintId = useId();
  const checkboxIdPrefix = useId();

  const [name, setName] = useState("");
  const [icon, setIcon] = useState("book");
  const [hasManuallyChangedIcon, setHasManuallyChangedIcon] = useState(false);
  const [recordType, setRecordType] = useState<FocusRecordType>("POMO");
  const [targetTimeMinutes, setTargetTimeMinutes] =
    useState(DEFAULT_POMO_MINUTES);
  const [targetMinutesDraft, setTargetMinutesDraft] = useState(
    String(DEFAULT_POMO_MINUTES),
  );
  const [selectedColumnIds, setSelectedColumnIds] = useState<string[]>([]);
  const [loadedColumnOptions, setLoadedColumnOptions] = useState<
    FocusColumnOption[]
  >(propColumnOptions ?? []);
  const [isLoadingColumns, setIsLoadingColumns] = useState(false);
  const [columnsLoadError, setColumnsLoadError] = useState(false);
  const columnsRequestIdRef = useRef(0);
  const [columnsReady, setColumnsReady] = useState(
    propColumnOptions !== undefined,
  );
  const [hasManuallyChangedColumns, setHasManuallyChangedColumns] =
    useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveColumnOptions = propColumnOptions ?? loadedColumnOptions;

  const activityNameById = useMemo(
    () => new Map((allActivities ?? []).map((act) => [act.id, act.name])),
    [allActivities],
  );

  const loadColumnOptions = useCallback(() => {
    const requestId = ++columnsRequestIdRef.current;
    setIsLoadingColumns(true);
    setColumnsLoadError(false);
    void listUserBoardColumnOptions()
      .then((res) => {
        if (requestId !== columnsRequestIdRef.current) return;
        if (res.success) {
          setLoadedColumnOptions(res.data ?? []);
          setColumnsReady(true);
        } else {
          setColumnsLoadError(true);
          setColumnsReady(false);
        }
      })
      .catch(() => {
        if (requestId === columnsRequestIdRef.current) {
          setColumnsLoadError(true);
          setColumnsReady(false);
        }
      })
      .finally(() => {
        if (requestId === columnsRequestIdRef.current) {
          setIsLoadingColumns(false);
        }
      });
  }, []);

  useEffect(() => {
    if (propColumnOptions !== undefined) {
      setLoadedColumnOptions(propColumnOptions);
      setColumnsLoadError(false);
      setColumnsReady(true);
    }
  }, [propColumnOptions]);

  useEffect(() => {
    if (!isOpen || propColumnOptions !== undefined) return;
    loadColumnOptions();
    return () => {
      columnsRequestIdRef.current += 1;
    };
  }, [isOpen, propColumnOptions, loadColumnOptions]);

  useEffect(() => {
    if (isOpen) {
      setHasAttemptedSubmit(false);
      setHasManuallyChangedColumns(false);
      if (activityToEdit) {
        const initMins =
          activityToEdit.targetTimeMinutes || DEFAULT_POMO_MINUTES;
        setName(activityToEdit.name);
        setIcon(activityToEdit.icon || "book");
        setRecordType(activityToEdit.recordType || "POMO");
        setTargetTimeMinutes(initMins);
        setTargetMinutesDraft(String(initMins));
        // Preserva o ícone existente ao renomear uma atividade já salva.
        setHasManuallyChangedIcon(true);
        setSelectedColumnIds(activityToEdit.linkedColumnIds ?? []);
      } else {
        setName("");
        setIcon("book");
        setRecordType("POMO");
        setTargetTimeMinutes(DEFAULT_POMO_MINUTES);
        setTargetMinutesDraft(String(DEFAULT_POMO_MINUTES));
        setHasManuallyChangedIcon(false);
        setSelectedColumnIds([]);
      }
    }
  }, [isOpen, activityToEdit]);

  // Fallback caso `activityToEdit.linkedColumnIds` não estivesse populado no chamador (ex.: cache antigo sem o campo)
  useEffect(() => {
    if (
      !isOpen ||
      !activityToEdit ||
      hasManuallyChangedColumns ||
      activityToEdit.linkedColumnIds !== undefined
    ) {
      return;
    }
    const inferred = effectiveColumnOptions
      .filter(
        (col) =>
          col.isVisible !== false &&
          col.includeInFocus !== false &&
          col.linkedFocusActivityId === activityToEdit.id,
      )
      .map((col) => col.id)
      .filter((id): id is string => Boolean(id));
    if (inferred.length > 0) {
      setSelectedColumnIds(inferred);
    }
  }, [
    isOpen,
    activityToEdit,
    effectiveColumnOptions,
    hasManuallyChangedColumns,
  ]);

  const groupedColumnOptions = useMemo(() => {
    const groups = new Map<
      string,
      {
        workspaceId: string;
        workspaceName: string;
        columns: FocusColumnOption[];
      }
    >();
    for (const col of effectiveColumnOptions) {
      if (!col.id) continue;
      if (col.isVisible === false && !selectedColumnIds.includes(col.id)) {
        continue;
      }
      const wsKey = col.workspaceId || "__default";
      const entry = groups.get(wsKey) ?? {
        workspaceId: wsKey,
        workspaceName: col.workspaceName || "",
        columns: [],
      };
      entry.columns.push(col);
      groups.set(wsKey, entry);
    }
    return Array.from(groups.values());
  }, [effectiveColumnOptions, selectedColumnIds]);

  const hasMultipleWorkspaces = groupedColumnOptions.length > 1;

  const toggleColumnSelection = (columnId: string) => {
    setHasManuallyChangedColumns(true);
    setSelectedColumnIds((prev) =>
      prev.includes(columnId)
        ? prev.filter((id) => id !== columnId)
        : [...prev, columnId],
    );
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value.slice(0, MAX_FOCUS_ACTIVITY_NAME_LENGTH);
    setName(newName);

    if (!hasManuallyChangedIcon) {
      const suggested = suggestFocusIconFromName(newName, isPremium);
      if (suggested) {
        setIcon(suggested);
      }
    }
  };

  const clampTargetMinutes = (raw: string): number => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return DEFAULT_POMO_MINUTES;
    return Math.min(180, Math.max(5, parsed));
  };

  const nameError =
    hasAttemptedSubmit && !name.trim() ? t("nameRequired") : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setHasAttemptedSubmit(true);
      window.requestAnimationFrame(() => {
        document.getElementById("activity-name")?.focus();
      });
      return;
    }

    const effectiveMinutes = clampTargetMinutes(targetMinutesDraft);
    setTargetTimeMinutes(effectiveMinutes);
    setTargetMinutesDraft(String(effectiveMinutes));

    const linkedColumnPayload = columnsReady
      ? { linkedColumnIds: selectedColumnIds }
      : {};

    setIsSubmitting(true);
    try {
      if (isEditing && activityToEdit) {
        const res = await updateFocusActivity(activityToEdit.id, {
          name: name.trim(),
          icon,
          recordType,
          pomoTimeMinutes: recordType === "POMO" ? effectiveMinutes : undefined,
          ...linkedColumnPayload,
        });

        if (res.success) {
          useFocusTimerStore.getState().syncTargetMetadata({
            id: activityToEdit.id,
            name: name.trim(),
            icon,
            recordType,
            targetMinutes: recordType === "POMO" ? effectiveMinutes : undefined,
          });
          toast.success(t("updateSuccess"));
          onSuccess?.(
            {
              ...activityToEdit,
              name: res.data?.name || name.trim(),
              icon: res.data?.icon || icon,
              recordType: res.data?.recordType || recordType,
              targetTimeMinutes:
                recordType === "POMO"
                  ? (res.data?.targetTimeMinutes ?? effectiveMinutes)
                  : undefined,
              linkedColumnIds: res.data?.linkedColumnIds ?? selectedColumnIds,
            },
            true,
          );
          onClose();
        } else {
          toast.error(res.error || t("updateError"));
        }
      } else {
        const res = await createFocusActivity({
          name: name.trim(),
          icon,
          recordType,
          targetTimeMinutes:
            recordType === "POMO" ? effectiveMinutes : undefined,
          ...linkedColumnPayload,
        });

        if (res.success) {
          soundEffects.playCreateSound();
          toast.success(t("createSuccess", { name: name.trim() }), {
            description:
              recordType === "POMO"
                ? t("createSuccessPomoDesc", { minutes: effectiveMinutes })
                : t("createSuccessStopwatchDesc"),
          });
          onSuccess?.(
            {
              id: res.data?.id || `act-${Date.now()}`,
              name: res.data?.name || name.trim(),
              icon: res.data?.icon || icon,
              orderIndex: res.data?.orderIndex ?? 0,
              recordType: res.data?.recordType || recordType,
              targetTimeMinutes:
                recordType === "POMO"
                  ? (res.data?.targetTimeMinutes ?? effectiveMinutes)
                  : undefined,
              linkedColumnIds: res.data?.linkedColumnIds ?? selectedColumnIds,
            },
            false,
          );
          onClose();
        } else {
          toast.error(res.error || t("createError"));
        }
      }
    } catch {
      toast.error(t("unexpectedError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      headerIcon={<Target size={20} aria-hidden="true" />}
      headerIconVariant="plain"
      headerIconClassName="text-neutral-300"
      title={isEditing ? t("editTitle") : t("createTitle")}
      description={isEditing ? t("editDescription") : t("createDescription")}
      preventClose={isSubmitting}
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* Coluna 1: Dados básicos e modo de foco */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Nome da Atividade e Ícone Integrados */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <label
                    htmlFor="activity-name"
                    className="text-body-s text-neutral-100 font-medium"
                  >
                    {t("nameLabel")}{" "}
                    <span className="text-gold-ink dark:text-gold">*</span>
                  </label>
                  <InfoTooltip
                    title={t("entertainmentWarningTitle")}
                    icon={
                      <Info
                        size={14}
                        className="text-primary dark:text-primary-light shrink-0"
                        aria-hidden="true"
                      />
                    }
                    triggerLabel={t("entertainmentWarningPill")}
                    size={12}
                    align="left"
                    side="bottom"
                    ariaLabel={t("entertainmentWarningTitle")}
                    triggerClassName="bg-surface/80 border-neutral-700/80 text-neutral-400 hover:text-primary hover:bg-primary/10 hover:border-primary/35 focus:text-primary dark:bg-white/5 dark:border-white/10 dark:text-neutral-400 dark:hover:text-primary-light dark:hover:bg-primary/15 dark:hover:border-primary-light/35 dark:focus:text-primary-light"
                  >
                    <p className="text-neutral-300 leading-relaxed text-label-g">
                      {t("entertainmentWarning")}
                    </p>
                  </InfoTooltip>
                </div>
                <span
                  className={cn(
                    "text-tiny font-mono tabular-nums transition-colors shrink-0",
                    name.length >= MAX_FOCUS_ACTIVITY_NAME_LENGTH
                      ? "text-gold-ink dark:text-gold font-semibold"
                      : "text-neutral-400",
                  )}
                >
                  {name.length}/{MAX_FOCUS_ACTIVITY_NAME_LENGTH}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <IconPickerPopover
                  options={FOCUS_ICONS}
                  value={icon}
                  onChange={(iconId) => {
                    setIcon(iconId);
                    setHasManuallyChangedIcon(true);
                  }}
                  disabled={isSubmitting}
                  title={t("iconPickerTitle")}
                />
                <div className="flex-1">
                  <Input
                    id="activity-name"
                    type="text"
                    value={name}
                    onChange={handleNameChange}
                    placeholder={t("namePlaceholder")}
                    className="h-[42px]"
                    required
                    maxLength={MAX_FOCUS_ACTIVITY_NAME_LENGTH}
                    disabled={isSubmitting}
                    error={nameError}
                  />
                </div>
              </div>
              {!nameError && (
                <span className="text-label-g text-neutral-400">
                  {t("iconHint")}
                </span>
              )}
            </div>

            {/* Tipo de Registro (Pomodoro vs Cronômetro) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-body-s text-neutral-100 font-medium">
                {t("modeLabel")}
              </span>
              <SegmentedControl
                ariaLabel={t("modeLabel")}
                value={recordType}
                onChange={setRecordType}
                options={[
                  {
                    value: "POMO",
                    label: t("modePomo"),
                    icon: Timer,
                  },
                  {
                    value: "STOPWATCH",
                    label: t("modeStopwatch"),
                    icon: Hourglass,
                  },
                ]}
              />
            </div>

            {/* Meta de tempo em minutos (apenas se Pomodoro) */}
            {recordType === "POMO" && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor="target-minutes"
                    className="text-body-s text-neutral-100 font-medium"
                  >
                    {t("cycleDurationLabel")}
                  </label>
                  <DurationHoursBadge
                    id={durationHoursHintId}
                    minutes={targetTimeMinutes}
                    className="shrink-0"
                  />
                </div>
                <NumberStepperInput
                  id="target-minutes"
                  min={5}
                  max={180}
                  step={5}
                  value={targetMinutesDraft}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTargetMinutesDraft(raw);
                    const parsed = Number.parseInt(raw, 10);
                    if (!Number.isNaN(parsed)) {
                      setTargetTimeMinutes(Math.min(180, Math.max(5, parsed)));
                    }
                  }}
                  onBlur={() => {
                    const clamped = clampTargetMinutes(targetMinutesDraft);
                    setTargetTimeMinutes(clamped);
                    setTargetMinutesDraft(String(clamped));
                  }}
                  onStep={(delta) => {
                    const next = Math.min(
                      180,
                      Math.max(5, targetTimeMinutes + delta),
                    );
                    setTargetTimeMinutes(next);
                    setTargetMinutesDraft(String(next));
                  }}
                  decrementDisabled={targetTimeMinutes <= 5 || isSubmitting}
                  incrementDisabled={targetTimeMinutes >= 180 || isSubmitting}
                  disabled={isSubmitting}
                  icon={<Clock size={16} aria-hidden="true" />}
                  aria-describedby={
                    targetTimeMinutes >= 60 ? durationHoursHintId : undefined
                  }
                  className="font-semibold"
                />
              </div>
            )}
          </div>

          {/* Coluna 2: Listas de Tarefas Vinculadas (bidirecional com /tasks) */}
          <fieldset
            aria-describedby={linkedColumnsHintId}
            className="flex flex-col gap-2 rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/55 dark:bg-white/3 p-3.5 m-0 min-w-0"
          >
            <legend className="sr-only">{t("linkedColumnsLabel")}</legend>
            <div className="flex items-center justify-between gap-2">
              <span
                aria-hidden="true"
                className="flex items-center gap-1.5 text-body-s text-neutral-100 font-medium"
              >
                <Columns3
                  size={14}
                  className="text-primary dark:text-primary-light shrink-0"
                  aria-hidden="true"
                />
                <span>{t("linkedColumnsLabel")}</span>
              </span>
              {selectedColumnIds.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-tiny font-semibold font-mono bg-primary/12 text-primary border border-primary/35 dark:bg-primary/20 dark:text-primary-light tabular-nums">
                  {t("linkedColumnsCountBadge", {
                    count: selectedColumnIds.length,
                  })}
                </span>
              )}
            </div>

            <p
              id={linkedColumnsHintId}
              className="text-label-g text-neutral-400 leading-relaxed"
            >
              {t("linkedColumnsHint")}
            </p>

            {isLoadingColumns ? (
              <div className="flex items-center gap-2 text-xs text-neutral-400 py-2">
                <Loader2
                  size={13}
                  className="motion-safe:animate-spin text-primary dark:text-primary-light shrink-0"
                  aria-hidden="true"
                />
                <span>{t("linkedColumnsLoading")}</span>
              </div>
            ) : columnsLoadError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-danger-500/30 bg-danger-500/8 px-2.5 py-2 text-xs text-danger-500">
                <span>{t("linkedColumnsLoadError")}</span>
                <button
                  type="button"
                  onClick={loadColumnOptions}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-danger-500/40 bg-card/80 hover:bg-danger-500/15 text-tiny font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>{t("linkedColumnsRetry")}</span>
                </button>
              </div>
            ) : groupedColumnOptions.length === 0 ? (
              <p className="text-tiny text-neutral-400 italic py-1">
                {t("linkedColumnsEmpty")}
              </p>
            ) : (
              <div className="flex flex-col gap-2.5 sm:max-h-48 md:max-h-60 sm:overflow-y-auto sm:overscroll-contain custom-scrollbar sm:pr-1">
                {groupedColumnOptions.map((group) => (
                  <div
                    key={group.workspaceId}
                    className="flex flex-col gap-1.5"
                  >
                    {hasMultipleWorkspaces && group.workspaceName && (
                      <span className="text-label-g font-semibold text-neutral-400 px-0.5">
                        {group.workspaceName}
                      </span>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-1.5">
                      {group.columns.map((col) => {
                        if (!col.id) return null;
                        const colId = col.id;
                        const isChecked = selectedColumnIds.includes(colId);
                        const isReadOnly = Boolean(col.isReadOnly);
                        const isLinkedElsewhere =
                          Boolean(col.linkedFocusActivityId) &&
                          col.linkedFocusActivityId !== activityToEdit?.id;
                        const otherActivityName =
                          isLinkedElsewhere && col.linkedFocusActivityId
                            ? activityNameById.get(col.linkedFocusActivityId)
                            : undefined;
                        const isHiddenInFocus = col.includeInFocus === false;
                        const ColIcon = getColumnIcon(col.icon);
                        const checkboxId = `${checkboxIdPrefix}-${colId}`;

                        return (
                          <label
                            key={colId}
                            htmlFor={checkboxId}
                            className={cn(
                              "flex items-center gap-2.5 px-2.5 py-2 pointer-coarse:min-h-[44px] rounded-lg border text-xs transition-colors select-none",
                              isReadOnly
                                ? "opacity-75 cursor-not-allowed bg-surface/60 border-neutral-600/80 dark:border-white/10"
                                : isChecked
                                  ? "cursor-pointer bg-primary/10 border-primary/45 text-neutral-50 dark:bg-primary/18 dark:border-primary-light/45"
                                  : "cursor-pointer bg-card/70 dark:bg-surface/65 border-neutral-700/75 dark:border-white/12 text-neutral-200 hover:border-primary/40",
                            )}
                          >
                            <input
                              id={checkboxId}
                              type="checkbox"
                              checked={isChecked}
                              disabled={isReadOnly || isSubmitting}
                              onChange={() => toggleColumnSelection(colId)}
                              className="checkbox-custom"
                            />
                            <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                              <span className="flex items-center gap-1.5 min-w-0 font-semibold leading-tight">
                                <ColIcon
                                  size={12}
                                  className="shrink-0 text-primary dark:text-primary-light"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{col.name}</span>
                              </span>
                              {isReadOnly ? (
                                <span className="inline-flex items-center gap-1 text-label-s text-gold-ink dark:text-gold">
                                  <Lock size={9} aria-hidden="true" />
                                  <span>{t("linkedColumnsReadOnly")}</span>
                                </span>
                              ) : isLinkedElsewhere ? (
                                <span className="text-label-s text-neutral-400 truncate">
                                  {otherActivityName
                                    ? t("linkedColumnsOtherActivityNamed", {
                                        activity: otherActivityName,
                                      })
                                    : t("linkedColumnsOtherActivity")}
                                </span>
                              ) : isHiddenInFocus ? (
                                <span className="text-label-s text-neutral-400">
                                  {t("linkedColumnsHiddenInFocus")}
                                </span>
                              ) : null}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </fieldset>
        </div>

        <FocusModalFooter
          cancelLabel={t("cancel")}
          submitLabel={isEditing ? t("saveChanges") : t("createSubmit")}
          submittingLabel={t("saving")}
          isSubmitting={isSubmitting}
          onCancel={onClose}
        />
      </form>
    </BaseModal>
  );
}
