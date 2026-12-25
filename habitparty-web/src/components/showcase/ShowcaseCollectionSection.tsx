"use client";

import { Gem, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Ref, useId, useMemo, useState } from "react";
import { AchievementsGallery } from "@/components/showcase/AchievementsGallery";
import {
  LazyArtifactsGallery,
  preloadArtifactsGallery,
} from "@/components/showcase/showcaseDynamicPanels";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { DEFAULT_TOTAL_ARTIFACTS_COUNT } from "@/constants/artifacts";
import type {
  AchievementItemResponseDTO,
  ArtifactItemResponseDTO,
  ProfileHighlightResponseDTO,
} from "@/types/showcase";
import { cn } from "@/utils/cn";
import {
  handleTabListKeyDown,
  type ShowcaseCollectionTabId,
} from "@/utils/showcaseUtils";

interface ShowcaseCollectionSectionProps {
  achievements: AchievementItemResponseDTO[];
  artifacts: ArtifactItemResponseDTO[];
  highlights: ProfileHighlightResponseDTO[];
  isVisitorMode: boolean;
  canViewStats?: boolean;
  activeCollection?: ShowcaseCollectionTabId;
  onSelectCollection?: (tab: ShowcaseCollectionTabId) => void;
  onPinAchievement?: (achievement: AchievementItemResponseDTO) => void;
  onUnpinAchievement?: (achievement: AchievementItemResponseDTO) => void;
  onPinArtifact?: (artifact: ArtifactItemResponseDTO) => void;
  onUnpinArtifact?: (artifact: ArtifactItemResponseDTO) => void;
  totalAchievementsCount?: number;
  totalArtifactsCount?: number;
  achievementsSeenDismissed?: boolean;
  artifactsSeenDismissed?: boolean;
  isPanelActive?: boolean;
  collectionRef?: Ref<HTMLDivElement>;
}

const noop = () => {};

/**
 * Agrupa Conquistas & Medalhas e Artefatos & Relíquias em 2 sub-abas acessíveis,
 * reduzindo a altura vertical inicial da aba Vitrine do perfil.
 */
