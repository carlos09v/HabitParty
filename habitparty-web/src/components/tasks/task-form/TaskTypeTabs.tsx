import { Calendar, Repeat, Scale, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { TaskTypeOption } from "@/types/task";
import { cn } from "@/utils";

interface TaskTypeTabsProps {
  taskType: TaskTypeOption;
  onChange: (type: TaskTypeOption) => void;
  disabled?: boolean;
}

export function TaskTypeTabs({
  taskType,
  onChange,
  disabled = false,
}: TaskTypeTabsProps) {
  const t = useTranslations("tasks.taskModal.tabs");
  const { isGamified } = useExperienceMode();

  const guideKey =
    taskType === "HABIT"
      ? "guideHabit"
      : taskType === "DAILY"
        ? "guideDaily"
        : "guideTodo";

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1 p-1 bg-surface/85 dark:bg-black/25 border border-neutral-700/80 dark:border-white/14 rounded-xl">
        <button
          type="button"
          aria-pressed={taskType === "HABIT"}
          disabled={disabled}
          onClick={() => onChange("HABIT")}
          className={cn(
            "flex items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1.5 sm:px-3 rounded-lg font-bold text-xs sm:text-body-s min-w-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            taskType === "HABIT"
              ? "border border-sky-500/50 bg-sky-500/12 text-sky-800 dark:border-info/70 dark:bg-info/15 dark:text-info"
              : "border border-transparent text-neutral-300 hover:text-sky-700 dark:hover:text-info hover:bg-neutral-50/6",
          )}
        >
          <Repeat size={15} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{t("HABIT")}</span>
        </button>

        <button
          type="button"
          aria-pressed={taskType === "DAILY"}
          disabled={disabled}
          onClick={() => onChange("DAILY")}
          className={cn(
            "flex items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1.5 sm:px-3 rounded-lg font-bold text-xs sm:text-body-s min-w-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            taskType === "DAILY"
              ? "border border-magenta/45 bg-magenta/12 text-magenta dark:border-magenta/70 dark:bg-magenta/15 dark:text-fuchsia-300"
              : "border border-transparent text-neutral-300 hover:text-magenta dark:hover:text-fuchsia-300 hover:bg-neutral-50/6",
          )}
        >
          <Calendar size={15} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{t("DAILY")}</span>
        </button>

        <button
          type="button"
          aria-pressed={taskType === "TODO"}
          disabled={disabled}
          onClick={() => onChange("TODO")}
          className={cn(
            "flex items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1.5 sm:px-3 rounded-lg font-bold text-xs sm:text-body-s min-w-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            taskType === "TODO"
              ? "border border-amber-500/50 bg-amber-500/12 text-gold-ink dark:border-gold/70 dark:bg-gold/18 dark:text-gold"
              : "border border-transparent text-neutral-300 hover:text-gold-ink dark:hover:text-gold hover:bg-neutral-50/6",
          )}
        >
          <Target size={15} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{t("TODO")}</span>
        </button>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface/65 dark:bg-white/4 border border-neutral-700/60 dark:border-white/8 text-label-g text-neutral-300">
        <span className="min-w-0 flex-1 leading-snug">{t(guideKey)}</span>
        <InfoTooltip
          title={t("compareTitle")}
          icon={<Scale size={14} className="text-info shrink-0" />}
          triggerLabel={t("compareTrigger")}
          align="right"
          side="bottom"
          ariaLabel={t("compareAria")}
          className="shrink-0"
        >
          <ul className="flex flex-col gap-2 py-0.5 text-label-g text-neutral-200">
            <li className="flex flex-col gap-0.5">
              <strong className="text-sky-700 dark:text-info">
                {t("compareHabitLabel")}
              </strong>
              <span className="text-neutral-300 leading-relaxed">
                {t("compareHabitDesc")}
              </span>
            </li>
            <li className="flex flex-col gap-0.5">
              <strong className="text-magenta dark:text-fuchsia-300">
                {t("compareDailyLabel")}
              </strong>
              <span className="text-neutral-300 leading-relaxed">
                {t("compareDailyDesc")}
              </span>
            </li>
          </ul>
          <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/4 rounded-md p-2 border border-neutral-700/75 dark:border-white/10">
            {isGamified ? t("compareTip") : t("compareTipProductivity")}
          </div>
        </InfoTooltip>
      </div>
    </div>
  );
}
