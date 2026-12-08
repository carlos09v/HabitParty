"use client";

import {
  AlertTriangle,
  Calendar,
  Flame,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BriefingLiveFocusCardStatus } from "@/components/dashboard/BriefingLiveFocusStatus";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { normalizeTaskType } from "@/constants/task";
import { isTodoTaskOverdue } from "@/hooks/useDashboardTaskFilters";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useIsClient } from "@/hooks/useIsClient";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useHourTicker, useMinuteTicker } from "@/hooks/useMinuteTicker";
import { useTodayFocusMinutes } from "@/hooks/useTodayFocusMinutes";
import { type AppLocale, toIntlLocale } from "@/i18n/config";
import {
  syncDashboardFilterUrl,
  useDashboardFilterStore,
} from "@/store/dashboardFilterStore";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { DashboardDailyBriefingProps } from "@/types/dashboard";
import { cn, formatCoins } from "@/utils";
import {
  getCurrentHourInTimeZone,
  getGreeting,
  getTodayDateString,
  getTodayTasks,
  getTodayXp,
  hasAnyTaskCompletedOnDate,
  hasCompletedTaskInTransactionsToday,
  isTaskCompletedOnDate,
} from "@/utils/dashboardMetrics";
import { scrollToDashboardTasksPanel } from "@/utils/dashboardScroll";
import { formatShortIsoDate, isValidIanaTimeZone } from "@/utils/date";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { getLevelProgress } from "@/utils/levels";

const StreakRecoveryModal = dynamic(
  () =>
    import("@/components/dashboard/StreakRecoveryModal").then((mod) => ({
      default: mod.StreakRecoveryModal,
    })),
  { ssr: false },
);

interface MobileProgressionMicroStripProps {
  userId?: string | null;
  initialUserXp: number;
  initialUserCoins: number;
}

/**
 * Leaf isolado para o micro-strip mobile (`< lg`), evitando que mudanças em `totalXp`
 * ou `currentCoins` re-renderizem o `DashboardDailyBriefing` inteiro no desktop.
 */
function MobileProgressionMicroStrip({
  userId,
  initialUserXp,
  initialUserCoins,
}: MobileProgressionMicroStripProps) {
  const t = useTranslations("dashboard.dailyBriefing");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const isSameStoreUser = useUserStore((s) =>
    Boolean(s.user?.id && userId && s.user.id === userId),
  );
  const storeTotalXp = useUserStore((s) => s.user?.totalXp);
  const storeCoins = useUserStore((s) => s.user?.currentCoins);
  const userXp = isSameStoreUser
    ? (storeTotalXp ?? initialUserXp)
    : initialUserXp;
  const userCoins = isSameStoreUser
    ? (storeCoins ?? initialUserCoins)
    : initialUserCoins;
  const levelProgress = useMemo(() => getLevelProgress(userXp), [userXp]);

  return (
    <div className="flex lg:hidden items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl bg-surface/70 dark:bg-white/5 border border-neutral-700/70 dark:border-white/10">
      <Link
        href="/profile"
        className="flex items-center gap-2 min-w-0 flex-1 group rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span className="px-1.5 py-0.5 rounded-md bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-tiny font-extrabold text-primary-dark dark:text-gold shrink-0 tabular-nums">
          {isGamified
            ? t("levelShort", { level: levelProgress.currentLevel.tier })
            : `${userXp} pts`}
        </span>
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <ProgressBar
            decorative
            percent={levelProgress.percent}
            className="h-1.5 flex-1 bg-neutral-700 dark:bg-white/10"
            fillClassName="bg-linear-to-r from-primary to-gold-graphic"
          />
          <span className="text-tiny font-bold text-neutral-400 tabular-nums shrink-0">
            {levelProgress.percent}%
          </span>
        </div>
      </Link>

      <Link
        href="/history"
        className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/12 dark:bg-gold/15 border border-amber-500/30 dark:border-gold/30 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <CoinIcon size={12} withGlow={isGamified} />
        <span className="text-tiny font-bold text-amber-800 dark:text-gold tabular-nums">
          {formatCoins(userCoins, { locale })}
        </span>
      </Link>
    </div>
  );
}

