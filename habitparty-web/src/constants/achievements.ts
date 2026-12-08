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
  cardGlow: string;
  iconBg: string;
  iconText: string;
  medallionGlow: string;
  progressFill: string;
  accentGradient: string;
}

export const RARITY_THEMES: Record<AchievementRarity, RarityThemeTokens> = {
  COMMON: {
    rarity: "COMMON",
    points: 10,
    badgeBg: "bg-primary/12 dark:bg-primary-light/12",
    badgeText: "text-primary dark:text-primary-light",
    badgeBorder: "border-primary/30 dark:border-primary-light/30",
    cardBorder: "border-neutral-700 dark:border-primary/30",
    cardGlow:
      "shadow-xs dark:shadow-none hover:border-primary/55 dark:hover:border-primary-light/45",
    iconBg:
      "bg-gradient-to-br from-primary/18 via-primary/10 to-surface/75 dark:from-primary/30 dark:via-primary-dark/45 dark:to-surface/80 border-primary/35 dark:border-primary-light/35",
    iconText: "text-primary dark:text-primary-light",
    medallionGlow:
      "shadow-[0_4px_12px_-4px_rgba(124,58,237,0.22)] dark:shadow-[0_0_16px_-4px_rgba(167,139,250,0.32)]",
    progressFill: "bg-emerald-500",
    accentGradient: "from-primary/20 via-primary-light/8 to-transparent",
  },
  UNCOMMON: {
    rarity: "UNCOMMON",
    points: 25,
    badgeBg: "bg-emerald-500/15",
    badgeText: "text-success-300 dark:text-emerald-300",
    badgeBorder: "border-emerald-500/35",
    cardBorder: "border-emerald-500/35",
    cardGlow:
      "shadow-xs hover:border-emerald-500/60 dark:hover:border-emerald-400/60 dark:shadow-[0_0_20px_-8px_rgba(16,185,129,0.22)]",
    iconBg:
      "bg-gradient-to-br from-emerald-500/24 via-teal-500/14 to-surface/75 dark:from-emerald-500/30 dark:via-teal-600/25 dark:to-surface/80 border-emerald-500/40 dark:border-emerald-400/45",
    iconText: "text-success-300 dark:text-emerald-300",
    medallionGlow:
      "shadow-[0_4px_12px_-4px_rgba(16,185,129,0.25)] dark:shadow-[0_0_16px_-4px_rgba(52,211,153,0.34)]",
    progressFill: "bg-emerald-500",
    accentGradient: "from-emerald-500/25 via-transparent to-transparent",
  },
  RARE: {
    rarity: "RARE",
    points: 50,
    badgeBg: "bg-sky-500/15",
    badgeText: "text-sky-700 dark:text-sky-300",
    badgeBorder: "border-sky-500/35",
    cardBorder: "border-sky-500/40",
    cardGlow:
      "shadow-xs hover:border-sky-500/70 dark:hover:border-sky-400/70 dark:shadow-[0_0_24px_-6px_rgba(14,165,233,0.28)]",
    iconBg:
      "bg-gradient-to-br from-sky-500/24 via-blue-500/15 to-surface/75 dark:from-sky-500/30 dark:via-blue-600/28 dark:to-surface/80 border-sky-500/45 dark:border-sky-400/50",
    iconText: "text-sky-700 dark:text-sky-300",
    medallionGlow:
      "shadow-[0_4px_14px_-4px_rgba(14,165,233,0.28)] dark:shadow-[0_0_18px_-4px_rgba(56,189,248,0.38)]",
    progressFill: "bg-sky-500",
    accentGradient: "from-sky-500/25 via-transparent to-transparent",
  },
  EPIC: {
    rarity: "EPIC",
    points: 100,
    badgeBg: "bg-purple-500/15",
    badgeText: "text-purple-700 dark:text-purple-300",
    badgeBorder: "border-purple-500/40",
    cardBorder: "border-purple-500/45",
    cardGlow:
      "shadow-xs hover:border-purple-500/70 dark:hover:border-purple-400/75 dark:shadow-[0_0_28px_-6px_rgba(168,85,247,0.34)]",
    iconBg:
      "bg-gradient-to-br from-purple-500/28 via-fuchsia-500/16 to-surface/75 dark:from-purple-500/35 dark:via-fuchsia-600/28 dark:to-surface/80 border-purple-500/50 dark:border-purple-400/55",
    iconText: "text-purple-700 dark:text-purple-300",
    medallionGlow:
      "shadow-[0_4px_14px_-3px_rgba(168,85,247,0.32)] dark:shadow-[0_0_20px_-4px_rgba(192,132,252,0.44)]",
    progressFill: "bg-purple-500",
    accentGradient: "from-purple-500/30 via-fuchsia-500/10 to-transparent",
  },
  LEGENDARY: {
    rarity: "LEGENDARY",
    points: 250,
    badgeBg: "bg-gold/20",
    badgeText: "text-gold-ink dark:text-gold",
    badgeBorder: "border-gold/50",
    cardBorder: "border-gold/55",
    cardGlow:
      "shadow-xs hover:border-amber-500 dark:hover:border-gold dark:shadow-[0_0_32px_-6px_color-mix(in_srgb,var(--color-gold)_42%,transparent)]",
    iconBg:
      "bg-gradient-to-br from-gold/35 via-amber-500/20 to-surface/75 dark:from-gold/35 dark:via-amber-500/26 dark:to-surface/80 border-amber-500/60 dark:border-gold/65",
    iconText: "text-gold-ink dark:text-gold",
    medallionGlow: "shadow-glow-gold-sm",
    progressFill:
      "bg-linear-to-r from-gold-graphic via-amber-500 to-gold-graphic dark:from-amber-500 dark:via-gold dark:to-yellow-300",
    accentGradient: "from-gold/35 via-amber-500/12 to-transparent",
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
    iconKey: "sparkles-gold",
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
