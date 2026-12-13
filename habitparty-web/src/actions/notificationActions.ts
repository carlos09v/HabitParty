"use server";

import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { FREE_ACTIVE_WORKSPACE_LIMIT } from "@/constants/routine";
import { normalizeTaskType, REMINDER_OFFSET_DAYS } from "@/constants/task";
import { DEFAULT_LOCALE, isValidLocale, toIntlLocale } from "@/i18n/config";
import { getRawInventoryItems } from "@/services/inventoryService";
import { getRewardsData } from "@/services/rewardService";
import { getSocialNotifications } from "@/services/socialService";
import {
  fetchAllWorkspacesBoardsSafe,
  fetchWorkspaceBoardColumns,
  type WorkspaceBoardWithSummaries,
} from "@/services/taskService";
import { getCurrentUser, getUserLayoutSummary } from "@/services/userService";
import {
  getWorkspaces,
  resolveActiveWorkspace,
} from "@/services/workspaceService";
import { buildDailyScheduleSummary } from "@/utils/dailySchedule";
import { getCurrentHourInTimeZone } from "@/utils/dashboardMetrics";
import {
  getDateKeyInTimeZone,
  getTodayDateString,
  isValidIanaTimeZone,
  parseIsoDateUtcMs,
  parseServerDate,
} from "@/utils/date";
import { formatCoins } from "@/utils/economy";
import { localizeLevelTitle } from "@/utils/levels";
import { isDebtReward } from "@/utils/rewardGrouping";
import { resolveAchievementCopy } from "@/utils/showcaseUtils";
import { evaluateCompletedTaskEffortSuggestion } from "@/utils/taskEffortPolicy";

const rtfCache = new Map<string, Intl.RelativeTimeFormat>();
const CRITICAL_STREAK_HOUR_THRESHOLD = 18;
const MAX_FEED_ITEMS = 25;

function getRelativeTimeFormatter(localeTag: string): Intl.RelativeTimeFormat {
  let formatter = rtfCache.get(localeTag);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(localeTag, {
      numeric: "auto",
      style: "short",
    });
    rtfCache.set(localeTag, formatter);
  }
  return formatter;
}