/**
 * Painel de Resumo Diário do Jogador (Client Component).
 * - Ativa `useMinuteTicker` apenas quando há afazeres com horário vencendo hoje,
 *   e usa `useHourTicker` para manter saudação e contagem regressiva em horas sempre precisas.
 * - Exibe 4 KPIs clicáveis (Ofensiva, Tarefas do Dia, Foco Hoje vs Meta, XP/Pontos Hoje),
 *   alerta de tarefas atrasadas e micro-strip de progressão mobile (< lg).
 */
export function DashboardDailyBriefing({
  userId,
  firstName,
  streak: initialStreak,
  streakRecovery: initialStreakRecovery = null,
  tasks,
  transactions,
  focusRecords = [],
  timezone,
  dailyFocusGoalMinutes: initialDailyFocusGoalMinutes = null,
  userXp: initialUserXp = 0,
  userCoins: initialUserCoins = 0,
}: DashboardDailyBriefingProps) {
  const t = useTranslations("dashboard.dailyBriefing");
  const tRecovery = useTranslations("dashboard.streakRecovery");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const isHydrated = useIsClient();
  const [isRecoveryModalOpen, setIsRecoveryModalOpen] = useState(false);
  const resolvedTimeZone = isValidIanaTimeZone(timezone)
    ? timezone.trim()
    : undefined;
  const rolloverIso = useMidnightRollover(resolvedTimeZone);

  const hasTimedTodoToday = useMemo(
    () =>
      tasks.some(
        (task) =>
          normalizeTaskType(task) === "todo" &&
          !task.completed &&
          task.dueDate?.split("T")[0] === rolloverIso &&
          Boolean(task.dueTime || task.startTime || task.dueEndTime),
      ),
    [tasks, rolloverIso],
  );
  const minuteTick = useMinuteTicker(hasTimedTodoToday);
  const hourTick = useHourTicker(true);

  // Seletores granulares isolados: `currentCoins` só é lido quando o resgate de ofensiva está disponível
  const isSameStoreUser = useUserStore((s) =>
    Boolean(s.user?.id && userId && s.user.id === userId),
  );
  const storeStreak = useUserStore((s) => s.user?.currentStreak);
  const storeStreakRecovery = useUserStore((s) => s.user?.streakRecovery);
  const storeDailyFocusGoalMinutes = useUserStore(
    (s) => s.user?.dailyFocusGoalMinutes,
  );

  const streak = isSameStoreUser ? (storeStreak ?? 0) : initialStreak;
  const streakRecovery = isSameStoreUser
    ? (storeStreakRecovery ?? null)
    : initialStreakRecovery;
  const dailyFocusGoalMinutes = isSameStoreUser
    ? (storeDailyFocusGoalMinutes ?? initialDailyFocusGoalMinutes)
    : initialDailyFocusGoalMinutes;

  const recoverableStreak = streakRecovery?.recoverableStreak ?? 0;
  const isRecoveryAvailable = Boolean(
    streakRecovery?.available && recoverableStreak > 0,
  );
  const storeCoinsForRecovery = useUserStore((s) =>
    isRecoveryAvailable ? s.user?.currentCoins : undefined,
  );
  const userCoins =
    isRecoveryAvailable && isSameStoreUser
      ? (storeCoinsForRecovery ?? initialUserCoins)
      : initialUserCoins;

  const streakRevertedDate = useOptimisticDashboardStore(
    (s) => s.streakRevertedDate,
  );
  const setStoreFilter = useDashboardFilterStore((s) => s.setFilter);
  const setSearchQuery = useDashboardFilterStore((s) => s.setSearchQuery);
  const resetAdvancedFilters = useDashboardFilterStore(
    (s) => s.resetAdvancedFilters,
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: sincroniza relógio com o rollover, virada de hora e ticker condicional de minuto
  const now = useMemo(
    () => new Date(),
    [minuteTick, hourTick, rolloverIso, isHydrated],
  );

  const tzRenderKey = resolvedTimeZone ?? (isHydrated ? "local-tz" : "ssr-tz");
  const greeting = getGreeting(now, locale, resolvedTimeZone);

  const todayDateStr = getTodayDateString(now, resolvedTimeZone);
  const localTodayTasks = useMemo(
    () => getTodayTasks(tasks, todayDateStr),
    [tasks, todayDateStr],
  );
  const completedTodayTasks = useMemo(
    () =>
      localTodayTasks.filter((task) =>
        isTaskCompletedOnDate(task, todayDateStr, resolvedTimeZone),
      ).length,
    [localTodayTasks, todayDateStr, resolvedTimeZone],
  );
  const totalTodayTasks = localTodayTasks.length;

  const todayHabits = useMemo(
    () => tasks.filter((task) => normalizeTaskType(task) === "habit"),
    [tasks],
  );
  const totalTodayHabits = todayHabits.length;
  const completedTodayHabits = useMemo(
    () =>
      todayHabits.filter((habit) =>
        isTaskCompletedOnDate(habit, todayDateStr, resolvedTimeZone),
      ).length,
    [todayHabits, todayDateStr, resolvedTimeZone],
  );

  const overdueCount = useMemo(
    () =>
      tasks.filter((task) =>
        isTodoTaskOverdue(task, todayDateStr, now, resolvedTimeZone),
      ).length,
    [tasks, todayDateStr, now, resolvedTimeZone],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: todayDateStr representa a janela diária efetiva de now no fuso
  const todayXp = useMemo(
    () => getTodayXp(transactions, now, resolvedTimeZone),
    [transactions, todayDateStr, resolvedTimeZone],
  );

  const completionPercent =
    totalTodayTasks > 0
      ? Math.round((completedTodayTasks / totalTodayTasks) * 100)
      : 0;

  const isAllCompleted =
    totalTodayTasks > 0 && completedTodayTasks === totalTodayTasks;

  const currentHour = getCurrentHourInTimeZone(now, resolvedTimeZone);
  const isAfterNoon = currentHour >= 12;
  const hoursLeft = Math.max(1, 24 - currentHour);

  // biome-ignore lint/correctness/useExhaustiveDependencies: todayDateStr representa a janela diária efetiva de now no fuso
  const hasCompletedTxToday = useMemo(
    () =>
      streakRevertedDate !== todayDateStr &&
      hasCompletedTaskInTransactionsToday(transactions, now, resolvedTimeZone),
    [transactions, todayDateStr, resolvedTimeZone, streakRevertedDate],
  );
  const hasCompletedAnyTaskToday =
    streakRevertedDate !== todayDateStr &&
    (hasCompletedTxToday ||
      hasAnyTaskCompletedOnDate(tasks, todayDateStr, resolvedTimeZone));

  const minStreakFocus = FOCUS_REWARD_RULES.MIN_DAILY_STREAK_FOCUS_MINUTES;
  const { effectiveFocusMinutesToday: focusMinutesToday } =
    useTodayFocusMinutes(focusRecords, todayDateStr, resolvedTimeZone);
  const hasMetFocusGoalToday = focusMinutesToday >= minStreakFocus;
  const isStreakSecuredToday = hasCompletedAnyTaskToday || hasMetFocusGoalToday;

  const effectiveFocusGoal =
    dailyFocusGoalMinutes && dailyFocusGoalMinutes > 0
      ? dailyFocusGoalMinutes
      : null;
  const focusGoalPercent = effectiveFocusGoal
    ? Math.min(100, Math.round((focusMinutesToday / effectiveFocusGoal) * 100))
    : 0;
  const isFocusGoalMet = Boolean(
    effectiveFocusGoal && focusMinutesToday >= effectiveFocusGoal,
  );

  const recoveryCost = Number(streakRecovery?.cost ?? 0);
  const restoredStreakPreview =
    streakRecovery?.restoredStreakPreview ??
    (isStreakSecuredToday ? recoverableStreak + 1 : recoverableStreak);
  const minStreakRequired = streakRecovery?.minStreakRequired ?? 14;
  const cooldownDays = streakRecovery?.cooldownDays ?? 14;
  const nextEligibleRecoveryDate =
    streakRecovery?.nextEligibleRecoveryDate ?? null;
  const isProtectionUnlocked = streak >= minStreakRequired;
  const showProtectionTooltip =
    isRecoveryAvailable ||
    isProtectionUnlocked ||
    Boolean(nextEligibleRecoveryDate);
  const hasEnoughCoinsForRecovery = userCoins >= recoveryCost;
  const currencyLabel = isGamified
    ? tRecovery("currencyCoins")
    : tRecovery("currencyCredits");

  const formattedNextEligibleDate = useMemo(
    () =>
      nextEligibleRecoveryDate
        ? formatShortIsoDate(nextEligibleRecoveryDate, locale)
        : null,
    [nextEligibleRecoveryDate, locale],
  );

  let streakBadgeText: string;
  let streakBadgeClass =
    "text-xs font-semibold text-orange-700 dark:text-orange-400 truncate";

  if (isStreakSecuredToday) {
    streakBadgeText = t("streakSecuredBadge");
  } else if (isHydrated && isAfterNoon) {
    streakBadgeText = t("streakRemainingHours", { hours: hoursLeft });
    streakBadgeClass =
      "text-xs font-semibold text-gold-ink dark:text-amber-400 truncate";
  } else {
    streakBadgeText =
      streak > 0 ? t("streakActiveBadge") : t("streakStartBadge");
  }

  const streakBadgeTitle = isStreakSecuredToday
    ? t("streakSecuredBadge")
    : isHydrated && isAfterNoon
      ? t("streakRemainingHours", { hours: hoursLeft })
      : streak > 0
        ? t("streakActiveTitle")
        : t("streakStartTitle");

  const motivationalMessage = (() => {
    if (totalTodayTasks === 0 && totalTodayHabits === 0) {
      return t("motivationalEmpty");
    }
    if (isAllCompleted) {
      return t("motivationalCompleted");
    }
    return isGamified
      ? t("motivationalActiveGamified")
      : t("motivationalActiveProductivity");
  })();

  const formattedDay = now.toLocaleDateString(toIntlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "short",
    ...(resolvedTimeZone ? { timeZone: resolvedTimeZone } : {}),
  });
  const capitalizedDay =
    formattedDay.charAt(0).toUpperCase() + formattedDay.slice(1);

  const handleJumpToOverdue = () => {
    setSearchQuery("");
    resetAdvancedFilters({ preservePreferences: true });
    setStoreFilter("overdue");
    syncDashboardFilterUrl("overdue", null);
    scrollToDashboardTasksPanel();
  };

  const handleJumpToToday = () => {
    setSearchQuery("");
    resetAdvancedFilters({ preservePreferences: true });
    setStoreFilter("today");
    syncDashboardFilterUrl("today", null);
    scrollToDashboardTasksPanel();
  };

  const handleJumpToWeeklyCalendar = () => {
    const calendarEl = document.getElementById("dashboard-weekly-calendar");
    if (calendarEl && calendarEl.offsetParent !== null) {
      calendarEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    window.dispatchEvent(new CustomEvent("habitparty:open-dashboard-rail"));
  };

  const dailyTasksCardTitle = (() => {
    const baseTitle =
      totalTodayTasks === 0
        ? totalTodayHabits > 0
          ? t("habitsOnlyTodayTitle", {
              completed: completedTodayHabits,
              total: totalTodayHabits,
            })
          : t("noTasksTodayTitle")
        : isAllCompleted
          ? t("allCompletedTitle")
          : t("pendingCountTitle", {
              count: totalTodayTasks - completedTodayTasks,
            });
    if (totalTodayTasks > 0 && totalTodayHabits > 0) {
      return `${baseTitle} • ${t("habitsSummaryTitle", {
        completed: completedTodayHabits,
        total: totalTodayHabits,
      })}`;
    }
    return baseTitle;
  })();

  return (
    <section
      aria-label={
        isGamified ? t("ariaLabelGamified") : t("ariaLabelProductivity")
      }
      className="w-full shrink-0 min-h-fit rounded-2xl border border-neutral-700 dark:border-primary/35 bg-linear-to-br from-primary/[0.05] via-card to-amber-500/[0.03] dark:from-primary-dark/50 dark:via-surface/80 dark:to-primary-dark/35 shadow-xs dark:shadow-[0_0_20px_color-mix(in_srgb,var(--color-primary)_14%,transparent)] relative overflow-hidden flex flex-col p-3 @lg:px-4 @lg:py-3 gap-2.5"
    >
      {/* Bloco Superior: Saudação e Alerta Crítico */}
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-400 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <Calendar
              size={14}
              className="text-primary dark:text-gold shrink-0"
              aria-hidden="true"
            />
            <span
              key={`day-${tzRenderKey}`}
              className="capitalize"
              suppressHydrationWarning
            >
              {capitalizedDay}
            </span>
          </span>

          {overdueCount > 0 && (
            <button
              type="button"
              onClick={handleJumpToOverdue}
              className="inline-flex items-center gap-1 px-2 py-0.5 pointer-coarse:min-h-9 rounded-full bg-danger-500/15 hover:bg-danger-500/25 border border-danger-500/35 text-danger-300 text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500"
              title={t("overdueAlertTitle", { count: overdueCount })}
            >
              <AlertTriangle size={11} aria-hidden="true" />
              <span>{t("overdueAlertBadge", { count: overdueCount })}</span>
            </button>
          )}
        </div>

        <h1
          key={`greeting-${tzRenderKey}`}
          className="font-extrabold text-neutral-50 tracking-tight text-xl sm:text-[22px] sm:leading-7"
          suppressHydrationWarning
        >
          {greeting},{" "}
          <span className="text-primary dark:text-gold">{firstName}</span>!{" "}
          <span
            className="font-normal not-italic inline-block"
            aria-hidden="true"
          >
            👋
          </span>
        </h1>

        <p
          key={`motivation-${tzRenderKey}`}
          className="text-body-s text-neutral-300 font-medium leading-snug"
          suppressHydrationWarning
        >
          {motivationalMessage}
        </p>
      </div>

      {/* Micro-strip Mobile (< lg): Progressão de Nível + Moedas (leaf isolado para 0 re-renders no desktop) */}
      <MobileProgressionMicroStrip
        userId={userId}
        initialUserXp={initialUserXp}
        initialUserCoins={initialUserCoins}
      />

      {/* Bloco Inferior: 4 Cards de Indicadores Chave Interativos */}
      <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-4 gap-2.5 w-full">
        {/* Card 1: Ofensiva (estado normal → calendário semanal; recuperação disponível → modal de resgate com moedas) */}
        <div
          className={cn(
            "flex items-center gap-2 p-2.5 rounded-xl border transition-colors min-w-0",
            isRecoveryAvailable
              ? "bg-amber-500/[0.07] dark:bg-gold/[0.08] border-amber-500/45 dark:border-gold/45 shadow-xs dark:shadow-[0_0_16px_color-mix(in_srgb,var(--color-gold)_16%,transparent)]"
              : "bg-card dark:bg-white/5 border-neutral-700 dark:border-white/10 shadow-xs dark:shadow-none hover:border-orange-500/40",
          )}
        >
          {isRecoveryAvailable ? (
            <button
              type="button"
              onClick={() => setIsRecoveryModalOpen(true)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={tRecovery("cardActionTitle", {
                count: recoverableStreak,
                cost: formatCoins(recoveryCost, { locale }),
                currency: currencyLabel,
              })}
            >
              <div className="w-10 h-10 rounded-lg bg-amber-500/15 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/35 flex items-center justify-center text-gold-ink dark:text-gold shrink-0">
                <ShieldAlert size={20} aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-tiny font-bold text-amber-800 dark:text-gold uppercase tracking-wider truncate">
                    {t("streakLabel")}
                  </span>
                  {isHydrated && (
                    <span
                      className="text-tiny font-bold text-gold-ink dark:text-amber-300 tabular-nums shrink-0"
                      suppressHydrationWarning
                    >
                      · {tRecovery("hoursLeftShort", { hours: hoursLeft })}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-base sm:text-lg font-extrabold truncate leading-tight text-neutral-100 tabular-nums">
                    {streak > 0
                      ? t("streakCount", { count: streak })
                      : t("streakCount", { count: recoverableStreak })}
                  </span>
                  <span className="text-tiny font-bold text-gold-ink dark:text-amber-300 truncate">
                    {streak > 0
                      ? tRecovery("pausedInline", { count: recoverableStreak })
                      : tRecovery("atRiskTag")}
                  </span>
                </div>

                <span
                  className={cn(
                    "mt-0.5 inline-flex items-center gap-1 self-start max-w-full min-h-6 px-2 py-0.5 rounded-full border text-tiny font-bold transition-colors",
                    hasEnoughCoinsForRecovery
                      ? "bg-gold/20 border-gold/50 text-amber-900 dark:text-gold"
                      : "bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-300",
                  )}
                >
                  <RotateCcw
                    size={11}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {restoredStreakPreview > recoverableStreak
                      ? tRecovery("recoverLabelToNext", {
                          target: restoredStreakPreview,
                        })
                      : tRecovery("recoverLabel", {
                          count: recoverableStreak,
                        })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <CoinIcon size={12} withGlow={isGamified} />
                  <span className="tabular-nums shrink-0">
                    {formatCoins(recoveryCost, { locale })}
                  </span>
                </span>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleJumpToWeeklyCalendar}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={`${streakBadgeTitle} • ${t("streakCardJumpTitle")}`}
            >
              <div className="w-10 h-10 rounded-lg bg-orange-500/10 dark:bg-orange-500/15 border border-orange-500/20 dark:border-orange-500/30 flex items-center justify-center text-orange-700 dark:text-orange-400 shrink-0">
                <Flame size={20} aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-tiny font-bold text-neutral-400 uppercase tracking-wider">
                  {t("streakLabel")}
                </span>
                <span
                  className={cn(
                    "font-extrabold truncate leading-tight",
                    streak > 0
                      ? "text-base sm:text-lg text-neutral-100"
                      : "text-sm sm:text-base text-neutral-200",
                  )}
                >
                  {streak > 0
                    ? t("streakCount", { count: streak })
                    : t("streakEmptyValue")}
                </span>
                <span className={streakBadgeClass}>{streakBadgeText}</span>
              </div>
            </button>
          )}

          {showProtectionTooltip && (
            <InfoTooltip
              ariaLabel={tRecovery("tooltipAria")}
              title={tRecovery("tooltipTitle")}
              icon={
                <ShieldCheck
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />
              }
              triggerIcon={
                isRecoveryAvailable ? (
                  <ShieldAlert
                    size={14}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    size={14}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                )
              }
              align="right"
              side="bottom"
              className="self-start shrink-0"
              triggerClassName={cn(
                "min-w-6 min-h-6 justify-center rounded-md",
                isRecoveryAvailable
                  ? "text-gold-ink dark:text-gold hover:bg-amber-500/15 dark:hover:bg-gold/15"
                  : nextEligibleRecoveryDate
                    ? "text-neutral-400 hover:text-gold-ink dark:hover:text-amber-400 hover:bg-white/5"
                    : "text-success-300 dark:text-emerald-400 hover:bg-emerald-500/10",
              )}
            >
              <p className="leading-relaxed text-neutral-300">
                {tRecovery("tooltipBody", {
                  minDays: minStreakRequired,
                  cooldownDays,
                  currency: currencyLabel,
                })}
              </p>
              <p className="text-tiny text-neutral-400 leading-snug">
                {tRecovery("tooltipTiers", { currency: currencyLabel })}
              </p>
              <div
                className={cn(
                  "px-2.5 py-1.5 rounded-lg border text-tiny font-semibold leading-snug",
                  isRecoveryAvailable
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-gold"
                    : nextEligibleRecoveryDate
                      ? "bg-white/5 border-white/10 text-neutral-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-success-300 dark:text-emerald-300",
                )}
              >
                {isRecoveryAvailable
                  ? tRecovery("tooltipStatusAvailable", {
                      cost: formatCoins(recoveryCost, { locale }),
                      currency: currencyLabel,
                    })
                  : formattedNextEligibleDate
                    ? tRecovery("tooltipStatusCooldown", {
                        date: formattedNextEligibleDate,
                      })
                    : tRecovery("tooltipStatusUnlocked")}
              </div>
            </InfoTooltip>
          )}
        </div>

        {/* Card 2: Meta Diária (clicável → filtra "Hoje" e rola até tarefas) */}
        <button
          type="button"
          onClick={handleJumpToToday}
          className={cn(
            "flex items-center gap-3 p-2.5 rounded-xl bg-card dark:bg-white/5 border border-neutral-700 dark:border-white/10 shadow-xs dark:shadow-none transition-colors min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
            isAllCompleted
              ? "hover:border-emerald-500/45"
              : "hover:border-primary/45 dark:hover:border-blue-400/45",
          )}
          title={dailyTasksCardTitle}
        >
          <div
            className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border",
              isAllCompleted
                ? "bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/20 dark:border-emerald-500/30 text-success-300 dark:text-emerald-400"
                : "bg-primary/10 dark:bg-blue-500/15 border-primary/25 dark:border-blue-500/30 text-primary dark:text-blue-400",
            )}
          >
            <Target size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <span className="text-tiny font-bold text-neutral-400 uppercase tracking-wider truncate">
                {t("dailyTasksLabel")}
              </span>
              {totalTodayTasks > 0 && totalTodayHabits > 0 && (
                <span
                  className={cn(
                    "text-tiny font-bold tabular-nums shrink-0",
                    completedTodayHabits > 0
                      ? "text-success-300 dark:text-emerald-400"
                      : "text-neutral-400",
                  )}
                  suppressHydrationWarning
                >
                  {t("habitsInlineCount", {
                    completed: completedTodayHabits,
                    total: totalTodayHabits,
                  })}
                </span>
              )}
            </div>
            <span
              className={cn(
                "text-base sm:text-lg font-extrabold truncate leading-tight",
                totalTodayTasks > 0 || totalTodayHabits > 0
                  ? "text-neutral-100"
                  : "text-neutral-400",
              )}
              suppressHydrationWarning
            >
              {totalTodayTasks > 0
                ? t("completedCount", {
                    completed: completedTodayTasks,
                    total: totalTodayTasks,
                  })
                : totalTodayHabits > 0
                  ? t("habitsOnlyCount", {
                      completed: completedTodayHabits,
                      total: totalTodayHabits,
                    })
                  : "—"}
            </span>
            {totalTodayTasks > 0 ? (
              <div className="flex items-center gap-2 mt-1 min-w-0">
                <ProgressBar
                  percent={completionPercent}
                  className="h-1.5 flex-1 bg-neutral-700 dark:bg-white/10"
                  fillClassName={cn(
                    "transition-transform duration-500 ease-out",
                    isAllCompleted
                      ? "bg-linear-to-r from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 dark:shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                      : "bg-linear-to-r from-gold-graphic to-amber-600 dark:from-gold dark:to-amber-400 shadow-glow-gold-xs",
                  )}
                  ariaValueNow={completedTodayTasks}
                  ariaValueMin={0}
                  ariaValueMax={totalTodayTasks}
                  ariaLabel={t("progressAriaLabel", {
                    percent: completionPercent,
                  })}
                />
                <span
                  key={`goal-${tzRenderKey}`}
                  className={cn(
                    "text-tiny font-bold tabular-nums shrink-0",
                    isAllCompleted
                      ? "text-success-300 dark:text-emerald-400"
                      : "text-gold-ink dark:text-gold",
                  )}
                  suppressHydrationWarning
                >
                  {completionPercent}%
                </span>
              </div>
            ) : (
              <span className="text-xs font-semibold truncate text-neutral-400">
                {totalTodayHabits > 0
                  ? t("habitsOnlyBadge")
                  : t("noTasksTodayBadge")}
              </span>
            )}
          </div>
        </button>

        {/* Card 3: Foco Hoje vs Meta Diária (clicável → /focus) */}
        <Link
          href="/focus?from=dashboard"
          className="flex items-center gap-3 p-2.5 rounded-xl bg-card dark:bg-white/5 border border-neutral-700 dark:border-white/10 shadow-xs dark:shadow-none hover:border-sky-500/40 dark:hover:border-sky-400/40 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={
            effectiveFocusGoal
              ? t("focusGoalProgressTitle", {
                  current: formatFocusMinutes(focusMinutesToday),
                  goal: formatFocusMinutes(effectiveFocusGoal),
                })
              : t("focusCardTitle")
          }
        >
          <div
            className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border",
              isFocusGoalMet
                ? "bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/20 dark:border-emerald-500/30 text-success-300 dark:text-emerald-400"
                : "bg-sky-500/10 dark:bg-sky-500/15 border-sky-500/20 dark:border-sky-400/30 text-sky-700 dark:text-sky-300",
            )}
          >
            <Timer size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <span className="text-tiny font-bold text-neutral-400 uppercase tracking-wider shrink-0">
                {t("focusTodayLabel")}
              </span>
              <BriefingLiveFocusCardStatus />
            </div>
            <span
              className={cn(
                "text-base sm:text-lg font-extrabold truncate leading-tight tabular-nums",
                focusMinutesToday > 0 ? "text-neutral-100" : "text-neutral-400",
              )}
              suppressHydrationWarning
            >
              {focusMinutesToday > 0
                ? formatFocusMinutes(focusMinutesToday)
                : "0m"}
              {effectiveFocusGoal && (
                <span className="text-xs font-semibold text-neutral-400">
                  {" "}
                  / {formatFocusMinutes(effectiveFocusGoal)}
                </span>
              )}
            </span>
            {effectiveFocusGoal ? (
              <div className="flex items-center gap-2 mt-1 min-w-0">
                <ProgressBar
                  percent={focusGoalPercent}
                  className="h-1.5 flex-1 bg-neutral-700 dark:bg-white/10"
                  fillClassName={cn(
                    "transition-transform duration-500 ease-out",
                    isFocusGoalMet
                      ? "bg-linear-to-r from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400"
                      : "bg-linear-to-r from-info to-sky-600 dark:from-sky-500 dark:to-cyan-400",
                  )}
                  ariaValueNow={focusMinutesToday}
                  ariaValueMin={0}
                  ariaValueMax={effectiveFocusGoal}
                  ariaLabel={t("focusGoalAriaLabel", {
                    percent: focusGoalPercent,
                  })}
                />
                <span
                  className={cn(
                    "text-tiny font-bold tabular-nums shrink-0",
                    isFocusGoalMet
                      ? "text-success-300 dark:text-emerald-400"
                      : "text-sky-700 dark:text-sky-300",
                  )}
                >
                  {focusGoalPercent}%
                </span>
              </div>
            ) : (
              <span className="text-xs font-semibold text-neutral-400 truncate">
                {focusMinutesToday > 0
                  ? t("focusActiveBadge")
                  : t("focusStartBadge")}
              </span>
            )}
          </div>
        </Link>

        {/* Card 4: XP / Pontos Acumulados Hoje (clicável → /history) */}
        <Link
          href="/history"
          className="flex items-center gap-3 p-2.5 rounded-xl bg-card dark:bg-white/5 border border-neutral-700 dark:border-white/10 shadow-xs dark:shadow-none hover:border-amber-500/40 dark:hover:border-gold/40 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={
            isGamified
              ? t("todayGainsTitleGamified")
              : t("todayGainsTitleProductivity")
          }
        >
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 dark:bg-gold/15 border border-amber-500/20 dark:border-gold/30 flex items-center justify-center text-gold-ink dark:text-gold shrink-0">
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-tiny font-bold text-neutral-400 uppercase tracking-wider">
              {isGamified
                ? t("xpEarnedLabelGamified")
                : t("xpEarnedLabelProductivity")}
            </span>
            <span
              className={cn(
                "text-base sm:text-lg font-extrabold truncate leading-tight tabular-nums",
                todayXp > 0
                  ? "text-gold-ink dark:text-gold"
                  : "text-neutral-400",
              )}
              suppressHydrationWarning
            >
              {todayXp > 0 ? `+${todayXp} ${isGamified ? "XP" : "pts"}` : "—"}
            </span>
            <span className="text-xs font-semibold text-neutral-300 truncate">
              {isGamified
                ? t("todayGainsBadgeGamified")
                : t("todayGainsBadgeProductivity")}
            </span>
          </div>
        </Link>
      </div>

      {isRecoveryModalOpen && isRecoveryAvailable && streakRecovery && (
        <StreakRecoveryModal
          isOpen={isRecoveryModalOpen}
          onClose={() => setIsRecoveryModalOpen(false)}
          streakRecovery={streakRecovery}
          userCoins={userCoins}
          hoursLeft={hoursLeft}
          isHydrated={isHydrated}
          isStreakSecuredToday={isStreakSecuredToday}
        />
      )}
    </section>
  );
}
