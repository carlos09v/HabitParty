"use client";

import { Target, TimerOff } from "lucide-react";
import { useTranslations } from "next-intl";
import type { FocusActivity } from "@/types/focus";
import { cn } from "@/utils";

interface ColumnFocusBadgeProps {
  includeInFocus?: boolean;
  linkedFocusActivity?: FocusActivity;
  /**
   * - `column`: sublinha do cabeçalho do Kanban (`RoutineColumn`)
   * - `list`: inline no cabeçalho da lista (`RoutineTaskList`), encolhendo com segurança em 360px
   * - `compact`: micro-indicador para cards do Dashboard (`DashboardColumnCard`)
   */
  variant?: "column" | "list" | "compact";
  className?: string;
}

/**
 * Indicador unificado de integração entre uma lista de tarefas e o Modo Foco
 * ("Fora do Foco" ou nome da Atividade vinculada).
 */
export function ColumnFocusBadge({
  includeInFocus,
  linkedFocusActivity,
  variant = "column",
  className,
}: ColumnFocusBadgeProps) {
  const t = useTranslations("tasks.column");
  const isHiddenFromFocus = includeInFocus === false;

  if (!isHiddenFromFocus && !linkedFocusActivity) {
    return null;
  }

  if (isHiddenFromFocus) {
    const label = t("focusHiddenTitle");
    return (
      <span
        title={label}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border border-neutral-700/75 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] font-medium text-neutral-400 leading-none",
          variant === "compact"
            ? "px-1 py-0.5 text-tiny shrink-0"
            : variant === "list"
              ? "px-1.5 py-0.5 text-label-m shrink-0"
              : "px-1.5 py-0.5 text-label-m max-w-full min-w-0",
          className,
        )}
      >
        <TimerOff size={10} className="shrink-0" aria-hidden="true" />
        {variant === "compact" ? (
          <span className="sr-only">{label}</span>
        ) : (
          <span
            className={cn(variant === "list" ? "hidden sm:inline" : "truncate")}
          >
            {t("focusHiddenShort")}
          </span>
        )}
      </span>
    );
  }

  if (!linkedFocusActivity) return null;

  const linkedTitle = t("focusLinkedTitle", {
    activity: linkedFocusActivity.name,
  });

  return (
    <span
      title={linkedTitle}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-neutral-700/75 dark:border-white/12 bg-surface/80 dark:bg-white/[0.05] font-medium text-neutral-300 leading-none min-w-0",
        variant === "compact"
          ? "px-1 py-0.5 text-tiny max-w-[96px]"
          : variant === "list"
            ? "px-1.5 py-0.5 text-label-m shrink max-w-[96px] sm:max-w-[140px]"
            : "px-1.5 py-0.5 text-label-m max-w-full",
        className,
      )}
    >
      <Target
        size={10}
        className="shrink-0 text-primary dark:text-primary-light"
        aria-hidden="true"
      />
      <span className="sr-only">{linkedTitle}</span>
      <span aria-hidden="true" className="truncate">
        {linkedFocusActivity.name}
      </span>
    </span>
  );
}