function formatRelativeTimestamp(
  createdAt: string | undefined,
  locale: string,
  fallback: string,
): string {
  const parsed = parseServerDate(createdAt);
  if (!parsed) return fallback;

  const diffSeconds = Math.round((parsed.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const rtf = getRelativeTimeFormatter(toIntlLocale(locale));

  if (absSeconds < 60) {
    return rtf.format(0, "second");
  }
  if (absSeconds < 3600) {
    return rtf.format(Math.round(diffSeconds / 60), "minute");
  }
  if (absSeconds < 86400) {
    return rtf.format(Math.round(diffSeconds / 3600), "hour");
  }
  if (absSeconds < 2592000) {
    return rtf.format(Math.round(diffSeconds / 86400), "day");
  }
  return rtf.format(Math.round(diffSeconds / 2592000), "month");
}

function formatRelativeDayDiff(diffDays: number, locale: string): string {
  return getRelativeTimeFormatter(toIntlLocale(locale)).format(diffDays, "day");
}

function resolveUserLocalHour(
  now: Date,
  effectiveTimeZone?: string,
  timezoneOffsetMinutes?: number,
): number {
  if (effectiveTimeZone) {
    return getCurrentHourInTimeZone(now, effectiveTimeZone);
  }
  if (
    typeof timezoneOffsetMinutes === "number" &&
    Number.isFinite(timezoneOffsetMinutes)
  ) {
    return new Date(
      now.getTime() - timezoneOffsetMinutes * 60_000,
    ).getUTCHours();
  }
  return getCurrentHourInTimeZone(now, undefined);
}

function isTimestampOnLocalDate(
  rawIso: string | undefined,
  targetDateStr: string,
  timeZone?: string,
  timezoneOffsetMinutes?: number,
): boolean {
  if (!rawIso) return false;
  const parsed = parseServerDate(rawIso);
  if (parsed && timeZone) {
    return getDateKeyInTimeZone(parsed, timeZone) === targetDateStr;
  }
  if (
    parsed &&
    typeof timezoneOffsetMinutes === "number" &&
    Number.isFinite(timezoneOffsetMinutes)
  ) {
    const shifted = new Date(parsed.getTime() - timezoneOffsetMinutes * 60_000);
    return shifted.toISOString().slice(0, 10) === targetDateStr;
  }
  return rawIso.split("T")[0] === targetDateStr;
}

export type SidebarNotificationType =
  | "overdue"
  | "streak"
  | "debt"
  | "focus_item"
  | "reminder"
  | "daily_yesterday"
  | "effort_upgrade"
  | "social_request"
  | "social_accepted"
  | "social_milestone";

export interface SidebarNotification {
  id: string;
  dismissKeys?: string[];
  type: SidebarNotificationType;
  title: string;
  description: string;
  timestamp: string;
  categoryLabel?: string;
  severity: "danger" | "warning" | "info" | "gold";
  href: string;
  actionKind?: "streak_recovery" | "friend_request";
  referenceId?: string | null;
  socialNotificationId?: string;
  persistedSeen?: boolean;
}

export interface SidebarNotificationsResponse {
  notifications: SidebarNotification[];
}

const SEVERITY_RANK: Record<SidebarNotification["severity"], number> = {
  danger: 0,
  warning: 1,
  gold: 2,
  info: 3,
};

/**
 * Coleta e agrega alertas acionáveis multi-workspace e notificações sociais:
 * - Tarefas atrasadas críticas e lembretes agendados em todos os workspaces graváveis
 * - Diárias elegíveis para check-in retroativo (D-1)
 * - Elevações de esforço por Focus prontas para resgate
 * - Recuperação de ofensiva ou risco iminente na janela crítica (>= 18h locais)
 * - Dívidas Hardcore/juros iminentes e itens em foco
 * - Histórico recente e solicitações sociais (lidas e não lidas)
 */
export async function getSidebarNotificationsAction(
  clientDateStr?: string,
  clientTimezoneOffsetMinutes?: number,
): Promise<SidebarNotificationsResponse> {
  try {
    const [t, tCatalog, rawLocale] = await Promise.all([
      getTranslations("notifications"),
      getTranslations("showcase.catalog"),
      getLocale(),
    ]);
    const locale = isValidLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

    const [
      user,
      layoutSummary,
      inventoryItems,
      allWorkspacesBoards,
      socialFeed,
      rewardsData,
    ] = await Promise.all([
      getCurrentUser(),
      getUserLayoutSummary(),
      getRawInventoryItems(),
      fetchAllWorkspacesBoardsSafe(),
      getSocialNotifications(20, false),
      getRewardsData(),
    ]);

    if (!user) {
      return { notifications: [] };
    }

    let boardsToScan: WorkspaceBoardWithSummaries[];
    let totalWorkspaceCount: number;

    if (allWorkspacesBoards !== null) {
      boardsToScan = allWorkspacesBoards;
      totalWorkspaceCount = allWorkspacesBoards.length;
    } else {
      const [cookieStore, workspaces] = await Promise.all([
        cookies(),
        getWorkspaces(),
      ]);
      const cookieWorkspaceId = cookieStore.get("activeWorkspaceId")?.value;
      const { activeWorkspaceId } = resolveActiveWorkspace(
        workspaces,
        cookieWorkspaceId,
      );
      totalWorkspaceCount = workspaces.length;
      boardsToScan = activeWorkspaceId
        ? await fetchWorkspaceBoardColumns(activeWorkspaceId)
            .then((board) => [
              {
                workspaceId: activeWorkspaceId,
                workspaceName:
                  workspaces.find((w) => w.id === activeWorkspaceId)?.name ??
                  "",
                columns: board.columns,
                summaries: board.summaries,
              },
            ])
            .catch(() => [])
        : [];
    }

    const isPremium = Boolean(user.isPremium);
    const readOnlyWorkspaceIds = new Set<string>(
      !isPremium
        ? boardsToScan
            .slice(FREE_ACTIVE_WORKSPACE_LIMIT)
            .map((board) => board.workspaceId)
        : [],
    );
    const hasMultipleWorkspaces = totalWorkspaceCount > 1;

    const sortableNotifications: Array<{
      item: SidebarNotification;
      sortTimeMs: number;
      orderIndex: number;
    }> = [];
    const pushNotification = (
      item: SidebarNotification,
      sortTimeMs = Date.now(),
    ) => {
      sortableNotifications.push({
        item,
        sortTimeMs,
        orderIndex: sortableNotifications.length,
      });
    };

    const now = new Date();
    const effectiveTimeZone = isValidIanaTimeZone(user.timezone)
      ? user.timezone.trim()
      : undefined;
    const todayStr =
      clientDateStr || getTodayDateString(now, effectiveTimeZone);
    const todayUtcMs = parseIsoDateUtcMs(todayStr);

    let hasTaskCompletedToday = false;
    const overdueItems: Array<{
      id: string;
      workspaceId: string;
      workspaceName: string;
      dueDate: string;
    }> = [];
    const reminderItems: Array<{
      id: string;
      title: string;
      diffDays: number;
      workspaceId: string;
      workspaceName: string;
    }> = [];
    const yesterdayDailyItems: Array<{
      id: string;
      title: string;
      workspaceId: string;
      workspaceName: string;
    }> = [];
    const effortUpgradeItems: Array<{
      id: string;
      title: string;
      workspaceId: string;
      workspaceName: string;
      lastCompletedAt?: string;
      deltaXp: number;
      deltaCoins: number;
    }> = [];
    const seenTaskIds = new Set<string>();

    for (const wsBoard of boardsToScan) {
      const wsId = wsBoard.workspaceId;
      const wsName = wsBoard.workspaceName;
      const isWsReadOnly = readOnlyWorkspaceIds.has(wsId);

      for (const col of wsBoard.columns || []) {
        for (const task of col.tasks) {
          if (task.id) {
            if (seenTaskIds.has(task.id)) continue;
            seenTaskIds.add(task.id);
          }

          if (
            isTimestampOnLocalDate(
              task.lastCompletedAt,
              todayStr,
              effectiveTimeZone,
              clientTimezoneOffsetMinutes,
            )
          ) {
            hasTaskCompletedToday = true;
          }

          if (isWsReadOnly) continue;

          const taskType = normalizeTaskType(task);

          if (!task.completed) {
            if (taskType === "daily" && !task.isHardcoreModeEnabled) {
              const schedule = buildDailyScheduleSummary(task, {
                now,
                timeZone: effectiveTimeZone,
                todayKey: todayStr,
              });
              if (schedule.yesterdayStatus === "missed" && task.id) {
                yesterdayDailyItems.push({
                  id: task.id,
                  title: task.title,
                  workspaceId: wsId,
                  workspaceName: wsName,
                });
              }
              continue;
            }

            if (taskType === "todo" && task.dueDate) {
              const datePart = task.dueDate.split("T")[0];
              if (datePart < todayStr) {
                overdueItems.push({
                  id: task.id || `${wsId}:${datePart}:${overdueItems.length}`,
                  workspaceId: wsId,
                  workspaceName: wsName,
                  dueDate: datePart,
                });
              }

              if (
                todayUtcMs !== null &&
                task.reminderType &&
                task.reminderType !== "NONE" &&
                task.id &&
                task.title
              ) {
                const dueUtcMs = parseIsoDateUtcMs(task.dueDate);
                if (dueUtcMs !== null) {
                  const diffDays = Math.round(
                    (dueUtcMs - todayUtcMs) / 86_400_000,
                  );
                  const windowDays =
                    REMINDER_OFFSET_DAYS[task.reminderType] ?? 1;
                  if (diffDays >= 0 && diffDays <= windowDays) {
                    reminderItems.push({
                      id: task.id,
                      title: task.title,
                      diffDays,
                      workspaceId: wsId,
                      workspaceName: wsName,
                    });
                  }
                }
              }
            }
            continue;
          }

          if (
            (taskType === "daily" || taskType === "todo") &&
            task.id &&
            task.title
          ) {
            const suggestion = evaluateCompletedTaskEffortSuggestion(
              task,
              effectiveTimeZone,
            );
            if (suggestion && suggestion.deltaXp > 0) {
              effortUpgradeItems.push({
                id: task.id,
                title: task.title,
                workspaceId: wsId,
                workspaceName: wsName,
                lastCompletedAt: task.lastCompletedAt,
                deltaXp: suggestion.deltaXp,
                deltaCoins: suggestion.deltaCoins,
              });
            }
          }
        }
      }
    }

    const hasTransactionToday = isTimestampOnLocalDate(
      layoutSummary?.lastTaskCompletionAt ?? undefined,
      todayStr,
      effectiveTimeZone,
      clientTimezoneOffsetMinutes,
    );
    const hasFocusGoalToday =
      (layoutSummary?.todayFocusMinutes ?? 0) >=
      FOCUS_REWARD_RULES.MIN_DAILY_STREAK_FOCUS_MINUTES;
    const hasSecuredStreakToday =
      hasTaskCompletedToday || hasTransactionToday || hasFocusGoalToday;
    const isGamified = user.experienceMode === "GAMIFIED";

    // 1. Tarefas Atrasadas (multi-workspace)
    if (overdueItems.length > 0) {
      const distinctWorkspaces = Array.from(
        new Set(overdueItems.map((i) => i.workspaceId)),
      );
      const sortedDates = overdueItems
        .map((i) => i.dueDate)
        .sort()
        .reverse();
      const latestOverdueMs = parseIsoDateUtcMs(sortedDates[0]);
      const overdueDiffDays =
        todayUtcMs !== null && latestOverdueMs !== null
          ? Math.min(
              -1,
              Math.round((latestOverdueMs - todayUtcMs) / 86_400_000),
            )
          : -1;
      const singleWsId =
        distinctWorkspaces.length === 1 ? distinctWorkspaces[0] : null;
      const singleWsName = singleWsId
        ? overdueItems.find((i) => i.workspaceId === singleWsId)?.workspaceName
        : "";

      pushNotification(
        {
          id: "alert-overdue",
          dismissKeys: overdueItems.map((i) => `overdue:${i.id}`),
          type: "overdue",
          title: t("overdueTitle", { count: overdueItems.length }),
          description:
            distinctWorkspaces.length > 1
              ? t("overdueDescMultiWorkspace", {
                  count: distinctWorkspaces.length,
                })
              : hasMultipleWorkspaces && singleWsName
                ? t("overdueDescWithWorkspace", { workspace: singleWsName })
                : t("overdueDesc"),
          timestamp: formatRelativeDayDiff(overdueDiffDays, locale),
          categoryLabel: t("categoryTask"),
          severity: "danger",
          href: singleWsId
            ? `/dashboard?filter=overdue&workspaceId=${encodeURIComponent(singleWsId)}`
            : "/dashboard?filter=overdue",
        },
        now.getTime(),
      );
    }

    // 2. Recuperação de Ofensiva (sempre visível quando elegível) OU Ofensiva em Risco (>= 18h locais)
    const streakRecovery = user.streakRecovery;
    if (
      streakRecovery?.available &&
      (streakRecovery.recoverableStreak ?? 0) > 0
    ) {
      pushNotification(
        {
          id: "alert-streak-recovery",
          dismissKeys: [
            `streak-recovery:${streakRecovery.recoverableStreak ?? 0}`,
          ],
          type: "streak",
          title: t("streakRecoverableTitle", {
            count: streakRecovery.recoverableStreak ?? 0,
          }),
          description: t(
            isGamified
              ? "streakRecoverableDescGamified"
              : "streakRecoverableDescProductivity",
            {
              cost: formatCoins(streakRecovery.cost ?? 0, { locale }),
            },
          ),
          timestamp: t("streakRecoverableTimestamp"),
          categoryLabel: t("categoryStreak"),
          severity: "gold",
          href: "/dashboard?recoverStreak=1",
          actionKind: "streak_recovery",
        },
        now.getTime(),
      );
    } else {
      const streak = user.currentStreak ?? 0;
      const localHour = resolveUserLocalHour(
        now,
        effectiveTimeZone,
        clientTimezoneOffsetMinutes,
      );
      if (
        streak > 0 &&
        !hasSecuredStreakToday &&
        localHour >= CRITICAL_STREAK_HOUR_THRESHOLD
      ) {
        const hoursLeft = Math.max(1, 24 - localHour);
        pushNotification(
          {
            id: "alert-streak",
            dismissKeys: ["alert-streak"],
            type: "streak",
            title: t("streakRiskTitle", { count: streak }),
            description: t("streakRiskDesc", { hours: hoursLeft }),
            timestamp: t("streakRiskTimestamp", { hours: hoursLeft }),
            categoryLabel: t("categoryStreak"),
            severity: "warning",
            href: "/dashboard?filter=today",
          },
          now.getTime(),
        );
      }
    }

    // 3. Lembretes Programados (multi-workspace)
    if (reminderItems.length > 0) {
      reminderItems.sort((a, b) => a.diffDays - b.diffDays);
      const nearest = reminderItems[0];
      const distinctWorkspaces = new Set(
        reminderItems.map((i) => i.workspaceId),
      ).size;

      pushNotification(
        {
          id: "alert-reminders",
          dismissKeys: reminderItems.map((i) => `reminder:${i.id}`),
          type: "reminder",
          title:
            reminderItems.length === 1
              ? t("reminderSingleTitle", { name: nearest.title })
              : t("reminderMultipleTitle", { count: reminderItems.length }),
          description:
            distinctWorkspaces > 1
              ? t("reminderMultipleDescWorkspaces", {
                  count: distinctWorkspaces,
                })
              : hasMultipleWorkspaces && nearest.workspaceName
                ? t("reminderSingleDescWorkspace", {
                    workspace: nearest.workspaceName,
                  })
                : t("reminderDesc"),
          timestamp: formatRelativeDayDiff(nearest.diffDays, locale),
          categoryLabel: t("categoryReminder"),
          severity: "warning",
          href:
            reminderItems.length === 1
              ? `/tasks?workspaceId=${encodeURIComponent(nearest.workspaceId)}&q=${encodeURIComponent(nearest.title)}`
              : `/tasks?workspaceId=${encodeURIComponent(nearest.workspaceId)}`,
        },
        now.getTime() - 1_000,
      );
    }

    // 4. Diárias de Ontem Elegíveis para Check-in Retroativo (D-1)
    if (yesterdayDailyItems.length > 0) {
      const firstDaily = yesterdayDailyItems[0];
      pushNotification(
        {
          id: "alert-yesterday-daily",
          dismissKeys: yesterdayDailyItems.map((d) => `yesterday:${d.id}`),
          type: "daily_yesterday",
          title:
            yesterdayDailyItems.length === 1
              ? t("yesterdayDailySingleTitle", { name: firstDaily.title })
              : t("yesterdayDailyMultipleTitle", {
                  count: yesterdayDailyItems.length,
                }),
          description:
            hasMultipleWorkspaces && firstDaily.workspaceName
              ? t("yesterdayDailyDescWorkspace", {
                  workspace: firstDaily.workspaceName,
                })
              : t("yesterdayDailyDesc"),
          timestamp: formatRelativeDayDiff(-1, locale),
          categoryLabel: t("categoryTask"),
          severity: "warning",
          href:
            yesterdayDailyItems.length === 1
              ? `/tasks?workspaceId=${encodeURIComponent(firstDaily.workspaceId)}&q=${encodeURIComponent(firstDaily.title)}`
              : `/tasks?workspaceId=${encodeURIComponent(firstDaily.workspaceId)}`,
        },
        now.getTime() - 2_000,
      );
    }

    // 5. Evoluções de Esforço por Focus Prontas para Resgate
    if (effortUpgradeItems.length > 0) {
      effortUpgradeItems.sort((a, b) => {
        const msA = parseServerDate(a.lastCompletedAt)?.getTime() ?? 0;
        const msB = parseServerDate(b.lastCompletedAt)?.getTime() ?? 0;
        return msB - msA;
      });
      const latest = effortUpgradeItems[0];
      const totalDeltaXp = effortUpgradeItems.reduce(
        (sum, item) => sum + item.deltaXp,
        0,
      );
      const totalDeltaCoins =
        Math.round(
          effortUpgradeItems.reduce((sum, item) => sum + item.deltaCoins, 0) *
            100,
        ) / 100;

      pushNotification(
        {
          id: "alert-effort-upgrade",
          dismissKeys: effortUpgradeItems.map((e) => `effort:${e.id}`),
          type: "effort_upgrade",
          title:
            effortUpgradeItems.length === 1
              ? t("effortUpgradeSingleTitle", { name: latest.title })
              : t("effortUpgradeMultipleTitle", {
                  count: effortUpgradeItems.length,
                }),
          description: t(
            isGamified
              ? "effortUpgradeDescGamified"
              : "effortUpgradeDescProductivity",
            {
              xp: totalDeltaXp,
              coins: formatCoins(totalDeltaCoins, { locale }),
            },
          ),
          timestamp: formatRelativeTimestamp(
            latest.lastCompletedAt,
            locale,
            t("effortUpgradeTimestamp"),
          ),
          categoryLabel: t("categoryFocus"),
          severity: isGamified ? "gold" : "info",
          href:
            effortUpgradeItems.length === 1
              ? `/tasks?workspaceId=${encodeURIComponent(latest.workspaceId)}&q=${encodeURIComponent(latest.title)}`
              : `/tasks?workspaceId=${encodeURIComponent(latest.workspaceId)}`,
        },
        parseServerDate(latest.lastCompletedAt)?.getTime() ?? now.getTime(),
      );
    }

    // 6. Alertas de Dívidas Ativas (Modo Hardcore bloqueando loja ou juros previstos amanhã)
    const activeDebts = (rewardsData?.rewards ?? []).filter(isDebtReward);
    if (activeDebts.length > 0) {
      const hardcoreDebtIds: string[] = [];
      const tomorrowDebtIds: string[] = [];
      let totalDebtAmount = 0;
      let tomorrowIncrease = 0;
      for (const debt of activeDebts) {
        totalDebtAmount += debt.price;
        if (debt.hardcoreModeEnabled) {
          hardcoreDebtIds.push(debt.id);
        }
        const interest = debt.debtInterest;
        if (
          interest &&
          !interest.capped &&
          interest.daysUntilNextIncrement === 1 &&
          typeof interest.nextIncrementAmount === "number" &&
          interest.nextIncrementAmount > 0
        ) {
          tomorrowIncrease += interest.nextIncrementAmount;
          tomorrowDebtIds.push(debt.id);
        }
      }
      const roundedTotalDebt = Math.round(totalDebtAmount * 100) / 100;
      const roundedTomorrow = Math.round(tomorrowIncrease * 100) / 100;

      if (hardcoreDebtIds.length > 0) {
        pushNotification(
          {
            id: "alert-debt-hardcore",
            dismissKeys: hardcoreDebtIds.map((id) => `debt-hardcore:${id}`),
            type: "debt",
            title: t("debtHardcoreTitle", { count: hardcoreDebtIds.length }),
            description: t(
              isGamified
                ? "debtHardcoreDescGamified"
                : "debtHardcoreDescProductivity",
              { total: formatCoins(roundedTotalDebt, { locale }) },
            ),
            timestamp: t("debtHardcoreTimestamp"),
            categoryLabel: t("categoryDebt"),
            severity: "danger",
            href: "/rewards",
          },
          now.getTime() - 3_000,
        );
      } else if (roundedTomorrow > 0) {
        pushNotification(
          {
            id: "alert-debt-interest",
            dismissKeys: tomorrowDebtIds.map((id) => `debt-interest:${id}`),
            type: "debt",
            title: t("debtInterestTitle", { count: tomorrowDebtIds.length }),
            description: t(
              isGamified
                ? "debtInterestDescGamified"
                : "debtInterestDescProductivity",
              { amount: formatCoins(roundedTomorrow, { locale }) },
            ),
            timestamp: formatRelativeDayDiff(1, locale),
            categoryLabel: t("categoryDebt"),
            severity: "warning",
            href: "/rewards",
          },
          now.getTime() - 4_000,
        );
      }
    }

    // 7. Cupons ativos em foco na mochila
    const inFocusItems = inventoryItems.filter(
      (item) => item.status === "IN_FOCUS",
    );
    if (inFocusItems.length > 0) {
      const firstItem = inFocusItems[0];
      const firstItemName = firstItem.rewardName || t("focusItemDefaultName");
      pushNotification(
        {
          id: "alert-focus-items",
          dismissKeys: inFocusItems.map(
            (item) => `focus:${item.inventoryItemId}`,
          ),
          type: "focus_item",
          title:
            inFocusItems.length === 1
              ? t("focusItemTitle", { name: firstItemName })
              : t("focusItemMultipleTitle", { count: inFocusItems.length }),
          description:
            inFocusItems.length === 1
              ? t("focusItemDesc")
              : t("focusItemMultipleDesc", {
                  name: firstItemName,
                  extra: inFocusItems.length - 1,
                }),
          timestamp: t("focusItemTimestamp"),
          categoryLabel: t("categoryFocus"),
          severity: "gold",
          href: "/focus",
        },
        now.getTime() - 5_000,
      );
    }

    // 8. Notificações Sociais (não lidas + histórico recente lido para a aba Todas)
    for (const item of socialFeed.notifications) {
      let parsedPayload: Record<string, string> = {};
      if (item.payload) {
        try {
          parsedPayload = JSON.parse(item.payload) as Record<string, string>;
        } catch {
          parsedPayload = {};
        }
      }
      const actorLabel =
        item.actorFullName ||
        (item.actorUsername ? `@${item.actorUsername}` : null) ||
        parsedPayload.actorUsername ||
        t("socialDefaultActor");
      const actorHandle = item.actorUsername || parsedPayload.actorUsername;
      const profileHref = actorHandle
        ? `/profile/${encodeURIComponent(actorHandle)}`
        : "/profile?tab=friends";
      const relativeTimestamp = formatRelativeTimestamp(
        item.createdAt,
        locale,
        t("socialTimestamp"),
      );
      const createdAtMs = parseServerDate(item.createdAt)?.getTime() ?? 0;

      if (item.type === "FRIEND_REQUEST_RECEIVED") {
        pushNotification(
          {
            id: `social-${item.id}`,
            type: "social_request",
            title: t("socialRequestTitle", { name: actorLabel }),
            description: t("socialRequestDesc"),
            timestamp: relativeTimestamp,
            categoryLabel: t("categorySocial"),
            severity: "gold",
            href: "/profile?tab=friends",
            actionKind: "friend_request",
            referenceId: item.referenceId ?? null,
            socialNotificationId: item.id,
            persistedSeen: item.seen,
          },
          createdAtMs,
        );
      } else if (item.type === "FRIEND_REQUEST_ACCEPTED") {
        pushNotification(
          {
            id: `social-${item.id}`,
            type: "social_accepted",
            title: t("socialAcceptedTitle", { name: actorLabel }),
            description: t("socialAcceptedDesc"),
            timestamp: relativeTimestamp,
            categoryLabel: t("categorySocial"),
            severity: "info",
            href: profileHref,
            socialNotificationId: item.id,
            persistedSeen: item.seen,
          },
          createdAtMs,
        );
      } else if (item.type === "FRIEND_MILESTONE_ACHIEVEMENT") {
        const fallbackTitle =
          parsedPayload.achievementTitle || t("socialDefaultAchievement");
        const localizedAchievement = parsedPayload.achievementCode
          ? resolveAchievementCopy(
              {
                code: parsedPayload.achievementCode,
                title: fallbackTitle,
                description: "",
              },
              isGamified,
              tCatalog,
            ).title
          : fallbackTitle;

        pushNotification(
          {
            id: `social-${item.id}`,
            type: "social_milestone",
            title: t("socialAchievementTitle", {
              name: actorLabel,
              achievement: localizedAchievement,
            }),
            description: t("socialAchievementDesc"),
            timestamp: relativeTimestamp,
            categoryLabel: t("categorySocial"),
            severity: "gold",
            href: profileHref,
            socialNotificationId: item.id,
            persistedSeen: item.seen,
          },
          createdAtMs,
        );
      } else if (item.type === "FRIEND_MILESTONE_LEVEL") {
        const levelKey =
          parsedPayload.levelName || parsedPayload.levelTitle || "";
        const localizedLevel = localizeLevelTitle(levelKey, locale, isGamified);

        pushNotification(
          {
            id: `social-${item.id}`,
            type: "social_milestone",
            title: t("socialLevelTitle", {
              name: actorLabel,
              level: localizedLevel,
            }),
            description: t("socialLevelDesc"),
            timestamp: relativeTimestamp,
            categoryLabel: t("categorySocial"),
            severity: "gold",
            href: profileHref,
            socialNotificationId: item.id,
            persistedSeen: item.seen,
          },
          createdAtMs,
        );
      }
    }

    sortableNotifications.sort((a, b) => {
      const seenA = a.item.persistedSeen ? 1 : 0;
      const seenB = b.item.persistedSeen ? 1 : 0;
      if (seenA !== seenB) return seenA - seenB;

      const sevDiff =
        SEVERITY_RANK[a.item.severity] - SEVERITY_RANK[b.item.severity];
      if (sevDiff !== 0) return sevDiff;

      if (a.sortTimeMs !== b.sortTimeMs) return b.sortTimeMs - a.sortTimeMs;
      return a.orderIndex - b.orderIndex;
    });

    const notifications = sortableNotifications
      .slice(0, MAX_FEED_ITEMS)
      .map(({ item }) => item);

    return { notifications };
  } catch (err) {
    console.error("[getSidebarNotificationsAction]", err);
    return { notifications: [] };
  }
}
