"use client";

import {
  AlertTriangle,
  CalendarRange,
  Download,
  Loader2,
  Mountain,
  Trophy,
  Users,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  markAchievementsSeenAction,
  markArtifactsSeenAction,
  updateMyHighlightsAction,
} from "@/actions/showcaseActions";
import {
  getFriendsOverviewAction,
  getMyRetrospectiveAction,
} from "@/actions/socialActions";
import { PrivateProfileNotice } from "@/components/showcase/PrivateProfileNotice";
import { ShowcaseHeroHeader } from "@/components/showcase/ShowcaseHeroHeader";
import type {
  PickerPendingItem,
  PickerTab,
} from "@/components/showcase/ShowcaseHighlightPickerModal";
import { ShowcaseOverviewLayout } from "@/components/showcase/ShowcaseOverviewLayout";
import { ShowcaseStatsVisibilityProvider } from "@/components/showcase/ShowcaseStatsGridView";
import {
  getShowcaseTabIds,
  type ShowcaseTabItem,
  ShowcaseTabPanelFallback,
  ShowcaseTabs,
} from "@/components/showcase/ShowcaseTabs";
import {
  EMPTY_ARTIFACTS,
  EMPTY_FRIENDS,
  EMPTY_TASK_STREAKS,
  FriendsNetworkPanel,
  ProfilePreviewCardModal,
  ProgressionPyramidPanel,
  preloadFriendsPanel,
  preloadHighlightPickerModal,
  preloadPreviewCardModal,
  preloadProgressionPanel,
  preloadRetrospectivePanel,
  RetrospectivePanel,
  ShowcaseHighlightPickerModal,
} from "@/components/showcase/showcaseDynamicPanels";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { ContextualBackButton } from "@/components/ui/ContextualBackButton";
import { MAX_SHOWCASE_HIGHLIGHTS } from "@/constants/achievements";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import {
  type LazyLoadStatus,
  useLazyRetrospective,
} from "@/hooks/useLazyRetrospective";
import { useResolvedAvatarFrame } from "@/hooks/useResolvedAvatarFrame";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import { useUserStore } from "@/store/userStore";
import type {
  HighlightSlotInputDTO,
  ProfileHighlightResponseDTO,
  UserShowcaseResponseDTO,
} from "@/types/showcase";
import type {
  FriendsOverviewData,
  UserRetrospectiveData,
} from "@/types/social";
import { cn } from "@/utils/cn";
import {
  canAudienceViewVisibility,
  createEmptyShowcaseData,
  replaceWindowQueryParams,
  resolveShowcaseCollectionTab,
  resolveShowcaseTab,
  type ShowcaseCollectionTabId,
  type ShowcaseTabId,
  type VisitorAudience,
} from "@/utils/showcaseUtils";

interface ShowcaseContainerProps {
  initialShowcase: UserShowcaseResponseDTO;
  initialFriendsOverview?: FriendsOverviewData | null;
  initialRetrospective?: UserRetrospectiveData | null;
  initialTab?: ShowcaseTabId;
  statsSlot?: ReactNode;
}

