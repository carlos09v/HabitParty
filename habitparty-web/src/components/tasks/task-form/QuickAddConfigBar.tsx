"use client";

import { CalendarClock, Sword, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import { TimePicker } from "@/components/ui/TimePicker";
import {
  DIFFICULTY_DOT_COLORS,
  DIFFICULTY_SWORD_COLORS,
  HABIT_IMPORTANCE_META,
  HABIT_IMPORTANCE_OPTIONS,
  TASK_DIFFICULTY_OPTIONS,
} from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type {
  HabitImportanceOption,
  HabitTypeOption,
  TaskDifficultyOption,
  TaskTypeOption,
} from "@/types/task";
import { cn } from "@/utils";

interface QuickAddConfigBarProps {
  taskType: TaskTypeOption;
  dueOffset: number | null;
  onDueOffsetChange: (offset: number | null) => void;
  dueTime?: string;
  onDueTimeChange?: (time: string) => void;
  difficulty: TaskDifficultyOption;
  onDifficultyChange: (difficulty: TaskDifficultyOption) => void;
  habitType: HabitTypeOption;
  onHabitTypeChange: (habitType: HabitTypeOption) => void;
  importanceType: HabitImportanceOption;
  onImportanceChange: (importance: HabitImportanceOption) => void;
  resetCounter: "DAILY" | "WEEKLY";
  onToggleResetCounter: () => void;
  dailyFreq: "DAILY" | "WEEKDAYS";
  onDailyFreqChange: (freq: "DAILY" | "WEEKDAYS") => void;
  onFocusInput?: () => void;
}

export function QuickAddConfigBar({
  taskType,
  dueOffset,
  onDueOffsetChange,
  dueTime = "",
  onDueTimeChange,
  difficulty,
  onDifficultyChange,
  habitType,
  onHabitTypeChange,
  importanceType,
  onImportanceChange,
  resetCounter,
  onToggleResetCounter,
  dailyFreq,
  onDailyFreqChange,
  onFocusInput,
}: QuickAddConfigBarProps) {
  const t = useTranslations("tasks.quickAdd");
  const tOptions = useTranslations("tasks.options");
  const { isGamified } = useExperienceMode();

  const renderDifficultyRow = () => (
    <div className="flex items-center justify-between gap-1 border-t border-neutral-700/50 dark:border-white/5 pt-1 flex-wrap">
      <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny shrink-0">
        {isGamified ? t("difficultyLabel") : t("effortLabel")}
      </span>
      <div className="flex items-center gap-1 flex-wrap">
        {TASK_DIFFICULTY_OPTIONS.map((opt) => {
          const isSelected = difficulty === opt.id;
          const DifficultyIcon =
            opt.id === "MEDIUM" || opt.id === "HARD" ? Swords : Sword;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onDifficultyChange(opt.id);
                onFocusInput?.();
              }}
              className={cn(
                "flex items-center gap-1 px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                isSelected
                  ? "bg-card text-neutral-50 border border-neutral-600 dark:bg-white/15 dark:text-neutral-100 dark:border-white/25"
                  : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
              )}
            >
              {isGamified ? (
                <DifficultyIcon
                  size={10}
                  className={cn("shrink-0", DIFFICULTY_SWORD_COLORS[opt.id])}
                />
              ) : (
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    DIFFICULTY_DOT_COLORS[opt.id],
                  )}
                />
              )}
              <span>{tOptions(`difficulties.${opt.id}`)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (taskType === "TODO") {
    return (
      <div className="flex flex-col gap-1.5 text-label-g px-2 py-1.5 bg-surface/80 dark:bg-white/5 rounded-md border border-neutral-700/60 dark:border-white/5">
        <div className="flex items-center justify-between gap-1 flex-wrap">
          <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny flex items-center gap-1 shrink-0">
            <CalendarClock
              size={11}
              className="text-primary dark:text-primary-light"
            />
            {t("dueLabel")}
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {[
              { label: t("dueNoDate"), offset: null },
              { label: t("dueToday"), offset: 0 },
              { label: t("dueTomorrow"), offset: 1 },
              { label: t("due7Days"), offset: 7 },
            ].map((opt) => {
              const isSelected = dueOffset === opt.offset;
              return (
                <button
                  key={String(opt.offset)}
                  type="button"
                  aria-pressed={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onDueOffsetChange(opt.offset);
                    onFocusInput?.();
                  }}
                  className={cn(
                    "px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isSelected
                      ? "bg-primary/12 text-primary border border-primary/45 dark:bg-primary/25 dark:text-neutral-50 dark:border-primary-light/45"
                      : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
            {onDueTimeChange && (
              <TimePicker
                value={dueTime}
                onChange={(val) => {
                  onDueTimeChange(val);
                  onFocusInput?.();
                }}
                variant="badge"
                badgeLabel={t("dueTimePlaceholder")}
                allowClear
                className="text-tiny px-1 py-0.5"
              />
            )}
          </div>
        </div>

        {renderDifficultyRow()}
      </div>
    );
  }

  if (taskType === "HABIT") {
    return (
      <div className="flex flex-col gap-1.5 text-label-g px-2 py-1.5 bg-surface/80 dark:bg-white/5 rounded-md border border-neutral-700/60 dark:border-white/5">
        <div className="flex items-center justify-between gap-1 flex-wrap">
          <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny shrink-0">
            {t("directionLabel")}
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              aria-pressed={habitType === "POSITIVE"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onHabitTypeChange("POSITIVE");
                onFocusInput?.();
              }}
              className={cn(
                "px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                habitType === "POSITIVE"
                  ? "bg-emerald-500/15 text-success-300 border border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-400/40"
                  : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
              )}
              title={t("positiveTitle")}
            >
              {t("positiveLabel")}
            </button>
            <button
              type="button"
              aria-pressed={habitType === "NEGATIVE"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onHabitTypeChange("NEGATIVE");
                onFocusInput?.();
              }}
              className={cn(
                "px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                habitType === "NEGATIVE"
                  ? "bg-rose-500/15 text-rose-700 border border-rose-500/35 dark:bg-danger-500/20 dark:text-danger-400 dark:border-danger-500/40"
                  : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
              )}
              title={t("negativeTitle")}
            >
              {t("negativeLabel")}
            </button>
            <button
              type="button"
              aria-pressed={habitType === "BOTH"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onHabitTypeChange("BOTH");
                onFocusInput?.();
              }}
              className={cn(
                "px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                habitType === "BOTH"
                  ? "bg-purple-500/15 text-purple-700 border border-purple-500/35 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/40"
                  : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
              )}
              title={t("bothTitle")}
            >
              {t("bothLabel")}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-neutral-700/50 dark:border-white/5 pt-1 flex-wrap">
          <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny shrink-0">
            {t("importanceLabel")}
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {HABIT_IMPORTANCE_OPTIONS.map((imp) => {
              const isSelected = importanceType === imp.id;
              const swordDiffKey =
                imp.id === "LOW"
                  ? "TRIVIAL"
                  : imp.id === "HIGH"
                    ? "HARD"
                    : "MEDIUM";
              const ImportanceIcon = imp.id === "HIGH" ? Swords : Sword;
              return (
                <button
                  key={imp.id}
                  type="button"
                  aria-pressed={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onImportanceChange(imp.id);
                    onFocusInput?.();
                  }}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 sm:px-1.5 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                    isSelected
                      ? "bg-card text-neutral-50 border border-neutral-600 shadow-2xs dark:bg-white/15 dark:text-neutral-100 dark:border-white/25 dark:shadow-none"
                      : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
                  )}
                >
                  {isGamified ? (
                    <ImportanceIcon
                      size={10}
                      className={cn(
                        "shrink-0",
                        DIFFICULTY_SWORD_COLORS[swordDiffKey],
                      )}
                    />
                  ) : (
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full shrink-0",
                        HABIT_IMPORTANCE_META[imp.id].dotColor,
                      )}
                    />
                  )}
                  <span>{tOptions(`importances.${imp.id}`)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-neutral-700/50 dark:border-white/5 pt-1">
          <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny shrink-0">
            {t("resetLabel")}
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onToggleResetCounter();
              onFocusInput?.();
            }}
            className="text-tiny text-neutral-200 dark:text-neutral-300 hover:text-neutral-50 transition-colors font-medium cursor-pointer px-1.5 py-0.5 rounded hover:bg-neutral-50/[0.06]"
            title={t("toggleResetTitle")}
          >
            {resetCounter === "DAILY" ? t("resetDaily") : t("resetWeekly")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 text-label-g px-2 py-1.5 bg-surface/80 dark:bg-white/5 rounded-md border border-neutral-700/60 dark:border-white/5">
      <div className="flex items-center justify-between gap-1 flex-wrap">
        <span className="text-neutral-300 dark:text-neutral-400 font-medium text-tiny shrink-0">
          {t("frequencyLabel")}
        </span>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            aria-pressed={dailyFreq === "DAILY"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onDailyFreqChange("DAILY");
              onFocusInput?.();
            }}
            className={cn(
              "px-2 py-1 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              dailyFreq === "DAILY"
                ? "bg-primary/12 text-primary border border-primary/45 dark:bg-primary/25 dark:text-neutral-50 dark:border-primary-light/45"
                : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
            )}
          >
            {t("everyDay")}
          </button>
          <button
            type="button"
            aria-pressed={dailyFreq === "WEEKDAYS"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onDailyFreqChange("WEEKDAYS");
              onFocusInput?.();
            }}
            className={cn(
              "px-2 py-1 sm:py-0.5 rounded text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              dailyFreq === "WEEKDAYS"
                ? "bg-primary/12 text-primary border border-primary/45 dark:bg-primary/25 dark:text-neutral-50 dark:border-primary-light/45"
                : "text-neutral-400 hover:text-neutral-100 dark:hover:text-neutral-200",
            )}
          >
            {t("weekdays")}
          </button>
        </div>
      </div>

      {renderDifficultyRow()}
    </div>
  );
}
