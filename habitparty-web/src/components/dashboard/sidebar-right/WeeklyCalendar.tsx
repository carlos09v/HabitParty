"use client";

import {
  ChevronLeft,
  ChevronRight,
  Flame,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useDashboardSharedData } from "@/components/dashboard/DashboardSharedDataProvider";
import { useMergedOptimisticTransactions } from "@/hooks/useMergedOptimisticTransactions";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useIsSameStoreUser } from "@/hooks/useResolvedUser";
import { useTodayFocusMinutes } from "@/hooks/useTodayFocusMinutes";
import type { AppLocale } from "@/i18n/config";
import {
  syncDashboardFilterUrl,
  useDashboardFilterStore,
} from "@/store/dashboardFilterStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { WeeklyCalendarProps } from "@/types/dashboard";
import { cn } from "@/utils";
import { buildWeeklyCalendarData } from "@/utils/dashboardMetrics";

/**
 * Rastreador de Ofensiva & Prazos da Semana (WeeklyCalendar - Opção 1).
 * Exibe os 7 dias da semana sempre visíveis com:
 * - Cabeçalho contextual (intervalo da semana + botão rápido "Hoje")
 * - Indicador de ofensiva/atividade concluída nos dias passados/hoje
 * - Indicador de prazos reais (To-Dos com dueDate) sem poluir todos os dias com Diárias repetitivas
 */
const EMPTY_TRANSACTIONS: NonNullable<WeeklyCalendarProps["transactions"]> = [];
const EMPTY_TASKS: NonNullable<WeeklyCalendarProps["tasks"]> = [];
const EMPTY_RECORDS: NonNullable<WeeklyCalendarProps["records"]> = [];

