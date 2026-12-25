import { getFormatter, getTranslations } from "next-intl/server";
import { DEFAULT_MAX_ACHIEVEMENT_POINTS } from "@/constants/achievements";
import type { ShowcaseStatsResponseDTO } from "@/types/showcase";
import { formatFocusHours } from "@/utils/showcaseUtils";
import {
  type ShowcaseStatCardData,
  ShowcaseStatsGridView,
} from "./ShowcaseStatsGridView";

interface ShowcaseStatsGridProps {
  stats: ShowcaseStatsResponseDTO;
  canViewAchievements?: boolean;
}

export async function ShowcaseStatsGrid({
  stats,
  canViewAchievements = true,
}: ShowcaseStatsGridProps) {
  const [t, format] = await Promise.all([
    getTranslations("showcase.statsGrid"),
    getFormatter(),
  ]);

  const focusHours = formatFocusHours(stats.totalFocusMinutes);
  const masteryPercent =
    stats.totalAchievementsCount > 0
      ? Math.round(
          (stats.unlockedAchievementsCount / stats.totalAchievementsCount) *
            100,
        )
      : 0;

  const cards: ShowcaseStatCardData[] = [
    {
      id: "highestStreak",
      iconKey: "flame",
      iconClass:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      gamifiedLabel: t("highestStreak.label"),
      essentialLabel: t("highestStreak.essentialLabel"),
      value: `${format.number(stats.highestStreak)}d`,
      sub: t("highestStreak.sub", {
        current: format.number(stats.currentStreak),
      }),
      extraSub:
        (stats.highestTaskStreak ?? 0) > 0
          ? stats.highestTaskStreakTitle
            ? t("highestStreak.taskRecordWithTitle", {
                streak: format.number(stats.highestTaskStreak ?? 0),
                title: stats.highestTaskStreakTitle,
              })
            : t("highestStreak.taskRecord", {
                streak: format.number(stats.highestTaskStreak ?? 0),
              })
          : undefined,
      visitorExtraSub:
        (stats.highestTaskStreak ?? 0) > 0
          ? t("highestStreak.taskRecord", {
              streak: format.number(stats.highestTaskStreak ?? 0),
            })
          : undefined,
    },
    {
      id: "tasksCompleted",
      iconKey: "swords",
      essentialIconKey: "checkSquare",
      iconClass:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      gamifiedLabel: t("tasksCompleted.label"),
      essentialLabel: t("tasksCompleted.essentialLabel"),
      value: format.number(stats.totalTasksCompleted),
      sub: t("tasksCompleted.sub", {
        hardcore: format.number(stats.totalHardcoreTasksCompleted),
        hard: format.number(stats.totalHardTasksCompleted),
      }),
      essentialSub: t("tasksCompleted.essentialSub", {
        hardcore: format.number(stats.totalHardcoreTasksCompleted),
        hard: format.number(stats.totalHardTasksCompleted),
      }),
    },
    {
      id: "focusTime",
      iconKey: "hourglass",
      iconClass:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      gamifiedLabel: t("focusTime.label"),
      essentialLabel: t("focusTime.essentialLabel"),
      value: `${format.number(focusHours)}h`,
      sub: t("focusTime.sub", {
        sessions: format.number(stats.totalFocusSessions),
        minutes: format.number(stats.totalFocusMinutes),
      }),
    },
  ];

  if (canViewAchievements) {
    cards.push({
      id: "achievementsProgress",
      iconKey: "trophy",
      iconClass:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      gamifiedLabel: t("achievementsProgress.label"),
      essentialLabel: t("achievementsProgress.essentialLabel"),
      value: `${stats.unlockedAchievementsCount}/${stats.totalAchievementsCount} (${masteryPercent}%)`,
      sub: t("achievementsProgress.sub", {
        points: format.number(stats.achievementPoints),
        maxPoints: format.number(
          stats.maxAchievementPoints || DEFAULT_MAX_ACHIEVEMENT_POINTS,
        ),
      }),
    });
  }

  return (
    <ShowcaseStatsGridView
      sectionTitleGamified={t("sectionTitleGamified")}
      sectionTitleEssential={t("sectionTitleEssential")}
      cards={cards}
    />
  );
}
