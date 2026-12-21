"use client";

import { CheckSquare, Flame, Hourglass, Swords, Trophy } from "lucide-react";
import { createContext, type ReactNode, useContext } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { cn } from "@/utils/cn";

interface ShowcaseStatsVisibilityContextValue {
  canViewAchievements: boolean;
  isVisitorMode: boolean;
}

const ShowcaseStatsVisibilityContext =
  createContext<ShowcaseStatsVisibilityContextValue>({
    canViewAchievements: true,
    isVisitorMode: false,
  });

export function ShowcaseStatsVisibilityProvider({
  canViewAchievements,
  isVisitorMode = false,
  children,
}: {
  canViewAchievements: boolean;
  isVisitorMode?: boolean;
  children: ReactNode;
}) {
  return (
    <ShowcaseStatsVisibilityContext.Provider
      value={{ canViewAchievements, isVisitorMode }}
    >
      {children}
    </ShowcaseStatsVisibilityContext.Provider>
  );
}

export type ShowcaseStatIconKey =
  | "flame"
  | "swords"
  | "checkSquare"
  | "hourglass"
  | "trophy";

const STAT_ICONS = {
  flame: Flame,
  swords: Swords,
  checkSquare: CheckSquare,
  hourglass: Hourglass,
  trophy: Trophy,
} as const;

export interface ShowcaseStatCardData {
  id: string;
  iconKey: ShowcaseStatIconKey;
  essentialIconKey?: ShowcaseStatIconKey;
  iconClass: string;
  gamifiedLabel: string;
  essentialLabel: string;
  value: string;
  sub: string;
  essentialSub?: string;
  extraSub?: string;
  visitorExtraSub?: string;
}

interface ShowcaseStatsGridViewProps {
  sectionTitleGamified: string;
  sectionTitleEssential: string;
  cards: ShowcaseStatCardData[];
}

export function ShowcaseStatsGridView({
  sectionTitleGamified,
  sectionTitleEssential,
  cards,
}: ShowcaseStatsGridViewProps) {
  const { isGamified } = useExperienceMode();
  const { canViewAchievements, isVisitorMode } = useContext(
    ShowcaseStatsVisibilityContext,
  );
  const visibleCards = canViewAchievements
    ? cards
    : cards.filter((card) => card.id !== "achievementsProgress");

  const isThreeCards = visibleCards.length === 3;

  return (
    <section className="@container flex flex-col gap-3">
      <AppSectionHeader
        title={isGamified ? sectionTitleGamified : sectionTitleEssential}
      />

      <div className="app-card rounded-2xl overflow-hidden">
        <div
          className={cn(
            "grid grid-cols-1",
            isThreeCards
              ? "@4xl:grid-cols-3"
              : "@xl:grid-cols-2 @4xl:grid-cols-4",
          )}
        >
          {visibleCards.map((card, index) => {
            const Icon =
              STAT_ICONS[
                isGamified
                  ? card.iconKey
                  : (card.essentialIconKey ?? card.iconKey)
              ];
            const subLabel = isGamified
              ? card.sub
              : (card.essentialSub ?? card.sub);
            const resolvedExtraSub = isVisitorMode
              ? (card.visitorExtraSub ?? card.extraSub)
              : card.extraSub;
            return (
              <div
                key={card.id}
                className={cn(
                  "p-4 flex items-start gap-3 border-neutral-700/70 dark:border-white/[0.09]",
                  isThreeCards
                    ? index > 0 && "border-t @4xl:border-t-0 @4xl:border-l"
                    : cn(
                        index > 0 && "border-t",
                        index === 1 && "@xl:border-t-0 @xl:border-l",
                        index === 2 &&
                          "@xl:border-t @4xl:border-t-0 @4xl:border-l",
                        index === 3 &&
                          "@xl:border-t @xl:border-l @4xl:border-t-0",
                      ),
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-lg border flex items-center justify-center shrink-0",
                    card.iconClass,
                  )}
                >
                  <Icon size={18} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <span
                    className="metric-label text-neutral-300 block truncate"
                    title={
                      isGamified ? card.gamifiedLabel : card.essentialLabel
                    }
                  >
                    {isGamified ? card.gamifiedLabel : card.essentialLabel}
                  </span>
                  <span className="metric-value text-lg text-neutral-50 block mt-1">
                    {card.value}
                  </span>
                  <span
                    className="text-label-g text-neutral-400 block truncate mt-1 font-normal"
                    title={subLabel}
                  >
                    {subLabel}
                  </span>
                  {resolvedExtraSub && (
                    <span
                      className="text-label-g font-medium text-gold-ink dark:text-gold block truncate mt-0.5"
                      title={resolvedExtraSub}
                    >
                      {resolvedExtraSub}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
