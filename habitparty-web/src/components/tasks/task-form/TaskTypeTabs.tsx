import { Calendar, Repeat, Target } from "lucide-react";
import { useTranslations } from "next-intl";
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

  return (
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
            : "border border-transparent text-neutral-300 hover:text-sky-700 dark:hover:text-info hover:bg-neutral-50/[0.06]",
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
            : "border border-transparent text-neutral-300 hover:text-magenta dark:hover:text-fuchsia-300 hover:bg-neutral-50/[0.06]",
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
            : "border border-transparent text-neutral-300 hover:text-gold-ink dark:hover:text-gold hover:bg-neutral-50/[0.06]",
        )}
      >
        <Target size={15} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{t("TODO")}</span>
      </button>
    </div>
  );
}