export function ShowcaseContainer({
  initialShowcase,
  initialFriendsOverview = null,
  initialRetrospective = null,
  initialTab = "overview",
  statsSlot,
}: ShowcaseContainerProps) {
  const t = useTranslations("showcase");
  const tPublic = useTranslations("showcase.publicProfile");
  const { isGamified } = useExperienceMode();
  const searchParams = useSearchParams();
  const urlTabParam = searchParams.get("tab");
  const urlCollectionParam = searchParams.get("collection");
  const tabsBaseId = useId();

  const [activeTab, setActiveTab] = useState<ShowcaseTabId>(initialTab);
  const [visitedTabs, setVisitedTabs] = useState<Set<ShowcaseTabId>>(
    () => new Set([initialTab, "overview"]),
  );
  const [activeCollectionTab, setActiveCollectionTab] =
    useState<ShowcaseCollectionTabId>(() =>
      resolveShowcaseCollectionTab(urlCollectionParam, urlTabParam),
    );
  const [achievementsSeenDismissed, setAchievementsSeenDismissed] =
    useState(false);
  const [artifactsSeenDismissed, setArtifactsSeenDismissed] = useState(false);
  const [isLoadingRetroBanner, setIsLoadingRetroBanner] = useState(false);
  const [highlights, setHighlights] = useState<ProfileHighlightResponseDTO[]>(
    initialShowcase.highlights || [],
  );

  // Lazy-loaded tabs state (Friends & Retrospective)
  const [friendsOverview, setFriendsOverview] =
    useState<FriendsOverviewData | null>(initialFriendsOverview);
  const [friendsStatus, setFriendsStatus] = useState<LazyLoadStatus>(
    initialFriendsOverview ? "ready" : "idle",
  );
  const friendsLoadedRef = useRef(Boolean(initialFriendsOverview));

  const {
    retrospective: activeRetrospective,
    status: retroStatus,
    isLoading: isRetroLoading,
    loadError: isRetroLoadError,
    ensureLoaded: ensureRetrospectiveLoaded,
    setRetrospectiveData: setActiveRetrospectiveData,
  } = useLazyRetrospective({
    initialRetrospective,
    fetcher: (year) => getMyRetrospectiveAction(year),
  });

  useEffect(() => {
    if (initialFriendsOverview) {
      setFriendsOverview(initialFriendsOverview);
      setFriendsStatus("ready");
      friendsLoadedRef.current = true;
    }
  }, [initialFriendsOverview]);

  const [isVisitorMode, setIsVisitorMode] = useState(false);
  const [visitorAudience, setVisitorAudience] =
    useState<VisitorAudience>("public");
  const [pickerState, setPickerState] = useState<{
    isOpen: boolean;
    slotIndex: number;
    initialTab: PickerTab;
    pendingItem: PickerPendingItem | null;
  }>({
    isOpen: false,
    slotIndex: 0,
    initialTab: "achievements",
    pendingItem: null,
  });
  const [previewModalState, setPreviewModalState] = useState<{
    isOpen: boolean;
    mode: "profile" | "retrospective";
    retro: UserRetrospectiveData | null;
  }>({
    isOpen: false,
    mode: "profile",
    retro: initialRetrospective,
  });

  // Sync URL params (incluindo reset de ?collection=artifacts ao voltar para /profile limpo)
  useEffect(() => {
    const nextTab = resolveShowcaseTab(urlTabParam);
    setActiveTab(nextTab);
    setVisitedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
    setActiveCollectionTab(
      resolveShowcaseCollectionTab(urlCollectionParam, urlTabParam),
    );
  }, [urlTabParam, urlCollectionParam]);

  useEffect(() => {
    setHighlights(initialShowcase.highlights || []);
  }, [initialShowcase.highlights]);

  const ensureFriendsLoaded = useCallback(async (force = false) => {
    if (!force && friendsLoadedRef.current) return;
    friendsLoadedRef.current = true;
    setFriendsStatus("loading");
    try {
      const res = await getFriendsOverviewAction();
      if (res.success && res.data) {
        setFriendsOverview(res.data);
        setFriendsStatus("ready");
      } else {
        friendsLoadedRef.current = false;
        setFriendsStatus("error");
      }
    } catch {
      friendsLoadedRef.current = false;
      setFriendsStatus("error");
    }
  }, []);

  const handleRequestRetrospective = useCallback(() => {
    if (retroStatus === "loading") return;
    void ensureRetrospectiveLoaded(retroStatus === "error");
  }, [ensureRetrospectiveLoaded, retroStatus]);

  // Carrega dados de Amigos / Retrospectiva sob demanda ao entrar nas abas
  useEffect(() => {
    if (activeTab === "friends" || activeTab === "progression") {
      if (friendsStatus === "idle") {
        void ensureFriendsLoaded();
      }
    } else if (activeTab === "retrospective") {
      if (retroStatus === "idle") {
        void ensureRetrospectiveLoaded();
      }
    }
  }, [
    activeTab,
    friendsStatus,
    retroStatus,
    ensureFriendsLoaded,
    ensureRetrospectiveLoaded,
  ]);

  const markedAchievementIdsRef = useRef<Set<string>>(new Set());
  const markedArtifactIdsRef = useRef<Set<string>>(new Set());
  const isUnpinningRef = useRef(false);
  const collectionSectionRef = useRef<HTMLDivElement>(null);
  const [hasViewedCollection, setHasViewedCollection] = useState(
    () => urlCollectionParam === "artifacts" || urlTabParam === "artifacts",
  );

  useEffect(() => {
    if (isVisitorMode || activeTab !== "overview" || hasViewedCollection) {
      return;
    }
    const target = collectionSectionRef.current;
    if (!target) return;
    if (typeof IntersectionObserver === "undefined") {
      setHasViewedCollection(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasViewedCollection(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [isVisitorMode, activeTab, hasViewedCollection]);

  useEffect(() => {
    const nextPoints = initialShowcase.stats?.achievementPoints;
    if (nextPoints !== undefined) {
      const currentUser = useUserStore.getState().user;
      if (currentUser && currentUser.achievementPoints !== nextPoints) {
        useUserStore.getState().updateUserPartial({
          achievementPoints: nextPoints,
        });
      }
    }
  }, [initialShowcase.stats?.achievementPoints]);

  useEffect(() => {
    if (isVisitorMode || activeTab !== "overview" || !hasViewedCollection) {
      return;
    }

    let cancelled = false;
    let dismissTimer: ReturnType<typeof setTimeout> | null = null;

    const isAchievementsTab = activeCollectionTab === "achievements";
    const collectionItems = isAchievementsTab
      ? (initialShowcase.achievements ?? [])
      : (initialShowcase.artifacts ?? []);
    const markedRef = isAchievementsTab
      ? markedAchievementIdsRef
      : markedArtifactIdsRef;

    const unseenIds = collectionItems
      .filter(
        (item) =>
          item.unlocked && !item.seen && !markedRef.current.has(item.id),
      )
      .map((item) => item.id);

    if (unseenIds.length > 0) {
      for (const id of unseenIds) {
        markedRef.current.add(id);
      }
      const markAction = isAchievementsTab
        ? markAchievementsSeenAction
        : markArtifactsSeenAction;
      void markAction().then((res) => {
        if (cancelled) return;
        if (!res.success) {
          for (const id of unseenIds) {
            markedRef.current.delete(id);
          }
          return;
        }
        dismissTimer = globalThis.setTimeout(() => {
          if (!cancelled) {
            if (isAchievementsTab) {
              setAchievementsSeenDismissed(true);
            } else {
              setArtifactsSeenDismissed(true);
            }
          }
        }, 1500);
      });
    }

    return () => {
      cancelled = true;
      if (dismissTimer) {
        globalThis.clearTimeout(dismissTimer);
      }
    };
  }, [
    isVisitorMode,
    activeTab,
    activeCollectionTab,
    hasViewedCollection,
    initialShowcase.achievements,
    initialShowcase.artifacts,
  ]);

  const resolvedUser = useResolvedUser(initialShowcase.user);
  const activeFrameId = useResolvedAvatarFrame(resolvedUser);

  // Simulação fiel de Visão de Visitante baseada na privacidade real do usuário
  const simulatedCanViewProfile =
    !isVisitorMode ||
    canAudienceViewVisibility(resolvedUser.profileVisibility, visitorAudience);
  const simulatedCanViewStats =
    !isVisitorMode ||
    (simulatedCanViewProfile &&
      canAudienceViewVisibility(resolvedUser.statsVisibility, visitorAudience));
  const simulatedCanViewAchievements =
    !isVisitorMode ||
    (simulatedCanViewProfile &&
      canAudienceViewVisibility(
        resolvedUser.achievementsVisibility,
        visitorAudience,
      ));

  // Ajusta aba ativa e query URL caso o modo visitante oculte a aba atual
  useEffect(() => {
    if (!isVisitorMode) return;
    if (
      activeTab === "friends" ||
      !simulatedCanViewProfile ||
      ((activeTab === "progression" || activeTab === "retrospective") &&
        !simulatedCanViewStats)
    ) {
      setActiveTab("overview");
      replaceWindowQueryParams((params) => {
        params.delete("tab");
      });
    }
  }, [
    isVisitorMode,
    activeTab,
    simulatedCanViewProfile,
    simulatedCanViewStats,
  ]);

  const handleSelectTab = (tab: ShowcaseTabId) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
    replaceWindowQueryParams((params) => {
      if (tab === "overview") {
        params.delete("tab");
      } else {
        params.set("tab", tab);
        params.delete("collection");
      }
    });
  };

  const handleSelectCollectionTab = (tab: ShowcaseCollectionTabId) => {
    if (activeCollectionTab === "achievements" && tab !== "achievements") {
      setAchievementsSeenDismissed(true);
    }
    if (activeCollectionTab === "artifacts" && tab !== "artifacts") {
      setArtifactsSeenDismissed(true);
    }
    setActiveCollectionTab(tab);
    replaceWindowQueryParams((params) => {
      params.delete("tab");
      if (tab === "artifacts") {
        params.set("collection", "artifacts");
      } else {
        params.delete("collection");
      }
    });
  };

  const handleOpenPicker = (slotIndex: number) => {
    setPickerState({
      isOpen: true,
      slotIndex,
      initialTab: "achievements",
      pendingItem: null,
    });
  };

  const resolveFirstAvailableSlot = (): number => {
    const usedSlots = new Set(highlights.map((h) => h.displayOrder));
    for (let i = 0; i < MAX_SHOWCASE_HIGHLIGHTS; i++) {
      if (!usedSlots.has(i)) {
        return i;
      }
    }
    return 0;
  };

  const handlePinFromGallery = (
    type: "ACHIEVEMENT" | "ARTIFACT",
    item: { id: string; code: string },
  ) => {
    const existingSlot = highlights.find(
      (h) =>
        h.highlightType === type &&
        (h.referenceId === item.id || h.highlightKey === item.code),
    );
    setPickerState({
      isOpen: true,
      slotIndex: existingSlot
        ? existingSlot.displayOrder
        : resolveFirstAvailableSlot(),
      initialTab: type === "ACHIEVEMENT" ? "achievements" : "artifacts",
      pendingItem: {
        highlightType: type,
        referenceId: item.id,
        highlightKey: item.code,
      },
    });
  };

  const handleQuickUnpinHighlight = async (
    type: "ACHIEVEMENT" | "ARTIFACT",
    id: string,
    code: string,
  ) => {
    if (isUnpinningRef.current) return;
    isUnpinningRef.current = true;

    const remaining: HighlightSlotInputDTO[] = highlights
      .filter(
        (h) =>
          !(
            h.highlightType === type &&
            (h.referenceId === id || h.highlightKey === code)
          ),
      )
      .map((h) => ({
        displayOrder: h.displayOrder,
        highlightType: h.highlightType,
        referenceId: h.referenceId,
        highlightKey: h.highlightKey,
      }));

    const previous = highlights;
    setHighlights((prev) =>
      prev.filter(
        (h) =>
          !(
            h.highlightType === type &&
            (h.referenceId === id || h.highlightKey === code)
          ),
      ),
    );

    try {
      const res = await updateMyHighlightsAction({ highlights: remaining });
      if (!res.success) {
        setHighlights(previous);
        toast.error(res.error);
        return;
      }
      if (res.data) {
        setHighlights(res.data);
      }
      toast.success(t("pickerModal.unpinnedToast"));
    } catch {
      setHighlights(previous);
      toast.error(t("actions.networkError"));
    } finally {
      isUnpinningRef.current = false;
    }
  };

  const handleOpenPreviewCard = (mode: "profile" | "retrospective") => {
    if (mode === "retrospective") {
      if (isLoadingRetroBanner) return;
      const targetYear = initialShowcase.seasonalRetroYear ?? undefined;
      const hasMatchingRetro =
        Boolean(activeRetrospective?.eligible) &&
        (!targetYear || activeRetrospective?.year === targetYear);

      if (!hasMatchingRetro) {
        setIsLoadingRetroBanner(true);
        void ensureRetrospectiveLoaded(true, targetYear)
          .then((loaded) => {
            if (!loaded?.eligible) {
              toast.error(t("retrospective.loadError"));
              return;
            }
            setPreviewModalState({
              isOpen: true,
              mode: "retrospective",
              retro: loaded,
            });
          })
          .finally(() => {
            setIsLoadingRetroBanner(false);
          });
        return;
      }
    }
    setPreviewModalState({
      isOpen: true,
      mode,
      retro: activeRetrospective,
    });
  };

  const friendsCount =
    friendsOverview?.friendsCount ?? initialShowcase.friendsCount ?? 0;
  const pendingRequestsCount =
    friendsOverview?.incomingRequests.length ??
    initialShowcase.pendingFriendRequestsCount ??
    0;

  const seasonalRetroYear =
    (activeRetrospective?.eligible && activeRetrospective.inSeasonalWindow
      ? activeRetrospective.year
      : null) ??
    initialShowcase.seasonalRetroYear ??
    null;
  const matchingSeasonalRetro =
    activeRetrospective?.eligible &&
    seasonalRetroYear !== null &&
    activeRetrospective.year === seasonalRetroYear
      ? activeRetrospective
      : null;
  const showSeasonalRetroBanner =
    !isVisitorMode &&
    Boolean(
      (activeRetrospective?.eligible && activeRetrospective.inSeasonalWindow) ||
        initialShowcase.hasSeasonalRetroBanner,
    );

  const seasonalArchetypeTitle = matchingSeasonalRetro
    ? isGamified
      ? t(`retrospective.archetypes.${matchingSeasonalRetro.archetype}.title`)
      : t(
          `retrospective.archetypes.${matchingSeasonalRetro.archetype}.essentialTitle`,
        )
    : "";

  const tabs: ShowcaseTabItem<ShowcaseTabId>[] = [
    { id: "overview", label: t("tabs.overview"), icon: Trophy },
    ...(simulatedCanViewStats
      ? [
          {
            id: "progression" as const,
            label: t("tabs.progression"),
            icon: Mountain,
            onPreload: preloadProgressionPanel,
          },
        ]
      : []),
    ...(!isVisitorMode
      ? [
          {
            id: "friends" as const,
            label: t("tabs.friends", { count: friendsCount }),
            icon: Users,
            badge:
              pendingRequestsCount > 0
                ? t("tabs.friendsPending", { count: pendingRequestsCount })
                : undefined,
            onPreload: preloadFriendsPanel,
          },
        ]
      : []),
    ...(simulatedCanViewStats
      ? [
          {
            id: "retrospective" as const,
            label: t("tabs.retrospective"),
            icon: CalendarRange,
            onPreload: preloadRetrospectivePanel,
          },
        ]
      : []),
  ];

  const overviewIds = getShowcaseTabIds(tabsBaseId, "overview");
  const progressionIds = getShowcaseTabIds(tabsBaseId, "progression");
  const friendsIds = getShowcaseTabIds(tabsBaseId, "friends");
  const retrospectiveIds = getShowcaseTabIds(tabsBaseId, "retrospective");

  const artifactsList = initialShowcase.artifacts ?? EMPTY_ARTIFACTS;
  const taskStreaksList = initialShowcase.taskStreaks ?? EMPTY_TASK_STREAKS;
  const unlockedArtifactsCount = useMemo(
    () => artifactsList.filter((a) => a.unlocked).length,
    [artifactsList],
  );

  // Filtra destaques visíveis na simulação de Visão de Visitante conforme privacidade
  const displayedHighlights = useMemo(() => {
    if (!isVisitorMode) return highlights;
    return highlights.filter((h) => {
      if (
        !simulatedCanViewAchievements &&
        (h.highlightType === "ACHIEVEMENT" || h.highlightType === "ARTIFACT")
      ) {
        return false;
      }
      if (
        !simulatedCanViewStats &&
        (h.highlightType === "STAT_METRIC" ||
          h.highlightType === "TASK_STREAK" ||
          (h.highlightType === "ACCOUNT_BADGE" &&
            h.highlightKey === "LEVEL_RANK"))
      ) {
        return false;
      }
      return true;
    });
  }, [
    isVisitorMode,
    highlights,
    simulatedCanViewAchievements,
    simulatedCanViewStats,
  ]);

  const displayedStats = useMemo(() => {
    if (!isVisitorMode) {
      return initialShowcase.stats;
    }
    if (simulatedCanViewStats) {
      // Espelha PublicUserShowcaseResponseDTO: visitantes não veem título privado de rotina não fixada
      return {
        ...initialShowcase.stats,
        highestTaskStreakTitle: null,
        highestTaskStreakType: null,
      };
    }
    return {
      ...createEmptyShowcaseData(resolvedUser).stats,
      currentStreak: 0,
      highestStreak: 0,
      totalXp: 0,
      highestTaskStreak: 0,
      highestTaskStreakTitle: null,
      highestTaskStreakType: null,
      achievementPoints: simulatedCanViewAchievements
        ? initialShowcase.stats.achievementPoints
        : 0,
      unlockedAchievementsCount: simulatedCanViewAchievements
        ? initialShowcase.stats.unlockedAchievementsCount
        : 0,
      totalAchievementsCount: simulatedCanViewAchievements
        ? initialShowcase.stats.totalAchievementsCount
        : 0,
      unlockedArtifactsCount: simulatedCanViewAchievements
        ? initialShowcase.stats.unlockedArtifactsCount
        : 0,
      totalArtifactsCount: simulatedCanViewAchievements
        ? initialShowcase.stats.totalArtifactsCount
        : 0,
    };
  }, [
    isVisitorMode,
    simulatedCanViewStats,
    simulatedCanViewAchievements,
    initialShowcase.stats,
    resolvedUser,
  ]);

  return (
    <div className="flex flex-col w-full max-w-6xl mx-auto pb-12 gap-4">
      {searchParams.get("from") === "settings" && (
        <div className="flex items-center">
          <ContextualBackButton
            fallbackHref="/settings"
            label={t("backToSettings")}
          />
        </div>
      )}

      {/* HERO HEADER: AVATAR + MOLDURA + TÍTULO + BIO + NÍVEL + BOTÃO CARD */}
      <ShowcaseHeroHeader
        user={resolvedUser}
        stats={displayedStats}
        achievements={initialShowcase.achievements}
        unlockedArtifactsCount={unlockedArtifactsCount}
        retrospective={activeRetrospective}
        eligibleRetroArchetypes={initialShowcase.eligibleRetroArchetypes}
        isVisitorMode={isVisitorMode}
        visitorAudience={visitorAudience}
        onVisitorAudienceChange={setVisitorAudience}
        onToggleVisitorMode={() => setIsVisitorMode((prev) => !prev)}
        hideStats={!simulatedCanViewStats}
        hideAchievements={!simulatedCanViewAchievements}
        onOpenProgression={
          simulatedCanViewStats
            ? () => handleSelectTab("progression")
            : undefined
        }
        onPreloadPreviewCard={preloadPreviewCardModal}
        onOpenPreviewCard={() => handleOpenPreviewCard("profile")}
        onRequestRetrospective={handleRequestRetrospective}
      />

      {!simulatedCanViewProfile ? (
        <PrivateProfileNotice
          title={tPublic("privateProfileTitle")}
          description={
            resolvedUser.profileVisibility === "FRIENDS_ONLY"
              ? tPublic("privateProfileFriendsDesc")
              : tPublic("privateProfilePrivateDesc")
          }
        />
      ) : (
        <>
          {/* NAVEGAÇÃO DE ABAS DO PERFIL */}
          <ShowcaseTabs
            baseId={tabsBaseId}
            ariaLabel={t("tabs.navAria")}
            tabs={tabs}
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
          />

          {/* PAINÉIS DAS ABAS COM PRESERVAÇÃO DE ESTADO (content-visibility + inert) */}
          <div className="relative">
            {/* ABA 1: VITRINE & CONQUISTAS */}
            {visitedTabs.has("overview") && (
              <ShowcaseOverviewLayout
                panelId={overviewIds.panelId}
                labelledById={overviewIds.tabId}
                isPanelActive={activeTab === "overview"}
                bannerSlot={
                  showSeasonalRetroBanner && seasonalRetroYear ? (
                    <section
                      className={cn(
                        "app-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                        isGamified
                          ? "border-amber-500/40 dark:border-gold/35"
                          : "border-info/40 dark:border-info/35",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-surface dark:bg-white/[0.05] border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
                          <CalendarRange size={20} aria-hidden="true" />
                        </div>
                        <div>
                          <h2 className="text-body-m font-bold text-neutral-50">
                            {t("header.retrospectiveBannerTitle", {
                              year: seasonalRetroYear,
                            })}
                          </h2>
                          <p className="text-xs text-neutral-300 mt-0.5">
                            {matchingSeasonalRetro
                              ? t("header.retrospectiveBannerDesc", {
                                  days: matchingSeasonalRetro.activeDays,
                                  tasks: matchingSeasonalRetro.tasksCompleted,
                                  archetype: seasonalArchetypeTitle,
                                })
                              : t("header.retrospectiveBannerCompactDesc", {
                                  year: seasonalRetroYear,
                                })}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isLoadingRetroBanner}
                          onMouseEnter={preloadPreviewCardModal}
                          onFocus={preloadPreviewCardModal}
                          onClick={() => handleOpenPreviewCard("retrospective")}
                          className={APP_ACTION_SECONDARY}
                        >
                          {isLoadingRetroBanner ? (
                            <Loader2
                              size={14}
                              className="motion-safe:animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Download size={14} aria-hidden="true" />
                          )}
                          <span>
                            {isLoadingRetroBanner
                              ? t("header.loadingRetrospectiveBanner")
                              : t("header.retrospectiveBannerBtn")}
                          </span>
                        </button>
                      </div>
                    </section>
                  ) : undefined
                }
                user={resolvedUser}
                stats={displayedStats}
                highlights={displayedHighlights}
                achievements={initialShowcase.achievements}
                artifacts={artifactsList}
                taskStreaks={taskStreaksList}
                isVisitorMode={isVisitorMode}
                canViewStats={simulatedCanViewStats}
                canViewAchievements={simulatedCanViewAchievements}
                statsSlot={
                  statsSlot ? (
                    <ShowcaseStatsVisibilityProvider
                      canViewAchievements={simulatedCanViewAchievements}
                      isVisitorMode={isVisitorMode}
                    >
                      {statsSlot}
                    </ShowcaseStatsVisibilityProvider>
                  ) : undefined
                }
                onOpenPicker={handleOpenPicker}
                onPreloadPicker={preloadHighlightPickerModal}
                activeCollection={activeCollectionTab}
                onSelectCollection={handleSelectCollectionTab}
                onPinAchievement={(ach) =>
                  handlePinFromGallery("ACHIEVEMENT", ach)
                }
                onUnpinAchievement={(ach) =>
                  void handleQuickUnpinHighlight(
                    "ACHIEVEMENT",
                    ach.id,
                    ach.code,
                  )
                }
                onPinArtifact={(art) => handlePinFromGallery("ARTIFACT", art)}
                onUnpinArtifact={(art) =>
                  void handleQuickUnpinHighlight("ARTIFACT", art.id, art.code)
                }
                totalAchievementsCount={
                  initialShowcase.stats.totalAchievementsCount
                }
                totalArtifactsCount={initialShowcase.stats.totalArtifactsCount}
                achievementsSeenDismissed={achievementsSeenDismissed}
                artifactsSeenDismissed={artifactsSeenDismissed}
                collectionRef={collectionSectionRef}
              />
            )}

            {/* ABA 2: PIRÂMIDE DE PROGRESSÃO & PATENTES */}
            {visitedTabs.has("progression") && simulatedCanViewStats && (
              <div
                id={progressionIds.panelId}
                role="tabpanel"
                aria-labelledby={progressionIds.tabId}
                aria-hidden={activeTab !== "progression"}
                inert={activeTab !== "progression" ? true : undefined}
                data-inactive={activeTab !== "progression" ? "true" : undefined}
                className="showcase-tab-panel"
              >
                <ProgressionPyramidPanel
                  user={resolvedUser}
                  stats={initialShowcase.stats}
                  achievements={
                    simulatedCanViewAchievements
                      ? initialShowcase.achievements
                      : []
                  }
                  friends={friendsOverview?.friends ?? EMPTY_FRIENDS}
                  activeFrameId={activeFrameId}
                  isVisitorMode={isVisitorMode}
                />
              </div>
            )}

            {/* ABA 3: REDE SOCIAL & AMIGOS */}
            {visitedTabs.has("friends") && !isVisitorMode && (
              <div
                id={friendsIds.panelId}
                role="tabpanel"
                aria-labelledby={friendsIds.tabId}
                aria-hidden={activeTab !== "friends"}
                inert={activeTab !== "friends" ? true : undefined}
                data-inactive={activeTab !== "friends" ? "true" : undefined}
                className="showcase-tab-panel"
              >
                {!friendsOverview &&
                (friendsStatus === "idle" || friendsStatus === "loading") ? (
                  <ShowcaseTabPanelFallback />
                ) : friendsStatus === "error" && !friendsOverview ? (
                  <section
                    role="alert"
                    className="rounded-2xl border border-danger-500/35 bg-danger-500/[0.06] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-danger-500 dark:text-rose-300"
                  >
                    <div className="flex items-start gap-2.5 text-body-s">
                      <AlertTriangle
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 mt-0.5"
                      />
                      <span>{t("friends.loadError")}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void ensureFriendsLoaded(true)}
                      className={cn(
                        APP_ACTION_SECONDARY,
                        "self-start sm:self-auto shrink-0",
                      )}
                    >
                      {t("errorState.retry")}
                    </button>
                  </section>
                ) : (
                  <FriendsNetworkPanel
                    initialOverview={friendsOverview}
                    onOverviewUpdated={setFriendsOverview}
                  />
                )}
              </div>
            )}

            {/* ABA 4: RETROSPECTIVA ANUAL */}
            {visitedTabs.has("retrospective") && simulatedCanViewStats && (
              <div
                id={retrospectiveIds.panelId}
                role="tabpanel"
                aria-labelledby={retrospectiveIds.tabId}
                aria-hidden={activeTab !== "retrospective"}
                inert={activeTab !== "retrospective" ? true : undefined}
                data-inactive={
                  activeTab !== "retrospective" ? "true" : undefined
                }
                className="showcase-tab-panel"
              >
                <RetrospectivePanel
                  initialRetrospective={activeRetrospective}
                  isLoading={isRetroLoading}
                  loadError={isRetroLoadError}
                  onRetry={() => void ensureRetrospectiveLoaded(true)}
                  isGamified={isGamified}
                  isOwnProfile={!isVisitorMode}
                  useOwnEndpoint
                  onRetrospectiveChange={setActiveRetrospectiveData}
                  onOpenExportModal={(retroData) =>
                    setPreviewModalState({
                      isOpen: true,
                      mode: "retrospective",
                      retro: retroData,
                    })
                  }
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL DE SELEÇÃO DOS 4 SLOTS */}
      {pickerState.isOpen && (
        <ShowcaseHighlightPickerModal
          key={`${pickerState.slotIndex}-${pickerState.initialTab}-${pickerState.pendingItem?.highlightType ?? ""}-${pickerState.pendingItem?.referenceId ?? pickerState.pendingItem?.highlightKey ?? ""}`}
          isOpen={pickerState.isOpen}
          initialSlotIndex={pickerState.slotIndex}
          initialTab={pickerState.initialTab}
          initialPendingItem={pickerState.pendingItem}
          user={resolvedUser}
          stats={initialShowcase.stats}
          highlights={highlights}
          achievements={initialShowcase.achievements}
          artifacts={artifactsList}
          taskStreaks={taskStreaksList}
          onClose={() => setPickerState((prev) => ({ ...prev, isOpen: false }))}
          onSaved={(updated) => setHighlights(updated)}
        />
      )}

      {/* MODAL GERADOR DE CARD / BANNER PNG */}
      {previewModalState.isOpen && (
        <ProfilePreviewCardModal
          isOpen={previewModalState.isOpen}
          onClose={() =>
            setPreviewModalState((prev) => ({ ...prev, isOpen: false }))
          }
          initialMode={previewModalState.mode}
          isGamified={isGamified}
          user={resolvedUser}
          activeFrameId={activeFrameId}
          stats={initialShowcase.stats}
          highlights={highlights}
          achievements={initialShowcase.achievements}
          artifacts={artifactsList}
          taskStreaks={taskStreaksList}
          retrospective={previewModalState.retro ?? activeRetrospective}
        />
      )}
    </div>
  );
}