export function ShowcaseCollectionSection({
  achievements,
  artifacts,
  highlights,
  isVisitorMode,
  canViewStats = true,
  activeCollection,
  onSelectCollection,
  onPinAchievement = noop,
  onUnpinAchievement,
  onPinArtifact = noop,
  onUnpinArtifact,
  totalAchievementsCount,
  totalArtifactsCount,
  achievementsSeenDismissed = false,
  artifactsSeenDismissed = false,
  isPanelActive = true,
  collectionRef,
}: ShowcaseCollectionSectionProps) {
  const t = useTranslations("showcase.collectionTabs");
  const baseId = useId();
  const [internalTab, setInternalTab] =
    useState<ShowcaseCollectionTabId>("achievements");
  const [hasVisitedArtifacts, setHasVisitedArtifacts] = useState(
    activeCollection === "artifacts",
  );

  const currentTab = activeCollection ?? internalTab;
  const shouldMountArtifacts =
    hasVisitedArtifacts || currentTab === "artifacts";
  const handleSelect = (tab: ShowcaseCollectionTabId) => {
    if (tab === "artifacts") {
      setHasVisitedArtifacts(true);
    }
    if (activeCollection === undefined) {
      setInternalTab(tab);
    }
    onSelectCollection?.(tab);
  };

  const unlockedAchievements = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );
  const resolvedTotalAchievements =
    achievements.length > 0
      ? achievements.length
      : (totalAchievementsCount ?? 0);

  const unlockedArtifacts = useMemo(
    () => artifacts.filter((a) => a.unlocked).length,
    [artifacts],
  );
  const resolvedTotalArtifacts =
    artifacts.length > 0
      ? artifacts.length
      : (totalArtifactsCount ?? DEFAULT_TOTAL_ARTIFACTS_COUNT);

  const unseenAchievementsCount = useMemo(
    () =>
      isVisitorMode || achievementsSeenDismissed
        ? 0
        : achievements.filter((a) => a.unlocked && !a.seen).length,
    [achievements, achievementsSeenDismissed, isVisitorMode],
  );
  const unseenArtifactsCount = useMemo(
    () =>
      isVisitorMode || artifactsSeenDismissed
        ? 0
        : artifacts.filter((a) => a.unlocked && !a.seen).length,
    [artifacts, artifactsSeenDismissed, isVisitorMode],
  );

  const achievementsTabId = `${baseId}-tab-achievements`;
  const achievementsPanelId = `${baseId}-panel-achievements`;
  const artifactsTabId = `${baseId}-tab-artifacts`;
  const artifactsPanelId = `${baseId}-panel-artifacts`;

  const subTabs = [
    {
      id: "achievements" as const,
      tabId: achievementsTabId,
      panelId: achievementsPanelId,
      label: t("achievements"),
      countText: `${unlockedAchievements}/${resolvedTotalAchievements}`,
      unseenCount: unseenAchievementsCount,
      icon: Trophy,
      onPreload: undefined,
    },
    {
      id: "artifacts" as const,
      tabId: artifactsTabId,
      panelId: artifactsPanelId,
      label: t("artifacts"),
      countText: `${unlockedArtifacts}/${resolvedTotalArtifacts}`,
      unseenCount: unseenArtifactsCount,
      icon: Gem,
      onPreload: preloadArtifactsGallery,
    },
  ];

  return (
    <div ref={collectionRef} className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={t("navAria")}
        className={cn(
          APP_SEGMENT_CONTAINER,
          "w-full sm:w-fit max-w-full overflow-x-auto horizontal-scroll-fade custom-scrollbar py-1 px-1 rounded-xl gap-1",
        )}
      >
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = currentTab === tab.id;
          const isPanelMounted =
            tab.id === "achievements" || shouldMountArtifacts;
          return (
            <button
              key={tab.id}
              id={tab.tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={isPanelMounted ? tab.panelId : undefined}
              tabIndex={isSelected ? 0 : -1}
              onKeyDown={handleTabListKeyDown}
              onClick={() => handleSelect(tab.id)}
              onMouseEnter={tab.onPreload}
              onFocus={tab.onPreload}
              className={cn(
                "inline-flex items-center gap-2 min-h-6 pointer-coarse:min-h-10 px-3.5 py-2 rounded-md text-xs sm:text-body-s whitespace-nowrap shrink-0 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring forced-colors:outline-2 forced-colors:outline-solid forced-colors:outline-[Highlight]",
                isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
              )}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-label-g font-mono font-semibold tabular-nums",
                  isSelected
                    ? "bg-white/20 text-on-primary"
                    : "bg-card dark:bg-white/[0.06] text-neutral-300 border border-neutral-700/70 dark:border-white/[0.1]",
                )}
              >
                {tab.countText}
              </span>
              {tab.unseenCount > 0 && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-tiny font-semibold border",
                    isSelected
                      ? "bg-white/20 text-on-primary border-white/25"
                      : "bg-emerald-500/15 text-success-300 dark:text-emerald-300 border-emerald-500/35",
                  )}
                >
                  {t("newBadge", { count: tab.unseenCount })}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <div
          id={achievementsPanelId}
          role="tabpanel"
          aria-labelledby={achievementsTabId}
          aria-hidden={currentTab !== "achievements"}
          inert={currentTab !== "achievements" ? true : undefined}
          data-inactive={currentTab !== "achievements" ? "true" : undefined}
          className="showcase-tab-panel"
        >
          <AchievementsGallery
            achievements={achievements}
            highlights={highlights}
            isVisitorMode={isVisitorMode}
            canViewStats={canViewStats}
            isPanelActive={isPanelActive && currentTab === "achievements"}
            onPinAchievement={onPinAchievement}
            onUnpinAchievement={onUnpinAchievement}
          />
        </div>

        {shouldMountArtifacts && (
          <div
            id={artifactsPanelId}
            role="tabpanel"
            aria-labelledby={artifactsTabId}
            aria-hidden={currentTab !== "artifacts"}
            inert={currentTab !== "artifacts" ? true : undefined}
            data-inactive={currentTab !== "artifacts" ? "true" : undefined}
            className="showcase-tab-panel"
          >
            <LazyArtifactsGallery
              artifacts={artifacts}
              highlights={highlights}
              isVisitorMode={isVisitorMode}
              isPanelActive={isPanelActive && currentTab === "artifacts"}
              artifactsSeenDismissed={artifactsSeenDismissed}
              onPinArtifact={onPinArtifact}
              onUnpinArtifact={onUnpinArtifact}
            />
          </div>
        )}
      </div>
    </div>
  );
}
