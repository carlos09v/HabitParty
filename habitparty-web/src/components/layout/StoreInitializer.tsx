"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { ONBOARDING_PENDING_COOKIE_NAME } from "@/api/jwtUtils";
import type { components } from "@/api/schema";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import { resolveThemeSessionState } from "@/constants/themes";
import {
  resolveUiStyleSessionState,
  toUiStyleAttribute,
} from "@/constants/uiStyle";
import { useFocusPreferencesSync } from "@/hooks/useFocusPreferencesSync";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useWelcomeCardsSync } from "@/hooks/useWelcomeCardsSync";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import {
  applyThemeToDocument,
  applyUiStyleToDocument,
  getThemePreferenceCookies,
  setClientCookie,
  useUIStore,
} from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  DateFormat,
  ExperienceMode,
  ThemeMode,
  TimeFormat,
  UiStyle,
} from "@/types/ui";
import type { UserResponseDTO } from "@/types/user";
import { reconcileClientAccountUser } from "@/utils/clientAccountCleanup";
import {
  getDateKeyInTimeZone,
  getTodayDateString,
  parseServerDate,
  setClientTimeZoneCookie,
} from "@/utils/date";
import {
  setFocusBrowserTranslations,
  setFocusTimerTranslators,
  updateDocumentTitle,
} from "@/utils/focusTimerBrowser";
import { getLevelProgress } from "@/utils/levels";
import { hasInFlightOnboardingGuideMutation } from "@/utils/onboardingGuideClient";

type Workspace = components["schemas"]["WorkspaceResponseDTO"];
type User = UserResponseDTO;

interface StoreInitializerProps {
  theme?: ThemeMode | null;
  uiStyle?: UiStyle | null;
  dateFormat?: DateFormat;
  timeFormat?: TimeFormat;
  experienceMode?: ExperienceMode;
  workspaces?: Workspace[];
  activeWorkspaceId?: string | null;
  user?: User | null;
  lastTaskCompletionAt?: string | null;
  todayFocusMinutes?: number;
  todayTasksCompleted?: number;
  todayTasksTotal?: number;
}

function hasTaskCompletionToday(
  lastTaskCompletionAt?: string | null,
  timeZone?: string | null,
): { todayStr: string; completed: boolean } {
  const todayStr = getTodayDateString(new Date(), timeZone);
  if (!lastTaskCompletionAt) return { todayStr, completed: false };
  const parsed = parseServerDate(lastTaskCompletionAt);
  if (!parsed) return { todayStr, completed: false };
  return {
    todayStr,
    completed: getDateKeyInTimeZone(parsed, timeZone) === todayStr,
  };
}

function buildHydratedStoreUser(user: User): User {
  const progress = getLevelProgress(user.totalXp ?? 0);
  return {
    ...user,
    currentLevelTitle: user.currentLevelTitle || progress.currentLevel.title,
    nextLevelTitle: user.nextLevelTitle || progress.nextLevel.title,
    xpToNextLevel:
      user.xpToNextLevel !== undefined
        ? user.xpToNextLevel
        : progress.remainingXp,
  };
}