export function WeeklyCalendar({
  userId,
  transactions: transactionsProp,
  tasks: tasksProp,
  records: recordsProp,
  timeZone,
}: WeeklyCalendarProps) {
  const sharedData = useDashboardSharedData();
  const transactions =
    transactionsProp ?? sharedData?.transactions ?? EMPTY_TRANSACTIONS;
  const tasks = tasksProp ?? sharedData?.calendarTasks ?? EMPTY_TASKS;
  const records = recordsProp ?? sharedData?.focusRecords ?? EMPTY_RECORDS;

  const t = useTranslations("dashboard.sidebarRight.weeklyCalendar");
  const locale = useLocale() as AppLocale;
  const isSameStoreUser = useIsSameStoreUser(userId);
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const userTimeZone =
    (isSameStoreUser ? storeTimeZone : undefined) ?? timeZone;
  const lastRecoveredMissedDate = useUserStore((s) =>
    isSameStoreUser
      ? s.user?.streakRecovery?.lastRecoveredMissedDate
      : undefined,
  );

  const activeFilter = useDashboardFilterStore((s) => s.activeFilter);
  const urlDate = useDashboardFilterStore((s) => s.selectedDate);
  const setStoreFilter = useDashboardFilterStore((s) => s.setFilter);
  const setStoreSelectedDate = useDashboardFilterStore(
    (s) => s.setSelectedDate,
  );
  const requestMobileDrawerClose = useDashboardFilterStore(
    (s) => s.requestMobileDrawerClose,
  );
  const weekOffset = useDashboardFilterStore((s) => s.calendarWeekOffset);
  const setWeekOffset = useDashboardFilterStore((s) => s.setCalendarWeekOffset);
  const upsertedTasks = useOptimisticDashboardStore((s) => s.upsertedTasks);
  const deletedTaskIds = useOptimisticDashboardStore((s) => s.deletedTaskIds);
  const streakRevertedDate = useOptimisticDashboardStore(
    (s) => s.streakRevertedDate,
  );

  const todayIso = useMidnightRollover(userTimeZone);
  const { storeMinutesToday: todayFocusMinutesOverride } = useTodayFocusMinutes(
    records,
    todayIso,
    userTimeZone,
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: atualiza a data-base do calendário ao virar o dia
  const baseDate = useMemo(() => new Date(), [todayIso]);

  const mergedTransactions = useMergedOptimisticTransactions(transactions);

  const mergedTasks = useMemo(() => {
    const hasTaskDeltas =
      deletedTaskIds.length > 0 || Object.keys(upsertedTasks).length > 0;
    if (!hasTaskDeltas) return tasks;

    const deletedSet = new Set(deletedTaskIds);
    const seenIds = new Set<string>();
    const nextTasks = [];

    for (const task of tasks) {
      if (deletedSet.has(task.id)) continue;
      seenIds.add(task.id);
      nextTasks.push(upsertedTasks[task.id] ?? task);
    }

    for (const [id, taskSummary] of Object.entries(upsertedTasks)) {
      if (!seenIds.has(id) && !deletedSet.has(id)) {
        nextTasks.push(taskSummary);
      }
    }

    return nextTasks;
  }, [tasks, upsertedTasks, deletedTaskIds]);

  const { weekRangeLabel, weekDays } = useMemo(
    () =>
      buildWeeklyCalendarData(
        mergedTasks,
        mergedTransactions,
        weekOffset,
        todayIso,
        baseDate,
        locale,
        userTimeZone,
        records,
        todayFocusMinutesOverride,
        streakRevertedDate,
        lastRecoveredMissedDate,
      ),
    [
      mergedTasks,
      mergedTransactions,
      weekOffset,
      todayIso,
      baseDate,
      locale,
      userTimeZone,
      records,
      todayFocusMinutesOverride,
      streakRevertedDate,
      lastRecoveredMissedDate,
    ],
  );

  const handleDayClick = (isoString: string) => {
    // Se clicar no dia de hoje, mantém o filtro padrão "Hoje" sem exibir pílula avulsa de data
    if (isoString === todayIso) {
      setStoreFilter("today");
      syncDashboardFilterUrl("today", null);
      requestMobileDrawerClose();
      return;
    }

    if (urlDate === isoString) {
      setStoreSelectedDate(null);
      syncDashboardFilterUrl(activeFilter, null);
    } else {
      setStoreSelectedDate(isoString);
      syncDashboardFilterUrl(activeFilter, isoString);
    }
    requestMobileDrawerClose();
  };

  const handleResetToToday = () => {
    setWeekOffset(0);
    setStoreFilter("today");
    syncDashboardFilterUrl("today", null);
    requestMobileDrawerClose();
  };

  const showResetToday = weekOffset !== 0 || Boolean(urlDate);

  return (
    <div
      id="dashboard-weekly-calendar"
      className="flex flex-col gap-2.5 w-full scroll-mt-4"
    >
      {/* Header do Widget com Intervalo da Semana e Ação "Hoje" */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 w-full">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-body-m font-bold text-neutral-100 truncate">
            {t("title")}
          </h3>
          <span className="font-mono text-label-g font-medium tabular-nums text-neutral-400 shrink-0">
            {weekRangeLabel}
          </span>
        </div>

        {showResetToday && (
          <button
            type="button"
            onClick={handleResetToToday}
            className="inline-flex items-center gap-1 min-h-6 px-1.5 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-3 rounded-md text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/20 text-label-g font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            title={t("todayButtonTitle")}
          >
            <RotateCcw size={11} aria-hidden="true" />
            <span>{t("todayButton")}</span>
          </button>
        )}
      </div>

      {/* Navegador Semanal Sempre Visível */}
      <div className="flex items-center justify-between gap-1 w-full">
        <button
          type="button"
          onClick={() => setWeekOffset((prev) => prev - 1)}
          className="w-8 h-10 sm:w-7 sm:h-8 pointer-coarse:min-w-9 pointer-coarse:min-h-11 flex items-center justify-center rounded-md hover:bg-neutral-50/6 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={t("prevWeek")}
          aria-label={t("prevWeek")}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-0.5 sm:gap-1.5 flex-1 min-w-0 justify-between">
          {weekDays.map((day) => {
            const isSelected = urlDate === day.isoString;
            return (
              <button
                key={day.isoString}
                type="button"
                onClick={() => handleDayClick(day.isoString)}
                aria-pressed={isSelected}
                title={day.tooltipText}
                className={cn(
                  "flex flex-col items-center justify-between rounded-lg transition-colors flex-1 min-w-0 cursor-pointer relative group/day h-14 py-1.5 px-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected
                    ? "bg-primary text-on-primary font-semibold colorful:bg-linear-to-b colorful:from-primary colorful:to-primary-dark colorful:shadow-xs"
                    : day.isToday
                      ? "border border-primary/50 bg-primary/12 text-primary hover:bg-primary/18 dark:border-primary-light/55 dark:bg-primary/25 dark:text-primary-light dark:hover:bg-primary/35"
                      : day.hasStreak
                        ? "bg-success-500/8 border border-success-500/25 text-neutral-100 hover:border-success-500/45 dark:hover:border-success-400/45"
                        : day.isRecovered
                          ? "bg-info/8 border border-info/30 text-neutral-100 hover:border-info/50"
                          : "text-neutral-100 hover:bg-neutral-50/5 border border-transparent hover:border-neutral-700/75 dark:hover:border-white/9",
                )}
              >
                <span
                  className={cn(
                    "text-label-g font-medium leading-none",
                    isSelected
                      ? "text-on-primary font-semibold"
                      : day.isToday
                        ? "text-primary dark:text-primary-light font-semibold"
                        : "text-neutral-400",
                  )}
                >
                  {day.shortName}
                </span>

                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums leading-none my-auto text-body-s",
                    isSelected
                      ? "text-on-primary"
                      : day.isToday
                        ? "text-primary dark:text-primary-light"
                        : "text-neutral-100",
                  )}
                >
                  {day.dayNumber}
                </span>

                {/* Indicadores: Ofensiva (Chama/Esmeralda) e Prazo To-Do (Ponto Magenta) */}
                <span className="h-2.5 flex items-center justify-center gap-1">
                  {day.hasStreak && (
                    <Flame
                      size={10}
                      className={cn(
                        "shrink-0",
                        isSelected
                          ? "text-on-primary fill-on-primary"
                          : "text-success-300 fill-success-300 dark:text-emerald-400 dark:fill-emerald-400",
                      )}
                      aria-hidden="true"
                    />
                  )}
                  {!day.hasStreak && day.isRecovered && (
                    <ShieldCheck
                      size={10}
                      className={cn(
                        "shrink-0",
                        isSelected ? "text-on-primary" : "text-info",
                      )}
                      aria-hidden="true"
                    />
                  )}
                  {day.dueTodosCount > 0 && (
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full shrink-0",
                        isSelected ? "bg-on-primary" : "bg-magenta",
                      )}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setWeekOffset((prev) => prev + 1)}
          className="w-8 h-10 sm:w-7 sm:h-8 pointer-coarse:min-w-9 pointer-coarse:min-h-11 flex items-center justify-center rounded-md hover:bg-neutral-50/6 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={t("nextWeek")}
          aria-label={t("nextWeek")}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Micro-legenda de leitura rápida */}
      <div className="flex items-center justify-center gap-4 text-label-g text-neutral-400 pt-0.5">
        <span className="inline-flex items-center gap-1">
          <Flame
            size={11}
            className="text-success-300 fill-success-300 dark:text-emerald-400 dark:fill-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span>{t("legendActiveDay")}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full bg-magenta shrink-0"
            aria-hidden="true"
          />
          <span>{t("legendTodoDue")}</span>
        </span>
      </div>
    </div>
  );
}
