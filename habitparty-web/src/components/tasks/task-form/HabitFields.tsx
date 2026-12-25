"use client";

import { ArrowLeftRight, Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Select } from "@/components/ui/Select";
import { HABIT_RESET_OPTIONS } from "@/constants/task";
import type { CreateTaskFormReturn } from "@/hooks/useCreateTaskForm";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { ResetCounterOption } from "@/types/task";
import { cn } from "@/utils";

interface HabitFieldsProps {
  form: CreateTaskFormReturn;
}

export function HabitFields({ form }: HabitFieldsProps) {
  const t = useTranslations("tasks.taskModal.habitFields");
  const tOptions = useTranslations("tasks.options");
  const { isGamified } = useExperienceMode();
  const { habitType, setHabitType, resetCounter, setResetCounter, isPending } =
    form;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-150">
      {/* Tipo de Hábito (Positivo / Negativo / Ambos) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-body-s text-neutral-100 font-medium">
              {t("directionLabel")}
            </span>
            <InfoTooltip
              title={t("directionTooltipTitle")}
              icon={
                <ArrowLeftRight
                  size={14}
                  className="text-info shrink-0"
                  aria-hidden="true"
                />
              }
              ariaLabel={t("directionTooltipAria")}
              size={14}
            >
              <p className="text-neutral-300 leading-relaxed text-label-g">
                {t("directionTooltipIntro")}
              </p>

              <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                <li className="flex items-start gap-1.5">
                  <span className="text-success-300 dark:text-emerald-400 font-bold shrink-0">
                    {t("positiveBulletLabel")}
                  </span>
                  <span className="text-neutral-300">
                    {t.rich(
                      isGamified
                        ? "positiveBulletDesc"
                        : "positiveBulletDescProductivity",
                      {
                        bold: (chunks) => <strong>{chunks}</strong>,
                      },
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-danger-500 dark:text-rose-400 font-bold shrink-0">
                    {t("negativeBulletLabel")}
                  </span>
                  <span className="text-neutral-300">
                    {t.rich("negativeBulletDesc", {
                      bold: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-purple-700 dark:text-purple-400 font-bold shrink-0">
                    {t("bothBulletLabel")}
                  </span>
                  <span className="text-neutral-300">
                    {t("bothBulletDesc")}
                  </span>
                </li>
              </ul>
            </InfoTooltip>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-pressed={habitType === "POSITIVE"}
            disabled={isPending}
            onClick={() => setHabitType("POSITIVE")}
            className={cn(
              "flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg border text-xs sm:text-body-s font-bold min-w-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              habitType === "POSITIVE"
                ? "bg-emerald-500/12 border-emerald-500/45 text-success-300 dark:bg-emerald-500/15 dark:border-emerald-400/50 dark:text-emerald-400"
                : "border-neutral-600/80 bg-card text-neutral-200 hover:border-neutral-500 hover:bg-card-hover dark:border-white/14 dark:bg-surface/55 dark:text-neutral-300 dark:hover:text-emerald-400 dark:hover:border-emerald-400/45",
            )}
          >
            <Plus size={15} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{t("positiveOption")}</span>
          </button>

          <button
            type="button"
            aria-pressed={habitType === "NEGATIVE"}
            disabled={isPending}
            onClick={() => setHabitType("NEGATIVE")}
            className={cn(
              "flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg border text-xs sm:text-body-s font-bold min-w-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              habitType === "NEGATIVE"
                ? "bg-danger-500/12 border-danger-500/45 text-danger-300 dark:bg-danger-500/15 dark:border-danger-400/50 dark:text-rose-400"
                : "border-neutral-600/80 bg-card text-neutral-200 hover:border-neutral-500 hover:bg-card-hover dark:border-white/14 dark:bg-surface/55 dark:text-neutral-300 dark:hover:text-rose-400 dark:hover:border-danger-400/45",
            )}
          >
            <Minus size={15} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{t("negativeOption")}</span>
          </button>

          <button
            type="button"
            aria-pressed={habitType === "BOTH"}
            disabled={isPending}
            onClick={() => setHabitType("BOTH")}
            className={cn(
              "flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2 rounded-lg border text-xs sm:text-body-s font-bold min-w-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              habitType === "BOTH"
                ? "bg-purple-500/12 border-purple-500/45 text-purple-800 dark:bg-purple-500/15 dark:border-purple-400/50 dark:text-purple-300"
                : "border-neutral-600/80 bg-card text-neutral-200 hover:border-neutral-500 hover:bg-card-hover dark:border-white/14 dark:bg-surface/55 dark:text-neutral-300 dark:hover:text-purple-300 dark:hover:border-purple-400/45",
            )}
          >
            <span className="truncate">{t("bothOption")}</span>
          </button>
        </div>
      </div>

      {/* Contador / Reset com Popover Informativo */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-neutral-100">
            {t("resetLabel")}
          </span>

          <InfoTooltip
            title={t("resetTooltipTitle")}
            icon={
              <RotateCcw
                size={14}
                className="text-gold-ink dark:text-gold shrink-0"
              />
            }
            ariaLabel={t("resetTooltipAria")}
            size={14}
          >
            <p className="text-neutral-300 leading-relaxed text-label-g">
              {t("resetTooltipIntro")}
            </p>

            <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
              <li className="flex items-start gap-1.5">
                <span className="text-gold-ink dark:text-gold font-bold shrink-0">
                  {t("resetDailyLabel")}
                </span>
                <span className="text-neutral-300">{t("resetDailyDesc")}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-gold-ink dark:text-gold font-bold shrink-0">
                  {t("resetWeeklyLabel")}
                </span>
                <span className="text-neutral-300">{t("resetWeeklyDesc")}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-gold-ink dark:text-gold font-bold shrink-0">
                  {t("resetMonthlyLabel")}
                </span>
                <span className="text-neutral-300">
                  {t("resetMonthlyDesc")}
                </span>
              </li>
            </ul>

            <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/[0.04] rounded-md p-1.5 border border-neutral-700/75 dark:border-white/10">
              {t.rich(
                isGamified ? "resetStreakNote" : "resetStreakNoteProductivity",
                {
                  bold: (chunks) => <strong>{chunks}</strong>,
                },
              )}
            </div>
          </InfoTooltip>
        </div>

        <Select
          options={HABIT_RESET_OPTIONS.map((opt) => ({
            value: opt.id,
            label: tOptions(`resets.${opt.id}`),
          }))}
          value={resetCounter}
          onChange={(val) => setResetCounter(val as ResetCounterOption)}
          disabled={isPending}
          compact
        />
      </div>
    </div>
  );
}
