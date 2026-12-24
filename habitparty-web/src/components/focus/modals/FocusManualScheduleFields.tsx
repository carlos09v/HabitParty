import { CheckCircle2, Clock, Flame, Minus, Moon, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { DatePicker } from "@/components/ui/DatePicker";
import { DurationHoursBadge } from "@/components/ui/DurationHoursBadge";
import { NumberStepperInput } from "@/components/ui/NumberStepperInput";
import { TimePicker } from "@/components/ui/TimePicker";
import {
  FOCUS_MANUAL_PRESETS,
  MAX_MANUAL_FOCUS_MINUTES,
  MAX_MANUAL_RETROACTIVE_DAYS,
} from "@/constants/focusRules";
import type { ManualRecordFieldErrors } from "@/hooks/useFocusManualSubmission";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { FocusRecordType } from "@/types/focus";
import { cn } from "@/utils";
import { formatTimeDisplay } from "@/utils/date";

interface FocusManualScheduleFieldsProps {
  isEditMode: boolean;
  isItemMode: boolean;
  willCompleteItem?: boolean;
  recordType: FocusRecordType;
  selectedItemMinutes: number;
  durationMinutes: number;
  durationInput: string;
  onDurationInputChange: (raw: string) => void;
  onDurationStep: (delta: number) => void;
  onPresetSelect: (minutes: number) => void;
  completedPomos: number;
  onCompletedPomosStep: (delta: number) => void;
  sessionDate: string;
  maxDate: string;
  maxActivityMinutes?: number;
  onSessionDateChange: (date: string) => void;
  startTimeStr: string;
  endTimeStr: string;
  crossesMidnight: boolean;
  onStartTimeChange: (time: string) => void;
  onEndTimeChange: (time: string) => void;
  fieldErrors: ManualRecordFieldErrors;
}

/**
 * Coluna direita do modal de registro manual: duração, presets rápidos, ciclos Pomodoro,
 * data, janela início/fim (respeitando 12h/24h) e indicador de travessia de meia-noite.
 */
export function FocusManualScheduleFields({
  isEditMode,
  isItemMode,
  willCompleteItem = false,
  recordType,
  selectedItemMinutes,
  durationMinutes,
  durationInput,
  onDurationInputChange,
  onDurationStep,
  onPresetSelect,
  completedPomos,
  onCompletedPomosStep,
  sessionDate,
  maxDate,
  maxActivityMinutes = MAX_MANUAL_FOCUS_MINUTES,
  onSessionDateChange,
  startTimeStr,
  endTimeStr,
  crossesMidnight,
  onStartTimeChange,
  onEndTimeChange,
  fieldErrors,
}: FocusManualScheduleFieldsProps) {
  const t = useTranslations("focus.manualRecord");
  const { timeFormat } = useTimeFormat();
  const durationHoursHintId = useId();

  const minPomos = isEditMode ? 0 : 1;
  const averageMinutesPerPomo =
    completedPomos > 0
      ? Math.floor(durationMinutes / completedPomos)
      : durationMinutes;

  const maxDurationMinutes = isItemMode
    ? selectedItemMinutes > 0
      ? selectedItemMinutes
      : undefined
    : maxActivityMinutes;

  const showFullBalancePreset = isItemMode && selectedItemMinutes > 0;
  const durationPresets = isItemMode
    ? FOCUS_MANUAL_PRESETS.filter(
        (mins) => selectedItemMinutes <= 0 || mins < selectedItemMinutes,
      )
    : FOCUS_MANUAL_PRESETS;

  const remainingAfterLog = Math.max(0, selectedItemMinutes - durationMinutes);
  const formattedStartTime = formatTimeDisplay(startTimeStr, { timeFormat });
  const formattedEndTime = formatTimeDisplay(endTimeStr, { timeFormat });

  const computedMinDate = (() => {
    if (isEditMode || isItemMode || !maxDate) return undefined;
    const [y, m, d] = maxDate.split("-").map(Number);
    if (!y || !m || !d) return undefined;
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - MAX_MANUAL_RETROACTIVE_DAYS);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  })();

  return (
    <div className="p-3.5 rounded-xl border border-neutral-700/75 bg-surface/55 dark:border-white/10 dark:bg-white/3 flex flex-col justify-between gap-3">
      <div className="flex flex-col gap-3">
        {/* Cabeçalho de Duração + Presets rápidos */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-body-s text-neutral-100 font-semibold flex items-center gap-1.5">
            <Clock
              size={14}
              className="text-primary dark:text-primary-light"
              aria-hidden="true"
            />
            {isItemMode ? t("couponTimeLabel") : t("focusTimeLabel")}
          </span>
          <fieldset
            aria-label={t("durationPresetsAria")}
            className="flex flex-wrap items-center gap-1 border-0 p-0 m-0"
          >
            {durationPresets.map((mins) => (
              <button
                key={mins}
                type="button"
                aria-pressed={durationMinutes === mins}
                onClick={() => onPresetSelect(mins)}
                className={cn(
                  "min-h-6 px-2 py-0.5 rounded-md text-tiny font-mono tabular-nums font-semibold border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  durationMinutes === mins
                    ? cn(APP_SEGMENT_ACTIVE, "border-primary")
                    : cn(
                        APP_SEGMENT_INACTIVE,
                        "bg-card dark:bg-white/5 border-neutral-700/75 dark:border-white/14 hover:border-primary/40",
                      ),
                )}
              >
                {mins}m
              </button>
            ))}
            {showFullBalancePreset && (
              <button
                type="button"
                aria-pressed={durationMinutes === selectedItemMinutes}
                onClick={() => onPresetSelect(selectedItemMinutes)}
                className={cn(
                  "min-h-6 px-2 py-0.5 rounded-md text-tiny font-mono tabular-nums font-semibold border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  durationMinutes === selectedItemMinutes
                    ? willCompleteItem
                      ? "bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-600 dark:border-emerald-500 font-bold"
                      : cn(APP_SEGMENT_ACTIVE, "border-primary")
                    : "bg-card dark:bg-white/5 border-emerald-500/35 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/10 hover:border-emerald-500/60",
                )}
              >
                {t("fullBalancePreset", { minutes: selectedItemMinutes })}
              </button>
            )}
          </fieldset>
        </div>

        {/* Linha com Minutos Totais / A Deduzir e Stepper de Ciclos */}
        <div
          className={cn(
            "grid gap-2.5 items-start",
            !isItemMode && recordType === "POMO"
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1",
          )}
        >
          <div className="flex flex-col gap-1.5">
            <NumberStepperInput
              id="duration-minutes"
              label={
                isItemMode
                  ? t("durationToDeductLabel", {
                      minutes: selectedItemMinutes,
                    })
                  : t("totalMinutesLabel")
              }
              compact
              min={0}
              max={maxDurationMinutes}
              value={durationInput}
              onChange={(e) => onDurationInputChange(e.target.value)}
              onStep={onDurationStep}
              decrementDisabled={durationMinutes <= 1}
              incrementDisabled={
                maxDurationMinutes !== undefined &&
                durationMinutes >= maxDurationMinutes
              }
              icon={<Clock size={16} aria-hidden="true" />}
              iconSize={13}
              error={fieldErrors.duration}
              aria-describedby={
                durationMinutes >= 60 ? durationHoursHintId : undefined
              }
              className="font-bold"
            />
            <DurationHoursBadge
              id={durationHoursHintId}
              minutes={durationMinutes}
            />
          </div>

          {!isItemMode && recordType === "POMO" && (
            <div className="flex flex-col gap-1.5">
              <span
                id="pomo-stepper-label"
                className="font-medium text-neutral-100 select-none text-body-s flex items-center justify-between"
              >
                <span className="flex items-center gap-1">
                  <Flame
                    size={13}
                    className="text-primary dark:text-primary-light"
                    aria-hidden="true"
                  />
                  {t("cyclesLabel")}
                </span>
                <span className="text-tiny font-mono tabular-nums text-neutral-400 font-normal">
                  {t("avgMinutesPerCycle", {
                    minutes: averageMinutesPerPomo,
                  })}
                </span>
              </span>

              <fieldset
                aria-labelledby="pomo-stepper-label"
                className="m-0 flex items-center justify-between py-1 px-1.5 rounded-lg border border-neutral-700/75 bg-card dark:bg-surface/80 dark:border-white/12"
              >
                <button
                  type="button"
                  onClick={() => onCompletedPomosStep(-1)}
                  disabled={completedPomos <= minPomos}
                  className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  aria-label={t("decreaseCyclesAria")}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>

                <span className="text-body-s font-mono font-bold text-neutral-100 tabular-nums">
                  {t("cyclesCount", { count: completedPomos })}
                </span>

                <button
                  type="button"
                  onClick={() => onCompletedPomosStep(1)}
                  disabled={completedPomos >= 50}
                  className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  aria-label={t("increaseCyclesAria")}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </fieldset>
            </div>
          )}
        </div>

        {isItemMode && (
          <div
            className={cn(
              "flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-label-m transition-colors",
              willCompleteItem
                ? "bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-400/40 dark:text-emerald-200"
                : "bg-card dark:bg-white/5 border-neutral-700 dark:border-white/10 text-neutral-300",
            )}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              {willCompleteItem && (
                <CheckCircle2
                  size={14}
                  className="shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              <span className={cn(willCompleteItem && "font-medium")}>
                {willCompleteItem
                  ? t("willAutoCompleteNotice")
                  : t("remainingBalanceAfterLog")}
              </span>
            </span>
            {!willCompleteItem && (
              <strong className="font-mono font-semibold tabular-nums shrink-0 text-primary dark:text-primary-light">
                {remainingAfterLog}m
              </strong>
            )}
          </div>
        )}

        {/* Divisor sutil integrando Data e Janela de Horário (Atividades e Itens) */}
        <div className="border-t border-neutral-700/75 dark:border-white/10 pt-3 flex flex-col gap-2.5">
          <DatePicker
            id="session-date"
            label={t("sessionDateLabel")}
            value={sessionDate}
            onChange={onSessionDateChange}
            minDate={computedMinDate}
            maxDate={maxDate}
            placeholder={t("todayPlaceholder")}
            error={fieldErrors.sessionDate}
            compact
            allowClear={false}
            align="left"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
            <TimePicker
              id="session-start-time"
              label={t("startTimeLabel")}
              value={startTimeStr}
              onChange={onStartTimeChange}
              compact
              align="left"
            />

            <TimePicker
              id="session-end-time"
              label={t("endTimeLabel")}
              value={endTimeStr}
              onChange={onEndTimeChange}
              error={fieldErrors.endTime}
              compact
              align="right"
            />
          </div>
        </div>
      </div>

      {/* Resumo sincronizado compacto na base do painel de tempo (respeita 12h/24h e meia-noite) */}
      {durationMinutes > 0 && (
        <div className="flex flex-col gap-1.5 px-2.5 py-1.5 rounded-lg bg-card dark:bg-white/5 border border-neutral-700/75 dark:border-white/10 text-tiny text-neutral-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{t("syncedWindowLabel")}</span>
            <strong className="text-neutral-100 font-mono font-semibold tabular-nums">
              {t("syncedWindowSummary", {
                start: formattedStartTime,
                end: formattedEndTime,
                minutes: durationMinutes,
              })}
            </strong>
          </div>
          {crossesMidnight && (
            <div className="flex items-center gap-1.5 text-label-m font-medium text-indigo-700 dark:text-indigo-300">
              <Moon size={11} className="shrink-0" aria-hidden="true" />
              <span>{t("crossesMidnightBadge")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
