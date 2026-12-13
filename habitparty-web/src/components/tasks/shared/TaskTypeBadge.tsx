import { CheckSquare, Flame, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { normalizeTaskType, TASK_TYPE_META } from "@/constants/task";
import type { Task } from "@/types/task";
import { cn } from "@/utils";

type TaskTypeBadgeMessageKey =
  | "habit"
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly"
  | "todo";

interface TaskTypeBadgeProps {
  task: Parameters<typeof normalizeTaskType>[0] | Task;
  isCompact?: boolean;
  className?: string;
  showIcon?: boolean;
}

function resolveTaskTypeBadgeKey(
  task: Parameters<typeof normalizeTaskType>[0] | Task,
  normalizedType: "habit" | "daily" | "todo",
): TaskTypeBadgeMessageKey {
  if (normalizedType !== "daily") {
    return normalizedType;
  }
  if (!task || typeof task !== "object") {
    return "daily";
  }

  const repeatType =
    "repeatType" in task && typeof task.repeatType === "string"
      ? task.repeatType.toUpperCase()
      : "DAILY";

  if (repeatType === "WEEKLY") {
    const repeatEvery =
      "repeatEvery" in task && typeof task.repeatEvery === "number"
        ? task.repeatEvery
        : 1;
    const uniqueDaysCount =
      "daysOfWeek" in task && Array.isArray(task.daysOfWeek)
        ? new Set(task.daysOfWeek).size
        : 0;
    // Se os 7 dias da semana estiverem ativos toda semana, equivale a uma rotina diária
    if (repeatEvery <= 1 && uniqueDaysCount >= 7) {
      return "daily";
    }
    return "weekly";
  }
  if (repeatType === "MONTHLY") {
    return "monthly";
  }
  if (repeatType === "YEARLY") {
    return "yearly";
  }
  return "daily";
}

/**
 * Badge padronizada para exibir o tipo da tarefa (Hábito, Diária/Semanal/Mensal/Anual, Afazer).
 * Compartilhada entre o Kanban de Tasks, Tabela do Dashboard e Cabeçalho de Detalhes.
 */
export function TaskTypeBadge({
  task,
  isCompact = false,
  className,
  showIcon = true,
}: TaskTypeBadgeProps) {
  const t = useTranslations("dashboard.taskShared.types");
  const taskType = normalizeTaskType(task);
  const labelKey = resolveTaskTypeBadgeKey(task, taskType);
  const typeMeta = TASK_TYPE_META[taskType] || TASK_TYPE_META.todo;

  const renderIcon = () => {
    if (!showIcon) return null;
    const size = isCompact ? 9 : 11;
    if (taskType === "habit") {
      return <Flame size={size} className="shrink-0 fill-info/30 text-info" />;
    }
    if (taskType === "daily") {
      return (
        <RotateCcw
          size={size}
          className="shrink-0 stroke-[2.5] text-magenta dark:text-fuchsia-300"
        />
      );
    }
    return (
      <CheckSquare
        size={size}
        className="shrink-0 stroke-[2.5] text-gold-ink dark:text-gold"
      />
    );
  };

  return (
    <span
      className={cn(
        "rounded-sm font-semibold border max-w-full shrink-0 uppercase transition-colors inline-flex items-center gap-1 leading-none",
        isCompact
          ? "h-4.5 px-1.5 text-label-s tracking-normal"
          : "h-5 px-2 text-label-m tracking-wide",
        typeMeta.color,
        className,
      )}
    >
      {renderIcon()}
      <span className="truncate">{t(labelKey)}</span>
    </span>
  );
}