export function StoreInitializer({
  theme = null,
  uiStyle = null,
  dateFormat = "DD/MM/YYYY",
  timeFormat = "24h",
  experienceMode = "PRODUCTIVITY",
  workspaces = [],
  activeWorkspaceId = null,
  user = null,
  lastTaskCompletionAt,
  todayFocusMinutes,
  todayTasksCompleted,
  todayTasksTotal,
}: StoreInitializerProps) {
  const tFocusStore = useTranslations("focus.store");
  const tFocusNotifications = useTranslations("focus.notifications");
  const initializedUI = useRef(false);
  const initializedWorkspaces = useRef(false);
  const prevServerActiveWorkspaceIdRef = useRef<string | null>(null);
  const prevServerFocusMinutesRef = useRef<number | null>(null);
  const prevServerTasksProgressRef = useRef<string | null>(null);

  useFocusPreferencesSync(user);
  useWelcomeCardsSync(user);

  // Registra os tradutores globais do timer de foco uma única vez no shell `(main)`
  // e atualiza imediatamente ao trocar de idioma em qualquer página (ex.: /settings).
  useEffect(() => {
    setFocusTimerTranslators({
      store: (key, values) => tFocusStore(key as never, values as never),
      notifications: (key, values) =>
        tFocusNotifications(key as never, values as never),
    });
    setFocusBrowserTranslations({
      defaultDocumentTitle: tFocusNotifications("defaultDocumentTitle"),
      titlePausedPrefix: tFocusNotifications("titlePausedPrefix"),
      titleBreakPrefix: tFocusNotifications("titleBreakPrefix"),
      titleFocusPrefix: tFocusNotifications("titleFocusPrefix"),
      titleOvertimePrefix: tFocusNotifications("titleOvertimePrefix"),
    });
    const timerState = useFocusTimerStore.getState();
    if (timerState.isActive) {
      updateDocumentTitle(timerState);
    }
  }, [tFocusStore, tFocusNotifications]);

  const resolvedExperienceMode: ExperienceMode =
    user?.experienceMode === "PRODUCTIVITY" ||
    user?.experienceMode === "GAMIFIED"
      ? user.experienceMode
      : experienceMode;

  useIsomorphicLayoutEffect(() => {
    const currentState = useWorkspaceStore.getState();
    const prevServerActiveId = prevServerActiveWorkspaceIdRef.current;
    prevServerActiveWorkspaceIdRef.current = activeWorkspaceId;

    if (workspaces.length > 0) {
      const serverWorkspaceChanged =
        prevServerActiveId !== null && prevServerActiveId !== activeWorkspaceId;
      const currentIsValid = Boolean(
        currentState.activeWorkspaceId &&
          workspaces.some((w) => w.id === currentState.activeWorkspaceId),
      );
      const serverIsValid = Boolean(
        activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId),
      );
      const resolvedActiveId = initializedWorkspaces.current
        ? serverWorkspaceChanged && serverIsValid
          ? activeWorkspaceId
          : currentIsValid
            ? currentState.activeWorkspaceId
            : (serverIsValid ? activeWorkspaceId : null) ||
              workspaces[0]?.id ||
              null
        : (serverIsValid ? activeWorkspaceId : null) ||
          workspaces[0]?.id ||
          null;
      useWorkspaceStore.setState({
        workspaces,
        activeWorkspaceId: resolvedActiveId,
      });
      initializedWorkspaces.current = true;
      // Garante limpeza de eventual cookie residual de onboarding pendente (ex.: concluído em outro dispositivo)
      if (
        typeof document !== "undefined" &&
        document.cookie.includes(`${ONBOARDING_PENDING_COOKIE_NAME}=`)
      ) {
        // biome-ignore lint/suspicious/noDocumentCookie: Limpa cookie não-HttpOnly de onboarding pendente após confirmar workspaces ativos
        document.cookie = `${ONBOARDING_PENDING_COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
      }
    } else if (
      initializedWorkspaces.current ||
      currentState.workspaces.length > 0
    ) {
      useWorkspaceStore.setState({
        workspaces: [],
        activeWorkspaceId: null,
      });
    }
  }, [workspaces, activeWorkspaceId]);

  useIsomorphicLayoutEffect(() => {
    const {
      theme: clientCookieTheme,
      lastDarkTheme: cookieLastDark,
      lastLightTheme: cookieLastLight,
      uiStyle: clientCookieUiStyle,
    } = getThemePreferenceCookies();
    const effectiveCookieTheme = clientCookieTheme ?? theme ?? null;
    const effectiveCookieUiStyle = clientCookieUiStyle ?? uiStyle ?? null;

    if (!user) {
      if (useUserStore.getState().user !== null) {
        useUserStore.getState().clearUserSession();
      }
      if (!initializedUI.current) {
        const initialSession = resolveThemeSessionState({
          cookieTheme: effectiveCookieTheme,
          cookieLastDark,
          cookieLastLight,
          userTheme: null,
          isPremium: false,
        });
        const initialUiStyle = resolveUiStyleSessionState({
          cookieUiStyle: effectiveCookieUiStyle,
          userUiStyle: null,
        });
        applyThemeToDocument(initialSession.theme, {
          persistCookie: false,
          updateLastPolarityCookie: false,
          allowCustomThemes: true,
        });
        applyUiStyleToDocument(initialUiStyle, {
          persistCookie: false,
          allowCustomThemes: true,
        });
        useUIStore.setState({
          hydrated: true,
          allowCustomThemes: true,
          theme: initialSession.theme,
          lastDarkTheme: initialSession.lastDarkTheme,
          lastLightTheme: initialSession.lastLightTheme,
          uiStyle: initialUiStyle,
          dateFormat,
          timeFormat,
          experienceMode: resolvedExperienceMode,
        });
        initializedUI.current = true;
      }
      return;
    }

    setClientTimeZoneCookie(user.timezone);

    // Detecta troca de conta sem logout explícito (ex.: sessão anterior expirada)
    // e limpa preferências cliente da conta anterior antes de hidratar o novo usuário.
    reconcileClientAccountUser(user.id, {
      preserveActiveSessionStores: true,
    });

    const postReconcileCookies = getThemePreferenceCookies();
    const postReconcileUiStyleCookie = postReconcileCookies.uiStyle;
    const allowedUiStyle = resolveUiStyleSessionState({
      cookieUiStyle: postReconcileUiStyleCookie ?? uiStyle ?? null,
      userUiStyle: user.uiStyle,
    });

    const currentState = useUserStore.getState();
    const currentStoreUser = currentState.user;
    const isDifferentUser = currentStoreUser?.id !== user.id;
    const { todayStr, completed: taskCompletedToday } = hasTaskCompletionToday(
      lastTaskCompletionAt ?? null,
      user.timezone,
    );
    const hasServerLastCompletionData = lastTaskCompletionAt !== undefined;
    const isDayOrUserRollover =
      isDifferentUser || currentState.todayMetricsDate !== todayStr;

    const hasServerFocusData = typeof todayFocusMinutes === "number";
    const normalizedFocusMinutes = hasServerFocusData
      ? Math.max(0, Math.round(todayFocusMinutes))
      : undefined;
    const hasServerFocusUpdate =
      normalizedFocusMinutes !== undefined &&
      (prevServerFocusMinutesRef.current === null ||
        prevServerFocusMinutesRef.current !== normalizedFocusMinutes);
    if (normalizedFocusMinutes !== undefined) {
      prevServerFocusMinutesRef.current = normalizedFocusMinutes;
    } else if (isDifferentUser) {
      prevServerFocusMinutesRef.current = null;
    }

    const hasServerTasksProgressData =
      typeof todayTasksCompleted === "number" &&
      typeof todayTasksTotal === "number";
    const normalizedTasksCompleted = hasServerTasksProgressData
      ? Math.max(0, Math.round(todayTasksCompleted))
      : undefined;
    const normalizedTasksTotal = hasServerTasksProgressData
      ? Math.max(0, Math.round(todayTasksTotal))
      : undefined;
    const serverTasksKey =
      normalizedTasksCompleted !== undefined &&
      normalizedTasksTotal !== undefined
        ? `${todayStr}:${normalizedTasksCompleted}/${normalizedTasksTotal}`
        : null;
    const hasServerTasksProgressUpdate =
      serverTasksKey !== null &&
      (prevServerTasksProgressRef.current === null ||
        prevServerTasksProgressRef.current !== serverTasksKey);
    if (serverTasksKey !== null) {
      prevServerTasksProgressRef.current = serverTasksKey;
    } else if (isDifferentUser) {
      prevServerTasksProgressRef.current = null;
    }

    const mergedFocusMinutes =
      normalizedFocusMinutes !== undefined
        ? isDayOrUserRollover || hasServerFocusUpdate
          ? normalizedFocusMinutes
          : Math.max(currentState.todayFocusMinutes, normalizedFocusMinutes)
        : isDayOrUserRollover
          ? 0
          : currentState.todayFocusMinutes;
    const mergedTaskCompleted = !isDayOrUserRollover
      ? hasServerLastCompletionData
        ? currentState.todayTaskCompleted || taskCompletedToday
        : currentState.todayTaskCompleted
      : hasServerLastCompletionData
        ? taskCompletedToday
        : false;
    const isEffectiveStreakSecuredToday =
      mergedTaskCompleted ||
      mergedFocusMinutes >= FOCUS_REWARD_RULES.MIN_DAILY_STREAK_FOCUS_MINUTES;
    const nextSecuredDate = isEffectiveStreakSecuredToday
      ? todayStr
      : isDifferentUser ||
          (user.currentStreak ?? 0) === 0 ||
          currentState.lastStreakSecuredDate === todayStr
        ? null
        : currentState.lastStreakSecuredDate;

    const isPremium = Boolean(user.isPremium);
    const {
      theme: allowedTheme,
      lastDarkTheme: allowedLastDark,
      lastLightTheme: allowedLastLight,
    } = resolveThemeSessionState({
      cookieTheme: effectiveCookieTheme,
      cookieLastDark,
      cookieLastLight,
      userTheme: user.theme,
      isPremium,
    });

    const shouldSyncUser =
      isDifferentUser ||
      currentStoreUser?.profilePhotoUrl !== user.profilePhotoUrl ||
      currentStoreUser?.fullName !== user.fullName ||
      currentStoreUser?.username !== user.username ||
      currentStoreUser?.email !== user.email ||
      currentStoreUser?.role !== user.role ||
      currentStoreUser?.hasPassword !== user.hasPassword ||
      currentStoreUser?.bio !== user.bio ||
      currentStoreUser?.birthDate !== user.birthDate ||
      currentStoreUser?.gender !== user.gender ||
      currentStoreUser?.avatarFrame !== user.avatarFrame ||
      currentStoreUser?.equippedTitle !== user.equippedTitle ||
      currentStoreUser?.avatarPreset !== user.avatarPreset ||
      currentStoreUser?.theme !== allowedTheme ||
      currentStoreUser?.uiStyle !== allowedUiStyle ||
      currentStoreUser?.emailVerified !== user.emailVerified ||
      currentStoreUser?.experienceMode !== user.experienceMode ||
      currentStoreUser?.isPremium !== user.isPremium ||
      currentStoreUser?.isFounder !== user.isFounder ||
      currentStoreUser?.subscriptionStatus !== user.subscriptionStatus ||
      currentStoreUser?.subscriptionEndsAt !== user.subscriptionEndsAt ||
      currentStoreUser?.hasActiveRecurringSubscription !==
        user.hasActiveRecurringSubscription ||
      currentStoreUser?.cancelAtPeriodEnd !== user.cancelAtPeriodEnd ||
      currentStoreUser?.totalXp !== user.totalXp ||
      currentStoreUser?.currentCoins !== user.currentCoins ||
      currentStoreUser?.currentStreak !== user.currentStreak ||
      currentStoreUser?.highestStreak !== user.highestStreak ||
      currentStoreUser?.achievementPoints !== user.achievementPoints ||
      currentStoreUser?.timezone !== user.timezone ||
      currentStoreUser?.timezoneUpdatedAt !== user.timezoneUpdatedAt ||
      currentStoreUser?.friendCode !== user.friendCode ||
      currentStoreUser?.profileVisibility !== user.profileVisibility ||
      currentStoreUser?.statsVisibility !== user.statsVisibility ||
      currentStoreUser?.achievementsVisibility !==
        user.achievementsVisibility ||
      currentStoreUser?.friendRequestPolicy !== user.friendRequestPolicy ||
      currentStoreUser?.usageMode !== user.usageMode ||
      currentStoreUser?.mainObstacle !== user.mainObstacle ||
      currentStoreUser?.dailyFocusGoalMinutes !== user.dailyFocusGoalMinutes ||
      currentStoreUser?.peakPeriod !== user.peakPeriod ||
      currentStoreUser?.disciplineStyle !== user.disciplineStyle ||
      JSON.stringify(currentStoreUser?.primaryGoals ?? null) !==
        JSON.stringify(user.primaryGoals ?? null) ||
      JSON.stringify(currentStoreUser?.streakRecovery ?? null) !==
        JSON.stringify(user.streakRecovery ?? null) ||
      JSON.stringify(currentStoreUser?.focusPreferences ?? null) !==
        JSON.stringify(user.focusPreferences ?? null) ||
      (!(
        hasInFlightOnboardingGuideMutation() &&
        Boolean(user.id) &&
        currentStoreUser?.id === user.id
      ) &&
        JSON.stringify(currentStoreUser?.onboardingGuide ?? null) !==
          JSON.stringify(user.onboardingGuide ?? null)) ||
      JSON.stringify(currentStoreUser?.hiddenWelcomeCards ?? null) !==
        JSON.stringify(user.hiddenWelcomeCards ?? null);

    if (!clientCookieTheme || clientCookieTheme !== allowedTheme) {
      applyThemeToDocument(allowedTheme, {
        persistCookie: true,
        updateLastPolarityCookie: true,
        allowCustomThemes: true,
      });
    } else if (
      document.documentElement.getAttribute("data-theme") !== allowedTheme
    ) {
      applyThemeToDocument(allowedTheme, {
        persistCookie: false,
        updateLastPolarityCookie: false,
        allowCustomThemes: true,
      });
    }

    if (cookieLastDark !== allowedLastDark) {
      setClientCookie("lastDarkTheme", allowedLastDark);
    }
    if (cookieLastLight !== allowedLastLight) {
      setClientCookie("lastLightTheme", allowedLastLight);
    }

    if (
      !postReconcileUiStyleCookie ||
      postReconcileUiStyleCookie !== allowedUiStyle
    ) {
      applyUiStyleToDocument(allowedUiStyle, {
        persistCookie: true,
        allowCustomThemes: true,
      });
    } else if (
      document.documentElement.getAttribute("data-ui-style") !==
      toUiStyleAttribute(allowedUiStyle)
    ) {
      applyUiStyleToDocument(allowedUiStyle, {
        persistCookie: false,
        allowCustomThemes: true,
      });
    }

    const currentUiState = useUIStore.getState();
    if (!initializedUI.current) {
      useUIStore.setState({
        hydrated: true,
        allowCustomThemes: true,
        theme: allowedTheme,
        lastDarkTheme: allowedLastDark,
        lastLightTheme: allowedLastLight,
        uiStyle: allowedUiStyle,
        dateFormat,
        timeFormat,
        experienceMode: resolvedExperienceMode,
      });
      initializedUI.current = true;
    } else if (
      currentUiState.theme !== allowedTheme ||
      currentUiState.lastDarkTheme !== allowedLastDark ||
      currentUiState.lastLightTheme !== allowedLastLight ||
      currentUiState.uiStyle !== allowedUiStyle ||
      !currentUiState.allowCustomThemes ||
      !currentUiState.hydrated
    ) {
      currentUiState.hydrateThemeState(
        allowedTheme,
        allowedLastDark,
        allowedLastLight,
        true,
      );
      currentUiState.hydrateUiStyleState(allowedUiStyle, true);
    }

    const shouldUpdateTasksProgressInStore = isDayOrUserRollover
      ? true
      : hasServerTasksProgressUpdate &&
        normalizedTasksCompleted !== undefined &&
        normalizedTasksTotal !== undefined &&
        (currentState.todayTasksCompleted !== normalizedTasksCompleted ||
          currentState.todayTasksTotal !== normalizedTasksTotal);
    const nextTasksCompleted = normalizedTasksCompleted ?? 0;
    const nextTasksTotal = normalizedTasksTotal ?? 0;
    const shouldSyncMetrics =
      currentState.todayMetricsDate !== todayStr ||
      currentState.todayTaskCompleted !== mergedTaskCompleted ||
      currentState.todayFocusMinutes !== mergedFocusMinutes ||
      nextSecuredDate !== currentState.lastStreakSecuredDate ||
      shouldUpdateTasksProgressInStore;

    if (shouldSyncUser) {
      if (
        user.experienceMode === "GAMIFIED" ||
        user.experienceMode === "PRODUCTIVITY"
      ) {
        useUIStore.setState({ experienceMode: user.experienceMode });
      }
      const preservedOptimisticGuide =
        hasInFlightOnboardingGuideMutation() &&
        currentStoreUser &&
        Boolean(user.id) &&
        currentStoreUser.id === user.id &&
        currentStoreUser.onboardingGuide !== undefined
          ? currentStoreUser.onboardingGuide
          : undefined;
      useUserStore.setState({
        user: buildHydratedStoreUser({
          ...user,
          theme: allowedTheme,
          uiStyle: allowedUiStyle,
          ...(preservedOptimisticGuide !== undefined
            ? { onboardingGuide: preservedOptimisticGuide }
            : {}),
        }),
        is_Premium: isPremium,
        ...(shouldSyncMetrics
          ? {
              todayMetricsDate: todayStr,
              todayTaskCompleted: mergedTaskCompleted,
              todayFocusMinutes: mergedFocusMinutes,
              lastStreakSecuredDate: nextSecuredDate,
              ...(shouldUpdateTasksProgressInStore
                ? {
                    todayTasksCompleted: nextTasksCompleted,
                    todayTasksTotal: nextTasksTotal,
                  }
                : {}),
            }
          : {}),
      });
    } else if (shouldSyncMetrics) {
      useUserStore.setState({
        todayMetricsDate: todayStr,
        todayTaskCompleted: mergedTaskCompleted,
        todayFocusMinutes: mergedFocusMinutes,
        lastStreakSecuredDate: nextSecuredDate,
        ...(shouldUpdateTasksProgressInStore
          ? {
              todayTasksCompleted: nextTasksCompleted,
              todayTasksTotal: nextTasksTotal,
            }
          : {}),
      });
    }
  }, [
    theme,
    uiStyle,
    dateFormat,
    timeFormat,
    resolvedExperienceMode,
    user,
    lastTaskCompletionAt,
    todayFocusMinutes,
    todayTasksCompleted,
    todayTasksTotal,
  ]);

  return null;
}
