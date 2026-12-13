import type {
  AccountBadgeId,
  AchievementCategory,
  AchievementRarity,
} from "@/types/showcase";

export interface RarityThemeTokens {
  rarity: AchievementRarity;
  points: number;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  cardBorder: string;
  iconBg: string;
  iconText: string;
  progressFill: string;
}

export const RARITY_THEMES: Record<AchievementRarity, RarityThemeTokens> = {
  COMMON: {
    rarity: "COMMON",
    points: 10,
    badgeBg: "bg-primary/12 dark:bg-primary-light/12",
    badgeText: "text-primary dark:text-primary-light",
    badgeBorder: "border-primary/30 dark:border-primary-light/30",
    cardBorder: "border-neutral-700/80 dark:border-white/[0.12]",
    iconBg:
      "bg-primary/12 dark:bg-primary/18 border-primary/30 dark:border-primary-light/30",
    iconText: "text-primary dark:text-primary-light",
    progressFill: "bg-emerald-500",
  },
  UNCOMMON: {
    rarity: "UNCOMMON",
    points: 25,
    badgeBg: "bg-emerald-500/12",
    badgeText: "text-success-300 dark:text-emerald-300",
    badgeBorder: "border-emerald-500/35",
    cardBorder: "border-emerald-500/35",
    iconBg: "bg-emerald-500/12 border-emerald-500/35",
    iconText: "text-success-300 dark:text-emerald-300",
    progressFill: "bg-emerald-500",
  },
  RARE: {
    rarity: "RARE",
    points: 50,
    badgeBg: "bg-sky-500/12",
    badgeText: "text-sky-700 dark:text-sky-300",
    badgeBorder: "border-sky-500/35",
    cardBorder: "border-sky-500/35",
    iconBg: "bg-sky-500/12 border-sky-500/35",
    iconText: "text-sky-700 dark:text-sky-300",
    progressFill: "bg-sky-500",
  },
  EPIC: {
    rarity: "EPIC",
    points: 100,
    badgeBg: "bg-purple-500/12",
    badgeText: "text-purple-700 dark:text-purple-300",
    badgeBorder: "border-purple-500/35",
    cardBorder: "border-purple-500/40",
    iconBg: "bg-purple-500/12 border-purple-500/35",
    iconText: "text-purple-700 dark:text-purple-300",
    progressFill: "bg-purple-500",
  },
  LEGENDARY: {
    rarity: "LEGENDARY",
    points: 250,
    badgeBg: "bg-amber-500/15 dark:bg-gold/15",
    badgeText: "text-gold-ink dark:text-gold",
    badgeBorder: "border-amber-500/45 dark:border-gold/45",
    cardBorder: "border-amber-500/45 dark:border-gold/45",
    iconBg:
      "bg-amber-500/15 dark:bg-gold/15 border-amber-500/45 dark:border-gold/45",
    iconText: "text-gold-ink dark:text-gold",
    progressFill: "bg-amber-500 dark:bg-gold",
  },
};

export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  "TASKS",
  "STREAKS",
  "FOCUS",
  "ECONOMY",
  "PROGRESSION",
  "SPECIAL",
];

export const ACHIEVEMENT_RARITIES: AchievementRarity[] = [
  "COMMON",
  "UNCOMMON",
  "RARE",
  "EPIC",
  "LEGENDARY",
];

export const ACCOUNT_BADGE_DEFINITIONS: {
  id: AccountBadgeId;
  rarity: AchievementRarity;
  iconKey: string;
}[] = [
  {
    id: "FOUNDER",
    rarity: "LEGENDARY",
    iconKey: "crown-star",
  },
  {
    id: "PREMIUM_GUARDIAN",
    rarity: "EPIC",
    iconKey: "crown-gold",
  },
  {
    id: "VERIFIED_ADVENTURER",
    rarity: "RARE",
    iconKey: "shield-check",
  },
  {
    id: "LEVEL_RANK",
    rarity: "EPIC",
    iconKey: "trending-up",
  },
];

export const MAX_SHOWCASE_HIGHLIGHTS = 4;
export const DEFAULT_MAX_ACHIEVEMENT_POINTS = 4170;
export const DEFAULT_TOTAL_ACHIEVEMENTS_COUNT = 63;
export const ACHIEVEMENTS_PER_PAGE = 9;
export const HIGHLIGHT_MODAL_ITEMS_PER_PAGE = 6;

export const ACCOUNT_BADGES_BY_ID = Object.fromEntries(
  ACCOUNT_BADGE_DEFINITIONS.map((b) => [b.id, b]),
) as Record<AccountBadgeId, (typeof ACCOUNT_BADGE_DEFINITIONS)[number]>;

/**
 * Retorna os tokens de tema para uma raridade de conquista com fallback consistente.
 */
export function getRarityTheme(
  rarity?: AchievementRarity | string | null,
  fallback: AchievementRarity = "COMMON",
): RarityThemeTokens {
  if (rarity && rarity in RARITY_THEMES) {
    return RARITY_THEMES[rarity as AchievementRarity];
  }
  return RARITY_THEMES[fallback];
}
