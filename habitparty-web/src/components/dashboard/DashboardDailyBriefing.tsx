"use client";

import {
  ArrowRight,
  Flame,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { memo, useEffect, useMemo, useState } from "react";
import { BriefingLiveFocusCardStatus } from "@/components/dashboard/BriefingLiveFocusStatus";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { normalizeTaskType } from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useIsClient } from "@/hooks/useIsClient";
import { useMidnightRollover } from "@/hooks/useMidnightRollover";
import { useHourTicker, useMinuteTicker } from "@/hooks/useMinuteTicker";
import { useIsSameStoreUser } from "@/hooks/useResolvedUser";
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
import {
  formatShortIsoDate,
  getDatePartsInTimeZone,
  isValidIanaTimeZone,
} from "@/utils/date";
import { formatFocusMinutes } from "@/utils/focusFormatters";
import { getLevelProgress } from "@/utils/levels";
import { isTodoTaskOverdueFast } from "@/utils/taskFilters";
import { hasTimedTodoOnDate } from "@/utils/taskSchedule";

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
  const isSameStoreUser = useIsSameStoreUser(userId);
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
    <div className="flex lg:hidden items-center justify-between gap-4 px-4 py-1.5 pointer-coarse:py-1 border-t border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/16">
      <Link
        href="/profile"
        className="flex items-center gap-2.5 min-w-0 flex-1 py-1 pointer-coarse:min-h-10 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span
          className={cn(
            "metric-value text-label-g shrink-0",
            isGamified ? "text-gold-ink dark:text-gold" : "text-neutral-100",
          )}
        >
          {isGamified
            ? t("levelShort", { level: levelProgress.currentLevel.tier })
            : `${userXp} pts`}
        </span>
        <ProgressBar
          decorative
          percent={levelProgress.percent}
          className="h-1 flex-1 bg-neutral-700/70 dark:bg-white/10"
          fillClassName={
            isGamified
              ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-r colorful:from-amber-500 colorful:to-gold"
              : "bg-primary dark:bg-primary-light colorful:bg-linear-to-r colorful:from-primary colorful:to-info"
          }
        />
        <span className="metric-value text-label-g text-neutral-400 shrink-0">
          {levelProgress.percent}%
        </span>
      </Link>

      <Link
        href="/history"
        className="flex items-center gap-1.5 shrink-0 py-1 pointer-coarse:min-h-10 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <CoinIcon size={13} />
        <span className="metric-value text-body-s text-neutral-100">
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
export const DashboardDailyBriefing = memo(function DashboardDailyBriefing({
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
  debtAlertSlot,
  openRecoveryTrigger = 0,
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
    () => hasTimedTodoOnDate(tasks, rolloverIso),
    [tasks, rolloverIso],
  );
  const minuteTick = useMinuteTicker(hasTimedTodoToday);
  const hourTick = useHourTicker(true);

  // Seletores granulares isolados: `currentCoins` só é lido quando o resgate de ofensiva está disponível
  const isSameStoreUser = useIsSameStoreUser(userId);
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

  useEffect(() => {
    if (openRecoveryTrigger > 0 && isRecoveryAvailable) {
      setIsRecoveryModalOpen(true);
    }
  }, [openRecoveryTrigger, isRecoveryAvailable]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOpenRecovery = () => {
      if (isRecoveryAvailable) {
        setIsRecoveryModalOpen(true);
      }
    };
    window.addEventListener(
      "habitparty:open-streak-recovery",
      handleOpenRecovery,
    );
    return () => {
      window.removeEventListener(
        "habitparty:open-streak-recovery",
        handleOpenRecovery,
      );
    };
  }, [isRecoveryAvailable]);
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

  useEffect(() => {
    if (userId && !isSameStoreUser) return;
    useUserStore
      .getState()
      .setTodayTasksProgress(
        todayDateStr,
        completedTodayTasks,
        totalTodayTasks,
      );
  }, [
    userId,
    isSameStoreUser,
    todayDateStr,
    completedTodayTasks,
    totalTodayTasks,
  ]);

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

  const currentMinutes = useMemo(() => {
    const parts = getDatePartsInTimeZone(now, resolvedTimeZone);
    return parts.hour * 60 + parts.minute;
  }, [now, resolvedTimeZone]);

  const overdueCount = useMemo(
    () =>
      tasks.filter((task) =>
        isTodoTaskOverdueFast(task, todayDateStr, currentMinutes),
      ).length,
    [tasks, todayDateStr, currentMinutes],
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

  // Honesty Pact: a contagem regressiva fica em tom neutro legível (sem urgência artificial);
  // só o estado garantido ganha a cor semântica de sucesso.
  let streakBadgeText: string;
  let streakBadgeClass = "text-neutral-300";

  if (isStreakSecuredToday) {
    streakBadgeText = t("streakSecuredBadge");
    streakBadgeClass = "text-success-300 dark:text-emerald-400";
  } else if (isHydrated && isAfterNoon) {
    streakBadgeText = t("streakRemainingHours", { hours: hoursLeft });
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

  const capitalizedDay = useMemo(() => {
    const [year, month, day] = todayDateStr.split("-").map(Number);
    const utcNoon = new Date(Date.UTC(year, (month || 1) - 1, day || 1, 12));
    const formattedDay = utcNoon.toLocaleDateString(toIntlLocale(locale), {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    return formattedDay.charAt(0).toUpperCase() + formattedDay.slice(1);
  }, [todayDateStr, locale]);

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

  const kpiCellBase =
    "relative min-w-0 border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/16";
  const kpiActionBase =
    "group flex h-full w-full min-w-0 flex-col text-left px-4 py-3 @lg:px-5 @lg:py-3.5 transition-colors duration-150 cursor-pointer hover:bg-neutral-50/4 colorful:hover:bg-primary/6 colorful:dark:hover:bg-primary/12 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring";
  const kpiTrackClass = "h-1.5 flex-1 bg-neutral-700/80 dark:bg-white/20";
  const XpIcon = isGamified ? Trophy : Zap;

  return (
    <section
      aria-label={
        isGamified ? t("ariaLabelGamified") : t("ariaLabelProductivity")
      }
      className="app-card w-full shrink-0 min-h-fit rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Cabeçalho editorial: data em mono, saudação em Bricolage, contexto em prosa calma */}
      <div className="app-briefing-header flex flex-col gap-1 min-w-0 px-4 pt-3.5 pb-3 @lg:px-5 @lg:pt-4">
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
          <span
            key={`day-${tzRenderKey}`}
            className="font-mono text-xs font-medium text-neutral-200 tabular-nums"
            suppressHydrationWarning
          >
            {capitalizedDay}
          </span>

          {overdueCount > 0 && (
            <button
              type="button"
              onClick={handleJumpToOverdue}
              className="group/overdue inline-flex items-center gap-1.5 min-h-6 pointer-coarse:min-h-9 rounded-md text-label-g font-semibold text-danger-500 dark:text-rose-400 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={t("overdueAlertTitle", { count: overdueCount })}
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-danger-500 dark:bg-rose-400 shrink-0"
              />
              <span className="font-mono tabular-nums underline-offset-2 group-hover/overdue:underline">
                {t("overdueAlertBadge", { count: overdueCount })}
              </span>
              <ArrowRight
                size={12}
                aria-hidden="true"
                className="transition-transform duration-150 group-hover/overdue:translate-x-0.5"
              />
            </button>
          )}

          {debtAlertSlot}
        </div>

        <h1
          key={`greeting-${tzRenderKey}`}
          className="display-heading font-bold text-neutral-50 tracking-tight leading-tight text-xl sm:text-subtitle-m"
          suppressHydrationWarning
        >
          {greeting}, {firstName}
        </h1>

        <p
          key={`motivation-${tzRenderKey}`}
          className="editorial-prose text-body-s text-neutral-200 leading-snug max-w-[64ch]"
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

      {/* Faixa única de indicadores com divisores reais (1 col → 2x2 → 4 col) */}
      <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-4 border-t border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/16">
        {/* Ofensiva (normal → calendário semanal; recuperável → modal de resgate) */}
        <div className={kpiCellBase}>
          {isRecoveryAvailable ? (
            <button
              type="button"
              onClick={() => setIsRecoveryModalOpen(true)}
              className={cn(kpiActionBase, "pr-11 pointer-coarse:pr-14")}
              title={tRecovery("cardActionTitle", {
                count: recoverableStreak,
                cost: formatCoins(recoveryCost, { locale }),
                currency: currencyLabel,
              })}
            >
              <span className="metric-label inline-flex items-center gap-1.5 text-gold-ink dark:text-gold">
                <ShieldAlert size={13} aria-hidden="true" />
                {t("streakLabel")}
              </span>
              <span className="mt-2 flex items-baseline gap-1.5 min-w-0">
                <span className="metric-value text-xl text-gold-ink dark:text-gold">
                  {streak > 0 ? streak : recoverableStreak}
                </span>
                <span className="text-body-s text-neutral-300 truncate">
                  {streak > 0
                    ? tRecovery("pausedInline", { count: recoverableStreak })
                    : tRecovery("atRiskTag")}
                </span>
              </span>
              <span
                className={cn(
                  "mt-2.5 inline-flex items-center gap-1.5 self-start max-w-full rounded-lg px-2.5 py-1.5 text-label-g font-bold transition-colors duration-150",
                  hasEnoughCoinsForRecovery
                    ? "bg-gold-warm group-hover:bg-gold-warm-hover text-on-gold"
                    : "border border-neutral-600/60 dark:border-white/15 text-neutral-200 group-hover:bg-neutral-50/5",
                )}
              >
                <RotateCcw size={12} className="shrink-0" aria-hidden="true" />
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
                <CoinIcon size={12} />
                <span className="font-mono tabular-nums shrink-0">
                  {formatCoins(recoveryCost, { locale })}
                </span>
              </span>
              {isHydrated && (
                <span
                  className="mt-1.5 text-xs text-neutral-300 tabular-nums truncate"
                  suppressHydrationWarning
                >
                  {tRecovery("hoursLeftShort", { hours: hoursLeft })}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleJumpToWeeklyCalendar}
              className={cn(
                kpiActionBase,
                showProtectionTooltip && "pr-11 pointer-coarse:pr-14",
              )}
              title={`${streakBadgeTitle} • ${t("streakCardJumpTitle")}`}
            >
              <span className="metric-label inline-flex items-center gap-1.5">
                <Flame
                  size={14}
                  className="text-warning-400 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
                {t("streakLabel")}
              </span>
              <span className="mt-2 flex items-baseline gap-1.5 min-w-0">
                {streak > 0 ? (
                  <>
                    <span className="metric-value text-xl text-neutral-50">
                      {streak}
                    </span>
                    <span className="text-body-s text-neutral-200">
                      {t("streakUnit", { count: streak })}
                    </span>
                  </>
                ) : (
                  <span className="text-body-m font-semibold leading-none text-neutral-200">
                    {t("streakEmptyValue")}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "mt-2.5 text-xs font-medium tabular-nums truncate",
                  streakBadgeClass,
                )}
              >
                {streakBadgeText}
              </span>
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
              className="absolute top-2 right-2.5 @lg:right-3.5"
              triggerClassName={cn(
                "min-w-7 min-h-7 pointer-coarse:min-w-11 pointer-coarse:min-h-11 justify-center rounded-md",
                isRecoveryAvailable
                  ? "text-gold-ink dark:text-gold hover:bg-amber-500/15 dark:hover:bg-gold/15"
                  : nextEligibleRecoveryDate
                    ? "text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6"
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
              <p className="text-label-g text-neutral-400 leading-snug">
                {tRecovery("tooltipTiers", { currency: currencyLabel })}
              </p>
              <p
                className={cn(
                  "pt-2 border-t border-neutral-700/70 dark:border-white/9 text-label-g font-semibold leading-snug",
                  isRecoveryAvailable
                    ? "text-gold-ink dark:text-gold"
                    : nextEligibleRecoveryDate
                      ? "text-neutral-300"
                      : "text-success-300 dark:text-emerald-300",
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
              </p>
            </InfoTooltip>
          )}
        </div>

        {/* Tarefas de hoje (clicável → filtra "Hoje" e rola até tarefas) */}
        <div
          className={cn(kpiCellBase, "border-t @md:border-t-0 @md:border-l")}
        >
          <button
            type="button"
            onClick={handleJumpToToday}
            className={kpiActionBase}
            title={dailyTasksCardTitle}
          >
            <span className="flex items-center justify-between gap-2 min-w-0">
              <span className="metric-label inline-flex items-center gap-1.5 truncate">
                <Target
                  size={14}
                  className={cn(
                    "shrink-0",
                    isAllCompleted
                      ? "text-success-300 dark:text-emerald-400"
                      : "text-primary dark:text-info",
                  )}
                  aria-hidden="true"
                />
                {t("dailyTasksLabel")}
              </span>
              {totalTodayTasks > 0 && totalTodayHabits > 0 && (
                <span
                  className={cn(
                    "font-mono text-xs font-medium tabular-nums shrink-0",
                    completedTodayHabits > 0
                      ? "text-success-300 dark:text-emerald-400"
                      : "text-neutral-300",
                  )}
                  suppressHydrationWarning
                >
                  {t("habitsInlineCount", {
                    completed: completedTodayHabits,
                    total: totalTodayHabits,
                  })}
                </span>
              )}
            </span>

            <span
              className="mt-2 flex items-baseline gap-1.5 min-w-0"
              suppressHydrationWarning
            >
              {totalTodayTasks > 0 ? (
                <>
                  <span className="metric-value text-xl text-neutral-50">
                    {completedTodayTasks}
                    <span className="text-neutral-300">/{totalTodayTasks}</span>
                  </span>
                  <span className="text-body-s text-neutral-200">
                    {t("tasksDoneSuffix")}
                  </span>
                </>
              ) : totalTodayHabits > 0 ? (
                <>
                  <span className="metric-value text-xl text-neutral-50">
                    {completedTodayHabits}
                    <span className="text-neutral-300">
                      /{totalTodayHabits}
                    </span>
                  </span>
                  <span className="text-body-s text-neutral-200">
                    {t("habitsSuffix", { total: totalTodayHabits })}
                  </span>
                </>
              ) : (
                <span className="metric-value text-xl text-neutral-300">—</span>
              )}
            </span>

            {totalTodayTasks > 0 ? (
              <span className="mt-3 flex items-center gap-2.5 min-w-0">
                <ProgressBar
                  as="span"
                  decorative
                  percent={completionPercent}
                  className={kpiTrackClass}
                  fillClassName={cn(
                    "transition-transform duration-500 ease-out",
                    isAllCompleted
                      ? "bg-emerald-500 dark:bg-emerald-400 colorful:bg-linear-to-r colorful:from-emerald-500 colorful:to-emerald-400"
                      : isGamified
                        ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-r colorful:from-amber-500 colorful:to-gold"
                        : "bg-info colorful:bg-linear-to-r colorful:from-primary colorful:to-info",
                  )}
                />
                <span
                  key={`goal-${tzRenderKey}`}
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums shrink-0",
                    isAllCompleted
                      ? "text-success-300 dark:text-emerald-400"
                      : completionPercent > 0
                        ? isGamified
                          ? "text-gold-ink dark:text-gold"
                          : "text-info"
                        : "text-neutral-200",
                  )}
                  suppressHydrationWarning
                >
                  {completionPercent}%
                </span>
              </span>
            ) : (
              <span className="mt-2.5 text-xs font-medium text-neutral-300 truncate">
                {totalTodayHabits > 0
                  ? t("habitsOnlyBadge")
                  : t("noTasksTodayBadge")}
              </span>
            )}
          </button>
        </div>

        {/* Foco de hoje vs meta diária (clicável → /focus) */}
        <div
          className={cn(kpiCellBase, "border-t @3xl:border-t-0 @3xl:border-l")}
        >
          <Link
            href="/focus?from=dashboard"
            className={kpiActionBase}
            title={
              effectiveFocusGoal
                ? t("focusGoalProgressTitle", {
                    current: formatFocusMinutes(focusMinutesToday),
                    goal: formatFocusMinutes(effectiveFocusGoal),
                  })
                : t("focusCardTitle")
            }
          >
            <span className="flex items-center justify-between gap-2 min-w-0">
              <span className="metric-label inline-flex items-center gap-1.5 shrink-0">
                <Timer
                  size={14}
                  className={cn(
                    "shrink-0",
                    isFocusGoalMet
                      ? "text-success-300 dark:text-emerald-400"
                      : isGamified
                        ? "text-gold-ink dark:text-gold"
                        : "text-sky-700 dark:text-sky-400",
                  )}
                  aria-hidden="true"
                />
                {t("focusTodayLabel")}
              </span>
              <BriefingLiveFocusCardStatus />
            </span>

            <span
              className="mt-2 flex items-baseline gap-1.5 min-w-0"
              suppressHydrationWarning
            >
              <span
                className={cn(
                  "metric-value text-xl",
                  focusMinutesToday > 0
                    ? "text-neutral-50"
                    : "text-neutral-200",
                )}
              >
                {focusMinutesToday > 0
                  ? formatFocusMinutes(focusMinutesToday)
                  : "0m"}
              </span>
              {effectiveFocusGoal && (
                <span className="font-mono text-body-s tabular-nums text-neutral-300">
                  / {formatFocusMinutes(effectiveFocusGoal)}
                </span>
              )}
            </span>

            {effectiveFocusGoal ? (
              <span className="mt-3 flex items-center gap-2.5 min-w-0">
                <ProgressBar
                  as="span"
                  decorative
                  percent={focusGoalPercent}
                  className={kpiTrackClass}
                  fillClassName={cn(
                    "transition-transform duration-500 ease-out",
                    isFocusGoalMet
                      ? "bg-emerald-500 dark:bg-emerald-400 colorful:bg-linear-to-r colorful:from-emerald-500 colorful:to-emerald-400"
                      : isGamified
                        ? "bg-amber-500 dark:bg-gold colorful:bg-linear-to-r colorful:from-amber-500 colorful:to-gold"
                        : "bg-info colorful:bg-linear-to-r colorful:from-primary colorful:to-info",
                  )}
                />
                <span
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums shrink-0",
                    isFocusGoalMet
                      ? "text-success-300 dark:text-emerald-400"
                      : focusGoalPercent > 0
                        ? isGamified
                          ? "text-gold-ink dark:text-gold"
                          : "text-info"
                        : "text-neutral-200",
                  )}
                >
                  {focusGoalPercent}%
                </span>
              </span>
            ) : (
              <span className="mt-2.5 text-xs font-medium text-neutral-300 truncate">
                {focusMinutesToday > 0
                  ? t("focusActiveBadge")
                  : t("focusStartBadge")}
              </span>
            )}
          </Link>
        </div>

        {/* XP / Pontos de hoje (clicável → /history) */}
        <div
          className={cn(kpiCellBase, "border-t @md:border-l @3xl:border-t-0")}
        >
          <Link
            href="/history"
            className={kpiActionBase}
            title={
              isGamified
                ? t("todayGainsTitleGamified")
                : t("todayGainsTitleProductivity")
            }
          >
            <span className="metric-label inline-flex items-center gap-1.5">
              <XpIcon
                size={14}
                className={cn(
                  "shrink-0",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
                aria-hidden="true"
              />
              {isGamified
                ? t("xpEarnedLabelGamified")
                : t("xpEarnedLabelProductivity")}
            </span>
            <span
              className="mt-2 flex items-baseline gap-1.5 min-w-0"
              suppressHydrationWarning
            >
              <span
                className={cn(
                  "metric-value text-xl",
                  todayXp > 0
                    ? isGamified
                      ? "text-gold-ink dark:text-gold"
                      : "text-info"
                    : "text-neutral-200",
                )}
              >
                {todayXp > 0 ? `+${todayXp}` : "—"}
              </span>
              {todayXp > 0 && (
                <span className="font-mono text-body-s text-neutral-300">
                  {isGamified ? "XP" : "pts"}
                </span>
              )}
            </span>
            <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-neutral-300 group-hover:text-neutral-50 transition-colors truncate">
              {isGamified
                ? t("todayGainsBadgeGamified")
                : t("todayGainsBadgeProductivity")}
              <ArrowRight
                size={12}
                aria-hidden="true"
                className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        </div>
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
});
