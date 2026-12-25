import { Award, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { AchievementMedallion } from "@/components/showcase/AchievementMedallion";
import { getRarityTheme } from "@/constants/achievements";
import type { AppLocale } from "@/i18n/config";
import type {
  AchievementItemResponseDTO,
  AchievementRarity,
} from "@/types/showcase";
import { cn } from "@/utils/cn";
import {
  resolveAchievementCopy,
  resolveArtifactCopy,
} from "@/utils/showcaseUtils";
import { soundEffects } from "@/utils/soundEffects";

const RARITY_PRIORITY: Record<AchievementRarity, number> = {
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
};

type MessageDictionary = {
  [key: string]: string | MessageDictionary;
};

interface ShowcaseCatalogMessages {
  catalog?: MessageDictionary;
  artifactItems?: MessageDictionary;
}

const loadedCatalogCache = new Map<AppLocale, ShowcaseCatalogMessages>();

async function loadShowcaseCatalogMessages(
  locale: AppLocale,
): Promise<ShowcaseCatalogMessages> {
  const cached = loadedCatalogCache.get(locale);
  if (cached) return cached;
  try {
    const mod =
      locale === "en"
        ? await import("@/messages/en/showcaseCatalog.json")
        : await import("@/messages/pt-BR/showcaseCatalog.json");
    const catalogData = (mod.default ?? {}) as ShowcaseCatalogMessages;
    loadedCatalogCache.set(locale, catalogData);
    return catalogData;
  } catch {
    return {};
  }
}

function resolveDictionaryValue(
  dict: MessageDictionary | undefined,
  key: string,
): string | undefined {
  if (!dict || !key) return undefined;
  let current: string | MessageDictionary | undefined = dict;
  for (const segment of key.split(".")) {
    if (
      !segment ||
      current === null ||
      typeof current !== "object" ||
      !Object.hasOwn(current, segment)
    ) {
      return undefined;
    }
    current = current[segment];
  }
  return typeof current === "string" ? current : undefined;
}

function createDictionaryTranslator(dict?: MessageDictionary) {
  const fn = (key: string): string => resolveDictionaryValue(dict, key) ?? key;
  fn.has = (key: string): boolean =>
    resolveDictionaryValue(dict, key) !== undefined;
  return fn;
}

export interface RenderAchievementToastsOptions {
  achievements: AchievementItemResponseDTO[];
  locale: AppLocale;
  isGamified: boolean;
  onNavigateProfile: () => void;
  tToast: (key: string, values?: Record<string, string | number>) => string;
  tRarities: (key: AchievementRarity) => string;
}

export async function renderAchievementUnlockToasts({
  achievements,
  locale,
  isGamified,
  onNavigateProfile,
  tToast,
  tRarities,
}: RenderAchievementToastsOptions): Promise<void> {
  if (achievements.length === 0) return;

  let highestRarity: AchievementRarity = "COMMON";
  for (const item of achievements) {
    if (RARITY_PRIORITY[item.rarity] > RARITY_PRIORITY[highestRarity]) {
      highestRarity = item.rarity;
    }
  }

  soundEffects.playAchievementUnlockSound(highestRarity);

  const showcaseMessages = await loadShowcaseCatalogMessages(locale);
  const tCatalog = createDictionaryTranslator(showcaseMessages.catalog);
  const tArtifacts = createDictionaryTranslator(
    showcaseMessages.artifactItems
      ? { items: showcaseMessages.artifactItems }
      : undefined,
  );

  achievements.slice(0, 3).forEach((achievement) => {
    const theme = getRarityTheme(achievement.rarity);
    const { title, description } = resolveAchievementCopy(
      achievement,
      isGamified,
      tCatalog,
    );
    const rarityLabel = tRarities(achievement.rarity);
    const grantedArtifact = achievement.grantedArtifact;
    const artifactTheme = grantedArtifact
      ? getRarityTheme(grantedArtifact.rarity)
      : null;
    const artifactCopy = grantedArtifact
      ? resolveArtifactCopy(grantedArtifact, isGamified, tArtifacts)
      : null;

    toast.custom(
      (toastId) => (
        <article
          className={cn(
            "w-full max-w-md rounded-xl border p-4 shadow-xl transition-colors motion-reduce:transition-none",
            "bg-popover",
            theme.cardBorder,
          )}
        >
          <div className="flex items-start gap-3.5">
            <AchievementMedallion
              iconKey={achievement.iconName}
              rarity={achievement.rarity}
              size="lg"
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="inline-flex items-center gap-1 text-label-g font-semibold text-gold-ink dark:text-gold">
                    <Award size={11} aria-hidden="true" />
                    {isGamified
                      ? tToast("headerGamified")
                      : tToast("headerEssential")}
                  </span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-label-g font-semibold border",
                      theme.badgeBg,
                      theme.badgeText,
                      theme.badgeBorder,
                    )}
                  >
                    {rarityLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => toast.dismiss(toastId)}
                  aria-label={tToast("dismiss")}
                  className="min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center p-1 -mr-1 -mt-1 rounded-lg text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors shrink-0 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>

              <p className="text-body-s font-bold text-neutral-50 mt-0.5 wrap-break-word">
                {title}
              </p>
              <p className="text-label-g text-neutral-300 mt-0.5 wrap-break-word">
                {description}
              </p>

              {grantedArtifact && artifactTheme && artifactCopy && (
                <div
                  className={cn(
                    "mt-2.5 flex items-center gap-2.5 rounded-xl border px-2.5 py-2",
                    "bg-surface/75 dark:bg-white/[0.03]",
                    artifactTheme.cardBorder,
                  )}
                >
                  <AchievementMedallion
                    iconKey={grantedArtifact.iconName}
                    rarity={grantedArtifact.rarity}
                    fallback="gem"
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-label-g font-semibold text-gold-ink dark:text-gold wrap-break-word">
                        {tToast("artifactGrantedLabel")}
                      </span>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded-full text-label-g font-semibold border",
                          artifactTheme.badgeBg,
                          artifactTheme.badgeText,
                          artifactTheme.badgeBorder,
                        )}
                      >
                        {tRarities(grantedArtifact.rarity)}
                      </span>
                    </div>
                    <p className="text-label-g font-bold text-neutral-50 wrap-break-word">
                      {artifactCopy.name}
                    </p>
                    <p className="text-label-g text-neutral-300 wrap-break-word">
                      {tToast("artifactAddedHint")}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-neutral-700/75 dark:border-white/[0.09]">
                <span className="inline-flex items-center gap-1 text-tiny font-mono font-semibold tabular-nums text-gold-ink dark:text-gold">
                  <Trophy size={12} aria-hidden="true" />
                  {tToast("pointsEarned", { points: achievement.points })}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    toast.dismiss(toastId);
                    onNavigateProfile();
                  }}
                  className="inline-flex items-center min-h-6 pointer-coarse:min-h-9 px-1 text-label-g font-semibold text-primary dark:text-primary-light hover:underline cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                >
                  {tToast("viewShowcase")} →
                </button>
              </div>
            </div>
          </div>
        </article>
      ),
      { duration: 6500 },
    );
  });

  if (achievements.length > 3) {
    const remaining = achievements.slice(3);
    const remainingPoints = remaining.reduce(
      (sum, item) => sum + item.points,
      0,
    );
    toast.custom(
      (toastId) => (
        <article className="w-full max-w-md rounded-xl border border-amber-500/40 dark:border-gold/40 p-4 shadow-xl bg-popover">
          <div className="flex items-start gap-3">
            <AchievementMedallion
              iconKey="trophy"
              rarity="LEGENDARY"
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-body-s font-bold text-neutral-50 wrap-break-word">
                  {tToast("moreUnlockedTitle", { count: remaining.length })}
                </p>
                <button
                  type="button"
                  onClick={() => toast.dismiss(toastId)}
                  aria-label={tToast("dismiss")}
                  className="min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center p-1 -mr-1 -mt-1 rounded-lg text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/[0.06] transition-colors shrink-0 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <p className="text-label-g text-neutral-300 mt-0.5 wrap-break-word">
                {tToast("moreUnlockedDesc")}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-neutral-700/75 dark:border-white/[0.09]">
                <span className="inline-flex items-center gap-1 text-tiny font-mono font-semibold tabular-nums text-gold-ink dark:text-gold">
                  <Trophy size={12} aria-hidden="true" />
                  {tToast("pointsEarned", { points: remainingPoints })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    toast.dismiss(toastId);
                    onNavigateProfile();
                  }}
                  className="inline-flex items-center min-h-6 pointer-coarse:min-h-9 px-1 text-label-g font-semibold text-primary dark:text-primary-light hover:underline cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                >
                  {tToast("viewShowcase")} →
                </button>
              </div>
            </div>
          </div>
        </article>
      ),
      { duration: 6500 },
    );
  }
}
